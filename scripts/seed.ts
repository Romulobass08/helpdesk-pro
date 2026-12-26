import { seedDemoIdentity } from './seed-demo-identity.js'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import bcrypt from 'bcrypt'
import { createConnection, type RowDataPacket } from 'mysql2/promise'
import { databaseEnv, databaseOptions } from '../api/database/db-config.js'

async function seed() {
  if (process.env.NODE_ENV && process.env.NODE_ENV !== 'development') {
    throw new Error('Ambiente local não autorizado para o seed.')
  }
  if (existsSync('.env')) process.loadEnvFile('.env')
  const env = databaseEnv.safeParse(process.env)
  if (process.env.NODE_ENV !== 'development' || process.env.DB_PROFILE !== 'local' || !env.success
      || env.data.DB_HOST !== 'localhost' || env.data.DB_PORT !== 3310
      || env.data.DB_NAME !== 'helpdesk_dev' || env.data.DB_USER !== 'helpdesk') {
    throw new Error('Ambiente local não autorizado para o seed.')
  }

  const users = [
    { email: 'pessoa@helpdesk.example.test', nome: 'Pessoa de teste', papel: 'cliente' },
    { email: 'gestor@helpdesk.example.test', nome: 'Gestor de teste', papel: 'admin' },
    { email: 'agente@helpdesk.example.test', nome: 'Agente de teste', papel: 'atendente' },
    { email: 'outra@helpdesk.example.test', nome: 'Outra pessoa de teste', papel: 'cliente' },
  ]
  const path = 'ACESSOS-TESTE.txt'
  try {
    const content = users.map(user => `${user.email}\t${randomBytes(24).toString('hex')}\t${user.papel}`).join('\n')
    await writeFile(path, content + '\n', { flag: 'wx', mode: 0o600 })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  }
  const lines = (await readFile(path, 'utf8')).trimEnd().split(/\r?\n/)
  if (lines.length !== users.length) throw new Error('Arquivo de acessos incompatível.')
  const credentials = users.map((user, index) => {
    const [email, password, role] = lines[index].split('\t')
    if (email !== user.email || role !== user.papel || !/^[a-f0-9]{48}$/.test(password ?? '')) {
      throw new Error('Arquivo de acessos incompatível.')
    }
    return { ...user, password }
  })

  const connection = await createConnection(databaseOptions(env.data))
  try {
    await connection.beginTransaction()
    const userIds: number[] = []
    for (const user of credentials) {
      const hash = await bcrypt.hash(user.password, 12)
      await connection.execute(`
        INSERT INTO TblUsuario (nome,email,senhaHash,papel) VALUES (?,?,?,?)
        ON DUPLICATE KEY UPDATE id=id`, [user.nome, user.email, hash, user.papel])
      const [[stored]] = await connection.execute<RowDataPacket[]>(
        'SELECT id,papel,ativo,senhaHash FROM TblUsuario WHERE email=? FOR UPDATE', [user.email])
      if (!stored?.ativo || stored.papel !== user.papel || !(await bcrypt.compare(user.password, stored.senhaHash))) {
        throw new Error('A conta existente não corresponde ao seed.')
      }
      userIds.push(stored.id)
    }
    const examples = [
      ['Conta de demonstração bloqueada', 'Não consigo abrir o painel da empresa fictícia.', 'Acesso', 'alta', 'aberto', 'demo-acesso', 0],
      ['Exportação com arquivo vazio', 'O relatório de teste termina sem registros no arquivo.', 'Falha técnica', 'normal', 'em_atendimento', 'demo-exportar', 0],
      ['Como atualizar o perfil?', 'Preciso ajustar o nome exibido na área de demonstração.', 'Dúvida', 'baixa', 'resolvido', 'demo-perfil', 0],
      ['Acesso de outro cliente', 'Chamado fictício para testar isolamento entre clientes.', 'Solicitação', 'normal', 'aberto', 'demo-isolamento', 3],
    ] as const
    for (const [title, description, category, priority, status, reference, owner] of examples) {
      await connection.execute(`INSERT INTO TblChamado (clienteId,atendenteId,categoriaId,titulo,descricao,prioridade,status,referenciaSeed)
        SELECT ?,?,id,?,?,?,?,? FROM TblCategoria WHERE nome=? ON DUPLICATE KEY UPDATE id=TblChamado.id`,
      [userIds[owner], status === 'aberto' ? null : userIds[2], title, description, priority, status, reference, category])
    }
    await connection.execute(`INSERT INTO TblMensagem (chamadoId,autorId,ordem,referencia,texto)
      SELECT id,?,1,?,? FROM TblChamado WHERE referenciaSeed=? AND clienteId=? ON DUPLICATE KEY UPDATE id=TblMensagem.id`,
    [userIds[2], '367088f7-4f11-4f14-ae08-be7c40487d6d', 'Recebi seu chamado de teste e estou verificando a exportação.', 'demo-exportar', userIds[0]])
    await connection.execute('UPDATE TblChamado SET ultimaMensagem=GREATEST(ultimaMensagem,1) WHERE referenciaSeed=? AND clienteId=?',
      ['demo-exportar',userIds[0]])
    await seedDemoIdentity(connection, 'cliente')
    await connection.commit()
    console.log('Seed local concluído. Consulte ACESSOS-TESTE.txt.')
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    await connection.end()
  }
}

seed().catch(() => {
  console.error('Seed local interrompido. Confira o destino, o TLS, as migrações e o arquivo de acessos.')
  process.exitCode = 1
})

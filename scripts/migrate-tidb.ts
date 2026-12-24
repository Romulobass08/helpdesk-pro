import { readFileSync } from 'node:fs'
import type { RowDataPacket } from 'mysql2/promise'
import { checkPreflight, connectToTiDB, readPreflightCredentials } from './tidb-preflight.js'

const files = ['001_autenticacao.sql', '002_tokens_anteriores.sql', '003_atendimento.sql']
const tables = ['TblCategoria', 'TblChamado', 'TblLeitura', 'TblMensagem', 'TblSessao', 'TblSessaoTokenAnterior', 'TblUsuario']
const categories = ['Acesso', 'Dúvida', 'Falha técnica', 'Solicitação']

async function main() {
  const migrations = files.map(name => {
    const sql = readFileSync(`database/migrations/${name}`, 'utf8').trim()
    const statements = sql.split(';').map(statement => statement.trim()).filter(Boolean)
    if (!sql.endsWith(';') || statements.some(statement => !/^CREATE TABLE IF NOT EXISTS Tbl\w+\s*\(|^INSERT INTO TblCategoria\s*\(/.test(statement))) {
      throw new Error('Instrução inesperada em ' + name)
    }
    return { name, statements }
  })
  if (process.argv.length === 2) {
    console.log(migrations.map(({ name, statements }) => `${name}: ${statements.length}`).join('\n'))
    return
  }
  if (process.argv.length !== 3 || process.argv[2] !== '--confirmar-migracoes') throw new Error('Confirmação inválida.')
  const { user, password, adminPassword } = readPreflightCredentials()
  const connection = await connectToTiDB(user, password)
  let stage = 'pré-verificação'
  try {
    const result = await checkPreflight(connection, user, adminPassword)
    if (Object.values(result.condicoes).includes(false)) throw new Error('Pré-condição não confirmada.')

    for (const { name, statements } of migrations) {
      for (const [index, statement] of statements.entries()) {
        stage = `${name}, instrução ${index + 1}`
        await connection.query(statement)
      }
      console.log(`${name} aplicada.`)
    }
    stage = 'verificação final'
    const [objects] = await connection.query<RowDataPacket[]>(`SELECT TABLE_NAME AS nome FROM information_schema.TABLES
      WHERE TABLE_SCHEMA='helpdesk_pro' AND TABLE_TYPE='BASE TABLE'`)
    const [[foreignKeys]] = await connection.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM information_schema.REFERENTIAL_CONSTRAINTS
      WHERE CONSTRAINT_SCHEMA='helpdesk_pro' AND UNIQUE_CONSTRAINT_SCHEMA='helpdesk_pro'`)
    const [rows] = await connection.query<RowDataPacket[]>('SELECT nome FROM TblCategoria')
    if (objects.map(row => row.nome).sort().join('|') !== tables.join('|') || Number(foreignKeys.total) !== 10
        || rows.map(row => row.nome).sort().join('|') !== categories.join('|')) throw new Error('Inventário divergente.')
    for (const table of tables) {
      const [[definition]] = await connection.query<RowDataPacket[]>('SHOW CREATE TABLE ??', [table])
      if (!definition?.['Create Table'] || /FOREIGN KEY INVALID/i.test(definition['Create Table'])) throw new Error('Definição inválida.')
    }
    console.log('Homologação estrutural aprovada: 7 tabelas, 10 chaves estrangeiras e 4 categorias.')
  } catch (error) {
    const errno = (error as { errno?: unknown }).errno
    console.error(`Interrompido em ${stage}${typeof errno === 'number' ? ` (erro MySQL ${errno})` : ''}. Inspecione o schema antes de repetir.`)
    process.exitCode = 1
  } finally { await connection.end() }
}

main().catch(() => { console.error('Migração não iniciada. Confira arquivos, cofre e acesso TLS.'); process.exitCode = 1 })

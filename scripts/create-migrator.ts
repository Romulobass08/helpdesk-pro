import { readFileSync } from 'node:fs'
import { createConnection, type RowDataPacket } from 'mysql2/promise'
import { z } from 'zod'
import { databaseEnv, databaseOptions } from '../api/database/db-config.js'

const schema = 'helpdesk_pro'
const ddl = {
  TblUsuario: 'CREATE, REFERENCES', TblSessao: 'CREATE, REFERENCES', TblSessaoTokenAnterior: 'CREATE',
  TblCategoria: 'CREATE, REFERENCES', TblChamado: 'CREATE, REFERENCES',
  TblMensagem: 'CREATE, REFERENCES', TblLeitura: 'CREATE',
}
// O CREATE também precisa constar deste GRANT enquanto TblCategoria não existir.
const grants = [
  ...Object.entries(ddl).map(([table, privileges]) => `GRANT ${privileges} ON ${schema}.${table} TO ?@'%'`),
  `GRANT CREATE, SELECT, INSERT, UPDATE ON ${schema}.TblCategoria TO ?@'%'`,
]

async function main() {
  if (process.argv.length === 2) {
    console.log('Plano local: CREATE USER <prefixo>.hd_migrator REQUIRE SSL; GRANTs por tabela:')
    for (const grant of grants) console.log(grant.replace('?', '<prefixo>.hd_migrator'))
    return
  }
  if (process.argv.length !== 3 || process.argv[2] !== '--confirmar-criacao') throw new Error()
  const input = z.strictObject({
    admin: z.string().regex(/^[A-Za-z0-9]+\.root$/),
    adminPassword: z.string().min(1),
    password: z.string().regex(/^[a-f0-9]{64}$/),
  }).parse(JSON.parse(readFileSync(0, 'utf8')))
  const operator = input.admin.split('.')[0] + '.hd_migrator'
  const db = databaseEnv.parse({
    DB_PROFILE: 'tidb', DB_HOST: 'gateway01.us-west-2.prod.aws.tidbcloud.com', DB_PORT: 4000,
    DB_NAME: schema, DB_USER: input.admin, DB_PASSWORD: input.adminPassword,
    DB_TLS_CA_FILE: 'C:/Projetos/Certificados/TiDB/isrgrootx1.pem',
  })
  const connection = await createConnection({ ...databaseOptions(db), connectTimeout: 8000 })
  let stage = 'pré-verificação'
  try {
    const [[session]] = await connection.query<RowDataPacket[]>(`SELECT DATABASE() AS schemaName, @@session.sql_mode AS sqlMode,
      (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='helpdesk_pro') AS objects`)
    const modes = String(session.sqlMode).split(',')
    if (session.schemaName !== schema || Number(session.objects) !== 0 || !modes.includes('NO_AUTO_CREATE_USER')
        || modes.includes('NO_BACKSLASH_ESCAPES')) {
      throw new Error('Destino, schema vazio ou modo SQL não confirmado.')
    }
    stage = 'criação da conta'
    // CREATE sem IF NOT EXISTS impede conferir privilégios a uma conta preexistente.
    await connection.query("CREATE USER ?@'%' IDENTIFIED BY ? REQUIRE SSL", [operator, input.password])
    stage = 'concessões por tabela'
    for (const grant of grants) await connection.query(grant, [operator])
    stage = 'conferência das concessões'
    const [rows] = await connection.query<RowDataPacket[]>("SHOW GRANTS FOR ?@'%'", [operator])
    const expected = new Map(Object.entries(ddl).map(([table, privileges]) => [
      `${schema}.${table}`.toLowerCase(), (table === 'TblCategoria' ? `${privileges}, SELECT, INSERT, UPDATE` : privileges).split(', ').sort().join(','),
    ]))
    for (const row of rows) {
      const line = String(Object.values(row)[0])
      const match = /^GRANT (.+?) ON (.+?) TO /i.exec(line)
      if (!match || /WITH GRANT OPTION/i.test(line)) throw new Error()
      const scope = match[2].replaceAll('`', '').toLowerCase()
      if (scope === '*.*' && match[1].toUpperCase() === 'USAGE') continue
      const privileges = match[1].toUpperCase().split(/,\s*/).sort().join(',')
      if (expected.get(scope) !== privileges) throw new Error()
      expected.delete(scope)
    }
    if (expected.size) throw new Error()
    console.log('Conta de migração e concessões por tabela confirmadas. Nenhuma migração executada.')
  } catch (error) {
    const errno = (error as { errno?: unknown }).errno
    console.error(`Falha na etapa de ${stage}${typeof errno === 'number' ? ` (erro MySQL ${errno})` : ''}. Confira o estado da conta e dos grants antes de repetir.`)
    process.exitCode = 1
  } finally { await connection.end() }
}

main().catch(() => {
  console.error('Operação interrompida. Confira o modo, as dependências, a configuração e o acesso TLS.')
  process.exitCode = 1
})

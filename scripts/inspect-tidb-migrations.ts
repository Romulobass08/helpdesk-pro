import type { RowDataPacket } from 'mysql2/promise'
import { checkPreflight, connectToTiDB, readPreflightCredentials } from './tidb-preflight.js'

async function inspect() {
  const { user, password, adminPassword } = readPreflightCredentials()
  const connection = await connectToTiDB(user, password)
  try {
    const result = await checkPreflight(connection, user, adminPassword)
    const [grants] = await connection.query<RowDataPacket[]>('SHOW GRANTS FOR CURRENT_USER')
    const visibleGrants = grants.flatMap(row => {
      const match = /^GRANT (.+?) ON (.+?) TO /i.exec(String(Object.values(row)[0]))
      if (!match) return []
      const scope = match[2].replaceAll('`', '')
      return scope.toLowerCase().startsWith('helpdesk_pro.') ? [{ scope, privileges: match[1] }] : []
    })
    console.log(JSON.stringify({ ...result, grantsNoSchema: visibleGrants }, null, 2))
    if (Object.values(result.condicoes).includes(false)) process.exitCode = 2
  } finally { await connection.end() }
}

inspect().catch((error: { errno?: unknown; code?: unknown }) => {
  const code = typeof error.errno === 'number' ? error.errno
    : typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? error.code : 'não classificado'
  console.error(`Inspeção não concluída. Código: ${code}.`)
  process.exitCode = 1
})

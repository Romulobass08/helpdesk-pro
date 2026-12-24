import { readFileSync } from 'node:fs'
import type { RowDataPacket } from 'mysql2/promise'
import { z } from 'zod'
import { connectToTiDB } from './tidb-preflight.js'

const schema = 'helpdesk_pro'
const grants = {
  TblUsuario: 'SELECT',
  TblCategoria: 'SELECT',
  TblSessao: 'SELECT, INSERT, UPDATE, DELETE',
  TblSessaoTokenAnterior: 'SELECT, INSERT',
  TblMensagem: 'SELECT, INSERT',
  TblChamado: 'SELECT, INSERT, UPDATE',
  TblLeitura: 'SELECT, INSERT, UPDATE',
}

export function hasExactApiGrants(lines: string[]) {
  const expected = new Map(Object.entries(grants).map(([table, privileges]) => [
    (schema + '.' + table).toLowerCase(), privileges.split(', ').sort().join(','),
  ]))
  for (const line of lines) {
    const match = /^GRANT (.+?) ON (.+?) TO /i.exec(line)
    if (!match || /WITH GRANT OPTION/i.test(line)) return false
    const scope = match[2].replaceAll(String.fromCharCode(96), '').toLowerCase()
    const privileges = match[1].toUpperCase().split(/,\s*/).sort().join(',')
    if (scope === '*.*' && privileges === 'USAGE') continue
    if (expected.get(scope) !== privileges) return false
    expected.delete(scope)
  }
  return expected.size === 0
}

async function main() {
  if (process.argv.length === 2) {
    console.log('Plano local: hd_api REQUIRE SSL, com concessoes por tabela.')
    for (const [table, privileges] of Object.entries(grants)) console.log(schema + '.' + table + ' — ' + privileges)
    return
  }
  if (process.argv.length !== 3 || process.argv[2] !== '--confirmar-criacao') throw new Error()

  const input = z.strictObject({
    admin: z.string().regex(/^[A-Za-z0-9]+\.root$/),
    adminPassword: z.string().min(1),
    password: z.string().regex(/^[a-f0-9]{64}$/),
  }).parse(JSON.parse(readFileSync(0, 'utf8')))
  const user = input.admin.replace(/\.root$/, '.hd_api')
  const admin = await connectToTiDB(input.admin, input.adminPassword)
  try {
    const [[session]] = await admin.query<RowDataPacket[]>(
      'SELECT DATABASE() AS schemaName, @@session.sql_mode AS sqlMode')
    const modes = String(session?.sqlMode).split(',')
    if (session?.schemaName !== schema || !modes.includes('NO_AUTO_CREATE_USER') ||
        modes.includes('NO_BACKSLASH_ESCAPES')) throw new Error()

    let exists = true
    try {
      await admin.query("SHOW GRANTS FOR ?@'%'", [user])
    } catch (error) {
      if ((error as { errno?: number }).errno !== 1141) throw error
      exists = false
    }
    if (!exists) {
      await admin.query("CREATE USER ?@'%' IDENTIFIED BY ? REQUIRE SSL", [user, input.password])
      for (const [table, privileges] of Object.entries(grants)) {
        await admin.query("GRANT " + privileges + " ON " + schema + "." + table + " TO ?@'%'", [user])
      }
    }

    const [[definition]] = await admin.query<RowDataPacket[]>("SHOW CREATE USER ?@'%'", [user])
    if (!definition || !/\bREQUIRE SSL\b/i.test(String(Object.values(definition)[0]))) throw new Error()
  } finally {
    await admin.end()
  }

  const api = await connectToTiDB(user, input.password)
  try {
    const [[session]] = await api.query<RowDataPacket[]>(
      'SELECT DATABASE() AS schemaName, CURRENT_USER() AS account, @@session.foreign_key_checks AS fk')
    if (session?.schemaName !== schema || session.account !== user + '@%' || Number(session.fk) !== 1) throw new Error()
    const [rows] = await api.query<RowDataPacket[]>('SHOW GRANTS FOR CURRENT_USER')
    if (!hasExactApiGrants(rows.map(row => String(Object.values(row)[0])))) throw new Error()
    for (const table of Object.keys(grants)) await api.query('SELECT 1 FROM ?? LIMIT 0', [table])
  } finally {
    await api.end()
  }
  console.log('Conta da API validada por TLS, com os sete grants esperados e acesso de leitura.')
}

if (import.meta.main) {
  main().catch((error: { errno?: unknown }) => {
    const code = typeof error.errno === 'number' ? ' (MySQL ' + error.errno + ')' : ''
    console.error('Conta da API nao validada' + code + '. Preserve o cofre e confira o estado antes de repetir.')
    process.exitCode = 1
  })
}

import { readFileSync } from 'node:fs'
import { createConnection, type Connection, type RowDataPacket } from 'mysql2/promise'
import { z } from 'zod'
import { databaseOptions } from '../api/database/db-config.js'

const schemaName = 'helpdesk_pro'

export function readPreflightCredentials() {
  return z.strictObject({
    user: z.string().regex(/^[A-Za-z0-9]+\.hd_migrator$/),
    password: z.string().regex(/^[a-f0-9]{64}$/),
    adminPassword: z.string().min(1),
  }).parse(JSON.parse(readFileSync(0, 'utf8')))
}

export function connectToTiDB(user: string, password: string) {
  return createConnection({
    ...databaseOptions({
      DB_PROFILE: 'tidb', DB_HOST: 'gateway01.us-west-2.prod.aws.tidbcloud.com', DB_PORT: 4000,
      DB_NAME: schemaName, DB_USER: user, DB_PASSWORD: password,
      DB_TLS_CA_FILE: 'C:/Projetos/Certificados/TiDB/isrgrootx1.pem',
    }),
    connectTimeout: 8000,
  })
}

export async function readSchemaMetadata(admin: Pick<Connection, 'query'>) {
  const [[schema]] = await admin.query<RowDataPacket[]>(`
    SELECT DEFAULT_CHARACTER_SET_NAME AS charset, DEFAULT_COLLATION_NAME AS collation
    FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?`, [schemaName])
  if (!schema) return { charset: null, collation: null, objetos: null }

  const [objects] = await admin.query<RowDataPacket[]>(`
    SELECT TABLE_NAME AS nome, TABLE_TYPE AS tipo
    FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? ORDER BY TABLE_NAME`, [schemaName])
  return { charset: schema.charset, collation: schema.collation, objetos: objects }
}

export async function checkPreflight(migrator: Connection, user: string, adminPassword: string) {
  const [[session]] = await migrator.query<RowDataPacket[]>(
    'SELECT DATABASE() AS schemaName, @@session.foreign_key_checks AS fk')
  const admin = await connectToTiDB(user.replace(/\.hd_migrator$/, '.root'), adminPassword)
  try {
    const metadata = await readSchemaMetadata(admin)
    return {
      schema: session.schemaName,
      foreignKeyChecks: session.fk,
      ...metadata,
      condicoes: {
        schemaCorreto: session.schemaName === schemaName,
        chavesEstrangeirasAtivas: Number(session.fk) === 1,
        schemaVisivel: metadata.objetos !== null,
        charsetCorreto: metadata.charset === 'utf8mb4',
        collationCorreta: metadata.collation === 'utf8mb4_bin',
        inventarioVazio: metadata.objetos?.length === 0,
      },
    }
  } finally {
    await admin.end()
  }
}

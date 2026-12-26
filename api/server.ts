import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { ticketStore } from './database/tickets.js'
import { startChat } from './routes/chat.js'
import { createPool } from 'mysql2/promise'
import winston from 'winston'
import { z } from 'zod'
import { createApp } from './app.js'
import { databaseEnv, databaseOptions } from './database/db-config.js'
import { diagnosticDetails } from './diagnostics.js'
import { deleteExpiredSessions, mysqlStore } from './database/store.js'

if (process.env.NODE_ENV !== 'production' && existsSync('.env')) process.loadEnvFile('.env')

const config = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3002),
  HOST: z.string().default('127.0.0.1'),
  WEB_ORIGIN: z.url(),
  APP_ORIGIN: z.url(),
  COOKIE_SECURE: z.enum(['true', 'false']).default('true'),
  JWT_SECRET: z.string().refine(value => Buffer.byteLength(value) >= 32 && !value.startsWith('<')),
}).safeParse(process.env)
const dbConfig = databaseEnv.safeParse(process.env)

if (!config.success || !dbConfig.success) {
  const issues = [...(config.error?.issues ?? []), ...(dbConfig.error?.issues ?? [])]
  process.stderr.write('Configuração inválida. Confira: ' + issues.map(issue => issue.path.join('.')).join(', ') + '\n')
  process.exit(1)
}

const env = config.data
const production = process.env.NODE_ENV === 'production'
if (dbConfig.data.DB_PROFILE === 'tidb' && !production) {
  process.stderr.write('O perfil TiDB exige NODE_ENV=production e cadastro desabilitado.\n')
  process.exit(1)
}
const webOrigin = new URL(env.WEB_ORIGIN).origin
const appOrigin = new URL(env.APP_ORIGIN).origin
if (production && (env.COOKIE_SECURE !== 'true' || dbConfig.data.DB_PROFILE !== 'tidb'
    || !dbConfig.data.DB_HOST.toLowerCase().endsWith('.tidbcloud.com')
    || env.WEB_ORIGIN !== webOrigin || env.APP_ORIGIN !== appOrigin
    || !webOrigin.startsWith('https://') || !appOrigin.startsWith('https://'))) {
  process.stderr.write('Produção exige TiDB Cloud, origens HTTPS exatas e cookies Secure.\n')
  process.exit(1)
}
let pool: ReturnType<typeof createPool>
try {
  pool = createPool({ ...databaseOptions(dbConfig.data), connectionLimit: 10, queueLimit: 30 })
} catch (error) {
  process.stderr.write(JSON.stringify({ etapa: 'mysql.configurar', ...diagnosticDetails(error) }) + '\n')
  process.exit(1)
}
const auth = mysqlStore(pool)
const tickets = ticketStore(pool)
const app = createApp(auth, {
  secret: env.JWT_SECRET,
  origins: production ? [webOrigin] : [webOrigin, appOrigin],
  secureCookie: env.COOKIE_SECURE === 'true',
  registrationEnabled: false,
  demoEnabled: false,
  tickets,
})

const server = createServer(app)
const sockets = startChat(server, auth, tickets, env.JWT_SECRET, [webOrigin])
server.listen(env.PORT, env.HOST, () => {
  process.stdout.write('API ouvindo na porta ' + env.PORT + '\n')
  cleanSessions()
})

const logger = winston.createLogger({
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()],
})
let cleanup: Promise<void> | undefined

function cleanSessions() {
  if (cleanup) return
  cleanup = deleteExpiredSessions(pool).catch(error => {
    logger.warn('Falha ao limpar sessões expiradas.', {
      etapa: 'sessoes.limpar',
      ...diagnosticDetails(error),
    })
  }).finally(() => { cleanup = undefined })
}

const cleanupTimer = setInterval(cleanSessions, 5 * 60_000)
cleanupTimer.unref()

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    clearInterval(cleanupTimer)
    void sockets.close(async () => {
      await cleanup
      await pool.end()
    })
  })
}

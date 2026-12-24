import { lookup } from 'node:dns/promises'
import { createConnection, type RowDataPacket } from 'mysql2/promise'
import { databaseEnv, databaseOptions } from './database/db-config.js'
import { diagnosticDetails } from './diagnostics.js'
import { insertUserSql } from './database/store.js'

async function checkRegistration() {
  const config = databaseEnv.safeParse(process.env)
  if (!config.success) {
    console.error(JSON.stringify({
      etapa: 'mysql.configurar',
      camposInvalidos: config.error.issues.map(issue => issue.path.join('.')),
    }))
    process.exitCode = 1
    return
  }
  const env = config.data
  if (env.DB_PROFILE !== 'local' || env.DB_HOST !== 'mysql' || env.DB_PORT !== 3306) {
    console.error('Execute o diagnóstico no container api do Compose local (mysql:3306).')
    process.exitCode = 1
    return
  }

  let stage = 'mysql.configurar'
  try {
    const options = databaseOptions(env)
    stage = 'cadastro.bcrypt'
    const { default: bcrypt } = await import('bcrypt')
    const sample = 'Amostra fictícia de diagnóstico'
    const hash = await bcrypt.hash(sample, 12)
    if (!await bcrypt.compare(sample, hash)) throw new Error()
    console.info('bcrypt: hash e comparação aprovados.')

    stage = 'mysql.dns'
    await lookup(options.host)
    console.info('MySQL: o hostname mysql foi resolvido dentro do container.')

    stage = 'mysql.conectar'
    const connection = await createConnection({ ...options, connectTimeout: 5000 })
    try {
      const [rows] = await connection.query<(RowDataPacket & { Value: string })[]>(
        "SHOW SESSION STATUS LIKE 'Ssl_cipher'",
      )
      if (!rows[0]?.Value) throw new Error('A sessão MySQL não negociou TLS.')
      console.info('MySQL: conexão com TLS e identidade do servidor verificada.')
      stage = 'cadastro.mysql'
      await connection.execute('EXPLAIN ' + insertUserSql, ['Diagnóstico', 'diagnostico@example.test', hash])
      console.info('MySQL: plano da consulta de cadastro aprovado, sem inserir dados.')
    } finally {
      await connection.end()
    }
  } catch (error) {
    console.error(JSON.stringify({ etapa: stage, ...diagnosticDetails(error) }))
    process.exitCode = 1
  }
}

await checkRegistration()

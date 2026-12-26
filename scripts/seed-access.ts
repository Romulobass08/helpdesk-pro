import { readFile, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'

type SeedUser = { email: string; nome: string; papel: string }

export function seedFailure(code: string) {
  return Object.assign(new Error(code), { code })
}

export function parseSeedAccess<T extends SeedUser>(text: string, users: T[], passwordBytes: number) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (lines[0] && !/[@\t]/.test(lines[0]) && /acessos|fintrack/i.test(lines[0])) lines.shift()
  const passwords = new Map<string, string>()
  const expected = new Map(users.map(user => [user.email, user.papel]))
  const format = new RegExp('^[a-f0-9]{' + passwordBytes * 2 + '}$')
  for (const line of lines) {
    const [email, senha, papel, extra] = line.split('\t').map(field => field.trim())
    if (extra !== undefined || !expected.has(email) || expected.get(email) !== papel ||
        !format.test(senha ?? '') || passwords.has(email)) {
      throw seedFailure('SEED_ACESSOS_FORMATO_INVALIDO')
    }
    passwords.set(email, senha)
  }
  return users.map(user => {
    const senha = passwords.get(user.email)
    if (!senha) throw seedFailure('SEED_ACESSOS_REGISTRO_AUSENTE')
    return { ...user, senha }
  })
}

export async function seedAccess<T extends SeedUser>(users: T[], passwordBytes: number, path = 'ACESSOS-TESTE.txt') {
  try {
    return parseSeedAccess(await readFile(path, 'utf8'), users, passwordBytes)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const generated = users.map(user => [user.email, randomBytes(passwordBytes).toString('hex'), user.papel].join('\t'))
  try {
    await writeFile(path, generated.join('\n') + '\n', { flag: 'wx', mode: 0o600 })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  }
  return parseSeedAccess(await readFile(path, 'utf8'), users, passwordBytes)
}

const safeSeedCodes = new Set([
  'SEED_ACESSOS_FORMATO_INVALIDO', 'SEED_ACESSOS_REGISTRO_AUSENTE',
  'SEED_DESTINO_LOCAL_INVALIDO', 'SEED_IDENTIDADE_DIVERGENTE', 'SEED_CONFIGURACAO_INVALIDA',
  'SEED_VITRINE_PARCIAL', 'SEED_IDENTIDADE_DEMO_INVALIDA', 'SEED_CATALOGO_DIVERGENTE',
])

export function seedDiagnostic(error: unknown, etapa: string) {
  const value = error as { code?: unknown; errno?: unknown; sqlState?: unknown } | null
  const raw = value?.code
  const databaseCode = typeof raw === 'string' && /^ER_[A-Z0-9_]{1,65}$/.test(raw) &&
    typeof value?.errno === 'number' && Number.isSafeInteger(value.errno)
  const ioCode = typeof raw === 'string' && [
    'EACCES', 'ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'ETIMEDOUT', 'ENOENT', 'EPERM',
    'DB_CA_FILE_UNREADABLE', 'ERR_TLS_CERT_ALTNAME_INVALID', 'CERT_HAS_EXPIRED',
    'SELF_SIGNED_CERT_IN_CHAIN', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'PROTOCOL_CONNECTION_LOST',
  ].includes(raw)
  const codigo = databaseCode || ioCode || (typeof raw === 'string' && safeSeedCodes.has(raw))
    ? raw : error instanceof TypeError ? 'SEED_ERRO_DE_TIPO' : 'SEED_FALHA_INESPERADA'
  return { etapa: etapa, codigo, ...(databaseCode ? { errno: value?.errno } : {}) }
}

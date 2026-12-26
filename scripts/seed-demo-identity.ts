import { seedFailure } from './seed-access.js'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import type { Connection, RowDataPacket } from 'mysql2/promise'
import { demoEmail } from '../api/demo-account.js'

export async function seedDemoIdentity(db: Connection, role: 'cliente' | 'usuario') {
  const hash = await bcrypt.hash(randomBytes(32).toString('hex'), 12)
  await db.execute('INSERT INTO TblUsuario (nome,email,senhaHash,papel) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE id=id',
    ['Visitante fictício', demoEmail, hash, role])
  const [[user]] = await db.execute<RowDataPacket[]>('SELECT id,papel,ativo FROM TblUsuario WHERE email=? FOR UPDATE', [demoEmail])
  if (!user?.ativo || user.papel !== role) throw seedFailure('SEED_IDENTIDADE_DEMO_INVALIDA')
  return Number(user.id)
}

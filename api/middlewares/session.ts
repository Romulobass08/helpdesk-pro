import jwt from 'jsonwebtoken'
import { z } from 'zod'
import type { Store } from '../database/store.js'

export const issuer = 'portfolio-helpdesk'
export const audience = 'helpdesk-api'
const claimsInput = z.object({ sub: z.string(), sid: z.uuid(), exp: z.number() })

export async function readSession(store: Store, secret: string, token: unknown) {
  if (typeof token !== 'string' || token.length > 2048) return
  let claims: z.infer<typeof claimsInput>
  try {
    claims = claimsInput.parse(jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience }))
  } catch { return }
  const user = await store.sessionUser(claims.sid)
  if (user && String(user.id) === claims.sub) return { user, sid: claims.sid, expires: claims.exp * 1000 }
}

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

test('API local com MySQL autentica, renova, revoga e distingue os papéis do seed', async () => {
  const base = 'http://localhost:3002/api'
  const origin = 'http://localhost:5175'
  const lines = (await readFile('ACESSOS-TESTE.txt', 'utf8')).trimEnd().split(/\r?\n/)
  assert.equal(lines.length, 4, 'Execute o seed local antes da integração.')
  const health = await fetch(`${base}/health`, { redirect: 'error', signal: AbortSignal.timeout(5000) })
  assert.equal(health.status, 200, 'A API local e o banco devem estar saudáveis.')

  const expected = ['pessoa', 'gestor', 'agente', 'outra']
  const roles = ['cliente','admin','atendente','cliente']
  for (const [index, line] of lines.entries()) {
    const [email, senha, papel] = line.split('\t')
    const admin = index === 1
    assert.ok(email === expected[index] + '@helpdesk.example.test'
      && /^[a-f0-9]{48}$/.test(senha ?? '') && papel === roles[index], 'Acesso fictício inválido.')
    const login = await fetch(`${base}/auth/login`, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }), redirect: 'error', signal: AbortSignal.timeout(5000),
    })
    assert.equal(login.status, 200)
    const cookie = login.headers.get('set-cookie')?.split(';', 1)[0]
    assert.ok(cookie, 'Login deve emitir um cookie de sessão.')
    const refresh = await fetch(`${base}/auth/refresh`, {
      method: 'POST', headers: { Origin: origin, Cookie: cookie }, redirect: 'error', signal: AbortSignal.timeout(5000),
    })
    assert.equal(refresh.status, 200)
    const refreshedCookie = refresh.headers.get('set-cookie')?.split(';', 1)[0]
    assert.ok(refreshedCookie && refreshedCookie !== cookie, 'Renovação deve trocar o cookie.')
    const { resultado: [{ accessToken }] } = await refresh.json()
    const headers = { Authorization: `Bearer ${accessToken}` }
    const role = await fetch(`${base}/admin`, { headers, redirect: 'error', signal: AbortSignal.timeout(5000) })
    assert.equal(role.status, admin ? 200 : 403)
    const logout = await fetch(`${base}/auth/logout`, {
      method: 'POST', headers: { Origin: origin, Cookie: refreshedCookie }, redirect: 'error', signal: AbortSignal.timeout(5000),
    })
    assert.equal(logout.status, 200)
    const profile = await fetch(`${base}/me`, { headers, redirect: 'error', signal: AbortSignal.timeout(5000) })
    assert.equal(profile.status, 401)
  }
})

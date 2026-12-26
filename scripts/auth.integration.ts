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
    const metrics = await fetch(`${base}/dashboard/indicadores`, { headers })
    assert.equal(metrics.status, 200)
    const { resultado: [summary] } = await metrics.json()
    assert.ok(Array.isArray(summary.distribution) && Array.isArray(summary.days) && Array.isArray(summary.team))
    const list = await fetch(`${base}/chamados`, { headers })
    assert.equal(list.status, 200)
    const { resultado: [available] } = await list.json()
    const sample = available.items[0] as { id: number; titulo: string; prioridade: string } | undefined
    if (sample) {
      const query = new URLSearchParams({ busca: sample.titulo, prioridade: sample.prioridade })
      const filtered = await fetch(`${base}/chamados?${query}`, { headers })
      assert.equal(filtered.status, 200)
      const { resultado: [page] } = await filtered.json()
      assert.ok(page.items.some((item: { id: number; naoLidas: number }) =>
        item.id === sample.id && Number.isInteger(item.naoLidas)))
    }
    const logout = await fetch(`${base}/auth/logout`, {
      method: 'POST', headers: { Origin: origin, Cookie: refreshedCookie }, redirect: 'error', signal: AbortSignal.timeout(5000),
    })
    assert.equal(logout.status, 200)
    const profile = await fetch(`${base}/me`, { headers, redirect: 'error', signal: AbortSignal.timeout(5000) })
    assert.equal(profile.status, 401)
  }
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { localShowcase } from './demo-showcase.js'

test('a caixa de atendimento fictícia pagina 80 chamados e 250 mensagens', () => {
  const pages = [81, 61, 41, 21].map(cursor => localShowcase.list(undefined, cursor))
  const tickets = pages.flatMap(page => page.items)
  assert.equal(new Set(tickets.map(ticket => ticket.id)).size, 80)
  assert.equal(new Set(tickets.map(ticket => ticket.cliente)).size, 15)
  assert.equal(new Set(tickets.flatMap(ticket => ticket.atendente ? [ticket.atendente] : [])).size, 6)
  assert.equal(tickets.flatMap(ticket => localShowcase.history(ticket.id) ?? []).length, 250)
  assert.equal(localShowcase.overview().reduce((total, item) => total + item.total, 0), 80)
  assert.equal(localShowcase.detail(81), undefined)
})

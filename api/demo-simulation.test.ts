import assert from 'node:assert/strict'
import test from 'node:test'
import { agents, initialQueue, operation, receive, updateConversation } from '../web/src/pages/demo-data.js'

test('cenário tem 80 chamados, 15 clientes, seis atendentes e 250 mensagens', () => {
  const queue = initialQueue()
  assert.equal(queue.length, 80)
  assert.equal(new Set(queue.map(item => item.ticket.cliente)).size, 15)
  assert.equal(new Set(queue.flatMap(item => item.ticket.atendente ? [item.ticket.atendente] : [])).size, 6)
  assert.equal(queue.reduce((total, item) => total + item.messages.length, 0), 250)
  assert.equal(operation(queue.map(item => item.ticket)).states.resolvido, 20)
})

test('chamado recebido pode ser atribuído, respondido pelos dois lados e resolvido', () => {
  const initial = initialQueue()
  const queue = receive(initial, '2026-12-26T12:00:00.000Z')
  assert.equal(queue.length, 81)
  const waiting = queue[0]
  assert.equal(updateConversation(waiting, { type: 'message', text: 'teste', fromClient: false }), waiting)
  const assigned = updateConversation(waiting, { type: 'assign', agent: agents[0] })
  const answered = updateConversation(assigned, { type: 'message', text: 'Enviei o arquivo.', fromClient: false })
  const confirmed = updateConversation(answered, { type: 'message', text: 'Recebi, obrigado.', fromClient: true })
  const solved = updateConversation(confirmed, { type: 'status', status: 'resolvido' }, '2026-12-26T12:10:00.000Z')
  assert.equal(solved.messages.length, 3)
  assert.equal(solved.messages.at(-1)?.autor, solved.ticket.cliente)
  assert.equal(solved.ticket.status, 'resolvido')
  assert.equal(operation([solved.ticket]).averageMinutes, 10)
  assert.equal(operation([solved.ticket, ...initial.map(item => item.ticket)]).states.resolvido, 21)
  assert.deepEqual(initialQueue(), initial)
})

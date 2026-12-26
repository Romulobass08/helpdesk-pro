import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Pool } from 'mysql2/promise'
import { ticketStore } from './database/tickets.js'
import type { User } from './database/store.js'

const client: User = { id: 17, nome: 'Pessoa fictícia', email: 'pessoa@example.test', papel: 'cliente' }

function queries(results: unknown[]) {
  const calls: { sql: string; values: unknown[] }[] = []
  const execute = async (sql: string, values: unknown[]) => {
    calls.push({ sql, values })
    return [results.shift()]
  }
  const pool = { execute, async getConnection() {
    return { execute, async beginTransaction() {}, async commit() {}, async rollback() {}, release() {} }
  } } as unknown as Pool
  return { store: ticketStore(pool), calls }
}

test('fila e detalhe restringem cliente ao proprietário e paginam com parâmetros consistentes', async () => {
  const rows = Array.from({ length: 21 }, (_, index) => ({ id: 30 - index }))
  const { store, calls } = queries([rows, []])
  const page = await store.list(client,'aberto',31)
  assert.equal(page.items.length,20)
  assert.equal(page.next,11)
  assert.equal(await store.ticket(client,50),undefined)
  assert.match(calls[0].sql,/c\.clienteId=\?.*c\.status=\?\).*c\.id<\?/)
  assert.deepEqual(calls[0].values,['cliente',17,'aberto','aberto',31])
  assert.deepEqual(calls[1].values,[50,'cliente',17])
})

test('atendente assume chamado sem responsável com atualização atômica', async () => {
  const { store, calls } = queries([{ affectedRows: 1 },{ affectedRows: 0 }])
  const agent: User = { ...client, id: 22, papel: 'atendente' }
  assert.equal(await store.update(agent,8,'em_atendimento','alta'),true)
  assert.equal(await store.update(agent,8,'em_atendimento','alta'),false)
  assert.match(calls[0].sql,/COALESCE\(atendenteId,\?\)/)
  assert.match(calls[0].sql,/atendenteId IS NULL OR atendenteId=\?/)
  assert.deepEqual(calls[0].values,['em_atendimento','alta','em_atendimento',22,8,'atendente','atendente',22])
})

test('mensagem reaproveita a chave de reenvio e leitura avança sem regredir', async () => {
  const { store, calls } = queries([[{ ultimaMensagem: 9 }],[{ id: 9,ordem: 9,texto:'Oi' }],{},[{ usuarioId: 17,ordem: 9 }]])
  const result = await store.send(8,client,'referência','Oi')
  assert.equal(result?.message.id,9)
  assert.equal(result?.created,false)
  assert.match(calls[0].sql,/FOR UPDATE/)
  assert.deepEqual(calls[1].values,[8,17,'referência'])
  assert.equal((await store.read(8,client,9))?.ordem,9)
  assert.match(calls[2].sql,/GREATEST/)
  assert.deepEqual(calls[2].values,[17,8,9])

  const first = queries([[{ ultimaMensagem: 9 }],[],{}, {}, [{ id: 20,ordem: 10,texto:'Nova' }]])
  assert.deepEqual(await first.store.send(8,client,'outra referência','Nova'), {
    message: { id: 20,ordem: 10,texto:'Nova' }, created: true,
  })
  assert.deepEqual(first.calls[2].values,[8,17,10,'outra referência','Nova'])
  assert.deepEqual(first.calls[3].values,[10,8])
})

test('busca combina filtros parametrizados e calcula não lidas para os chamados retornados', async () => {
  const { store, calls } = queries([[{ id: 8 }], [{ chamadoId: 8, total: '2' }]])
  const page = await store.list(client, 'aberto', 30, {
    busca: 'acesso', prioridade: 'alta', categoria: 'Acesso', responsavel: 'sem',
  }, true)
  assert.equal(page.items[0].naoLidas, 2)
  assert.match(calls[0].sql, /LOCATE\(\?,c\.titulo\)>0 OR LOCATE\(\?,u\.nome\)>0/)
  assert.match(calls[0].sql, /c\.atendenteId IS NULL/)
  assert.deepEqual(calls[0].values, ['cliente', 17, 'aberto', 'aberto', 30, 'acesso', 'acesso', 'alta', 'Acesso'])
  assert.match(calls[1].sql, /m\.ordem>COALESCE\(l\.ordem,0\)/)
  assert.deepEqual(calls[1].values, [17, 8, 'cliente', 17, 17])
})

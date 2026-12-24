import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { parseEnv } from 'node:util'
import bcrypt from 'bcrypt'
import { createConnection, type ResultSetHeader } from 'mysql2/promise'
import { io, type Socket } from 'socket.io-client'
import { databaseEnv, databaseOptions } from '../api/database/db-config.js'

const base = 'http://localhost:3002'
const origin = 'http://localhost:5175'

function event(socket: Socket, name: string, accept: (value: any) => boolean = () => true, timeout = 5000): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.off(name, listener); reject(new Error('Evento ausente: ' + name)) }, timeout)
    function listener(value: unknown) {
      if (!accept(value)) return
      clearTimeout(timer)
      socket.off(name, listener)
      resolve(value)
    }
    socket.on(name, listener)
  })
}

test('chat no MySQL valida a sala, persiste, evita duplicatas e recupera mensagens após reconexão', { timeout: 40_000 }, async t => {
  const env = parseEnv(await readFile('.env', 'utf8'))
  const db = databaseEnv.safeParse(env)
  assert.ok(env.NODE_ENV === 'development' && env.DB_PROFILE === 'local' && db.success
    && db.data.DB_HOST === 'localhost' && db.data.DB_PORT === 3310
    && db.data.DB_NAME === 'helpdesk_dev' && db.data.DB_USER === 'helpdesk',
  'O teste exige o MySQL local do Compose do HelpDesk Pro.')
  const connection = await createConnection({ ...databaseOptions(db.data), connectTimeout: 5000 })
  const runId = randomUUID()
  const userIds: number[] = []
  let categoryId: number | undefined
  t.after(async () => {
    try {
      await connection.beginTransaction()
      if (userIds.length) {
        const ownerId = userIds[0]
        await connection.execute('DELETE r FROM TblLeitura r JOIN TblChamado c ON c.id=r.chamadoId WHERE c.clienteId=?', [ownerId])
        await connection.execute('DELETE m FROM TblMensagem m JOIN TblChamado c ON c.id=m.chamadoId WHERE c.clienteId=?', [ownerId])
        await connection.execute('DELETE FROM TblChamado WHERE clienteId=?', [ownerId])
        for (const id of userIds) await connection.execute('DELETE FROM TblUsuario WHERE id=?', [id])
      }
      if (categoryId !== undefined) await connection.execute('DELETE FROM TblCategoria WHERE id=?', [categoryId])
      await connection.commit()
    } catch (error) {
      await connection.rollback()
      throw error
    } finally { await connection.end() }
  })

  async function createUser(label: string, papel: 'cliente' | 'atendente') {
    const email = `${label}-${runId}@integration.example.test`
    const senha = randomBytes(24).toString('hex')
    const [result] = await connection.execute<ResultSetHeader>(
      'INSERT INTO TblUsuario (nome,email,senhaHash,papel) VALUES (?,?,?,?)',
      ['Pessoa fictícia de integração', email, await bcrypt.hash(senha, 4), papel],
    )
    userIds.push(result.insertId)
    return { email, senha }
  }
  const ownerAccount = await createUser('cliente', 'cliente')
  const agentAccount = await createUser('atendente', 'atendente')
  const outsiderAccount = await createUser('outro', 'cliente')
  const [category] = await connection.execute<ResultSetHeader>('INSERT INTO TblCategoria (nome) VALUES (?)', ['Integração ' + runId])
  categoryId = category.insertId

  async function login(credentials: { email: string; senha: string }) {
    const response = await fetch(base + '/api/auth/login', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
      redirect: 'error', signal: AbortSignal.timeout(5000), body: JSON.stringify(credentials),
    })
    assert.equal(response.status, 200)
    const cookie = response.headers.get('set-cookie')?.split(';', 1)[0]
    assert.ok(cookie)
    const token: string = (await response.json()).resultado[0].accessToken
    return { token, cookie }
  }
  async function get(token: string, path: string) {
    return fetch(base + '/api' + path, { headers: { Authorization: 'Bearer ' + token }, redirect: 'error', signal: AbortSignal.timeout(5000) })
  }
  const [ownerSession, agentSession, outsiderSession] = await Promise.all([login(ownerAccount),login(agentAccount),login(outsiderAccount)])
  const { token: owner } = ownerSession
  const { token: agent } = agentSession
  const { token: outsider } = outsiderSession
  const categories = await get(owner,'/categorias')
  assert.equal(categories.status,200)
  assert.ok((await categories.json()).resultado.some((item: { id: number }) => item.id === categoryId))
  async function update(token: string, path: string, method: string, input: object) {
    return fetch(base + '/api' + path, { method, headers: {
      Authorization: 'Bearer ' + token, Origin: origin, 'Content-Type': 'application/json',
    }, body: JSON.stringify(input), redirect: 'error', signal: AbortSignal.timeout(5000) })
  }
  const created = await update(owner,'/chamados','POST',{
    titulo:'Chamado fictício de integração ' + runId, descricao:'Criado por teste local do atendimento.', categoriaId:categoryId, prioridade:'normal',
  })
  assert.equal(created.status,201)
  const id: number = (await created.json()).resultado[0].id
  assert.ok(Number.isSafeInteger(id) && id > 0, 'A API deve retornar o ID do chamado criado.')
  const ticketUrl = '/chamados/' + id
  const response = await get(owner,'/chamados')
  assert.equal(response.status,200)
  assert.deepEqual((await response.json()).resultado[0].items.map((row: { id: number }) => row.id), [id])
  assert.equal((await get(outsider,ticketUrl)).status,404)
  assert.equal((await get(outsider,ticketUrl + '/mensagens')).status,404)
  const claim = { status:'em_atendimento', prioridade:'alta' }
  assert.equal((await update(owner,ticketUrl,'PATCH',claim)).status,403)
  assert.equal((await update(agent,ticketUrl,'PATCH',claim)).status,200)
  const detail = await get(owner,ticketUrl)
  assert.equal(detail.status,200)
  const updated = (await detail.json()).resultado[0]
  assert.equal(updated.atendenteId,userIds[1])
  assert.equal(updated.status,'em_atendimento')
  assert.equal(updated.prioridade,'alta')
  const sockets: Socket[] = []
  function open(token: string, caller = origin, reconnect = false) {
    const socket = io(base,{ autoConnect:false, transports:['websocket'], reconnection:reconnect,
      reconnectionDelay:5000, reconnectionDelayMax:5000, randomizationFactor:0,
      auth:{ token, chamadoId:id }, extraHeaders:{ Origin:caller } })
    sockets.push(socket)
    return socket
  }
  try {
    for (const invalid of [open(outsider),open(owner,'http://localhost:9999'),open('inválido')]) {
      const refused = event(invalid,'connect_error')
      invalid.connect()
      await refused
      assert.equal(invalid.connected,false)
    }
    const client = open(owner)
    const staff = open(agent,origin,true)
    let ready = event(client,'connect')
    client.connect()
    await ready
    const presence = event(client,'presenca', value => value.length === 2)
    ready = event(staff,'connect')
    staff.connect()
    const [, online] = await Promise.all([ready,presence])
    assert.deepEqual(new Set(online), new Set(userIds.slice(0,2)))
    const typing = event(client,'digitando')
    assert.equal((await staff.timeout(4000).emitWithAck('digitando',true)).status,true)
    assert.equal((await typing).id,userIds[1])
    const notification = event(staff,'mensagem:nova')
    const input = { referencia:randomUUID(), texto:'Mensagem fictícia de integração' }
    const first = await client.timeout(4000).emitWithAck('mensagem:enviar',input)
    assert.equal(first.status,true)
    assert.equal((await notification).id,first.resultado.id)
    const repeated = await client.timeout(4000).emitWithAck('mensagem:enviar',input)
    assert.equal(repeated.status,true)
    assert.equal(repeated.resultado.id,first.resultado.id)
    const read = event(client,'mensagem:lida')
    assert.equal((await staff.timeout(4000).emitWithAck('mensagem:ler',first.resultado.ordem)).status,true)
    assert.equal((await read).ordem,first.resultado.ordem)
    const dropped = event(staff,'disconnect')
    staff.io.engine.close()
    await dropped
    ready = event(staff,'connect',undefined,8000)
    const missed = await client.timeout(4000).emitWithAck('mensagem:enviar',{ referencia:randomUUID(), texto:'Mensagem durante a desconexão' })
    assert.equal(missed.status,true)
    assert.equal(staff.connected,false)
    await ready
    const history = await get(agent,ticketUrl + '/mensagens')
    assert.equal(history.status,200)
    const [page] = (await history.json()).resultado
    assert.deepEqual(page.items.map((item: { id: number }) => item.id), [first.resultado.id,missed.resultado.id])
    assert.deepEqual(page.items.map((item: { texto: string }) => item.texto), [input.texto,'Mensagem durante a desconexão'])
    assert.deepEqual(page.receipts, [{ usuarioId:userIds[1], ordem:first.resultado.ordem }])

    const logout = await fetch(base + '/api/auth/logout', {
      method:'POST', headers:{ Origin:origin, Cookie:ownerSession.cookie },
      redirect:'error', signal:AbortSignal.timeout(5000),
    })
    assert.equal(logout.status,200)
    const revoked = await client.timeout(4000).emitWithAck('mensagem:enviar',{
      referencia:randomUUID(), texto:'Uma sessão revogada não pode gravar mensagens.',
    })
    assert.equal(revoked.status,false)
    const finalHistory = await get(agent,ticketUrl + '/mensagens')
    assert.equal(finalHistory.status,200)
    assert.deepEqual((await finalHistory.json()).resultado[0].items.map((item: { id: number }) => item.id),
      [first.resultado.id,missed.resultado.id])
  } finally { sockets.forEach(socket => socket.disconnect()) }
})

import { demoEmail } from '../demo-account.js'
import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { z } from 'zod'
import { identifier } from '../controllers/tickets.js'
import type { Store, User } from '../database/store.js'
import type { Tickets } from '../database/tickets.js'
import { readSession } from '../middlewares/session.js'

const messageInput = z.strictObject({ referencia: z.uuid(), texto: z.string().trim().min(1).max(1500) })
type Reply = (result: { status: boolean; mensagem?: string; resultado?: unknown }) => void

export function startChat(server: HttpServer, auth: Store, tickets: Tickets, secret: string, origins: string[]) {
  const io = new Server(server, {
    transports: ['websocket'], maxHttpBufferSize: 8192, serveClient: false,
    allowRequest: (req, done) => done(null, origins.includes(req.headers.origin ?? '')),
  })

  io.use(async (socket, next) => {
    try {
      const id = identifier.safeParse(socket.handshake.auth.chamadoId)
      const session = await readSession(auth, secret, socket.handshake.auth.token)
      if (!id.success || !session || session.user.email === demoEmail || !(await tickets.ticket(session.user, id.data))) {
        next(new Error('Conversa indisponível.'))
        return
      }
      socket.data = { ...session, chamadoId: id.data }
      next()
    } catch { next(new Error('Conversa indisponível.')) }
  })

  io.on('connection', socket => {
    const id: number = socket.data.chamadoId
    const room = `chamado:${id}`
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.expires - Date.now()))
    let windowStart = Date.now()
    let packets = 0

    async function allowed(peer: typeof socket) {
      if (Date.now() >= peer.data.expires) return
      const user = await auth.sessionUser(peer.data.sid)
      if (user && user.email !== demoEmail && user.id === peer.data.user.id && await tickets.ticket(user, id)) return user
    }

    async function publish(event: string, data?: unknown) {
      const peers = [...(io.sockets.adapter.rooms.get(room) ?? [])]
        .map(socketId => io.sockets.sockets.get(socketId)).filter(peer => peer !== undefined)
      const authorized = await Promise.all(peers.map(async peer => ({ peer, user: await allowed(peer) })))
      const active = authorized.filter(({ peer, user }) => peer.connected && user !== undefined)
      const payload = event === 'presenca' ? [...new Set(active.map(({ user }) => user!.id))] : data
      for (const { peer } of active) peer.emit(event, payload)
    }

    function presence() { void publish('presenca').catch(() => {}) }
    void Promise.resolve(socket.join(room)).then(presence).catch(() => socket.disconnect(true))
    socket.on('disconnect', () => { clearTimeout(expiry); presence() })

    function onEvent(event: string, handle: (payload: unknown, user: User) => Promise<unknown>) {
      socket.on(event, async (payload: unknown, ack: unknown) => {
        if (typeof ack !== 'function') return
        const reply = ack as Reply
        if (Date.now() - windowStart >= 60_000) { windowStart = Date.now(); packets = 0 }
        if (++packets > 120) { reply({ status: false, mensagem: 'Muitas solicitações. Aguarde.' }); return }
        try {
          const user = await allowed(socket)
          if (!user) { reply({ status: false, mensagem: 'Sessão ou conversa indisponível.' }); socket.disconnect(true); return }
          const result = await handle(payload, user)
          reply({ status: true, resultado: result })
        } catch { reply({ status: false, mensagem: 'A operação da conversa não pôde ser concluída.' }) }
      })
    }

    onEvent('mensagem:enviar', async (payload, user) => {
      const input = messageInput.parse(payload)
      const result = await tickets.send(id, user, input.referencia, input.texto)
      if (!result) throw new Error('Referência conflitante.')
      if (result.created) void publish('mensagem:nova', result.message).catch(() => {})
      return result.message
    })
    onEvent('mensagem:ler', async (payload, user) => {
      const receipt = await tickets.read(id, user, identifier.parse(payload))
      if (!receipt) throw new Error('Mensagem inválida.')
      await publish('mensagem:lida', receipt)
      return receipt
    })
    onEvent('digitando', async (payload, user) => {
      if (z.boolean().parse(payload)) await publish('digitando', { id: user.id, nome: user.nome })
    })
  })
  return io
}

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { io, type Socket } from 'socket.io-client'
import { request, type History, type Message, type Receipt } from '../services/tickets.js'
import { Button, ErrorMessage } from './components.js'
import { ChatBox, Messages } from './Chat.styles.js'

type Ack = { status: boolean; mensagem?: string; resultado?: unknown }
const socketOrigin = import.meta.env.MODE === 'vercel' ? import.meta.env.VITE_SOCKET_ORIGIN : 'http://localhost:3002'

function mergeMessages(current: Message[], received: Message[]) {
  const byId = new Map([...current, ...received].map(message => [message.id, message]))
  return [...byId.values()].sort((first, second) => first.ordem - second.ordem)
}

export function Chat({ id, token, userId }: { id: number; token: string; userId: number }) {
  const [items, setItems] = useState<Message[]>([])
  const [receipts, setReceipts] = useState<Record<number,number>>({})
  const [next, setNext] = useState<number | null>(null)
  const [online, setOnline] = useState<number[]>([])
  const [typing, setTyping] = useState('')
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [historySynced, setHistorySynced] = useState(false)
  const [lastVisible, setLastVisible] = useState(false)
  const [tabVisible, setTabVisible] = useState(document.visibilityState === 'visible')
  const socketRef = useRef<Socket | null>(null)
  const pending = useRef<{ texto: string; referencia: string } | null>(null)
  const lastTyping = useRef(0)
  const lastRead = useRef(0)
  const scroll = useRef<HTMLDivElement>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const latest = items.at(-1)?.ordem ?? 0

  function updateReceipt(receipt: Receipt) {
    setReceipts(current => ({ ...current, [receipt.usuarioId]: Math.max(receipt.ordem, current[receipt.usuarioId] ?? 0) }))
  }

  useEffect(() => {
    if (!scroll.current || !bottom.current) return
    const observer = new IntersectionObserver(([entry]) => setLastVisible(entry.isIntersecting), { root: scroll.current })
    observer.observe(bottom.current)
    const visibility = () => setTabVisible(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', visibility)
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', visibility) }
  }, [])

  useEffect(() => {
    if (!socketOrigin) { setError('Origem do chat não configurada.'); return }
    const socket = io(socketOrigin, { autoConnect: false, transports: ['websocket'], auth: { token, chamadoId: id } })
    socketRef.current = socket
    let historyRequest: AbortController | undefined
    let typingTimer: ReturnType<typeof setTimeout> | undefined

    async function syncHistory() {
      historyRequest?.abort()
      const controller = new AbortController()
      historyRequest = controller
      setHistorySynced(false)
      try {
        const [history] = await request<History>(token, 'GET', '/chamados/' + id + '/mensagens', undefined, controller.signal)
        if (controller.signal.aborted) return
        // Reabre a janela recente. Mensagens mais antigas continuam disponíveis no histórico.
        setItems(current => mergeMessages(current.filter(message => message.ordem > (history.items.at(-1)?.ordem ?? 0)), history.items))
        history.receipts.forEach(updateReceipt)
        setNext(history.next)
        setHistorySynced(true)
      } catch (failure) {
        if (!controller.signal.aborted) setError('Histórico indisponível. Use Reconectar para tentar novamente.')
      }
    }
    socket.on('connect', () => {
      setConnected(true); setError(''); lastRead.current = 0
      void syncHistory()
    })
    socket.on('disconnect', () => {
      setConnected(false); setHistorySynced(false); setOnline([]); setTyping('')
    })
    socket.on('connect_error', () => setError('Não foi possível conectar à conversa.'))
    socket.on('mensagem:nova', (message: Message) => setItems(current => mergeMessages(current,[message])))
    socket.on('mensagem:lida', updateReceipt)
    socket.on('presenca', setOnline)
    socket.on('digitando', (person: { id: number; nome: string }) => {
      if (person.id === userId) return
      clearTimeout(typingTimer)
      setTyping(person.nome)
      typingTimer = setTimeout(() => setTyping(''), 2800)
    })
    void syncHistory()
    socket.connect()
    return () => {
      historyRequest?.abort()
      clearTimeout(typingTimer)
      socket.removeAllListeners()
      socket.disconnect()
      socketRef.current = null
    }
  }, [id, token, userId])

  useEffect(() => {
    if (follow.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight
  }, [latest])

  useEffect(() => {
    const socket = socketRef.current
    if (!socket?.connected || !historySynced || !lastVisible || !tabVisible || latest <= lastRead.current) return
    lastRead.current = latest
    void socket.timeout(5000).emitWithAck('mensagem:ler', latest).then((answer: Ack) => {
      if (answer.status) return
      if (lastRead.current === latest) lastRead.current = 0
    }).catch(() => { if (lastRead.current === latest) lastRead.current = 0 })
  }, [connected, historySynced, lastVisible, tabVisible, latest])

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const socket = socketRef.current
    const texto = draft.trim()
    if (!socket?.connected || !texto || sending) return
    const message = pending.current?.texto === texto ? pending.current : { texto, referencia: crypto.randomUUID() }
    pending.current = message
    setSending(true)
    setError('')
    try {
      const answer: Ack = await socket.timeout(6000).emitWithAck('mensagem:enviar', message)
      if (!answer.status) { setError(answer.mensagem ?? 'Envio recusado.'); return }
      follow.current = true
      setItems(current => mergeMessages(current,[answer.resultado as Message]))
      setDraft(current => current.trim() === texto ? '' : current)
      pending.current = null
    } catch { setError('Envio sem confirmação. Tente novamente para reenviar a mesma mensagem.') }
    finally { setSending(false) }
  }

  async function older() {
    if (!next || loadingOlder) return
    setLoadingOlder(true)
    setError('')
    try {
      const [history] = await request<History>(token, 'GET', '/chamados/' + id + '/mensagens?antes=' + next)
      setItems(current => mergeMessages(current,history.items))
      setNext(history.next)
    } catch { setError('Não foi possível carregar mensagens anteriores.') }
    finally { setLoadingOlder(false) }
  }

  return <ChatBox>
    <header><h2>Conversa</h2><small role="status">{connected ? (online.some(person => person !== userId) ? 'Socket.IO conectado · participante online' : 'Socket.IO conectado · aguardando participante') : 'Chat desconectado'}</small></header>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {(!connected || !historySynced) && <Button type="button" onClick={() => socketRef.current?.disconnect().connect()}>Reconectar</Button>}
    <Messages ref={scroll} onScroll={event => {
      const el = event.currentTarget
      follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
    }}>
      {next && <Button type="button" disabled={loadingOlder} onClick={() => void older()}>Mensagens anteriores</Button>}
      {historySynced && items.length === 0 && <p>Inicie a conversa enviando uma mensagem.</p>}
      <ul aria-label="Histórico da conversa">{items.map(message => <li key={message.id} data-own={message.autorId === userId}>
        <small className="message-meta"><span className="avatar" aria-hidden="true">{message.autor.slice(0, 2).toUpperCase()}</span>{message.autor} · {new Date(message.criadoEm).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</small>
        <p>{message.texto}</p>
        {message.autorId === userId && <small>{Object.entries(receipts).some(([reader,last]) => Number(reader) !== userId && last >= message.ordem) ? 'Lida' : 'Enviada'}</small>}
      </li>)}</ul>
      <div ref={bottom} aria-hidden="true" style={{ height: 1 }} />
    </Messages>
    <small role="status">{typing ? typing + ' está digitando…' : ''}</small>
    <form onSubmit={send}>
      <label>Mensagem<textarea value={draft} onChange={event => {
        setDraft(event.target.value)
        if (socketRef.current?.connected && event.target.value.trim() && Date.now() - lastTyping.current >= 1800) {
          lastTyping.current = Date.now()
          socketRef.current.emit('digitando',true,() => {})
        }
      }} rows={2} required maxLength={1500} /></label>
      <Button disabled={!connected || sending || !draft.trim()}>Enviar</Button>
    </form>
  </ChatBox>
}

import { useEffect, useState } from 'react'
import { ChatBox, Messages } from './Chat.styles.js'
import { ErrorMessage } from './components.js'
import { request } from '../services/tickets.js'

type Conversation = { items: { id: number; autor: string; texto: string; criadoEm: string; autorId: number }[] }

export function DemoConversation({ id, token }: { id: number; token: string }) {
  const [history, setHistory] = useState<Conversation>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    request<Conversation>(token, 'GET', '/chamados/' + id + '/mensagens', undefined, controller.signal)
      .then(([result]) => { if (!controller.signal.aborted) setHistory(result) })
      .catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [id, token])
  return <ChatBox>
    <header><h2>Conversa de atendimento</h2><small>Somente leitura</small></header>
    {error && <ErrorMessage>Não foi possível carregar a conversa.</ErrorMessage>}
    {!error && !history && <p role="status">Carregando conversa…</p>}
    {history && <Messages>
      {history.items.length === 0 && <p>Não há mensagens de demonstração neste chamado.</p>}
      <ul aria-label="Conversa fictícia">{history.items.map(message => <li key={message.id} data-own={message.autorId >= 101}>
        <small className="message-meta"><span aria-hidden="true" className="avatar">{message.autor.slice(0, 2).toUpperCase()}</span>
          {message.autor} · <time dateTime={message.criadoEm}>{new Date(message.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time></small>
        <p>{message.texto}</p>
      </li>)}</ul>
    </Messages>}
  </ChatBox>
}

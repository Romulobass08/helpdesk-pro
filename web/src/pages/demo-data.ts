import { showcaseAgents, showcaseTickets } from './support-fixture.js'
import type { Message, Priority, Status, Ticket } from '../services/tickets.js'

export type Conversation = {
  ticket: Ticket & { resolvidoEm?: string | null }
  messages: Message[]
}
export const agents = showcaseAgents
export function initialQueue(): Conversation[] {
  return showcaseTickets.map(({ ticket, messages }) => ({ ticket: { ...ticket }, messages: [...messages] }))
}

export function receive(queue: Conversation[], date = new Date().toISOString()): Conversation[] {
  const id = Math.max(0, ...queue.map(item => item.ticket.id)) + 1
  const descricao = 'O comprovante de pagamento aparece na lista, mas o arquivo não abre.'
  return [{
    ticket: { id, titulo: 'Falha ao baixar comprovante', descricao, categoria: 'Falha técnica',
      cliente: 'Rede Farol 1', atendente: null, prioridade: 'alta', status: 'aberto', criadoEm: date },
    messages: [{ id: id * 100, ordem: 1, autorId: 4, autor: 'Rede Farol 1', texto: descricao, criadoEm: date }],
  }, ...queue]
}

type Action =
  | { type: 'assign'; agent: string }
  | { type: 'message'; text: string; fromClient: boolean }
  | { type: 'status'; status: Status }

export function updateConversation(item: Conversation, action: Action, date = new Date().toISOString()): Conversation {
  const { ticket, messages } = item
  if (action.type === 'assign') {
    if (!agents.includes(action.agent) || ticket.status === 'resolvido') return item
    return { ...item, ticket: { ...ticket, atendente: action.agent, etapaDemo: null, status: 'em_atendimento' } }
  }
  if (!ticket.atendente || ticket.status === 'resolvido') return item
  if (action.type === 'status') {
    if (action.status === 'aberto') return item
    return { ...item, ticket: { ...ticket, status: action.status, etapaDemo: null,
      resolvidoEm: action.status === 'resolvido' ? date : null } }
  }
  const texto = action.text.trim()
  if (!texto || texto.length > 1500) return item
  const ordem = (messages.at(-1)?.ordem ?? 0) + 1
  return { ...item, messages: [...messages, {
    id: (messages.at(-1)?.id ?? ticket.id * 100) + 1, ordem, texto, criadoEm: date,
    autorId: action.fromClient ? 1 : 101 + agents.indexOf(ticket.atendente),
    autor: action.fromClient ? ticket.cliente : ticket.atendente,
  }] }
}

export function operation(tickets: Conversation['ticket'][]) {
  const states = { aberto: 0, em_atendimento: 0, resolvido: 0 }
  const categories: Record<string, number> = {}
  const priorities: Record<Priority, number> = { baixa: 0, normal: 0, alta: 0, urgente: 0 }
  const team = new Map<string, number>()
  const days = new Map<string, { abertos: number; resolvidos: number }>()
  let elapsed = 0
  let measured = 0
  function event(date: string, key: 'abertos' | 'resolvidos') {
    const day = date.slice(0, 10)
    const point = days.get(day) ?? { abertos: 0, resolvidos: 0 }
    point[key]++
    days.set(day, point)
  }
  for (const ticket of tickets) {
    states[ticket.status]++
    priorities[ticket.prioridade]++
    categories[ticket.categoria] = (categories[ticket.categoria] ?? 0) + 1
    if (ticket.atendente) team.set(ticket.atendente, (team.get(ticket.atendente) ?? 0) + 1)
    event(ticket.criadoEm, 'abertos')
    if (ticket.resolvidoEm) {
      event(ticket.resolvidoEm, 'resolvidos')
      const duration = Date.parse(ticket.resolvidoEm) - Date.parse(ticket.criadoEm)
      if (Number.isFinite(duration) && duration >= 0) { elapsed += duration; measured++ }
    }
  }
  return { states, priorities, categories, team: [...team], days: [...days].sort(([a], [b]) => a.localeCompare(b)),
    averageMinutes: measured ? Math.round(elapsed / measured / 60_000) : null }
}

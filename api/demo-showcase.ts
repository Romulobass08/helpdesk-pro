import { showcaseTickets } from '../web/src/pages/support-fixture.js'
import { statuses, type Priority, type QueueFilters, type Status } from './database/tickets.js'

export const localShowcase = {
  overview: () => statuses.map(status => ({ status, total: showcaseTickets.filter(item => item.ticket.status === status).length })),
  metrics() {
    const distribution = new Map<string, { categoria: string; prioridade: Priority; total: number }>()
    const days = new Map<string, { dia: string; abertos: number; resolvidos: number }>()
    const team = new Map<string, number>()
    function dayFor(date: string) {
      const dia = date.slice(0, 10)
      if (!days.has(dia)) days.set(dia, { dia, abertos: 0, resolvidos: 0 })
      return days.get(dia)!
    }
    for (const { ticket } of showcaseTickets) {
      const { categoria, prioridade, atendente } = ticket
      const key = categoria + ':' + prioridade
      if (!distribution.has(key)) distribution.set(key, { categoria, prioridade, total: 0 })
      distribution.get(key)!.total++
      dayFor(ticket.criadoEm).abertos++
      if (ticket.resolvidoEm) dayFor(ticket.resolvidoEm).resolvidos++
      if (atendente) team.set(atendente, (team.get(atendente) ?? 0) + 1)
    }
    return { distribution: [...distribution.values()], days: [...days.values()].sort((a, b) => a.dia.localeCompare(b.dia)),
      team: [...team].map(([nome, total]) => ({ nome, total })) }
  },
  list(status: Status | undefined, before: number, filters: QueueFilters = {}) {
    const normalize = (value: string) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '')
    const rows = showcaseTickets.map(item => item.ticket).filter(ticket => ticket.id < before &&
      (!status || ticket.status === status) &&
      (!filters.busca || normalize(ticket.titulo + ' ' + ticket.cliente).includes(normalize(filters.busca))) &&
      (!filters.prioridade || ticket.prioridade === filters.prioridade) &&
      (!filters.categoria || ticket.categoria === filters.categoria) &&
      (!filters.responsavel || normalize(ticket.atendente ?? 'sem').includes(normalize(filters.responsavel))))
    return { items: rows.slice(0, 20), next: rows.length > 20 ? rows[19].id : null }
  },
  detail: (id: number) => showcaseTickets.find(item => item.ticket.id === id)?.ticket,
  history: (id: number) => showcaseTickets.find(item => item.ticket.id === id)?.messages,
}

export function localShowcaseEnabled(email: string, demoEmail: string) {
  return process.env.NODE_ENV === 'development' && process.env.DB_PROFILE === 'local' && email === demoEmail
}

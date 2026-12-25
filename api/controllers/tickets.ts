import { demoEmail } from '../demo-account.js'
import type { RequestHandler } from 'express'
import { z } from 'zod'
import { priorities, statuses, type Tickets } from '../database/tickets.js'
import type { User } from '../database/store.js'

export const identifier = z.number().int().positive().max(4_294_967_295)
const routeId = z.string().regex(/^[1-9]\d{0,9}$/).transform(Number).pipe(identifier)
const listInput = z.strictObject({ status: z.enum(statuses).optional(), antes: routeId.optional() })
const historyInput = z.strictObject({ antes: routeId.optional() })
const createInput = z.strictObject({
  titulo: z.string().trim().min(4).max(120), descricao: z.string().trim().min(8).max(2000),
  categoriaId: identifier, prioridade: z.enum(priorities),
})
const updateInput = z.strictObject({ status: z.enum(statuses), prioridade: z.enum(priorities) })

export function ticketControllers(store: Tickets) {
  const categories: RequestHandler = async (_req, res) => {
    res.json({ status: true, mensagem: 'Categorias encontradas.', resultado: res.locals.user.email === demoEmail ? [] : await store.categories() })
  }
  const overview: RequestHandler = async (_req, res) => {
    res.json({ status: true, mensagem: 'Indicadores calculados.', resultado: await store.overview(res.locals.user) })
  }
  const list: RequestHandler = async (req, res) => {
    const filter = listInput.parse(req.query)
    const page = await store.list(res.locals.user, filter.status, filter.antes ?? 4_294_967_296)
    if (res.locals.user.email === demoEmail) {
      page.items = page.items.map(ticket => ({ ...ticket, atendente: null, atendenteId: null }))
    }
    res.json({ status: true, mensagem: 'Chamados encontrados.', resultado: [page] })
  }
  const create: RequestHandler = async (req, res) => {
    const user: User = res.locals.user
    if (user.papel !== 'cliente') {
      res.status(403).json({ status: false, mensagem: 'Somente clientes podem abrir chamados.', resultado: [] })
      return
    }
    const id = await store.create(user, createInput.parse(req.body))
    if (!id) {
      res.status(404).json({ status: false, mensagem: 'Categoria não encontrada.', resultado: [] })
      return
    }
    res.status(201).json({ status: true, mensagem: 'Chamado criado.', resultado: [{ id }] })
  }
  const detail: RequestHandler = async (req, res) => {
    const ticket = await store.ticket(res.locals.user, routeId.parse(req.params.id))
    if (!ticket) {
      res.status(404).json({ status: false, mensagem: 'Chamado não encontrado.', resultado: [] })
      return
    }
    res.json({ status: true, mensagem: 'Chamado encontrado.', resultado: [res.locals.user.email === demoEmail ? { ...ticket, atendente: null, atendenteId: null } : ticket] })
  }
  const update: RequestHandler = async (req, res) => {
    const user: User = res.locals.user
    if (user.papel === 'cliente') {
      res.status(403).json({ status: false, mensagem: 'Acesso exclusivo da equipe.', resultado: [] })
      return
    }
    const input = updateInput.parse(req.body)
    if (!(await store.update(user, routeId.parse(req.params.id), input.status, input.prioridade))) {
      res.status(404).json({ status: false, mensagem: 'Chamado indisponível para atendimento.', resultado: [] })
      return
    }
    res.json({ status: true, mensagem: 'Atendimento atualizado.', resultado: [] })
  }
  const history: RequestHandler = async (req, res) => {
    const id = routeId.parse(req.params.id)
    const filter = historyInput.parse(req.query)
    if (!(await store.ticket(res.locals.user, id))) {
      res.status(404).json({ status: false, mensagem: 'Chamado não encontrado.', resultado: [] })
      return
    }
    if (res.locals.user.email === demoEmail) {
      res.json({ status: true, mensagem: 'Histórico demonstrativo.', resultado: [{ items: [], next: null, receipts: [] }] })
      return
    }
    const page = await store.messages(id, filter.antes)
    res.json({ status: true, mensagem: 'Histórico encontrado.', resultado: [{ ...page, receipts: await store.receipts(id) }] })
  }
  return { categories, overview, list, create, detail, update, history }
}

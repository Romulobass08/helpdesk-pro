import type { Express, RequestHandler } from 'express'
import type { Tickets } from '../database/tickets.js'
import { ticketControllers } from '../controllers/tickets.js'

export function ticketRoutes(app: Express, authenticate: RequestHandler, origin: RequestHandler, store: Tickets) {
  const controller = ticketControllers(store)
  app.get('/api/categorias', authenticate, controller.categories)
  app.get('/api/dashboard', authenticate, controller.overview)
  app.get('/api/dashboard/indicadores', authenticate, controller.metrics)
  app.get('/api/chamados', authenticate, controller.list)
  app.post('/api/chamados', origin, authenticate, controller.create)
  app.get('/api/chamados/:id', authenticate, controller.detail)
  app.patch('/api/chamados/:id', origin, authenticate, controller.update)
  app.get('/api/chamados/:id/mensagens', authenticate, controller.history)
}

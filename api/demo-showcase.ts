import type { Priority, Status } from './database/tickets.js'

const topics = [
  ['Acesso', 'Acesso ao painel após trocar de aparelho', 'O novo aparelho solicita um código que não chegou.', 'Confirmei o canal de recuperação e enviei as instruções.', 'O código chegou e consegui entrar novamente.'],
  ['Falha técnica', 'Exportação de relatórios interrompida', 'A exportação trava ao selecionar mais de um mês.', 'Reproduzi a falha com um intervalo longo e ajustei a consulta.', 'Consegui baixar o arquivo do trimestre.'],
  ['Dúvida', 'Notificações de atualização', 'Quero receber apenas avisos dos chamados da minha equipe.', 'A preferência fica em Notificações por equipe, no seu perfil.', 'Ajustei as preferências e recebi apenas o aviso esperado.'],
  ['Solicitação', 'Permissão de leitura para auditoria', 'A equipe precisa consultar os relatórios do último fechamento.', 'Indiquei o perfil de leitura e o procedimento de aprovação.', 'O responsável aprovou o acesso e o relatório está visível.'],
  ['Falha técnica', 'Integração não confirma os pedidos', 'Os registros foram enviados, mas alguns aparecem pendentes.', 'Analisei o lote e separei os registros que precisam de conferência.', 'A conferência confirmou os registros pendentes.'],
]
const clients = Array.from({ length: 15 }, (_, index) => ['Equipe Aurora', 'Grupo Vereda', 'Oficina Cedro', 'Rede Farol', 'Estúdio Vale'][index % 5] + ' ' + (1 + Math.floor(index / 5)))
const agents = ['Lia Prado', 'Caio Luz', 'Iara Fontes', 'Nilo Serra', 'Bela Vieira', 'Davi Reis']
const statuses: Status[] = ['aberto', 'em_atendimento', 'em_atendimento', 'resolvido']
const priorities: Priority[] = ['baixa', 'normal', 'alta', 'urgente']

const tickets = Array.from({ length: 80 }, (_, index) => {
  const [categoria, title, descricao, answer, reply] = topics[index % topics.length]
  const status = statuses[index % statuses.length]
  const prioridade = priorities[Math.floor(index / 3) % priorities.length]
  const client = index % clients.length
  const agent = index % agents.length
  const id = index + 1
  const minute = 60_000
  const time = Date.UTC(2026, 10, 27) + Math.floor(index * 30 / 80) * 86_400_000 + (9 + index % 8) * 3_600_000
  const waiting = index % 4 === 1
  const threads = waiting
    ? [descricao, answer, 'Pode confirmar o número do pedido para eu continuar?']
    : status === 'aberto' ? [descricao, 'O chamado foi recebido e está na fila de triagem.', 'Deixei um horário disponível para a análise.'] : [descricao, answer, reply]
  if (index < 10) threads.push('Registrei o retorno no histórico do atendimento.')
  const messages = threads.map((texto, order) => {
    const fromClient = order === 0 || (order === 2 && !waiting)
    const automated = status === 'aberto' && !fromClient
    return { id: id * 10 + order, ordem: order + 1, autorId: automated ? 0 : fromClient ? client + 1 : agent + 101,
      autor: automated ? 'Triagem automática' : fromClient ? clients[client] : agents[agent], texto, criadoEm: new Date(time + order * 19 * minute).toISOString() }
  })
  return { ticket: { id, clienteId: client + 1, cliente: clients[client], atendenteId: status === 'aberto' ? null : agent + 101,
    atendente: status === 'aberto' ? null : agents[agent], categoria, titulo: title + ' · ' + clients[client],
    descricao, prioridade, status, etapaDemo: waiting ? 'Aguardando resposta' : null, criadoEm: new Date(time).toISOString() }, messages }
}).reverse()

export const localShowcase = {
  overview: () => [...new Set(statuses)].map(status => ({ status, total: tickets.filter(item => item.ticket.status === status).length })),
  list(status: Status | undefined, before: number) {
    const rows = tickets.filter(item => item.ticket.id < before && (!status || status === item.ticket.status)).map(item => item.ticket)
    return { items: rows.slice(0, 20), next: rows.length > 20 ? rows[19].id : null }
  },
  detail: (id: number) => tickets.find(item => item.ticket.id === id)?.ticket,
  history: (id: number) => tickets.find(item => item.ticket.id === id)?.messages,
}

export function localShowcaseEnabled(email: string, demoEmail: string) {
  return process.env.NODE_ENV === 'development' && process.env.DB_PROFILE === 'local' && email === demoEmail
}

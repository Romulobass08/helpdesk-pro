import { OperationBreakdown, type Metrics } from './OperationOverview.js'
import { Inbox, Avatar } from './Demo.styles.js'
import { TicketDetails } from './TicketPage.js'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ErrorMessage, Input, Loading } from '../components/components.js'
import { errorMessage, useAuth } from '../contexts/AuthContext.js'
import { priorityLabels, request, statusLabels, type Category, type Status, type Ticket } from '../services/tickets.js'
import { Cards, Form, Heading, Panel, Queue, Row, Stack } from './Dashboard.styles.js'

type Page = { items: Ticket[]; next: number | null }
const blank = { busca: '', prioridade: '', categoria: '', responsavel: '' }
type Count = { status: Status; total: number }

export function Dashboard() {
  const { user, accessToken } = useAuth()
  const navigate = useNavigate()
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [metricsError, setMetricsError] = useState('')
  const [counts, setCounts] = useState<Count[]>([])
  const [page, setPage] = useState<Page | null>(null)
  const [status, setStatus] = useState<Status | ''>('')
  const [filters, setFilters] = useState(blank)
  const [active, setActive] = useState<number | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')

  const params = new URLSearchParams()
  if (status) params.set('status', status)
  for (const [key, value] of Object.entries(filters)) if (value.trim()) params.set(key, value.trim())
  const query = params.toString()

  useEffect(() => {
    if (!accessToken) return
    const controller = new AbortController()
    setPage(null)
    Promise.all([
      request<Count>(accessToken, 'GET', '/dashboard', undefined, controller.signal),
      request<Page>(accessToken, 'GET', '/chamados?' + query, undefined, controller.signal),
      request<Category>(accessToken, 'GET', '/categorias', undefined, controller.signal),
    ]).then(([totals, pages, options]) => {
      setCounts(totals)
      setPage(pages[0])
      setCategories(options)
    }).catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure)) })
    return () => controller.abort()
  }, [accessToken, query])

  useEffect(() => {
    if (!accessToken) return
    const controller = new AbortController()
    setMetrics(null); setMetricsError('')
    request<Metrics>(accessToken, 'GET', '/dashboard/indicadores', undefined, controller.signal)
      .then(([result]) => { if (!controller.signal.aborted) setMetrics(result) })
      .catch(failure => { if (!controller.signal.aborted) setMetricsError(errorMessage(failure)) })
    return () => controller.abort()
  }, [accessToken])

  const byCategory: Record<string, number> = {}
  const byPriority = { baixa: 0, normal: 0, alta: 0, urgente: 0 }
  for (const item of metrics?.distribution ?? []) {
    byCategory[item.categoria] = (byCategory[item.categoria] ?? 0) + Number(item.total)
    byPriority[item.prioridade] += Number(item.total)
  }

  async function more() {
    if (!accessToken || !page?.next || loadingMore) return
    const cursor = page.next
    setLoadingMore(true)
    setError('')
    try {
      const params = new URLSearchParams(query)
      params.set('antes', String(cursor))
      const [next] = await request<Page>(accessToken, 'GET', '/chamados?' + params.toString())
      setPage(current => current?.next === cursor ? { ...next, items: [...current.items, ...next.items] } : current)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setLoadingMore(false) }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!accessToken || busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const [result] = await request<{ id: number }>(accessToken, 'POST', '/chamados', {
        titulo: fields.get('titulo'), descricao: fields.get('descricao'),
        categoriaId: Number(fields.get('categoria')), prioridade: fields.get('prioridade'),
      })
      navigate('/chamados/' + result.id)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <Stack>
    <Heading><div><span className="eyebrow">OPERAÇÕES DE SUPORTE</span><h1>Central de atendimento</h1><p>{user?.papel === 'cliente' ? 'Acompanhe suas solicitações de suporte.' : 'Acompanhe a fila e organize o atendimento.'}</p></div>
      {user?.papel === 'cliente' && user.email !== 'demo@helpdesk.example.test' && <Button type="button" onClick={() => setShowForm(!showForm)}>{showForm ? 'Fechar formulário' : 'Abrir chamado'}</Button>}
    </Heading>
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {showForm && <Panel>
      <h2>Novo chamado</h2>
      <Form onSubmit={create}>
        <Input label="Assunto" name="titulo" required minLength={4} maxLength={120} />
        <label>Descrição<textarea name="descricao" required minLength={8} maxLength={2000} rows={4} /></label>
        <Row>
          <label>Categoria<select name="categoria" required defaultValue=""><option value="" disabled>Selecione</option>
            {categories.map(category => <option value={category.id} key={category.id}>{category.nome}</option>)}
          </select></label>
          <label>Prioridade<select name="prioridade" defaultValue="normal">
            {Object.entries(priorityLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <Button disabled={busy || !categories.length}>Enviar chamado</Button>
        </Row>
      </Form>
    </Panel>}
    <Cards aria-label="Chamados por status">
      {(['', ...Object.keys(statusLabels)] as (Status | '')[]).map(key => <button key={key} type="button"
        aria-pressed={key === status} onClick={() => { if (key !== status) { setError(''); setPage(null); setStatus(key) } }}>
        {key ? statusLabels[key] : 'Todos os chamados'}
        <strong>{key ? counts.find(item => item.status === key)?.total ?? 0 : counts.reduce((sum,item) => sum + Number(item.total), 0)}</strong>
      </button>)}
      {metrics && <Panel>Alta prioridade e urgentes<strong>{byPriority.alta + byPriority.urgente}</strong></Panel>}
    </Cards>
    {metricsError && <ErrorMessage>{metricsError}</ErrorMessage>}
    {metrics && <OperationBreakdown categories={byCategory} priorities={byPriority}
      days={metrics.days.map(day => [day.dia, { abertos: Number(day.abertos), resolvidos: day.resolvidos }])}
      team={metrics.team.map(agent => [agent.nome, Number(agent.total)])} />}
    <Inbox $conversation={active !== null}>
    <Panel className="inbox"><h2>Caixa de chamados</h2><p>Confira o assunto, a prioridade e a equipe responsável.</p>
      <Input label="Buscar por assunto ou cliente" type="search" maxLength={120} value={filters.busca}
        onChange={event => setFilters({ ...filters, busca: event.target.value })} />
      <Row>
        <label>Prioridade<select value={filters.prioridade} onChange={event => setFilters({ ...filters, prioridade: event.target.value })}>
          <option value="">Todas</option>{Object.entries(priorityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Categoria<input maxLength={100} value={filters.categoria} list="categorias-fila"
          onChange={event => setFilters({ ...filters, categoria: event.target.value })} /></label>
        <datalist id="categorias-fila">{categories.map(category => <option key={category.id} value={category.nome} />)}</datalist>
        {user?.email !== 'demo@helpdesk.example.test' && <label>Responsável<input maxLength={100} value={filters.responsavel}
          onChange={event => setFilters({ ...filters, responsavel: event.target.value })} /></label>}
      </Row>
      {!page && !error && <Loading />}
      {page?.items.length === 0 && <p>Nenhum chamado neste filtro.</p>}
      {page && <Queue>{page.items.map(ticket => <li key={ticket.id}>
        <Link to={'/chamados/' + ticket.id} aria-current={active === ticket.id} onClick={event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
          event.preventDefault(); setActive(ticket.id)
        }}>
          <Avatar>{ticket.cliente.split(' ').slice(0, 2).map(word => word[0]).join('')}</Avatar>
          <span className="ticket-subject"><strong>{ticket.titulo}</strong><small>#{ticket.id} · {ticket.categoria} · {ticket.atendente ?? 'Sem responsável'}</small>
            {!!ticket.naoLidas && <small>{ticket.naoLidas} {ticket.naoLidas === 1 ? 'mensagem não lida' : 'mensagens não lidas'}</small>}</span>
          <span className="ticket-status"><b data-priority={ticket.prioridade}>{priorityLabels[ticket.prioridade]}</b><small>{ticket.etapaDemo ?? statusLabels[ticket.status]}</small></span>
        </Link>
      </li>)}</Queue>}
      {page?.next && <Button type="button" onClick={() => void more()} disabled={loadingMore}>Carregar mais</Button>}
    </Panel>
    <Panel>{active === null ? <p>Selecione um chamado para abrir a conversa.</p> : <>
      <Button onClick={() => setActive(null)}>Voltar à fila</Button>
      <TicketDetails key={active} id={active} embedded />
    </>}</Panel></Inbox>
  </Stack>
}

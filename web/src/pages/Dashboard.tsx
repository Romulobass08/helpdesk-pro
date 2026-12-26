import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button, ErrorMessage, Input, Loading } from '../components/components.js'
import { errorMessage, useAuth } from '../contexts/AuthContext.js'
import { priorityLabels, request, statusLabels, type Category, type Status, type Ticket } from '../services/tickets.js'
import { Cards, Desk, Form, Heading, Panel, Queue, Row, Stack } from './Dashboard.styles.js'

type Page = { items: Ticket[]; next: number | null }
type Count = { status: Status; total: number }

export function Dashboard() {
  const { user, accessToken } = useAuth()
  const navigate = useNavigate()
  const [counts, setCounts] = useState<Count[]>([])
  const [page, setPage] = useState<Page | null>(null)
  const [status, setStatus] = useState<Status | ''>('')
  const [categories, setCategories] = useState<Category[]>([])
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!accessToken) return
    const controller = new AbortController()
    const query = status ? '?status=' + status : ''
    Promise.all([
      request<Count>(accessToken, 'GET', '/dashboard', undefined, controller.signal),
      request<Page>(accessToken, 'GET', '/chamados' + query, undefined, controller.signal),
      request<Category>(accessToken, 'GET', '/categorias', undefined, controller.signal),
    ]).then(([totals, pages, options]) => {
      setCounts(totals)
      setPage(pages[0])
      setCategories(options)
    }).catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure)) })
    return () => controller.abort()
  }, [accessToken, status])

  async function more() {
    if (!accessToken || !page?.next || loadingMore) return
    const cursor = page.next
    setLoadingMore(true)
    setError('')
    try {
      const params = new URLSearchParams({ antes: String(cursor) })
      if (status) params.set('status', status)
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
    <Desk><Cards aria-label="Chamados por status">
      {(['', ...Object.keys(statusLabels)] as (Status | '')[]).map(key => <button key={key} type="button"
        aria-pressed={key === status} onClick={() => { if (key !== status) { setError(''); setPage(null); setStatus(key) } }}>
        {key ? statusLabels[key] : 'Todos os chamados'}
        <strong>{key ? counts.find(item => item.status === key)?.total ?? 0 : counts.reduce((sum,item) => sum + Number(item.total), 0)}</strong>
      </button>)}
    </Cards>
    <Panel className="inbox"><h2>Caixa de chamados</h2><p>Confira o assunto, a prioridade e a equipe responsável.</p>
      {!page && !error && <Loading />}
      {page?.items.length === 0 && <p>Nenhum chamado neste filtro.</p>}
      {page && <Queue>{page.items.map(ticket => <li key={ticket.id}>
        <Link to={'/chamados/' + ticket.id}>
          <span className="ticket-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 5h18v12h-5l-4 4v-4H3z" /></svg></span>
          <span className="ticket-subject"><strong>{ticket.titulo}</strong><small>#{ticket.id} · {ticket.categoria} · {ticket.atendente ?? 'Sem responsável'}</small></span>
          <span className="ticket-status"><b data-priority={ticket.prioridade}>{priorityLabels[ticket.prioridade]}</b><small>{ticket.etapaDemo ?? statusLabels[ticket.status]}</small></span>
        </Link>
      </li>)}</Queue>}
      {page?.next && <Button type="button" onClick={() => void more()} disabled={loadingMore}>Carregar mais</Button>}
    </Panel></Desk>
  </Stack>
}

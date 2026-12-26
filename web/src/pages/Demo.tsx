import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button, Input } from '../components/components.js'
import { SupportIcon } from '../components/SupportIcon.js'
import { priorityLabels, statusLabels } from '../services/tickets.js'
import { Form, Heading, Panel, Row, Stack } from './Dashboard.styles.js'
import { Avatar, DemoMain, DemoTop, Inbox, Messages, MobileBack, QueueList } from './Demo.styles.js'
import { agents, initialQueue, receive, updateConversation } from './demo-data.js'
import { OperationOverview } from './OperationOverview.js'
import { SupportTour } from './SupportGuide.js'

const emptyFilters = { query: '', status: '', priority: '', category: '', agent: '' }
const timestamp = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const normalize = (value: string) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{Diacritic}/gu, '')

export function SupportDemo() {
  const [queue, setQueue] = useState(initialQueue)
  const [selected, setSelected] = useState(80)
  const [filters, setFilters] = useState(emptyFilters)
  const [openOnMobile, setOpenOnMobile] = useState(false)
  const [agent, setAgent] = useState(agents[0])
  const [sender, setSender] = useState('atendente')
  const [feedback, setFeedback] = useState('')
  const [tour, setTour] = useState(false)
  const active = queue.find(item => item.ticket.id === selected)
  const categories = [...new Set(queue.map(item => item.ticket.categoria))]
  const rows = queue.filter(({ ticket }) =>
    (!filters.query || normalize(ticket.titulo + ' ' + ticket.cliente).includes(normalize(filters.query.trim()))) &&
    (!filters.status || ticket.status === filters.status) &&
    (!filters.priority || ticket.prioridade === filters.priority) &&
    (!filters.category || ticket.categoria === filters.category) &&
    (!filters.agent || (ticket.atendente ?? 'sem') === filters.agent))
  function filter(key: keyof typeof emptyFilters, value: string) {
    setFilters(current => ({ ...current, [key]: value }))
  }
  function apply(action: Parameters<typeof updateConversation>[1]) {
    setQueue(current => current.map(item => item.ticket.id === selected ? updateConversation(item, action) : item))
  }
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const text = String(new FormData(form).get('mensagem') ?? '').trim()
    if (!text) return
    apply({ type: 'message', text, fromClient: sender === 'cliente' })
    form.reset()
  }
  function openConversation(id: number) {
    setSelected(id)
    setOpenOnMobile(true)
    requestAnimationFrame(() => document.getElementById('conversa')?.scrollIntoView({ block: 'start' }))
  }
  function newTicket() {
    const next = receive(queue)
    setQueue(next)
    openConversation(next[0].ticket.id)
    setFilters(emptyFilters)
    setFeedback('Novo chamado recebido na simulação.')
  }
  return <><DemoTop>
    <strong>HelpDesk<span> Pro</span></strong>
    <nav aria-label="Demonstração"><a href="#operacao">Visão geral</a><a href="#fila">Central de chamados</a>
      <Link to="/como-funciona">Como funciona</Link><Link to="/login">Acessar conta</Link></nav>
  </DemoTop><DemoMain><Stack>
    <Heading id="operacao"><div><h1>Central de atendimento</h1><p>Simulação no navegador · empresa fictícia</p></div>
      <Row><Button onClick={() => setTour(true)}>Conheça o sistema</Button>
        <Button onClick={() => { setQueue(initialQueue()); setSelected(80); setFilters(emptyFilters); setOpenOnMobile(false); setFeedback('Cenário original restaurado.') }}>Restaurar cenário</Button></Row>
    </Heading>
    <OperationOverview tickets={queue.map(item => item.ticket)} />
    <Heading id="fila"><div><h2>Central de chamados</h2><p>Fila, responsáveis e conversas em um só lugar.</p></div>
      <Button onClick={newTicket}>Simular novo chamado</Button>
    </Heading>
    {feedback && <p role="status">{feedback}</p>}
    <Inbox $conversation={openOnMobile}>
      <Panel><h2>Fila de atendimento</h2>
        <Input label="Buscar por assunto ou cliente" type="search" value={filters.query} onChange={e => filter('query', e.target.value)} />
        <Row>
          <label>Status<select value={filters.status} onChange={e => filter('status', e.target.value)}><option value="">Todos</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Prioridade<select value={filters.priority} onChange={e => filter('priority', e.target.value)}><option value="">Todas</option>
            {Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Categoria<select value={filters.category} onChange={e => filter('category', e.target.value)}><option value="">Todas</option>
            {categories.map(value => <option key={value}>{value}</option>)}</select></label>
          <label>Responsável<select value={filters.agent} onChange={e => filter('agent', e.target.value)}><option value="">Todos</option>
            <option value="sem">Sem responsável</option>{agents.map(value => <option key={value}>{value}</option>)}</select></label>
        </Row>
        <p>{rows.length} chamados</p>
        <QueueList>{rows.map(({ ticket }) => <li key={ticket.id}><button aria-pressed={selected === ticket.id}
          onClick={() => { openConversation(ticket.id); setFeedback('') }}>
          <Avatar>{ticket.cliente.split(' ').slice(0, 2).map(value => value[0]).join('')}</Avatar>
          <span><strong>{ticket.titulo}</strong><small>#{ticket.id} · {ticket.cliente}</small>
            <small data-priority={ticket.prioridade}>{priorityLabels[ticket.prioridade]} · {ticket.etapaDemo ?? statusLabels[ticket.status]}</small></span>
        </button></li>)}</QueueList>
      </Panel>
      <Panel id="conversa">
        <MobileBack onClick={() => setOpenOnMobile(false)}>Voltar à fila</MobileBack>
        {!active ? <p>Selecione um chamado.</p> : <>
          <header><Row><SupportIcon name="tickets" /><span>#{active.ticket.id} · {statusLabels[active.ticket.status]}</span></Row>
            <h2>{active.ticket.titulo}</h2>
            <p>{active.ticket.cliente} · {active.ticket.categoria} · {priorityLabels[active.ticket.prioridade]}</p>
            <p>Responsável: {active.ticket.atendente ?? 'Sem responsável'}</p>
            <small>Conversa simulada, sem conexão Socket.IO</small>
          </header>
          {active.ticket.status !== 'resolvido' && <Row>
            <label>Atribuir a<select value={agent} onChange={event => setAgent(event.target.value)}>{agents.map(name => <option key={name}>{name}</option>)}</select></label>
            <Button onClick={() => { apply({ type: 'assign', agent }); setFeedback('Chamado atribuído a ' + agent + '.') }}>Atribuir</Button>
            {active.ticket.atendente && <Button onClick={() => { apply({ type: 'status', status: 'resolvido' }); setFeedback('Chamado resolvido na simulação.') }}>Resolver chamado</Button>}
          </Row>}
          <Messages aria-label="Histórico da conversa">{active.messages.map(message => <li key={message.ordem}
            data-agent={message.autorId >= 101}>
            <strong>{message.autor}</strong><p>{message.texto}</p><time dateTime={message.criadoEm}>{timestamp.format(new Date(message.criadoEm))}</time>
          </li>)}</Messages>
          {active.ticket.atendente && active.ticket.status !== 'resolvido' && <Form onSubmit={send}>
            <label>Enviar como<select value={sender} onChange={event => setSender(event.target.value)}>
              <option value="atendente">Atendente</option><option value="cliente">Cliente</option></select></label>
            <label>Mensagem<textarea key={selected} name="mensagem" maxLength={1500} rows={2} required /></label>
            <Button>Enviar mensagem</Button>
          </Form>}
        </>}
      </Panel>
    </Inbox>
    {tour && <SupportTour close={() => setTour(false)} showConversation={setOpenOnMobile} />}
  </Stack></DemoMain></>
}

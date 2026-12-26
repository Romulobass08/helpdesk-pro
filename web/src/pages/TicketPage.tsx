import { DemoConversation } from '../components/DemoConversation.js'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Chat } from '../components/Chat.js'
import { Button, ErrorMessage, Loading } from '../components/components.js'
import { errorMessage, useAuth } from '../contexts/AuthContext.js'
import { priorityLabels, request, statusLabels, type Ticket } from '../services/tickets.js'
import { Form, Heading, Panel, Stack } from './Dashboard.styles.js'
import { Workspace } from './TicketPage.styles.js'

export function TicketPage() {
  const { id } = useParams()
  return <TicketDetails key={id} id={Number(id)} />
}

export function TicketDetails({ id, embedded = false }: { id: number; embedded?: boolean }) {
  const { user, accessToken } = useAuth()
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!accessToken) return
    const controller = new AbortController()
    request<Ticket>(accessToken,'GET','/chamados/' + id,undefined,controller.signal)
      .then(([result]) => setTicket(result))
      .catch(failure => { if (!controller.signal.aborted) setError(errorMessage(failure)) })
    return () => controller.abort()
  }, [accessToken,id])

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!accessToken || busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await request(accessToken,'PATCH','/chamados/' + id,{ status: fields.get('status'), prioridade: fields.get('prioridade') })
      const [result] = await request<Ticket>(accessToken,'GET','/chamados/' + id)
      setTicket(result)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  return <Stack>
    {!embedded && <Link to="/dashboard">Voltar aos chamados</Link>}
    {error && <ErrorMessage>{error}</ErrorMessage>}
    {!ticket && !error && <Loading />}
    {ticket && user && accessToken && <>
      <Heading><div><h1>{ticket.titulo}</h1><p>Chamado #{ticket.id} · {statusLabels[ticket.status]}</p></div></Heading>
      <Workspace>
        <Panel><h2>Detalhes</h2>
          <p>{ticket.descricao}</p>
          <p><strong>Categoria</strong><br />{ticket.categoria}</p>
          <p><strong>Cliente</strong><br />{ticket.cliente}</p>
          <p><strong>Atendente</strong><br />{ticket.atendente ?? 'Aguardando atribuição'}</p>
          {user.papel === 'cliente' ? <p><strong>Prioridade</strong><br />{priorityLabels[ticket.prioridade]}</p> :
            <Form onSubmit={update} key={ticket.status + ticket.prioridade}>
              <label>Status<select defaultValue={ticket.status} name="status">
                {Object.entries(statusLabels).map(([key,label]) => <option value={key} key={key}>{label}</option>)}
              </select></label>
              <label>Prioridade<select defaultValue={ticket.prioridade} name="prioridade">
                {Object.entries(priorityLabels).map(([key,label]) => <option value={key} key={key}>{label}</option>)}
              </select></label>
              <Button disabled={busy}>Atualizar atendimento</Button>
            </Form>}
        </Panel>
        {user.email === 'demo@helpdesk.example.test'
          ? <DemoConversation id={id} token={accessToken} />
          : <Chat id={id} token={accessToken} userId={user.id} />}
      </Workspace>
    </>}
  </Stack>
}

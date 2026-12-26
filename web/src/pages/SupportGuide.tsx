import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/components.js'
import { SupportIcon } from '../components/SupportIcon.js'
import { Heading, Panel, Row, Stack } from './Dashboard.styles.js'
import { Columns, DemoMain, TourCard } from './Demo.styles.js'

const steps = [
  { id: 'operacao', title: 'Entenda o volume', detail: 'Os indicadores mostram o volume de trabalho e quantos chamados precisam de atenção.' },
  { id: 'fila', title: 'Escolha o próximo atendimento', detail: 'Busque pelo cliente ou assunto e combine os filtros para localizar um chamado.' },
  { id: 'conversa', title: 'Acompanhe a conversa', detail: 'Veja o histórico, atribua um responsável e finalize um chamado na simulação.' },
]
export function SupportTour({ close, showConversation }: { close: () => void; showConversation: (value: boolean) => void }) {
  const [index, setIndex] = useState(0)
  const step = steps[index]
  useEffect(() => {
    showConversation(step.id === 'conversa')
    const target = document.getElementById(step.id)
    target?.setAttribute('data-tour-active', '')
    const frame = requestAnimationFrame(() => target?.scrollIntoView({ block: 'center' }))
    return () => { cancelAnimationFrame(frame); target?.removeAttribute('data-tour-active') }
  }, [step, showConversation])
  return <TourCard aria-label="Conheça o sistema">
    <p role="status">Etapa {index + 1} de {steps.length}</p><h2>{step.title}</h2><p>{step.detail}</p>
    <Row><Button disabled={index === 0} onClick={() => setIndex(index - 1)}>Anterior</Button>
      <Button onClick={() => index + 1 === steps.length ? close() : setIndex(index + 1)}>{index + 1 === steps.length ? 'Concluir' : 'Próximo'}</Button>
      <Button onClick={close}>Pular tour</Button></Row>
  </TourCard>
}

export function SupportGuide() {
  return <DemoMain><Stack><Heading><div><h1>Como funciona</h1><p>O caminho de uma solicitação, da abertura à resolução.</p></div><Link to="/demo">Abrir demonstração</Link></Heading>
    <Panel><Row><SupportIcon name="tickets" /> Cliente abre → <SupportIcon name="work" /> Equipe atende → <SupportIcon name="done" /> Chamado resolvido</Row></Panel>
    <Columns>
      <Panel><h2>Só participa quem tem acesso</h2><p>O cliente consulta os próprios chamados. A API valida os papéis e as permissões nas rotas e nos eventos do Socket.IO.</p></Panel>
      <Panel><h2>Converse sem recarregar a tela</h2><p>O Socket.IO entrega as mensagens em tempo real aos participantes autorizados. O serviço confirma o envio após persistir a mensagem no banco.</p></Panel>
      <Panel><h2>Retome a conversa depois de uma queda</h2><p>A interface busca as mensagens posteriores ao último cursor. A referência do envio evita mensagens duplicadas quando uma tentativa é repetida.</p></Panel>
      <Panel><h2>As conversas permanecem separadas</h2><p>O servidor verifica o vínculo com o chamado antes de autorizar a conexão e a entrega. Testes automatizados e de integração cobrem acesso, mensagens e reconexão.</p></Panel>
    </Columns>
  </Stack></DemoMain>
}

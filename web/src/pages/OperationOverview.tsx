import { SupportIcon } from '../components/SupportIcon.js'
import { priorityLabels, type Priority } from '../services/tickets.js'
import { Panel, Row } from './Dashboard.styles.js'
import { Breakdown, Columns, StatusStrip, Timeline } from './Demo.styles.js'
import { operation, type Conversation } from './demo-data.js'

export function OperationOverview({ tickets }: { tickets: Conversation['ticket'][] }) {
  const { states, priorities, categories, team, days, averageMinutes } = operation(tickets)
  return <>
    <StatusStrip aria-label="Indicadores de atendimento">
      <Panel><SupportIcon name="tickets" /><small>Total de chamados</small><strong>{tickets.length}</strong></Panel>
      <Panel><SupportIcon name="waiting" /><small>Aguardando atendimento</small><strong>{states.aberto}</strong></Panel>
      <Panel><SupportIcon name="work" /><small>Em atendimento</small><strong>{states.em_atendimento}</strong></Panel>
      <Panel><SupportIcon name="done" /><small>Resolvidos</small><strong>{states.resolvido}</strong></Panel>
      <Panel><SupportIcon name="priority" /><small>Alta prioridade e urgentes</small><strong>{priorities.alta + priorities.urgente}</strong></Panel>
    </StatusStrip>
    <OperationBreakdown categories={categories} priorities={priorities} team={team} days={days} averageMinutes={averageMinutes} />
  </>
}
export type Metrics = {
  distribution: { categoria: string; prioridade: Priority; total: number }[]
  days: { dia: string; abertos: number; resolvidos?: number }[]
  team: { nome: string; total: number }[]
}
export function OperationBreakdown({ categories, priorities, team, days, averageMinutes = null }: {
  categories: Record<string, number>; priorities: Record<Priority, number>; team: [string, number][];
  days: [string, { abertos: number; resolvidos?: number }][]; averageMinutes?: number | null
}) {
  const max = Math.max(1, ...days.flatMap(([, value]) => [value.abertos, value.resolvidos ?? 0]))
  const resolution = days.some(([, value]) => value.resolvidos !== undefined)
  return <Columns>
      <Panel><h2>Volume de atendimento</h2><Row><small>🟠 Abertos</small>{resolution && <small>🟢 Resolvidos</small>}</Row>
        {days.length > 0 && <>
          <Timeline aria-hidden="true">{days.map(([day, value]) => <span key={day} title={day}>
            <i style={{ height: value.abertos / max * 100 + '%' }} />{resolution && <i style={{ height: (value.resolvidos ?? 0) / max * 100 + '%' }} />}
          </span>)}</Timeline>
          <details><summary>Consultar valores por dia</summary><Breakdown>{days.map(([day, value]) => <div key={day}>
            <dt>{day.split('-').reverse().join('/')}</dt><dd>{value.abertos} abertos{resolution && ' · ' + (value.resolvidos ?? 0) + ' resolvidos'}</dd>
          </div>)}</Breakdown></details>
        </>}
        {averageMinutes !== null && <p>Tempo médio até a resolução: <strong>{averageMinutes} min</strong></p>}
      </Panel>
      <Panel><h2>Por categoria e prioridade</h2><Breakdown>
        {Object.entries(categories).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        {Object.entries(priorityLabels).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{priorities[key as keyof typeof priorities]}</dd></div>)}
      </Breakdown></Panel>
      <Panel><h2>Equipe de atendimento</h2><Breakdown>{team.map(([name, count]) => <div key={name}><dt>{name}</dt><dd>{count}</dd></div>)}</Breakdown>
        {team.length === 0 && <p>Nenhum chamado atribuído.</p>}
      </Panel>
    </Columns>
}

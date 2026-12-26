const topics = [
  ['Acesso', 'Acesso ao painel após trocar de aparelho', 'O novo aparelho solicita um código que não chegou.', 'Confirmei o canal de recuperação e enviei as instruções.', 'O código chegou e consegui entrar novamente.'],
  ['Falha técnica', 'Exportação de relatórios interrompida', 'A exportação trava ao selecionar mais de um mês.', 'Reproduzi a falha com um intervalo longo e ajustei a consulta.', 'Consegui baixar o arquivo do trimestre.'],
  ['Dúvida', 'Notificações de atualização', 'Quero receber apenas avisos dos chamados da minha equipe.', 'A preferência fica em Notificações por equipe, no seu perfil.', 'Ajustei as preferências e recebi apenas o aviso esperado.'],
  ['Solicitação', 'Permissão de leitura para auditoria', 'A equipe precisa consultar os relatórios do último fechamento.', 'Indiquei o perfil de leitura e o procedimento de aprovação.', 'O responsável aprovou o acesso e o relatório está visível.'],
  ['Falha técnica', 'Integração não confirma os pedidos', 'Os registros foram enviados, mas alguns aparecem pendentes.', 'Analisei o lote e separei os registros que precisam de conferência.', 'A conferência confirmou os registros pendentes.'],
  ['Acesso', 'Convite expirou antes da ativação', 'O convite da nova analista expirou durante o feriado.', 'Reenviei o convite pelo fluxo de gestão de usuários.', 'A analista aceitou e já aparece na equipe.'],
  ['Solicitação', 'Adicionar centro de custo ao relatório', 'Precisamos identificar a unidade em cada linha da exportação.', 'Mostrei como incluir o centro de custo nas colunas exportadas.', 'O novo arquivo veio com as unidades corretas.'],
  ['Falha técnica', 'Anexo de imagem fica em processamento', 'Uma imagem de 4 MB fica pendente após o envio.', 'Identifiquei a etapa de processamento e reencaminhei o anexo.', 'Agora consigo visualizar a imagem na conversa.'],
  ['Dúvida', 'Conferir quem recebeu um aviso', 'O aviso foi enviado, mas preciso localizar seus destinatários.', 'Mostrei a lista de destinatários no histórico de notificações.', 'Encontrei o contato que faltava na configuração.'],
  ['Acesso', 'Bloqueio após tentativas de login', 'A conta de atendimento foi bloqueada após a troca da senha.', 'Orientei a recuperação de acesso pelo canal cadastrado.', 'Consegui recuperar a conta e entrar no painel.'],
  ['Falha técnica', 'Filtro de data volta ao mês atual', 'Perco a seleção de datas ao retornar à lista de relatórios.', 'Confirmei o comportamento e indiquei como manter o intervalo na consulta.', 'Com o intervalo fixado, consegui concluir a conferência.'],
  ['Solicitação', 'Trocar responsável pelos avisos', 'O responsável anterior mudou de área e ainda recebe os avisos.', 'Identifiquei o grupo de notificações e indiquei como atualizar os destinatários.', 'O próximo aviso chegou à nova responsável.'],
  ['Dúvida', 'Localizar histórico de solicitações', 'Quero revisar os atendimentos concluídos neste mês.', 'Indiquei o filtro de resolvidos e o intervalo no histórico.', 'Encontrei os chamados que precisava revisar.'],
  ['Falha técnica', 'Duplicação na tela ao retornar da busca', 'O mesmo resultado aparece duas vezes até atualizar a página.', 'Reproduzi a duplicação na lista e confirmei que o registro tem uma única ocorrência.', 'A consulta atualizada mostra apenas um resultado.'],
  ['Dúvida', 'Usar um link em resposta ao cliente', 'Preciso orientar o cliente sem anexar um arquivo.', 'Mostrei como inserir o endereço da documentação na resposta.', 'O cliente confirmou que conseguiu abrir o link.'],
]
const clients = Array.from({ length: 15 }, (_, index) => ['Equipe Aurora', 'Grupo Vereda', 'Oficina Cedro', 'Rede Farol', 'Estúdio Vale'][index % 5] + ' ' + (1 + Math.floor(index / 5)))
export const showcaseAgents = ['Lia Prado', 'Caio Luz', 'Iara Fontes', 'Nilo Serra', 'Bela Vieira', 'Davi Reis']
const statuses = ['aberto', 'em_atendimento', 'em_atendimento', 'resolvido'] as const
const priorities = ['baixa', 'normal', 'alta', 'urgente'] as const

export const showcaseTickets = Array.from({ length: 80 }, (_, index) => {
  const [categoria, title, descricao, answer, reply] = topics[index % topics.length]
  const status = statuses[index % statuses.length]
  const prioridade = priorities[Math.floor(index / 3) % priorities.length]
  const client = index % clients.length
  const agent = index % showcaseAgents.length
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
      autor: automated ? 'Triagem automática' : fromClient ? clients[client] : showcaseAgents[agent], texto, criadoEm: new Date(time + order * 19 * minute).toISOString() }
  })
  return { ticket: { id, clienteId: client + 1, cliente: clients[client], atendenteId: status === 'aberto' ? null : agent + 101,
    resolvidoEm: status === 'resolvido' ? new Date(time + 76 * minute).toISOString() : null,
    atendente: status === 'aberto' ? null : showcaseAgents[agent], categoria, titulo: title + ' · ' + clients[client],
    descricao, prioridade, status, etapaDemo: waiting ? 'Aguardando resposta' : null, criadoEm: new Date(time).toISOString() }, messages }
}).reverse()

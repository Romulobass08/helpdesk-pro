# Fundamentos do atendimento

Chamado é uma solicitação persistida. Categoria indica o assunto, prioridade indica urgência e status mostra o andamento. REST entrega fila e histórico em consultas que podem ser repetidas. Socket.IO mantém uma sessão de eventos para que duas pessoas recebam atualizações sem recarregar a página. O cliente usa WebSocket diretamente no backend, enquanto login e histórico usam HTTP.

Compare `api/routes/tickets.ts` e `api/routes/chat.ts`. Abra duas sessões e observe nas ferramentas do navegador a requisição HTTP de histórico e o canal WS. Uma resposta HTTP bem-sucedida não comprova que o WebSocket foi autenticado.

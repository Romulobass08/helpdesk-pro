# Instruções do HelpDesk Pro

Siga o [AGENTS.md do Portfolio 2027](../AGENTS.md). O MVP inclui chat com Socket.IO no mesmo processo da API. Preserve a autorização no handshake, em cada evento e na entrega aos destinatários. Cada cliente pode acessar apenas os próprios chamados. A autorização de atendimento e os papéis são validados no servidor. Use o cursor por conversa, a transação de persistência e a referência de reenvio para preservar a ordem e impedir duplicatas. A integração usa apenas Docker, MySQL e contas fictícias locais.

# Arquitetura

A interface React usa rotas públicas de login e uma área autenticada. AuthContext conserva o access token em memória. Axios conversa com a API REST. Em publicação, a Vercel encaminha HTTP em `/api` para manter o cookie de renovação na origem do frontend. Socket.IO abre um WebSocket direto para a origem HTTPS do Render com o access token no objeto de autenticação. Cada chamado aberto usa uma sala separada e a troca de tela encerra o socket anterior.

A API usa as rotas e os controllers em `api/routes` e `api/controllers`. O middleware valida JWT e sessão ativa. As consultas e as transações ficam em `api/database`. O socket compartilha autenticação e consultas de acesso com a API REST.

| Ação | Cliente | Atendente | Administrador |
| --- | --- | --- | --- |
| Ver fila, chamados, mensagens e dashboard | Apenas chamados próprios | Fila de atendimento | Todos |
| Abrir chamado | Sim | Não | Não |
| Alterar status e prioridade | Não | Chamados disponíveis ou atribuídos a si | Todos |
| Participar da conversa | Chamados próprios | Chamados na fila | Todos |
| Rota administrativa | Não | Não | Sim |

Ao atualizar chamado aberto para atendimento ou resolvido, a equipe registra o responsável quando ainda não existe. Voltar ao estado aberto libera a atribuição. A condição da atualização SQL impede duas atribuições simultâneas. A equipe pode consultar as conversas da fila para triagem.

As tabelas versionadas guardam usuários, sessões, categorias, chamados, mensagens e cursores de leitura. Um bloqueio no chamado ordena as mensagens da mesma conversa e serializa o reenvio. Datas do banco e da conexão são tratadas em UTC. A presença e a digitação são efêmeras em uma instância. O histórico e a leitura sobrevivem a reinícios. Escalar para várias réplicas exige um adapter compatível e uma estratégia de presença compartilhada. O MVP usa uma instância.

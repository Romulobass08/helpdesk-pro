# Contrato do chat

Conecte à origem direta da API com o transporte `websocket` e `auth: { token, chamadoId }`. A API valida a origem na negociação, o JWT com vencimento e a sessão armazenada, além da permissão para o chamado. A sala é montada pelo servidor após a autorização. O cliente se reconecta à mesma conversa e relê o histórico autorizado por HTTP. A janela recente inclui cinquenta mensagens e o cursor `antes` carrega páginas anteriores.

| Direção | Evento | Dados |
| --- | --- | --- |
| Cliente → API | `mensagem:enviar` | `{ referencia, texto }`, UUID de reenvio e texto de até 1.500 caracteres |
| Cliente → API | `mensagem:ler` | Ordem inteira da última mensagem visível no chamado |
| Cliente → API | `digitando` | Booleano. O cliente limita a frequência e a interface expira o estado |
| API → clientes | `mensagem:nova` | `{ id, ordem, autorId, autor, texto, criadoEm }` após gravação |
| API → clientes | `mensagem:lida` | `{ usuarioId, ordem }` com o maior cursor daquele usuário |
| API → clientes | `presenca` | IDs dos usuários conectados na sala, sem duplicar abas |
| API → clientes | `digitando` | `{ id, nome }` do participante |

Eventos do cliente contam com callback de confirmação `{ status, mensagem?, resultado? }`. Em timeout, reenvie com a mesma referência. A chave do banco é composta por chamado, autor e referência. Cada envio e recebimento consulta a sessão e a permissão vigentes. Eventos efêmeros não são persistidos. A interface reabre o socket quando o access token for renovado e encerra a conexão ao trocar de chamado ou sair. [Middleware](https://socket.io/docs/v4/middlewares/) · [Garantias de entrega](https://socket.io/docs/v4/delivery-guarantees/)

# Persistência e ordem

A migração 003 cria `TblChamado`, `TblMensagem` e `TblLeitura`. O envio usa uma transação e bloqueia a linha do chamado antes de reservar a próxima ordem. A referência de reenvio é única para chamado e autor. O recibo guarda a última ordem lida separadamente para cada participante.

Leia `send` e `read` em `api/database/tickets.ts`. No banco local, compare a ordem das mensagens e o cursor da leitura com os dados da conversa. Em caso de erro no INSERT, confira que o contador não avançou sozinho.

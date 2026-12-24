# Decisões técnicas

- Use REST para autenticação, fila e histórico, e Socket.IO para eventos da conversa. Servir o socket no mesmo processo permite reaproveitar sessão e regras de acesso.
- Use uma ordem sequencial por chamado. O envio bloqueia a linha do chamado, verifica a referência de reenvio, insere e atualiza o contador na mesma transação. A ordem evita depender da ordem global de IDs no TiDB.
- Use uma linha de leitura por usuário e chamado. A atualização com `GREATEST` evita regressão quando abas enviam confirmações fora de ordem.
- Use paginação por cursor, ordenação estável e limites fixos. `execute()` do mysql2 codifica números JavaScript como DOUBLE, que podem ser rejeitados pelo TiDB em LIMIT/OFFSET. Proprietário, filtros e cursores continuam parametrizados.
- Use presença em memória por sala e recupere mensagens pelo MySQL. O MVP opera em uma instância, compatível com a implantação inicialmente prevista. Introduza adapter compartilhado após validar necessidade, disponibilidade e custo.
- Socket.IO e Socket.IO Client 4.8.4 usam MIT. Antes de publicar, conclua a resolução do lockfile, confira as licenças transitivas e preserve os avisos exigidos no artefato distribuído. [Licença do projeto](https://github.com/socketio/socket.io/blob/main/LICENSE)

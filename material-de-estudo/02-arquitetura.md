# Arquitetura e rooms

O fluxo REST vai da rota ao middleware, controller e banco. A API do chat valida a conexão, consulta o chamado e só então usa `socket.join`. A room existe no servidor e agrupa conexões da mesma conversa. Ela não substitui autorização.

Em `api/routes/chat.ts`, localize `chamado:<id>`. Mude de chamado e confira que o socket anterior é encerrado. Uma rota React e um ID que o navegador envia não dão permissão para entrar na sala.

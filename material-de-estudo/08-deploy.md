# Publicação do WebSocket

A Vercel encaminha REST em `/api`. Configure `VITE_SOCKET_ORIGIN` para abrir WSS diretamente no Render. O Render recebe o cabeçalho Origin da página, que deve coincidir com a origem autorizada. TiDB e Render precisam de comunicação TLS e credenciais restritas. O seed local não é uma rotina de produção.

Leia o roteiro de publicação e localize o WebSocket no navegador. O endereço da conexão deve pertencer ao backend. Confira o health check direto e pelo proxy antes de investigar falhas na autenticação.

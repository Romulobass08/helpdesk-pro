# Diagnóstico

- `npm ci` informa dependências ausentes no lockfile. Gere o lockfile com `npm.cmd install` usando o registro npm e confira as alterações antes de enviar ao repositório.
- `EACCES` em `127.0.0.1`. Execute `npm.cmd test` em um PowerShell com acesso ao loopback.
- Motor Docker indisponível. Confira `docker info` no PowerShell pessoal. Use `docker compose ps` para consultar a pilha e `Invoke-RestMethod http://localhost:3002/api/health` para testar a API.
- Chat desconectado em produção. Confira WSS direto, `VITE_SOCKET_ORIGIN`, a origem da Vercel no Render e o access token. O WebSocket usa `/socket.io` no backend.
- Histórico vazio ou 404. Confirme a conta, o chamado, a migração 003 e a regra de propriedade. Teste com perfis separados.
- Seed interrompido. Confirme o perfil local e as portas. Preserve `ACESSOS-TESTE.txt` entre execuções.

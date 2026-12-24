# Publicação autorizada

Este roteiro é para um repositório e serviços exclusivos do HelpDesk Pro. Valide cotas gratuitas, permissões e cobertura de testes antes de qualquer publicação. Use Node.js 24 e um lockfile completo. Os arquivos `render.example.yaml` e `vercel.example.json` são modelos com valores reservados.

## TiDB Cloud

Use schema e usuários dedicados. Aplique as migrações 001 a 003, em ordem, com uma conta de migração autorizada. Confirme chaves estrangeiras e índices, leitura com `FOR UPDATE` em modo pessimista, concorrência de mensagens, reenvio e atualização de cursores. Use SQL parametrizado e limites fixos para evitar a incompatibilidade DOUBLE em LIMIT do TiDB. Configure CA confiável, verificação de hostname e TLS obrigatório. A conta da API precisa de leitura das tabelas do aplicativo, inserção em usuários, sessões, histórico de tokens, chamados, mensagens e leituras conforme os caminhos habilitados, atualização de sessão, chamado e leitura, e exclusão apenas de sessões expiradas. Em produção com cadastro desabilitado, `TblUsuario` precisa apenas de leitura. Conceda por tabela, com os menores privilégios para as operações ativas. Valide os privilégios das instruções de reenvio e dos recibos em homologação. Restrinja o firewall às origens autorizadas. [Configuração TLS](DATABASE-TLS.md)

## Render e Vercel

1. Configure um Web Service gratuito do Render na região disponível e autorizada. Use `npm ci --include=dev && npm run build:api`, `npm start` e `/api/health`. Configure `NODE_ENV=production`, `HOST=0.0.0.0`, `COOKIE_SECURE=true`, o perfil TiDB e as origens HTTPS exatas. Guarde as variáveis do banco e o JWT no ambiente protegido do Render. Mantenha o deploy automático desligado. [WebSockets no Render](https://render.com/docs/websocket)
2. Após autorização e com o SHA já na branch remota, use `Publish-HelpDesk.ps1 -Etapa Backend` com o SHA, as origens e o ID do serviço existente. O script solicita a chave do Render de forma oculta, aguarda o SHA Live e valida health check e bloqueio do cadastro. Confirme sempre vínculo, plano e commit. [Deploy por SHA](https://render.com/docs/deploys)
3. Copie `vercel.example.json` para `vercel.json` e preencha o destino HTTPS do rewrite `/api`. Vincule a Vercel ao projeto aprovado. No ambiente protegido do projeto Vercel, configure apenas a variável pública `VITE_SOCKET_ORIGIN` com a URL do backend, sem barra final. O socket usa essa URL diretamente com WSS. O rewrite continua reservado para HTTP. Passe o mesmo valor no PowerShell para a verificação local.
4. Use `Test-Publication.ps1 -Etapa InspecionarUpload` para conferir a lista de inclusão. Verifique que `web/index.html`, `web/vite.config.ts`, `web/src` e manifestos entraram. O repositório não deve enviar código da API, credenciais ou certificados ao build do frontend. Após autorização, use a etapa Frontend do script com o SHA e o ID do projeto vinculado. [Vercel CLI](https://vercel.com/docs/cli/deploy)
5. Valide login, renovação, logout, conta de outro cliente, histórico, reconexão e o handshake WSS direto do domínio aprovado. Mantenha demo pública separada do seed local. Uma futura carga pública deve usar dados próprios, operação restrita no servidor e autorização explícita.

```powershell
.\scripts\Test-Publication.ps1 -Etapa Local
.\scripts\Publish-HelpDesk.ps1 -Etapa Backend -Commit $sha -OrigemApi $api -OrigemWeb $web -ServicoRender $servico -ConfirmarProducao
.\scripts\Publish-HelpDesk.ps1 -Etapa Frontend -Commit $sha -OrigemApi $api -OrigemWeb $web -ProjetoVercel $projeto -ConfirmarProducao
```

A CI roda testes automatizados e builds antes do deploy. A integração requer o Compose local e o seed. A publicação e os testes de homologação continuam sujeitos a autorização.

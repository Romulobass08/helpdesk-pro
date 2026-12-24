# Publicação autorizada

Este roteiro é para um repositório e serviços exclusivos do HelpDesk Pro. Valide cotas gratuitas, permissões e cobertura de testes antes de qualquer publicação. Use Node.js 24 e um lockfile completo. Os modelos mantêm valores reservados. O `vercel.json` mantém o deploy automático desativado.

## TiDB Cloud

O operador confirmou a aplicação das migrações 001–003 em `helpdesk_pro`. O operador também confirmou sete tabelas, dez chaves estrangeiras e quatro categorias, além de TLS, grants e leitura com `hd_api`. A conta usa a matriz por tabela da homologação e a mesma CA do TiDB. O cadastro público fica desabilitado em produção. Leitura com bloqueio, reenvio e atualização de cursores exigem homologação funcional no TiDB em etapa própria. [Matriz de privilégios](../../documentacao/HOMOLOGACAO-TIDB-HELPDESK.md#futura-conta-da-api) · [Configuração TLS](DATABASE-TLS.md)

No PowerShell pessoal, execute `New-TiDBApi.ps1 -ConfirmarCriacao` e digite `CRIAR hd_api helpdesk_pro`. O script usa o prefixo do cofre do migrador, solicita a senha administrativa em prompt oculto e usa a CA existente para verificar a identidade do servidor. A senha de `hd_api` e o segredo JWT são independentes e ficam em `secrets/helpdesk-api.clixml`, protegidos pelo DPAPI. A validação confirma TLS obrigatório, os sete grants exatos e a leitura na sessão da API sem consultar dados da aplicação. O resultado local vincula a conta validada ao cofre para a etapa Render. Conta preexistente é apenas validada. Em caso de falha parcial, preserve o cofre e inspecione a conta antes de aprovar qualquer correção.

## Render e Vercel

1. Use o Web Service existente no Render Free, vinculado à branch `master`. Confira o plano do workspace e a cota de build. Use `npm ci --include=dev && npm run build:api`, `npm start` e `/api/health`. Configure `NODE_ENV=production`, `HOST=0.0.0.0`, `COOKIE_SECURE=true`, o perfil TiDB e as origens HTTPS exatas. A etapa autorizada `ConfigurarRender` carrega o cofre validado, grava as variáveis individualmente no serviço existente e envia a CA como `/etc/secrets/helpdesk-tidb-ca.pem`. Se houver falha parcial, confira as variáveis no painel antes de repetir. Use a mesma sessão Windows do cofre. Mantenha o deploy automático desligado. [WebSockets no Render](https://render.com/docs/websocket)
2. Após autorização e com o SHA em `origin/master`, use `Publish-HelpDesk.ps1 -Etapa PublicarBackend` com o SHA para configurar e publicar apenas o backend. O script solicita a origem do futuro frontend e a chave do Render em prompt oculto, identifica o serviço existente pelo repositório e exige confirmação para configurar e publicar. Ao final, verifica o SHA Live, o health check, o CORS e o bloqueio do cadastro. A etapa `Backend` continua disponível quando o ambiente já está configurado. [Deploy por SHA](https://render.com/docs/deploys)
3. Na etapa de frontend, atualize o destino reservado do rewrite `/api` em `vercel.json`. O arquivo desativa o deploy automático por Git. Use o projeto Vercel existente no plano Hobby e mantenha o deploy automático por Git desativado. Informe `VITE_SOCKET_ORIGIN` no PowerShell para a verificação local com a URL do backend, sem barra final. O script passa esse mesmo valor público ao build da Vercel. O socket usa essa URL diretamente com WSS e o rewrite atende o HTTP.
4. Use `Test-Publication.ps1 -Etapa InspecionarUpload` para conferir a lista de inclusão. Verifique que `web/index.html`, `web/vite.config.ts`, `web/src` e manifestos entraram. O repositório não deve enviar código da API, credenciais ou certificados ao build do frontend. Após autorização, use a etapa Frontend do script com o SHA e o ID do projeto vinculado. [Vercel CLI](https://vercel.com/docs/cli/deploy)
5. Valide login, renovação, logout, conta de outro cliente, histórico, reconexão e o handshake WSS direto do domínio aprovado. Mantenha demo pública separada do seed local. Uma futura carga pública deve usar dados próprios, operação restrita no servidor e autorização explícita.

```powershell
.\scripts\Test-Publication.ps1 -Etapa Local
.\scripts\Publish-HelpDesk.ps1 -Etapa ConfigurarRender -OrigemApi $api -OrigemWeb $web -ServicoRender $servico -ConfirmarAmbienteRender
.\scripts\Publish-HelpDesk.ps1 -Etapa Backend -Commit $sha -OrigemApi $api -OrigemWeb $web -ServicoRender $servico -ConfirmarProducao
.\scripts\Publish-HelpDesk.ps1 -Etapa Frontend -Commit $sha -OrigemApi $api -OrigemWeb $web -ProjetoVercel $projeto -ConfirmarProducao
```

A CI roda testes automatizados e builds antes do deploy. A integração requer o Compose local e o seed. A publicação e os testes de homologação continuam sujeitos a autorização.

# HelpDesk Pro

## Demonstração pública

Abra o [site publicado](https://helpdesk-pro-romulobass08.vercel.app/login) e escolha **Experimentar demonstração**. O botão cria uma sessão individual sem exigir cadastro ou senha. A demonstração oferece chamados fictícios da conta de cliente, com abertura, edição e chat bloqueados. Os perfis de atendente e administrador são exclusivos da homologação privada.


Central de atendimento fictícia para acompanhar chamados e conversar com a equipe em tempo real. Clientes consultam seus próprios chamados. Atendentes acompanham a fila e assumem chamados disponíveis. Administradores podem atualizar qualquer chamado. A conversa tem histórico paginado, presença na sala, indicação de digitação e recibos de leitura.

## Tecnologias

React, Vite, TypeScript, Styled Components, Flexbox, React Router, Axios e Context API. A API usa Node.js 24, Express, Zod, mysql2 e Socket.IO. O Docker Compose local usa MySQL 8.4 com TLS e volume dedicado.

## Executar no Windows

Use PowerShell 5.1 ou superior, Node.js 24, Docker Desktop com Compose e OpenSSL no PATH ou instalado com o Git para Windows. Execute na raiz deste projeto. Na primeira instalação desta revisão, `npm.cmd install` resolve Socket.IO e atualiza o lockfile herdado do Starter. Depois de conferir e versionar esse lockfile, use `npm.cmd ci` em novas instalações.

```powershell
Set-Location C:\Projetos\Portfolio2027\02-helpdesk-pro
npm.cmd install
.\scripts\Initialize-Local.ps1
```

O inicializador usa o `.env.example`, gera os três segredos localmente e prepara o TLS do MySQL. Ele preserva valores válidos em reexecuções. Para reutilizá-lo em outro projeto, leve o script e o gerador TLS adjunto, ajuste o `.env.example` ao Compose e preserve as regras de exclusão dos arquivos locais. Continue com:

```powershell
docker compose up -d --build --wait
npm.cmd run seed
```

Abra [HelpDesk Pro](http://localhost:5175) e consulte `ACESSOS-TESTE.txt` para entrar. O seed cria quatro contas fictícias, incluindo dois clientes independentes, e exemplos de chamados. Ele valida o destino local `localhost:3310/helpdesk_dev`, gera senhas próprias, verifica bcrypt e preserva os dados em reexecuções. A API usa a porta 3002. Na primeira inicialização, o Compose aplica as migrações por ordem. Para aplicar a versão 003 em um volume do próprio HelpDesk Pro já inicializado, use `.\scripts\Update-LocalDatabase.ps1`.

## Testar

```powershell
npm.cmd test
npm.cmd run build
$env:VITE_SOCKET_ORIGIN = 'https://api.example.invalid'
npm.cmd run build:web
Remove-Item Env:VITE_SOCKET_ORIGIN
npm.cmd run test:integration
```

Os testes HTTP precisam de loopback. A integração de autenticação usa os acessos do seed. A integração de chat cria suas próprias contas, categoria e chamado no MySQL do Compose e limpa os registros daquela execução. Para rodar apenas o chat, use `node --import tsx --test scripts/chat.integration.ts` com a API e o MySQL locais ativos. Para conferir manualmente, use perfis separados do navegador para cliente e atendente, abra o mesmo chamado, teste a digitação, envie uma mensagem e confira a leitura. Desative a rede de um perfil, envie pelo outro e confirme o histórico após a reconexão. O segundo cliente deve receber 404 ao tentar abrir o chamado do primeiro.

## Documentação

- [Arquitetura e permissões](docs/ARCHITECTURE.md)
- [Publicação no Render, Vercel e TiDB Cloud](docs/DEPLOYMENT.md)
- [Auditoria e critérios de liberação](docs/AUDITORIA-PRODUCAO.md)
- [Contrato HTTP OpenAPI](docs/openapi.json) e [contrato do Socket.IO](docs/SOCKET-IO.md)
- [Diagnóstico](docs/TROUBLESHOOTING.md) e [decisões técnicas](docs/TECHNICAL-DECISIONS.md)
- [Material de estudo](docs/STUDY-GUIDE.md)

SLA avançado e avaliações ficam para versões futuras. A carga de demonstração desta versão é local. Nenhuma instância pública foi criada.

## Primeiro acesso à demonstração

A tela de acesso é exibida imediatamente. O botão da demonstração é habilitado após a API confirmar a disponibilidade. Falhas transitórias na leitura são recuperadas em até seis tentativas. Se o ambiente continuar indisponível, use **Tentar novamente**. O acesso ao chat e aos chamados continua sujeito às permissões do servidor.

## Vitrine local ampliada

Em desenvolvimento local, a conta demonstrativa mostra uma caixa fictícia isolada com 80 chamados, 15 clientes, seis atendentes, 250 mensagens e histórico em 30 dias. A etapa aguardando resposta aparece na vitrine como detalhe de um chamado em atendimento. A conversa demonstrativa é somente leitura, sem acesso ao socket ou a chamados operacionais. A sessão é habilitada pelo seed local.

O inicializador consolidado está em [Start-PortfolioLocal.ps1](../documentacao/Start-PortfolioLocal.ps1).

### Vitrine interativa

Acesse [a demonstração local](http://localhost:5175/demo) sem credenciais. A fila fictícia reúne 80 chamados, 15 clientes, seis atendentes e 250 mensagens. Abra um chamado simulado, atribua um atendente, envie mensagens dos dois lados e resolva o atendimento para ver os indicadores atualizados. **Restaurar cenário** descarta as alterações. A conversa simulada funciona no navegador sem abrir sessão ou conexão Socket.IO.

O seed local prepara as contas e os registros de integração no MySQL. A carga maior da vitrine é um cenário versionado em código. No ambiente local, o acesso demonstrativo autenticado lê esse cenário por rotas restritas. A central autenticada usa os dados permitidos à sessão e calcula mensagens não lidas a partir dos recibos de leitura, excluindo mensagens do próprio usuário.

O painel operacional agrega categoria, prioridade, equipe e aberturas dos últimos 30 dias por data UTC. O banco operacional não registra o instante da resolução. A série de resoluções e o tempo até resolver aparecem na simulação, que possui datas fictícias explícitas.

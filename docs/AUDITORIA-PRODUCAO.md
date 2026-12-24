# Auditoria antes da publicação

**Resultado: publicação ainda não liberada.** Há validações pendentes na topologia Render/Vercel, no TiDB de destino, no repositório e nas dependências. A análise considerou os 13 testes automatizados, dois testes de integração, builds e testes manuais aprovados pelo proprietário antes destas correções.

## Controles revisados

- **Sessão.** bcrypt com custo 12 e limite de 72 bytes. JWT HS256 com duração de dez minutos, emissor e audiência exigidos e sessão consultada no banco. A renovação usa token opaco com hash, rotação transacional e prazo absoluto. O logout revoga a sessão e o histórico permite reconhecer o cookie anterior durante uma rotação. O cookie tem escopo `/api/auth`, `HttpOnly` e `SameSite=Strict`. Produção exige `Secure`, origens HTTPS exatas e cadastro desabilitado. Revise a renovação simultânea em abas que compartilhem o mesmo cookie durante a homologação do proxy.
- **Autorização.** O servidor obtém o usuário da sessão. Clientes veem os próprios chamados e históricos. Atendentes e administradores podem consultar a fila por política de triagem. Atendentes atualizam os chamados disponíveis ou seus próprios e administradores atualizam toda a fila. Zod valida parâmetros e payloads. SQL vincula os valores e React renderiza mensagens como texto.
- **Socket.IO.** O handshake verifica Origin, JWT, sessão e acesso ao chamado. A room é escolhida no servidor. As permissões são verificadas antes de processar eventos e entregar notificações. Há limite por socket e tamanho máximo de pacote. A presença é efêmera em uma instância. Mensagens e recibos persistem no MySQL, e a reconexão recupera histórico por REST. O teste passa a verificar também a recusa de envio pelo socket depois do logout.
- **Banco.** As migrações 001 a 003 definem índices, chaves estrangeiras e unicidade da mensagem por chamado, autor e referência. O bloqueio do chamado ordena as mensagens dentro da transação. O recibo é monotônico e vinculado à mensagem por chave composta. As listagens usam cursor e `LIMIT` literal, com filtros parametrizados. Valide concorrência, cascata, timezone e planos de consulta no TiDB. [Chaves estrangeiras](https://docs.pingcap.com/tidbcloud/foreign-key/) · [Transações pessimistas](https://docs.pingcap.com/tidbcloud/pessimistic-transaction/)
- **Infraestrutura.** O Compose é local, com portas no loopback e TLS MySQL verificado. O Render recebe REST e WebSocket. O frontend usa `/api` para REST por rewrite e `VITE_SOCKET_ORIGIN` para WSS direto. A configuração evita cache na API. O GitHub Actions valida builds e testes e não executa deploy. Os modelos ainda precisam dos destinos reais aprovados. [WebSockets no Render](https://render.com/docs/websocket) · [Rewrites da Vercel](https://vercel.com/docs/routing/rewrites)

## Correções aplicadas

- **Cadastro no TiDB por ambiente incorreto.** O perfil remoto agora recusa inicialização sem `NODE_ENV=production`, impedindo que a configuração de desenvolvimento habilite cadastro no banco remoto.
- **Health check falso positivo.** A leitura de prontidão passa por tabelas e colunas usadas por sessão e atendimento. A consulta usa `LIMIT 0` para validar o SQL sem percorrer registros. Isso não substitui a conferência das migrações e dos privilégios de escrita. [Health checks do Render](https://render.com/docs/health-checks)
- **Destinos divergentes.** Com `vercel.json` ativo, o build rejeita um primeiro rewrite que não encaminhe `/api` para a mesma origem usada pelo Socket.IO. O preflight confirma CORS e credenciais antes de aceitar o resultado do bloqueio do cadastro no script de publicação.
- **Segredos e CI.** Reforcei as exclusões de certificados, credenciais de clientes e diretórios aninhados. O checkout do CI não persiste credenciais. O build usa a variável pública `HELPDESK_SOCKET_ORIGIN` quando definida no repositório e o endereço reservado para validação sem configuração ativa. O exemplo do Render mantém `'off'` como string no YAML.

## Critérios para liberar

1. Repita a suíte após estas mudanças no PowerShell com loopback e Docker. Confirme a nova validação de logout do socket. Execute `npm.cmd audit --omit=dev --audit-level=high` com acesso ao registro e trate os alertas aplicáveis.
2. Homologue no TiDB autorizado e isolado. Aplique 001 a 003 em ordem, confira `SHOW CREATE TABLE`, `foreign_key_checks`, modo pessimista, UTC e credenciais de menor privilégio. Exercite `UPDATE JOIN` da renovação, deleção em lotes, `FOR UPDATE` concorrente, inserção de recibos e rollback. Não use o seed local em produção.
3. Crie e revise o repositório independente antes de enviar. A pasta auditada ainda não tem Git inicializado. Confira o índice, a visibilidade, o lockfile e a execução do Actions. Verifique a lista de upload da Vercel e mantenha deploy automático desligado nos dois provedores.
4. Valide HTTPS, certificado do TiDB, cookie `Secure` pelo rewrite, WSS direto, origens incorretas e limitação de requisições. Hoje o Express usa o IP da conexão imediata. Atrás dos proxies isso pode agrupar usuários em uma mesma cota. Só configure confiança em proxies após verificar a cadeia direta e a encaminhada, evitando aceitar endereços fornecidos pelo cliente. [Identidade do cliente atrás de proxies](https://expressjs.com/en/security/proxies/)
5. Para demonstração pública, defina contas fictícias e operações restritas antes de distribuir acesso. O plano gratuito do Render pode suspender o serviço por inatividade e não oferece a disponibilidade de uma operação real de suporte. O Hobby da Vercel é voltado a uso pessoal ou não comercial. O orçamento zero limita este roteiro a uma demonstração compatível com os planos gratuitos. [Render Free](https://render.com/docs/free) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)

## Resultados após as correções

| Validação | Resultado |
| --- | --- |
| `npm.cmd test` | 6 aprovados. Os 7 testes HTTP foram bloqueados com `EACCES` no loopback. |
| `npm.cmd run test:integration` | Os 2 casos foram bloqueados por `EACCES` nas portas locais 3002 e 3310. |
| `npm.cmd run build` e `npm.cmd run build:web` | Aprovados. O build de Vercel foi validado com origem reservada. |
| Verificações negativas | O perfil TiDB fora de produção e os destinos REST/WSS divergentes foram rejeitados. |
| Compose e PowerShell | Configuração do Compose e análise sintática dos scripts aprovadas. |
| Segredos | Exclusões verificadas em um repositório descartável. A inspeção dos arquivos da aplicação não detectou padrões usuais de chaves privadas e tokens nos caminhos examinados. |
| `npm.cmd audit` | O registro npm não respondeu neste ambiente. Pendência antes da liberação. |

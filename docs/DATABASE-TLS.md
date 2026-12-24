# TLS do banco de dados

O MySQL 8.4 local e o TiDB Cloud usam o mesmo código de conexão com TLS obrigatório, validação da cadeia e verificação da identidade. A CA e os endereços vêm do perfil correspondente. O erro `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` foi observado quando o MySQL solicitou autenticação completa pela conexão anterior. Com TLS verificado, o driver pode completar a autenticação pelo canal protegido.

## MySQL local

Na raiz do HelpDesk Pro, gere os certificados e atualize os contêineres. Preserve o `.env` existente e o volume `mysql_data`. O Compose fornece as opções TLS e o endereço interno à API automaticamente.

```powershell
.\scripts\New-LocalMySqlTls.ps1
docker compose config --quiet
docker compose up -d --build mysql api
docker compose ps
docker compose exec -T api ./node_modules/.bin/tsx api/check-registration.ts
Invoke-RestMethod http://localhost:3002/api/health
```

O script gera uma CA de desenvolvimento e um certificado para `mysql` e `localhost`. A API recebe somente a CA pública. O MySQL recebe a CA, o certificado e a chave do servidor. A chave da CA fica em `certs/mysql-ca-private`, fora das montagens. Mantenha todo o diretório `certs` sob acesso local restrito. O Docker mantém o volume existente e o MySQL exige TLS no acesso TCP.

O diagnóstico verifica resolução DNS, TLS com identidade, sessão cifrada e o plano do INSERT sem gravar dados. Após o resultado positivo, cadastre uma conta fictícia na interface e entre com ela para validar a gravação real.

### Renovação local

Gere outro conjunto antes da expiração. Para preservar os arquivos atuais, gere em uma pasta de preparação com `-CertificateRoot`, confira os dois nomes verificados pelo script e faça backup dos arquivos anteriores em local privado. Substitua em conjunto os arquivos de `certs/mysql` e recrie os dois serviços com `docker compose up -d --force-recreate mysql api`. Trate o ambiente local como temporariamente indisponível durante a troca da CA.

## TiDB Cloud

Configure a API em um ambiente próprio e separado do Compose local. Use `DB_PROFILE=tidb`, o hostname DNS e a porta fornecidos pelo painel do projeto TiDB Cloud, e um usuário restrito ao banco da aplicação. No plano TiDB Cloud Starter, use o nome de usuário com o prefixo mostrado no painel. Monte a CA indicada pelo provedor no ambiente da API e aponte `DB_TLS_CA_FILE` para seu caminho dentro desse ambiente. Use um hostname DNS para a confirmação de identidade. A CA gerada pelo script local serve ao MySQL do Compose.

Em ambiente autorizado, valide a conexão via health check e valide o esquema separadamente antes do uso. O diagnóstico de cadastro é limitado ao Compose local. [TLS no TiDB Cloud](https://docs.pingcap.com/tidbcloud/secure-connections-to-serverless-clusters/)

# Testar o chat

Os testes unitários usam armazenamento simulado ou conferem a construção SQL. A integração em `scripts/chat.integration.ts` abre sockets reais na API local e valida origem, isolamento, atribuição, reenvio, recibos, presença, digitação e histórico após reconexão.

Suba o Compose e rode `node --import tsx --test scripts/chat.integration.ts` para testar o chat. Ele cria e limpa as próprias contas, categoria e chamado. Para a suíte de integração completa, execute também o seed local, pois o teste de autenticação usa esses acessos, e rode `npm.cmd run test:integration`. Rode a suíte HTTP com `npm.cmd test`. Se aparecer EACCES, confirme loopback e Docker no PowerShell pessoal. Nunca troque a origem local por um serviço público para contornar o problema.

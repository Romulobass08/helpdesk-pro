# Autenticação da conexão

O AuthContext conserva o access token em memória. O cookie HTTP protegido serve para renovação pela API. O navegador envia o access token pelo objeto `auth` durante o handshake Socket.IO. O middleware confere assinatura, emissor, audiência, prazo e sessão persistida. Em seguida, consulta a permissão para o chamado.

Localize `readSession` e `io.use`. Teste sair em uma aba e tentar conversar em outra que usava a mesma sessão. Cookies de renovação e tokens não devem aparecer na URL ou em logs.

# Respostas comentadas

- A room seleciona destinatários depois da autorização. O middleware e as consultas verificam se cada sessão ainda pode participar.
- A interface envia um access token curto pelo handshake. O cookie de renovação permanece no fluxo HTTP pelo proxy.
- A confirmação de envio ocorre depois da transação. A leitura é outro evento, confirmado após o destinatário ter acesso à mensagem.
- A mesma referência do autor no mesmo chamado retorna o registro existente. Uma referência repetida com conteúdo diferente é rejeitada.
- Ao reconectar, o cliente faz novo handshake e recupera pelo MySQL. A paginação mantém acesso às mensagens fora da janela recente.
- O cursor usa o maior valor persistido para resistir a atrasos e múltiplas abas.
- Mais instâncias exigem compartilhar eventos e presença. O MySQL mantém histórico, mas não distribui eventos Socket.IO entre processos.

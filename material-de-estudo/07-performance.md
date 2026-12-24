# Reconexão, paginação e capacidade

Socket.IO tenta reconectar após uma interrupção de rede. O evento `connect` volta a executar no cliente, que recarrega a janela recente do histórico e oferece páginas mais antigas. A ordem e a referência impedem que a interface duplique a mesma mensagem. Presença fica em memória na instância e digitação desaparece após alguns segundos.

Em `Chat.tsx`, observe o ciclo de conexão e limpeza dos listeners. Desligue a rede de uma sessão, envie do outro lado e restaure a conexão. Confirme que o histórico traz os dados persistidos. Aumentar o número de instâncias exige outra decisão de arquitetura e validação do adapter.

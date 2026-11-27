# Google Calendar — conexão persistente

A integração usa OAuth 2.0 server-side, com refresh token criptografado via AES-256-GCM e vinculado ao UID do Firebase Authentication. A página consulta `calendarOAuthStatus` após reabrir e solicita `calendarOAuthToken` quando necessário. Não armazene refresh tokens no navegador, em código-fonte ou em logs.

## Configuração obrigatória

1. No Google Cloud Console, ative **Google Calendar API** e crie um OAuth Client **Aplicativo Web**. Configure a tela de consentimento, os usuários de teste (se aplicável) e a URL de retorno. Para conexões duradouras além do modo de testes, publique o aplicativo OAuth e conclua as verificações exigidas pelo Google para os escopos solicitados.
2. No projeto Firebase correto, configure os secrets com valores reais:

```bash
firebase functions:secrets:set GOOGLE_CALENDAR_CLIENT_ID --project flowtask-81d5f
firebase functions:secrets:set GOOGLE_CALENDAR_CLIENT_SECRET --project flowtask-81d5f
firebase functions:secrets:set GOOGLE_CALENDAR_TOKEN_KEY --project flowtask-81d5f
firebase functions:secrets:set GOOGLE_CALENDAR_REDIRECT_URI --project flowtask-81d5f
firebase functions:secrets:set GOOGLE_CALENDAR_RETURN_URL --project flowtask-81d5f
```

`GOOGLE_CALENDAR_TOKEN_KEY` deve ser **base64 de 32 bytes aleatórios**; nunca copie a chave ao GitHub. O redirect deve corresponder exatamente ao endpoint HTTPS **real** de `calendarOAuthCallback` (para a região padrão: `https://us-central1-flowtask-81d5f.cloudfunctions.net/calendarOAuthCallback` — confirme depois do deploy). `GOOGLE_CALENDAR_RETURN_URL` deve ser a URL HTTPS da aplicação FLOWTASK no Cloudflare, configurada e autorizada pelo proprietário.

3. Publique as Cloud Functions pelo fluxo autorizado, sem substituir regras existentes:

```bash
firebase deploy --only functions:calendarOAuthStart,functions:calendarOAuthCallback,functions:calendarOAuthStatus,functions:calendarOAuthToken,functions:calendarOAuthDisconnect --project flowtask-81d5f
```

4. Publique o frontend atualizado no Cloudflare e confira o domínio autorizado no Firebase Authentication. Se o navegador usa domínio diferente do esperado, revise a URL de retorno.
5. Acesse a aba Calendário, conecte uma vez, aprove os escopos e teste F5, troca de mês, navegador reaberto e renovação após mais de uma hora. Se a conta OAuth estiver em **Testing** com escopos não básicos, o Google pode expirar o refresh token após sete dias: isso não é uma falha do FLOWTASK.
6. Teste desconexão e revogação no Google, bem como a permissão de acesso ao FLOWTASK. Nunca habilite leitura pública em `flowtaskCalendarConnections` ou `flowtaskCalendarOAuthStates`.

Os eventos manuais continuam sendo armazenados no navegador e as preferências de sincronização são locais; conexão persistente não equivale a sincronização com o navegador fechado. A gravação das parcelas do processo no Google Calendar não está ativada por esta alteração.

## Segurança e limitações

- Backend: `functions/googleCalendarOAuth.js`; frontend: `src/components/GoogleCalendarConnection.tsx`.
- O backend pode retornar um **access token de curta duração** ao cliente autenticado, usado para acessar a API Google Calendar. O refresh token permanece cifrado no servidor.
- O refresh token pode ser revogado, expirar por política do Google ou exigir novo consentimento. Nessas situações o usuário verá erro e precisará reconectar.
- **Não presuma publicação** por existir commit: verificar Functions, Cloudflare, consent screen e execução real é obrigatório.

## Diagnóstico de `internal [0]`

O erro genérico não identifica sozinho a causa. No Firebase Console / Google Cloud Logging, confira a revisão ativa e os registros das funções `calendarOAuthStart`, `calendarOAuthStatus`, `calendarOAuthCallback` e `calendarOAuthToken`. A mensagem estruturada `Google Calendar OAuth failure` contém somente operação, etapa e código do SDK. Se não houver registro, examine a inicialização da revisão Cloud Run, a publicação e o acesso da conta de serviço aos secrets. A chave de criptografia precisa ser válida antes do consentimento. Nunca copie valores dos secrets, tokens, código OAuth ou parâmetros de callback para logs, tickets ou chat. Publique as funções e o frontend separadamente; uma correção de interface não configura as credenciais nem substitui um teste OAuth real.

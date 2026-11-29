# Google Calendar no Cloudflare Free
Firebase Spark continua responsável por autenticação e Firestore. Worker separado, sem alterar Zoho.
1. Crie D1 flowtask-calendar-db e aplique schema.sql. Binding CALENDAR_DB.
2. Crie Worker flowtask-calendar-api. Configure Workers Secrets GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET, GOOGLE_CALENDAR_TOKEN_KEY (32 bytes Base64), GOOGLE_CALENDAR_REDIRECT_URI (https://flowtask-calendar-api.yhanrl16.workers.dev/callback), GOOGLE_CALENDAR_RETURN_URL (https://flowtask241.yhanrl16.workers.dev/). Confirme o domínio real antes de publicar; CORS é restrito a esse domínio.
3. Google Cloud: ative Calendar API, configure OAuth Web, URI de redirecionamento exatamente igual. Não é necessário ativar faturamento Firebase. Consentimento em Testing pode expirar refresh token após sete dias.
4. Publique src/index.js com binding D1. Health: https://flowtask-calendar-api.yhanrl16.workers.dev/health. Só publique frontend após health OK.
5. Entre no FLOWTASK e reconecte Calendar. Não envie secrets ao GitHub. Tokens anteriores do Firebase não são migrados.

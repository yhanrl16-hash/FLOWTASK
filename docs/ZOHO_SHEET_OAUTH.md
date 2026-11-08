# FLOWTASK — Integração Zoho Sheet por OAuth 2.0

> **Atualização de novembro/2026 — integração atual Cloudflare Worker.** O fluxo de leitura somente e as Cloud Functions Firebase descritas abaixo são históricos. A integração ativa do frontend usa `src/services/zohoSheet.ts`, `src/services/zohoSyncKey.ts` e o Worker `cloudflare/zoho-worker/src/index.js`. Para atualizações de etapa por chave `Obra+Venda`, reconecte a conta com o escopo `ZohoSheet.dataAPI.READ,ZohoSheet.dataAPI.UPDATE`. A escrita é restrita à coluna de status existente e ao processo cuja `Chave` seja única. Firestore permanece a fonte da etapa; se a Zoho falhar, existe reenvio manual em Configurações → Importação de dados. O envio real depende da publicação do Worker atualizado e autorização Zoho. Veja o [README](../README.md).

## Objetivo e limites da primeira versão

A seção **Configurações → Importação de dados → Zoho Sheet — OAuth 2.0** conecta uma conta Zoho de um administrador do FLOWTASK. Ela permite visualizar, em **somente leitura**, até **100 registros e 20 colunas** de uma aba da Zoho Sheet pelo link/ID da planilha e pelo nome exato da aba (worksheet).

- O **Firestore continua sendo o banco principal** dos processos.
- Nenhuma planilha é importada ou sincronizada automaticamente; a integração não altera dados financeiros.
- Não existem operações de gravar, apagar, sincronizar ou sobrescrever planilhas pela Zoho.
- A conexão é individual por usuário Firebase administrador; um administrador não vê os tokens de outro.
- Não se deve colocar contas Zoho/segredos em `firebase-applet-config.json`, `.env` do Vite, localStorage, repositório ou texto de chat.

## OAuth 2.0 (Server-based) e segurança

Conforme a [documentação oficial da Zoho](https://www.zoho.com/sheet/help/api/v2/), o cliente deve ser do tipo **Server-based Application**, autorizado via `/oauth/v2/auth`, `response_type=code` e escopo **`ZohoSheet.dataAPI.READ`**, com `access_type=offline` e `prompt=consent` para obter refresh token.

1. O botão **Conectar Zoho Sheet** chama `zohoSheetStart` com Firebase Authentication. O backend verifica usuário, perfil administrador, e-mail verificado e departamento ativo.
2. O servidor cria um `state` criptograficamente aleatório de 256 bits; armazena somente SHA-256, UID autorizado e expiração de dez minutos em `flowtaskZohoOAuthStates`.
3. O navegador abre a página oficial da Zoho; o aplicativo não vê a senha nem captura o `Client Secret`.
4. A Zoho retorna o `code` de autorização **ao endpoint HTTPS da Cloud Function**, `zohoSheetOAuthCallback`. O backend consome o `state` de forma transacional e verifica novamente a autorização administrativa.
5. A Cloud Function troca o `code` por tokens, criptografa-os com **AES-256-GCM**, vinculando-os ao UID, e os armazena em `flowtaskZohoConnections`.
6. O backend renova o access token quando necessário; a tela recebe somente estado conectado/desconectado e registros solicitados.
7. **Desconectar** exclui a credencial local e tenta revogar o refresh token na Zoho. Se a revogação remota falhar, remova o acesso também na página **Zoho Accounts → Connected Apps**.

As coleções de estados/tokens não têm permissão direta nas regras Firestore e são protegidas pelo `deny all` padrão. Não as exponha em consultas do frontend, Cloud Functions sem autenticação ou auditorias.

## Configuração necessária (uma vez por projeto Firebase)

**A integração não funcionará em produção antes desta configuração e do deploy.**

1. Acesse [Zoho API Console](https://api-console.zoho.com/) e registre um app **Server-based Application**. Configure o Homepage URL do FLOWTASK e a **Authorized Redirect URI** com a URL HTTPS exata que o Firebase fornecer para a função `zohoSheetOAuthCallback`.
2. No projeto Firebase `flowtask-81d5f`, cadastre via **Firebase CLI/Secret Manager**, sem enviar valores ao GitHub:
   ```bash
   firebase functions:secrets:set ZOHO_CLIENT_ID --project flowtask-81d5f
   firebase functions:secrets:set ZOHO_CLIENT_SECRET --project flowtask-81d5f
   firebase functions:secrets:set ZOHO_TOKEN_ENCRYPTION_KEY --project flowtask-81d5f
   firebase functions:secrets:set ZOHO_REDIRECT_URI --project flowtask-81d5f
   firebase functions:secrets:set ZOHO_APP_RETURN_URL --project flowtask-81d5f
   ```
   - `ZOHO_CLIENT_ID`: Client ID da Zoho, não inventado.
   - `ZOHO_CLIENT_SECRET`: Client Secret do mesmo app.
   - `ZOHO_TOKEN_ENCRYPTION_KEY`: gere uma chave com **32 bytes aleatórios** codificados em base64, por exemplo `openssl rand -base64 32`. Preserve-a no Secret Manager: **alterar a chave invalida as conexões existentes**.
   - `ZOHO_REDIRECT_URI`: URL completa da `zohoSheetOAuthCallback` implantada no Firebase, **idêntica à Redirect URI cadastrada na Zoho**. Em região padrão `us-central1`, costuma seguir o formato `https://us-central1-<PROJECT_ID>.cloudfunctions.net/zohoSheetOAuthCallback`; confirme a URL real após a publicação.
   - `ZOHO_APP_RETURN_URL`: origem HTTPS do aplicativo publicado, por exemplo `https://flowtask.yhanrl16.workers.dev/` (ajuste se usa domínio próprio).

3. O padrão é o datacenter dos EUA: `accounts.zoho.com` → `sheet.zoho.com`. Para contas em outros datacenters, configure **`ZOHO_ACCOUNTS_HOST` no ambiente das Cloud Functions** com um destes hosts permitidos:
   `accounts.zoho.com`, `accounts.zoho.eu`, `accounts.zoho.in`, `accounts.zoho.com.au`, `accounts.zoho.ca`, `accounts.zoho.com.cn`, `accounts.zoho.jp` ou `accounts.zoho.sa`.
   Não escolha a região usando parâmetros enviados pelo navegador. **A conta Zoho, o cliente OAuth e o endpoint precisam usar o mesmo datacenter.**

4. Publique o backend (workflow **Publicar convites Firebase**, ou deploy supervisionado `firebase deploy --only functions --project flowtask-81d5f`) depois de criar os secrets e conferir as permissões de **Cloud Functions, Secret Manager, Firestore e Service Usage**. O frontend só estará utilizável após publicar também o bundle Cloudflare atualizado. Esses dois deploys são independentes.
5. Em **Configurações → Importação de dados**, clique em **Conectar Zoho Sheet** e aprove o escopo de leitura da Zoho. Depois cole o URL da planilha Zoho, informe a aba (como `Sheet1`) e clique **Consultar registros**.
6. Se a Zoho recusar, verifique: domínio regional, redirect URI exata, usuário/planilha compartilhados, escopo `ZohoSheet.dataAPI.READ`, permissões administrativas e bloqueios de API.

## Operações e APIs

| Cloud Function | Tipo | Proteção |
|---|---|---|
| `zohoSheetStart` | Callable | Administrador ativo; inicia autorização; escopo READ |
| `zohoSheetOAuthCallback` | HTTP GET | `state` aleatório, expiração, uso único; code só no servidor |
| `zohoSheetStatus` | Callable | Admin ativo; somente boolean e data |
| `zohoSheetReadRecords` | Callable | Admin ativo; GET da Zoho para `worksheet.records.fetch` com URL de host permitido |
| `zohoSheetDisconnect` | Callable | Admin ativo; descarta credenciais e tenta revogação |

Para consultar os registros, a primeira linha da worksheet deve conter cabeçalhos de coluna. Use uma planilha de **teste sem dados sensíveis** para validar a integração. A Zoho pode limitar chamadas por minuto; o backend reutiliza access tokens válidos, evitando renovar em cada consulta.

## Testes

Execute `npm run check`. Os testes `tests/zohoSheetOAuth.test.mjs` e `tests/zohoSheetClient.test.tsx` cobrem a arquitetura de segurança, a tipagem, o validador de links e a interface. **Eles não testam tokens de produção nem executam OAuth real**; isso só pode ser verificado depois do deploy e consentimento de uma conta Zoho autorizada.

**Atenção:** não utilizar OAuth client-based no navegador para salvar refresh tokens; não alterar Firestore para permitir leitura pública de `flowtaskZohoConnections` e não habilitar sincronização bidirecional sem projeto específico de conciliação/conflitos e trilha de auditoria.

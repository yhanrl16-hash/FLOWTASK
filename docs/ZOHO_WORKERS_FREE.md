# Zoho Sheet OAuth 2.0 no Cloudflare Workers Free — FLOWTASK

## Situação

A implementação deste diretório substitui **somente a integração Zoho** que chamava Firebase Cloud Functions. **O login e Firestore continuam no Firebase Spark**, com as mesmas permissões e validações; o restante das Functions administrativas Firebase não está migrado neste PR.

O Worker não é automaticamente publicado por fazer commit no GitHub. Precisa aplicar o código no Worker Cloudflare existente e publicar o frontend atualizado. A Zoho continua **somente leitura**.

## Recursos existentes no Cloudflare

- Worker: `flowtask-zoho-api`
- Endpoint: `https://flowtask-zoho-api.yhanrl16.workers.dev`
- D1: `flowtask-zoho-db`, binding do Worker: **`ZOHO_DB`**
- Homepage FLOWTASK: `https://flowtask.yhanrl16.workers.dev/`
- Redirect URI Zoho: `https://flowtask-zoho-api.yhanrl16.workers.dev/callback`

**Não envie tokens nem secrets para GitHub, chat, prints ou console de navegador.** Um Client Secret foi exibido em uma captura anterior: revogue-o/regenere-o na Zoho. Torná-lo um Secret no Cloudflare não invalida o valor exposto.

## Etapa 1 — Secrets (Worker → Settings → Variables and Secrets)

| Nome | Tipo | Valor |
| --- | --- | --- |
| `ZOHO_CLIENT_ID` | Secret | Client ID da Zoho |
| `ZOHO_CLIENT_SECRET` | Secret | Client Secret novo da Zoho, nunca o exposto |
| `ZOHO_TOKEN_ENCRYPTION_KEY` | Secret | 32 bytes aleatórios em base64 (por exemplo `openssl rand -base64 32`) |
| `ZOHO_REDIRECT_URI` | Secret | `https://flowtask-zoho-api.yhanrl16.workers.dev/callback` |
| `ZOHO_APP_RETURN_URL` | Secret | `https://flowtask.yhanrl16.workers.dev/` |

Opcional: `ZOHO_ACCOUNTS_HOST`, normalmente `accounts.zoho.com`; usar o datacenter Zoho correto se a conta for europeia, indiana etc. Nunca trocar a chave `ZOHO_TOKEN_ENCRYPTION_KEY` enquanto houver conexões em produção sem planejar reconexão.

## Etapa 2 — Criar as tabelas no D1

Abra **Cloudflare → Storage & databases → D1 → flowtask-zoho-db → Console**.

Execute o SQL integral de [`cloudflare/zoho-worker/schema.sql`](../cloudflare/zoho-worker/schema.sql). Na versão que aceita colar múltiplos comandos, execute o bloco todo; se não, execute cada `CREATE TABLE`, `CREATE INDEX` e `DELETE` separadamente.

Alternativa via Wrangler, após autenticar na conta correta:

```bash
npx wrangler d1 execute flowtask-zoho-db --remote --file=cloudflare/zoho-worker/schema.sql
```

Verifique que há duas tabelas: `zoho_states` e `zoho_connections`. **Omitir a criação das tabelas impedirá o OAuth.**

## Etapa 3 — Publicar o código do Worker

No Worker Cloudflare **`flowtask-zoho-api` → Edit code**, substitua o código de exemplo *Hello World* pelo conteúdo **integral** de [`cloudflare/zoho-worker/index.js`](../cloudflare/zoho-worker/index.js) e clique em **Deploy**. Não cole o código no Worker principal `flowtask`.

Se optar por deploy via Wrangler, configure **um projeto Worker separado**, com o mesmo nome e binding D1; nunca associe indevidamente a pasta frontend principal à API OAuth.

Teste a rota pública:

`https://flowtask-zoho-api.yhanrl16.workers.dev/health`

Esperado: `{"ok":true,"service":"flowtask-zoho-api"}`. Se vier *not_configured*, confira os Secrets e o binding. Se vier *Hello World*, a versão OAuth não foi publicada.

## Etapa 4 — Publicar o frontend do FLOWTASK

O frontend novo em `src/services/zohoSheet.ts` usa a URL `flowtask-zoho-api.yhanrl16.workers.dev` com `Authorization: Bearer <Firebase ID token>`. Não usa Firebase Callable Functions para Zoho. Teste `npm run check`, faça revisão e mescle a branch de integração. Publique o frontend no Cloudflare somente após o backend estar operacional.

## Etapa 5 — Autorizar o Zoho

No site FLOWTASK, entre com administrador ativo, política de privacidade aceita, vá a **Configurações → Importação de dados → Zoho Sheet → Conectar Zoho Sheet**.

1. O Worker valida o JWT Firebase (assinatura RSA Google, `iss`, `aud`, `exp`).
2. Ele lê perfil, departamento e aceite no Firestore via token do próprio usuário e regras já existentes.
3. Cria `state` aleatório, guarda apenas hash com expiração em D1.
4. Redireciona para a Zoho com escopo `ZohoSheet.dataAPI.READ`.
5. O callback consome state uma única vez, troca o código no servidor e criptografa access e refresh token AES-256-GCM.
6. A interface exibe `Conectado`; informe ID/URL da planilha e worksheet para visualizar até 100 registros, sem alterações no Firestore.
7. Desconectar descarta os tokens locais e tenta revogar o refresh token remoto.

**Exclusão remota:** se houver problema de revogação, exclua também em **Zoho Accounts → Connected Apps**.

## Segurança, limites e implantação

- CORS permite apenas `https://flowtask.yhanrl16.workers.dev`.
- A autorização ocorre **no servidor**, não basta ocultar um botão de administrador na tela.
- O Worker obtém as chaves públicas oficiais de assinatura Firebase e verifica os tokens; as consultas ao Firestore respeitam as regras de acesso existentes.
- O worker só faz POST autenticado a `/api/status`, `/api/connect`, `/api/records` e `/api/disconnect`; e GET público a `/callback` e `/health`.
- Tokens Zoho nunca retornam ao cliente; `zoho_connections` armazena ciphertext e expiração, não credenciais em texto simples.
- A Zoho Sheet Data API usa **POST**, inclusive `worksheet.records.fetch`, com o escopo apenas `READ`.
- O cadastro OAuth do Zoho deve usar **Server-based application**, com o Redirect URI exatamente igual ao publicado.
- O Worker Free e o D1 Free têm cotas. Evitar uso alto sem monitoramento.
- Se usar domínio próprio para o FLOWTASK, ajuste explicitamente o `EXPECTED_ORIGIN` do Worker, `ZOHO_APP_RETURN_URL` e o deploy frontend antes de publicar; não liberar CORS genérico (`*`).

## Diagnóstico rápido

| Mensagem | Verificação |
| --- | --- |
| `internal [0]` / `Verificação indisponível` no frontend antigo | Ele ainda usa Firebase Callable Functions; requer o frontend migrado e publicado |
| `Worker Zoho indisponível` | Worker não publicado, CORS ou domínio diferente |
| `Integração Zoho não configurada` | Secrets ou binding D1 não configurados |
| `Serviço Zoho temporariamente indisponível` | Verifique Logs do Worker, tabelas D1 e rede; não exponha secrets nos logs |
| `Sua sessão não está autorizada` | Firebase Auth, política aceita, administrador ativo, token assinado |
| `A Zoho não retornou registros` | Aba incorreta, cabeçalhos ausentes ou permissões da planilha |

Referências oficiais: [Zoho Sheet API v2](https://sheet.zoho.com/help/api/v2/), [Firestore REST API e autenticação](https://firebase.google.com/docs/firestore/use-rest-api).

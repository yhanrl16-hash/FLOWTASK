# Worker gratuito: OAuth Zoho Sheet privado do FLOWTASK

**Implementação:** `cloudflare/zoho-worker/src/index.js`.

- Worker já criado no painel: `flowtask-zoho-api`
- URL de produção: `https://flowtask-zoho-api.yhanrl16.workers.dev`
- D1 existente: `flowtask-zoho-db`, binding **`ZOHO_DB`**
- Frontend FLOWTASK: `https://flowtask.yhanrl16.workers.dev/`
- Callback oficial da Zoho: `https://flowtask-zoho-api.yhanrl16.workers.dev/callback`
- Projeto de autenticação (sem Blaze): `flowtask-81d5f` Firebase Spark

## Primeiro: configure os Secrets na interface do Cloudflare

No Worker `flowtask-zoho-api`, abra **Settings → Variables and Secrets** e configure todos como **Secret**:

| Nome | Valor |
|---|---|
| `ZOHO_CLIENT_ID` | Client ID do app Server-based cadastrado na Zoho |
| `ZOHO_CLIENT_SECRET` | **Novo** Client Secret (o antigo apareceu numa captura e deve ser invalidado) |
| `ZOHO_TOKEN_ENCRYPTION_KEY` | 32 bytes criptograficamente aleatórios codificados em base64 |
| `ZOHO_REDIRECT_URI` | `https://flowtask-zoho-api.yhanrl16.workers.dev/callback` |
| `ZOHO_APP_RETURN_URL` | `https://flowtask.yhanrl16.workers.dev/` |

Para gerar uma chave localmente: `openssl rand -base64 32`. Guarde-a com segurança. Não mude o valor depois de vincular contas ou os refresh tokens ficarão ilegíveis.

Se sua conta Zoho estiver em outro datacenter, configure `ZOHO_ACCOUNTS_HOST` (texto normal) para o domínio oficial da conta, por exemplo `accounts.zoho.com`, `accounts.zoho.eu` ou `accounts.zoho.in`; o código só aceita domínios oficiais explicitamente permitidos.

## Publicar o código no Worker

**A simples criação do Worker/D1 e dos Secrets não publicou esta integração.** É necessário substituir o Hello World pelo conteúdo completo de `src/index.js`, via **Workers & Pages → flowtask-zoho-api → Edit Code**, e clicar em **Deploy**.

Se preferir Wrangler, edite `wrangler.toml` usando o UUID *real* do D1 obtido no painel, preservando os Secrets já cadastrados. `npx wrangler deploy` exige autenticação na conta Cloudflare correta. **Não recrie o Worker nem o D1, e não publique um novo Worker com nome diferente**.

O código inicializa duas tabelas no D1 no primeiro acesso à API (não precisa criar tabelas manualmente):

- `zoho_oauth_states`: state SHA-256 de uso único e expiração de dez minutos.
- `zoho_connections`: tokens cifrados AES-256-GCM e vinculados ao UID Firebase.

Atenção: o Worker consulta perfis/departamentos/política de aceite no Firestore através do **ID token do próprio usuário**. As regras Firestore precisam estar implantadas, com o acesso autorizado ao usuário; **não abra regras nem envie contas de serviço**.

## Zoho API Console

Crie **Server-based Applications** com **Authorized Redirect URI** exatamente igual a `https://flowtask-zoho-api.yhanrl16.workers.dev/callback`. O único escopo solicitado é `ZohoSheet.dataAPI.READ`.

## Teste seguro

1. Visite `https://flowtask-zoho-api.yhanrl16.workers.dev/health`, que deve responder JSON `{"ok":true,"service":"flowtask-zoho-api"}`.
2. Sem autenticação, uma solicitação POST a `/api/status` deve retornar 401/403, nunca dados do usuário.
3. No FLOWTASK, um **administrador ativo** entra em **Configurações → Importação de dados → Zoho Sheet**, clica **Conectar Zoho Sheet** e autoriza a conta Zoho.
4. Abra uma planilha privada **à qual essa conta Zoho já tenha acesso**; cole o link `https://sheet.zoho.com/sheet/open/RESOURCE_ID/sheets/Sheet1` e informe a aba `Sheet1`.
5. Clique em **Consultar registros**. A API usa `worksheet.records.fetch`, exibindo prévia limitada a 100 linhas, 20 colunas, 500 caracteres por célula; nenhuma alteração ou importação automática é feita.

A conta Zoho **não precisa tornar a planilha pública**: a autorização dá acesso apenas aos recursos que ela já consegue ler.

Se o backend retornar `403`, confira o login no FLOWTASK, perfil administrador, aceite da política e permissões atuais do Firestore. Se retornar `502`, confira OAuth, região, permissões da planilha, identificação da aba e cabeçalho da primeira linha.

## Segurança e limites

- JWT Firebase verificado criptograficamente com chaves públicas oficiais do Google, emissor, projeto, expiração e e-mail confirmado; perfil `Administrador`, departamento ativo e aceite de política checados no Firestore.
- Origem CORS restrita à URL exata do FLOWTASK, sem permitir `*`. CORS sozinho não substitui assinatura JWT.
- OAuth state aleatório de 256 bits, persistido apenas como hash e **consumido atomicamente**.
- Tokens armazenados cifrados no D1; não são enviados ao navegador ou ao Firestore.
- Endpoints de planilha são somente leitura. `worksheet.records.fetch` utiliza HTTP POST por especificação da Zoho, mas **não grava na planilha**.
- O fluxo **não sincroniza nem importa** cadastro ou processos para o banco principal.
- Em uma futura auditoria: tratar concorrência de refresh tokens, apagar estados expirados com rotina periódica, revalidação da autorização administrativa no retorno do OAuth e limitação de taxa por conta/IP.
- O fluxo pressupõe um único datacenter Zoho por Worker, conforme `ZOHO_ACCOUNTS_HOST`.
- Nenhum deploy em Cloudflare, Firebase ou produção é executado apenas pelo commit GitHub.

Documentação oficial: https://www.zoho.com/sheet/help/api/v2/ e https://firebase.google.com/docs/auth/admin/verify-id-tokens

## Sincronização de etapa por Chave Obra + Venda

Após atualizar `src/index.js` no Worker de produção, **desconecte e conecte novamente a conta Zoho** em Configurações → Importação de dados para conceder `ZohoSheet.dataAPI.READ,ZohoSheet.dataAPI.UPDATE`. O escopo anterior de somente leitura não permite atualizar a planilha. O Worker só aceita a rota `POST /api/update-stage` de um administrador ativo autenticado e só altera a coluna `STATUS DO PROCESSO` ou `STATUS DO PROCESSO DE DISTRATO` de **uma linha existente** identificada pela coluna `Chave` (por exemplo, `A45656`). Se a chave estiver repetida ou não existir, nenhum dado é escrito.

Os vínculos Zoho (link, aba, linha de cabeçalho e coluna de status) estão em `flowtask_zoho_targets_v1` no navegador do administrador; configure a categoria correta no painel. Ao alterar uma etapa, o Firestore salva primeiro; se a Zoho falhar, o usuário recebe uma notificação e o administrador pode usar **Reenviar etapa pela Chave**. Não existe transação atômica Firestore+Zoho.

A opção **Exportar CSV na estrutura original da Zoho** lê os registros e os cabeçalhos da aba vinculada, respeita a ordem original retornada e substitui apenas a coluna de status na **cópia CSV** dos processos correspondentes. Não envia ou adiciona linhas à Zoho. A ferramenta bloqueia exportação truncada, chaves duplicadas e ausência da coluna de status. Não substitui backup integral em JSON.

**Atenção ao ambiente:** o código atual restringe `ORIGIN` e `ZOHO_APP_RETURN_URL` ao URL `https://flowtask241.yhanrl16.workers.dev`. Se o frontend de produção utilizar outro domínio, valide a origem e o retorno autorizados antes do deploy; não altere CORS para `*`. O `wrangler.toml` contém um placeholder de ID D1, portanto use o ID real da conta para publicar. Não cole segredos no repositório.

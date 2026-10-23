# FLOWTASK — convites, remoção e Firebase

## Precisa criar o usuário no Firebase primeiro?

**Não.** O administrador pode autorizar nome, e-mail, papel e departamento no painel do FLOWTASK (registro `flowtaskInvitations`). A identidade do Firebase Authentication é criada/identificada depois, quando a pessoa acessa com Google ou cria uma senha e verifica o e-mail. O cadastro só ganha perfil em `flowtaskAccounts` depois do vínculo/ativação.

Quem tenta fazer o primeiro acesso sem convite pode aparecer em `flowtaskAccessRequests` para aprovação.

## Exclusão pelo administrador

Na página de Usuários e departamentos, o administrador pode solicitar a remoção de:

- **Usuário cadastrado:** remove o perfil `flowtaskAccounts`, convite legado, solicitações relacionadas, convites seguros vinculados e identidade no Firebase Authentication.
- **Convite pendente:** remove convite legado e quaisquer convites seguros vinculados ao e-mail; não exclui uma conta já aprovada.
- **Solicitação de acesso:** remove o registro indicado e a identidade do Firebase Authentication, desde que não exista perfil autorizado para aquele e-mail (nesse caso, remova primeiro o usuário).

Exige confirmação explícita `EXCLUIR`, sessão de administrador ativo e autenticado com e-mail verificado. O administrador principal e a própria sessão em uso são protegidos. A criação automática da conta do segundo administrador foi desabilitada para evitar a recuperação de acesso após a exclusão; um novo acesso deverá ocorrer via convite, como para outros usuários.

A operação é feita exclusivamente pela Firebase Cloud Function `removeManagedAccess`; o frontend nunca recebe credenciais do Admin SDK. O serviço mantém um evento em `flowtaskAccessRemovalAudit` (acessível apenas a serviços privilegiados). A operação **não apaga** processos, documentos, comentários, auditorias de processos, nem registros legais de ciência das políticas.

A exclusão da identidade ocorre após retirar os registros de autorização; se a exclusão no Authentication falhar, o erro informa que a remoção foi parcial, exigindo verificação no console Firebase. A identidade poderá ser criada novamente pelo titular, mas o acesso aos dados do FLOWTASK continua dependendo de uma nova autorização.

## Publicação e verificação

1. Verificar GitHub Actions: `Verificar compilação FLOWTASK`, incluindo `node --check functions/index.js` e `tests/accessRemovalIntegrity.test.mjs`.
2. **Publicar primeiro `firestore.rules`** em `Actions > Publicar regras Firestore FLOWTASK`, confirmando sucesso. As regras novas impedem que um administrador secundário excluído se recadastre automaticamente.
3. Publicar as **Cloud Functions** por `Actions > Publicar convites Firebase > Run workflow`, após confirmar que `FIREBASE_SERVICE_ACCOUNT_FLOWTASK` tem as permissões necessárias. Essa publicação não acontece com o build do Cloudflare.
4. Publicar o frontend no Cloudflare e verificar o comportamento com contas de teste, sem excluir dados reais na validação.

Cloud Functions, Firestore Rules e Cloudflare são implantações independentes. Não considerar uma alteração ativa em produção apenas por existir commit em `main`.

**Atenção:** se a publicação das regras falhar, não habilite a exclusão de administradores secundários em produção, pois a versão antiga das regras pode permitir que se cadastrem novamente. Verifique também permissões da API Firebase Rules no IAM.

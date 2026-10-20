# Ativação do gerenciamento de login FLOWTASK

O código usa o projeto gratuito `flowtask-81d5f`, no plano Spark, configurado em `firebase-applet-config.json`. Não armazena senhas no aplicativo. O diretório de acessos e departamentos fica nas coleções Firestore `flowtaskAccounts`, `flowtaskInvitations` e `flowtaskDepartments`.

## Configuração necessária pelo proprietário do Firebase

1. No projeto Firebase correto, ative Authentication > Sign-in method > Google. Para senha, ative também Email/Password. Configure a política de senhas do Firebase (o formulário solicita ao menos oito caracteres).
2. Em Authentication > Settings > Authorized domains, adicione o domínio de publicação e o da prévia. Mantenha os já autorizados.
3. Crie o Cloud Firestore no banco `(default)`, escolhendo a região e conferindo o plano/cotas. Nunca use regras de teste abertas.
4. Publique `firestore.rules`: copie o conteúdo para Firestore > Rules > Publish. Se o projeto já serve outras aplicações, revise e integre as regras de cada aplicação antes da publicação: este arquivo nega as coleções não declaradas. Uma regra genérica permissiva já existente precisa ser removida, pois permissões do Firestore são cumulativas.
5. Alternativamente, com Firebase CLI autenticada no computador do proprietário, execute `firebase deploy --only firestore:rules --project flowtask-81d5f` neste repositório.
6. Abra o aplicativo com `yhanrl16@gmail.com`, a conta indicada como administrador inicial. É obrigatório comprovar esse e-mail via Google ou senha com verificação. A criação inicial é uma transação protegida por essa identidade; não é concedido administrador ao primeiro visitante anônimo. Se o e-mail inicial precisar mudar, altere a constante `INITIAL_ADMIN_EMAIL` e todas as referências correspondentes em `firestore.rules` antes de publicar ambos.
7. O primeiro acesso cria o perfil do administrador e os departamentos já fornecidos pelo aplicativo. Acesse **Usuários e departamentos**. Cadastre nome, e-mail, perfil e departamento para cada usuário.
8. O cadastro autoriza o acesso, mas não envia convites automaticamente. Informe o endereço do aplicativo ao usuário. Ele entra com Google ou ativa sua própria senha; neste último caso, recebe a verificação do Firebase. Recuperação de senha é solicitada pelo próprio usuário.

## Comportamento

- Nenhum visitante entra no painel sem autenticação, e-mail verificado, perfil ativo e departamento ativo.
- A criação da identidade no Firebase Auth, sozinha, não autoriza acesso ao aplicativo: é necessário o cadastro administrativo.
- Somente administradores podem alterar autorizações, perfis e departamentos. A identidade original do administrador não pode ser desativada ou removida pelo painel. Alterações administrativas são verificadas novamente pelas regras do servidor.
- A troca de usuário de demonstração foi removida. O usuário não pode escolher seu próprio perfil.
- Desativar um usuário ou departamento bloqueia a entrada e a permanência na interface. A conta de autenticação não é excluída. A verificação de perfil em tempo real não substitui regras de autorização dos serviços de dados.
- Sem as regras/coleções disponíveis, a tela permanece bloqueada; não existe senha padrão ou fallback local.
- Departamentos usam nomes estáveis. É possível adicionar e desativar; renomear requer migrar referências e não é feito neste painel.

## Limite de proteção dos processos existentes

Esta mudança centraliza **identidades e autorização de acesso**, não migra os processos, documentos, planilhas ou seus backups. Os registros do FLOWTASK ainda usam o armazenamento do navegador e as integrações existentes. Uma pessoa com acesso ao perfil do navegador pode acessar arquivos e armazenamento local; o login não criptografa esses registros. O controle de papel/departamento do diretório não é uma garantia de autorização de cada operação sobre processos locais. Para confidencialidade e separação de dados por departamento, é necessária uma etapa específica de migração para banco com regras no servidor, armazenamento protegido de documentos e revisão das permissões do Google Sheets. Não publique dados de clientes como arquivos estáticos no repositório.

## Validação antes do uso real

Teste em dois navegadores: administrador, usuário autorizado, usuário sem convite, conta desativada, departamento desativado, tentativa de autopromoção e troca de e-mail. Valide regras no emulador Firebase antes de produção. A geração e a compilação deste código não publicam as regras automaticamente e não equivalem a teste integrado com o Firebase real.


## Conta Google compartilhada com o Sheets (v0.2.3)

- Entrar com Google solicita também as permissões de planilhas e arquivos criados pelo aplicativo. A credencial OAuth é reaproveitada pelo painel do Sheets; não há um segundo seletor de conta enquanto ela estiver válida.
- Ative a Google Sheets API no mesmo projeto Google Cloud e configure a tela de consentimento OAuth com os escopos `spreadsheets` e `drive.file`. Em modo de teste, inclua os usuários autorizados como usuários de teste.
- Depois de recarregar a página ou expirar a credencial, clique em **Autorizar Sheets com minha conta**. A reautenticação exige a identidade do usuário já conectado; outra conta não substitui o login do FLOWTASK. Para contas criadas com senha, o Google precisa corresponder à mesma identidade do Firebase; se necessário, entre novamente pelo botão Google na tela de login.
- **Desconectar Sheets** remove a credencial em memória e mantém a sessão no aplicativo. Sair do FLOWTASK também invalida a credencial. Tokens OAuth nunca são gravados no armazenamento do navegador.
- A planilha pode continuar com acesso Restrito, compartilhada com o e-mail do login. A escrita exige permissão de Editor. O cadastro no FLOWTASK não concede automaticamente acesso a arquivos do Drive.
- Verificação local: `node tests/googleAuth.test.mjs`. Os testes simulam o Firebase e não substituem a validação real do consentimento e das permissões da planilha.

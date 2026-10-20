# Diretriz de evolução e autorização do FLOWTASK

## Regra obrigatória para novas funcionalidades
1. Toda nova ação que **altere dados** (criar, editar, excluir, aprovar, transferir, importar, sincronizar ou outra) deve ter permissão explícita em `PROCESS_PERMISSIONS` em `src/services/accessPolicy.ts`. A autorização deve ser configurável pelo administrador em **Configurações → Usuários e departamentos**.
2. Validar a permissão **antes de executar a operação**, não apenas ocultar botões. A validação também deve existir nas regras do Firestore ou serviço responsável pela persistência; restrições somente no React não garantem segurança.
3. Toda informação nova de processo deve ser integrada, conforme aplicável, a **cadastro, edição, detalhes, relatórios, exportação, persistência e auditoria**, sem apagar dados preexistentes.
4. Bloqueios do Sistema S pertencem ao cadastro do **titular**. Não são permissões de usuários e não podem ser confundidos com autorização de acesso.
5. Configurações administrativas devem permanecer centralizadas na aba **Configurações**; informações do produto e histórico de versões ficam em **Sobre o FLOWTASK**.
6. A versão e o histórico devem ser atualizados em `src/services/releaseNotes.ts` quando houver publicação. Não afirmar publicação antes do deploy.
7. Ações desconhecidas são negadas por `authorizeProcessAction`. Novas ações exigem registro e testes; não há descoberta automática de novos recursos.
8. Antes de integrar à branch principal, testar permissões para administrador e usuário sem autorização, importação, exportação e os fluxos de edição.

## Limites atuais
A política central organiza os principais handlers de processo, mas ainda é necessário revisar **todas as rotas alternativas de gravação e os relatórios com valores financeiros**, além de implementar controles de autorização na camada persistente. Não considerar o modelo de acesso integralmente seguro até concluir essa auditoria.

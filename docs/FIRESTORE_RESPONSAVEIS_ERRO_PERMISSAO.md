# FLOWTASK — erro ao mudar para Arquivo: responsáveis e Firestore

## Diagnóstico

Na interface antiga aparecia:
`Aguarde carregar os responsáveis por tipo de processo antes de alterar etapas. Missing or insufficient permissions.`

A interface escutava `flowtaskSettings/processAssignees` via `onSnapshot`. Quando o Firestore negava a leitura, `assigneeRulesReady` permanecia `false` e o código bloqueava **toda** movimentação, inclusive a etapa **Arquivo**, que não depende de reassociação do responsável.

O repositório já inclui, em `firestore.rules`, o bloco exato:
```text
match /flowtaskSettings/processAssignees {
  allow read: if active();
  allow create,update: if admin() && ...; // ver validações completas em firestore.rules
  allow delete: if false;
}
```

Isso **não prova** que a regra publicada no projeto Firebase real esteja atualizada. O workflow de verificação de build não publica regras, mas há um segundo workflow `Publicar regras Firestore FLOWTASK` que pode ser executado manualmente ou dispara quando `firestore.rules` muda na `main`.

## Ajuste do aplicativo

- Enquanto a configuração ainda carrega: aguarda a resposta, como antes.
- Se a leitura **falhar**: mostra alerta persistente e no modal, **não inventa um responsável**, mantém o responsável atual e permite a movimentação se o usuário já tiver a permissão normal de alterar processos.
- Não flexibiliza autenticação, acesso a processos, gravação no banco ou regra de administrador.
- Registra no histórico de mudança de etapa e na auditoria que o responsável foi preservado por indisponibilidade da configuração.
- O cadastro segue a mesma regra: se o mapa estiver indisponível, não muda o responsável já selecionado.
- Para configurar responsáveis, o administrador ainda precisa que o Firestore permita leitura e escrita segundo as regras atuais.

## Publicar a regra, se ela ainda não estiver no Firebase

1. Confirme qual **projeto Firebase real** é usado pelo FLOWTASK. Não edite regras de outro projeto.
2. Compare no Firebase Console, em **Firestore Database → Rules**, a regra publicada com a seção `match /flowtaskSettings/processAssignees` do `firestore.rules` do GitHub.
3. Se o bloco ainda não estiver publicado, use **GitHub → Actions → Publicar regras Firestore FLOWTASK → Run workflow**, selecionando a branch `main`. Verifique a conclusão **verde** do job. O workflow exige que o segredo `FIREBASE_SERVICE_ACCOUNT_FLOWTASK` esteja corretamente cadastrado e valida o projeto `flowtask-81d5f`. Não compartilhe esse segredo em conversas. Ele publica o arquivo completo `firestore.rules` da `main`, por isso revise antes se o Firebase Console contém regras mais recentes que ainda não foram versionadas. Também é possível publicar pelo CLI, na pasta do repositório, após autenticação e escolha explícita do projeto:

   ```bash
   npx firebase-tools deploy --only firestore:rules --project flowtask-81d5f
   ```

   Alternativamente, edite e publique as regras pela interface do Firebase Console. **Não** use `allow read: if true`, `allow write: if true` ou regra global `allow read,write: if request.auth != null`.

4. Recarregue o aplicativo (uma assinatura `onSnapshot` encerrada após erro pode precisar de nova sessão de página). Confira que a configuração de responsáveis carrega e que a transição de **Processo Aprovado → Arquivo** termina sem aviso.
5. Se continuar `permission-denied` mesmo com as regras corretas, verifique a própria condição `active()`: conta autenticada, e-mail verificado, perfil e departamento ativos, UID/e-mail correspondentes, troca de senha pendente e aceite vigente. **Não contorne essas condições**, pois elas são pré-requisitos de autorização do banco.

**Limite de implantação:** este pull request corrige o código no GitHub; o deploy do frontend e do Firestore real requer as credenciais e a infraestrutura do proprietário. Não afirmar que produção foi corrigida sem verificar ambos.

## Regressões

O teste `tests/assigneePermissionFallback.test.ts` cobre a indisponibilidade do mapa, preservação do responsável, aviso ao usuário, exigência das permissões originais para alterar etapas e a manutenção da regra restritiva do Firestore.

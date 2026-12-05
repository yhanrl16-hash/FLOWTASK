# FLOWTASK — Publicação do aceite obrigatório no login

## Comportamento implementado

1. O usuário autentica sua conta Google ou e-mail/senha e passa pela autorização de acesso existente.
2. O FLOWTASK consulta **diretamente ao servidor Firestore** o registro de ciência/aceite da edição da política vigente.
3. Sem registro válido, o aplicativo apresenta a íntegra das cinco políticas e dois checkboxes inicialmente desmarcados: concordância com os termos e ciência da privacidade.
4. Somente após marcar ambos os checkboxes e confirmar é registrado um documento imutável no Firestore em
   `flowtaskPolicyAcceptances/{uid}_{policyVersion}`, contendo `uid`, `email`,
   `policyVersion` e `acceptedAt` (timestamp definido pelo servidor).
5. Após confirmação do servidor, o aplicativo libera a interface. A recusa permite sair ou trocar de conta.
6. Uma nova versão da política exige outro registro, sem sobrescrever a ciência anterior.

**Importante:** o aceite corresponde às condições de utilização e à ciência dos documentos.
Ele **não** constitui necessariamente consentimento como base legal da LGPD.

## Revisão de 05/12/2026 — bloqueio de publicação até aprovação

A edição 2026-12-05-02 substitui o termo preliminar da edição proposta 01, que não foi publicada. Contém 20 cláusulas e nove declarações individuais. É uma proposta sujeita a aprovação jurídica e do controlador. Não integrar nem publicar enquanto não forem confirmados controlador, canal oficial, encarregado quando aplicável, bases legais, destinatários e matriz de retenção. Preparar homologação e publicar frontend e regras coordenadamente; versões divergentes podem bloquear acessos. O registro existente continua armazenando uma manifestação conjunta de ambos os checkboxes por versão, não dois registros autônomos. Não apagar os aceites históricos.

## Implantação — necessárias duas publicações

O Cloudflare Pages publica o frontend, mas **não publica as regras do Firestore**.

- [ ] Revisar o conteúdo da política, controlador, canal de privacidade e vigência.
- [ ] Publicar a atualização do aplicativo web contendo `PolicyAcceptanceGate.tsx`,
      `policyAcceptance.ts`, `AccessGate.tsx` e `flowtaskPolicies.ts`.
- [ ] Publicar o arquivo `firestore.rules` atualizado no projeto Firebase correspondente
      (por exemplo, `firebase deploy --only firestore:rules --project <ID_DO_PROJETO>`
      executado em ambiente com autorização adequada).
- [ ] Testar com uma conta autorizada que ainda não aceitou e verificar o registro no
      Firestore: `flowtaskPolicyAcceptances/<UID>_2026-12-05-02`.
- [ ] Testar a reconexão após recarregar a página, recusa com logout, conta desativada e
      usuário de outro departamento.
- [ ] Confirmar que acessos diretos a processos no Firestore são negados antes do aceite.
- [ ] Testar com usuários administradores e não administradores para evitar bloqueios involuntários.

**Atenção à ordem:** frontend com aceite **sem** regras novas não conseguirá gravar o
documento; regras novas **antes** do frontend vão restringir acesso aos documentos
até o aceite ser concluído. Planeje as duas publicações juntas e teste antes com
um ambiente de homologação. Não remova a exigência como correção temporária.

## Atualização das políticas

Ao alterar substantivamente os termos:

1. Alterar os textos em `src/content/flowtaskPolicies.ts`.
2. Incrementar `POLICY_ACCEPTANCE_VERSION` no mesmo arquivo.
3. Substituir o identificador correspondente **nas quatro ocorrências** em `firestore.rules`
   (`acceptedPolicy`, ID do documento e `policyVersion`).
4. Publicar frontend e regras coordenadamente.

Não armazenar aceites apenas em localStorage; não aceitar timestamps fornecidos pelo
navegador; não registrar IP ou dados excessivos sem finalidade e aviso adequados.

## Limitações

- O Firebase Authentication autentica uma pessoa, mas a verificação de aceite é realizada
  no fluxo de acesso do FLOWTASK e protegida por regras do Firestore.
- Serviços externos ou backends privilegiados que utilizem credenciais administrativas
  podem contornar as Firestore Security Rules. Esses serviços precisam de autorização
  e validação próprias caso exponham dados sensíveis.
- A implantação do código não equivale a uma análise jurídica nem à homologação da
  política institucional.


## Diagnóstico do erro "Missing or insufficient permissions" (22/10/2026)

O fluxo de publicação `.github/workflows/deploy-firestore-rules.yml` foi executado, mas
**não conseguiu publicar as regras**. O log do GitHub Actions identificou:

```text
HTTP 403 Permission denied to get service [firestore.googleapis.com]
serviceusage.googleapis.com/v1/projects/flowtask-81d5f/services/firestore.googleapis.com
```

A credencial secreta `FIREBASE_SERVICE_ACCOUNT_FLOWTASK` foi encontrada e autenticada,
mas sua conta de serviço **não dispõe da permissão `serviceusage.services.get`**
exigida na verificação prévia do Firebase CLI.

### Correção na conta de serviço (uma vez)

1. No Google Cloud Console, abra o projeto **flowtask-81d5f** e vá a
   **IAM e administrador → IAM**.
2. Localize a conta de serviço cujo e-mail é o `client_email` da credencial
   já configurada em GitHub Actions. **Não divulgue o JSON nem a chave privada.**
3. Conceda o papel **Service Usage Viewer** (`roles/serviceusage.serviceUsageViewer`)
   para permitir a consulta de serviços.
4. Confira a autorização **Firebase Rules Admin** (`roles/firebaserules.admin`)
   para criar e publicar as regras, caso ainda não exista.
5. No GitHub, abra **Actions → Publicar regras Firestore FLOWTASK → Run workflow**
   ou **Re-run failed jobs** na execução que falhou.
6. Confirme uma execução com status **Success**; somente então teste novamente
   o aceite com uma conta autorizada.

Não habilite `allow read, write: if true`, nem remova a exigência de aceite como
alternativa à publicação das regras. Uma mudança temporária nesse sentido exporia
registros privados.

### Se a publicação via GitHub não estiver disponível

O responsável pelo Firebase pode publicar o arquivo `firestore.rules` atualizado
pelo Firebase Console em **Firestore Database → Rules → Publish**, conferindo
antes que nenhuma regra particular de produção seja sobrescrita sem revisão.
O deploy pelo Firebase CLI ou Console **substitui** as regras vigentes no escopo publicado.

### Diagnóstico do frontend

O mesmo dia apresentou falhas de compilação TypeScript no GitHub Actions.
Elas precisam ser corrigidas antes de assumir que a versão publicada pelo
Cloudflare contém a tela de aceite atualizada.

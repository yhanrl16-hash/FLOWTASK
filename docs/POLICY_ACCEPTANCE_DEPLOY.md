# FLOWTASK — Publicação do aceite obrigatório no login

## Comportamento implementado

1. O usuário autentica sua conta Google ou e-mail/senha e passa pela autorização de acesso existente.
2. O FLOWTASK consulta **diretamente ao servidor Firestore** o registro de ciência/aceite da edição da política vigente.
3. Sem registro válido, o aplicativo apresenta a íntegra das cinco políticas e um checkbox inicialmente desmarcado.
4. Somente após marcar o checkbox e confirmar é registrado um documento imutável no Firestore em
   `flowtaskPolicyAcceptances/{uid}_{policyVersion}`, contendo `uid`, `email`,
   `policyVersion` e `acceptedAt` (timestamp definido pelo servidor).
5. Após confirmação do servidor, o aplicativo libera a interface. A recusa permite sair ou trocar de conta.
6. Uma nova versão da política exige outro registro, sem sobrescrever a ciência anterior.

**Importante:** o aceite corresponde às condições de utilização e à ciência dos documentos.
Ele **não** constitui necessariamente consentimento como base legal da LGPD.

## Implantação — necessárias duas publicações

O Cloudflare Pages publica o frontend, mas **não publica as regras do Firestore**.

- [ ] Revisar o conteúdo da política, controlador, canal de privacidade e vigência.
- [ ] Publicar a atualização do aplicativo web contendo `PolicyAcceptanceGate.tsx`,
      `policyAcceptance.ts`, `AccessGate.tsx` e `flowtaskPolicies.ts`.
- [ ] Publicar o arquivo `firestore.rules` atualizado no projeto Firebase correspondente
      (por exemplo, `firebase deploy --only firestore:rules --project <ID_DO_PROJETO>`
      executado em ambiente com autorização adequada).
- [ ] Testar com uma conta autorizada que ainda não aceitou e verificar o registro no
      Firestore: `flowtaskPolicyAcceptances/<UID>_2026-10-22-01`.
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
3. Substituir o identificador correspondente **nas três ocorrências** em `firestore.rules`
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

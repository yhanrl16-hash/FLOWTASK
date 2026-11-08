# FLOWTASK — arquitetura e mapa de manutenção

> Fonte de orientação de agentes: [AGENTS.md](../AGENTS.md). Este mapa descreve os arquivos existentes; confira importações e chamadas antes de editar.

## Visão geral

```text
index.html → src/main.tsx → src/App.tsx
                               ├─ AccessGate (Firebase Auth + política de ciência)
                               ├─ Sidebar / Navbar (navegação)
                               ├─ páginas de processos (src/components)
                               ├─ gerenciamento de usuários (src/components/accounts)
                               └─ serviços e utilitários (src/services, src/utils)
Firestore ↔ accountAccess/sharedProcesses/sharedAudit/onlinePresence
Google Sheets ↔ googleAuth/googleSheets/cadastroSheets
Cloudflare Workers static assets ↔ dist/ (Vite)
Firebase Functions ↔ functions/index.js (operações privilegiadas)
```

O código de interface não substitui políticas de acesso no Firestore nem validação administrativa nas Cloud Functions.

## Por onde começar uma alteração

| Área | Entrada | Arquivos a considerar em conjunto | Verificações |
| --- | --- | --- | --- |
| Nome de usuário sem e-mail | `AccessGate.tsx`, `UsernamePasswordChangeGate.tsx`, `Navbar.tsx` | `usernameCredentials.ts`, `accountAccess.ts`, `components/accounts/UsernameAccountSection.tsx`, `functions/index.js`, `firestore.rules` | `tests/usernameCredentials.test.ts`, `tests/usernameProvisioningIntegrity.test.mjs`, `tests/usernameLoginPanels.test.tsx` |
| Parcelas atrasadas e notificação administrativa | `AdministrativeInstallmentFields.tsx`, `NewProcessModal.tsx`, `EditProcessModal.tsx`, `AdministrativeCancellationOverview.tsx` | `utils/administrativeInstallmentValidation.ts`, `types/index.ts` | `tests/administrativeInstallmentValidation.test.ts` |
| Calculadora por campo, IPTU / lixo / CIP | `QuickSumInput.tsx`, `IptuRevenueMatrix.tsx`, `AdministrativeChargeFields.tsx` | `utils/sumEnteredValues.ts`, `utils/iptuRevenueMatrix.ts`, `utils/administrativeCharges.ts` | `tests/quickSumAndMatrix.test.tsx` |
| Relatório final sem campos não informados | `processPdfExport.ts`, `appendFinancialSummary.ts`, `FinancialSummary.tsx` | `utils/reportRows.ts`, `utils/financialSummary.ts` | `tests/reportRows.test.ts`, `tests/financialSummary.test.tsx` |
| Alerta de custas versus restituição | `NewProcessModal.tsx`, `FinancialSummary.tsx` | `utils/refundCostAlert.ts`, `utils/refundDeductions.ts`, `utils/financialSummary.ts` | `tests/refundCostAlert.test.tsx`, `tests/financialSummary.test.tsx` |
| CPF e CNPJ em formulários | `components/CpfCnpjInput.tsx`, `NewProcessModal.tsx`, `EditProcessModal.tsx`, `AcordoJuridicoTab.tsx`, `ConfiguredProcessFields.tsx` | `utils/cpfCnpj.ts`, `processPdfExport.ts` | `tests/cpfCnpjInput.test.tsx` |
| Ícone animado / carregar imagem do computador | `Sidebar.tsx`, `AccessGate.tsx`, `FlowtaskBrandMark.tsx`, `FlowtaskBrandSettings.tsx`, `App.tsx` | `utils/brandImage.ts`, `index.css` | `tests/brandImage.test.tsx` |
| Login, autorização | `AccessGate.tsx` | `accountAccess.ts`, `accessPolicy.ts`, `googleAuth.ts`, `firestore.rules` | `tests/accessPolicy.test.ts`, `tests/googleAuth.test.mjs` |
| Políticas e aceite | `PolicyAcceptanceGate.tsx` | `flowtaskPolicies.ts`, `policyAcceptance.ts`, `AboutAppView.tsx`, `firestore.rules` | `tests/aboutTermsSession.test.tsx`, `tests/firestoreRulesIntegrity.test.mjs` |
| Usuários, convites, departamentos | `AccountManagementView.tsx` | `components/accounts/*`, `accountAccess.ts`, `functions/index.js`, `firestore.rules` | `tests/accountManagementPanels.test.tsx`, `tests/accessRemovalIntegrity.test.mjs` |
| Processos | `NewProcessModal.tsx`, `ProcessDetailModal.tsx` | `App.tsx`, `types/index.ts`, `sharedProcesses.ts` | testes do processo e `npm run check` |
| Financeiro, parcelamento | `FinancialSummary.tsx` | `utils/financialSummary.ts`, `installmentMaintenance.ts`, `processCalculations.ts` | testes correspondentes, comparar valores centavo a centavo |
| Comentários e taxa municipal | `MunicipalTitleFeeGenerator.tsx` | `utils/municipalTransferFee.ts`, `services/advancedSettings.ts` | `tests/municipalTransferFee.test.ts`, `tests/paymentTemplateVariables.test.ts` |
| Zoho Sheet (OAuth 2.0, leitura) | `ZohoSheetPanel.tsx`, `src/services/zohoSheet.ts` | `functions/zohoSheet.js`, `functions/index.js`, Firebase Secret Manager | `tests/zohoSheetOAuth.test.mjs`, `tests/zohoSheetClient.test.tsx` |
| Google Sheets | `GoogleSheetsModal.tsx` | `googleAuth.ts`, `googleSheets.ts`, `cadastroSheets.ts`, `safeSheetSync.ts` | `tests/googleAuth.test.mjs` |
| Presença em tempo real | `OnlineUsersPanel.tsx` | `onlinePresence.ts`, `presenceLocation.ts`, `firestore.rules` | testes de presença |
| Relatórios | `ReportsView.tsx` | `utils/processPdfExport.ts`, `blankReportTemplate.ts` | `tests/reportExport.test.ts`, `tests/blankReportTemplate.test.ts` |

## Módulos de gestão de contas

`AccountManagementView.tsx` coordena o estado e delega apresentação a:
- `accounts/AccessRequestsSection.tsx`: solicitações pendentes e anteriores;
- `accounts/InviteUserForm.tsx`: formulário de convite legado;
- `accounts/AccountUsersTable.tsx`: lista de usuários e ações disponíveis;
- `accounts/AccountRemovalDialog.tsx`: confirmação explícita de exclusão;
- `accounts/EditAccountForm.tsx`: edição de perfil, departamento e permissões;
- `accounts/AccountInvitationsSection.tsx`: convites aguardando acesso;
- `accounts/AccountDepartmentsSection.tsx`: cadastro e ativação de departamentos.

**Dependências críticas:** `accountAccess.ts` executa operações Firestore/Callable; `functions/index.js` valida operações privilegiadas; `firestore.rules` protege acesso direto. Modificações de interface não dispensam verificações no servidor.

## Contratos de segurança e consistência

- Nunca tornar `firestore.rules` públicas para escrita ou leitura irrestrita.
- Administrador principal e próprio usuário não podem ser removidos pelo painel; validar também em Cloud Functions.
- Não confundir convite com conta no Firebase Authentication.
- Não modificar valores monetários nem algoritmos de rateio indiretamente ao refatorar componentes.
- Não mudar placeholders contábeis entre colchetes sem teste e especificação.
- Não colocar segredos ou dados de clientes em commits, logs e screenshots de testes.
- Preservar dados e históricos existentes: refatoração não é migração.

## Limites da validação

`npm test` executa testes locais sem credenciais de produção. Eles validam lógica e renderização, mas não substituem testes reais de permissões no emulador Firebase, navegação de ponta a ponta, compatibilidade móvel nem verificação de deploy. Para operações críticas, prever teste em ambiente separado.

## Publicações independentes

1. **GitHub Actions** verifica compilação e testes, sem publicar site.
2. **Cloudflare Workers** serve o frontend compilado em `dist/`.
3. **Firebase Firestore Rules** exige publicação separada (workflow dedicado).
4. **Firebase Cloud Functions** exige publicação separada (workflow manual).

Um commit não prova atualização do site; uma compilação aprovada não confirma as permissões da conta de serviço.


## Sistema Corrente: fontes de verdade e diagnóstico transversal

O mapa [CONSISTENCY_MAP.json](CONSISTENCY_MAP.json) identifica donos dos dados e consumidores relacionados. Consulte também [MODO_CORRENTE.md](MODO_CORRENTE.md) e execute `node scripts/check-global-consistency.mjs --impact <arquivo>` antes de editar uma área com consumidores em outras telas.

O estado central `tasks` reside em `src/App.tsx`, é sincronizado por `src/services/sharedProcesses.ts` para os usuários autorizados e alimenta Dashboard, ProcessListView, FlowchartsView e ProcessDetailModal. Dados adicionais persistidos em `customFields` têm suporte parcial a variáveis `cadastro.<nome>` no gerador, mas outras interfaces só devem mostrar novos dados após mapeamento e testes.

A aplicação inicia `startGlobalContrastGuard()` em `src/main.tsx` e tenta corrigir controles textuais com contraste inadequado quando o fundo computado pode ser determinado sem inferência. É uma defesa complementar, não substitui estilos acessíveis e testes visuais.

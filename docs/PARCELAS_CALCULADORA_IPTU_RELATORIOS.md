# Parcelas administrativas, calculadora e receitas municipais — FLOWTASK

## Conferência de inadimplência

Em **Novo processo** (Distrato Unilateral ou Bilateral), informe as **parcelas em atraso** e as **parcelas relacionadas na notificação administrativa**, com número, vencimento e valor. Para que o cadastro seja válido, **pelo menos uma parcela precisa corresponder pelo mesmo número e pelo mesmo valor**, em centavos, nas duas listas. Duas parcelas de números diferentes ou do mesmo número com valores diferentes **não validam** a conferência. Duplicatas na mesma lista são rejeitadas.

No processo já existente, os registros antigos não são bloqueados apenas por não terem essas listas. Ao cadastrar uma das listas na edição ou no painel administrativo, é necessário preencher a outra e obter a correspondência. As listas são persistidas em `adminCancellationData.overdueInstallments` e `notificationInstallments`. São dados de conferência; **não geram novos descontos na restituição** nem alteram parcelas de acordo jurídico.

Arquivos: `AdministrativeInstallmentFields.tsx`, `administrativeInstallmentValidation.ts`, `NewProcessModal.tsx`, `EditProcessModal.tsx`, `AdministrativeCancellationOverview.tsx`.

## Calculadora ao lado do campo

Campos monetários de lançamento usam o ícone de calculadora. Digite valores separados por `+`, `;` ou quebra de linha, como `100,50 + 20,35 + 5`, e pressione **Enter** ou clique em **Inserir**. A soma será aplicada **ao campo ao qual o ícone pertence**, não à última linha editada ou a outra coluna. Usa centavos inteiros, bloqueia expressões executáveis e valores negativos, e não salva antes do fluxo de confirmação próprio do formulário.

Arquivos: `QuickSumInput.tsx`, `sumEnteredValues.ts`.

## Tabela anual IPTU / lixo / CIP

O cálculo de IPTU apresenta a tabela de exercícios com colunas **IPTU (R$), LIXO (R$) e CIP (R$)**. Exibe o exercício atual, cinco anteriores e qualquer exercício antigo com lançamento existente. Para lançar um exercício mais antigo, use **Adicionar exercício**. O exercício atual admite o proporcional explicitamente configurado; os exercícios anteriores são integrais, respeitando as regras existentes do cálculo. Linhas antigas e lançamentos não classificados permanecem acessíveis em **Detalhes avançados**. Não recalcular totais usando fórmulas paralelas: o aplicativo usa `optionalIptuPeriod`.

Arquivos: `IptuRevenueMatrix.tsx`, `iptuRevenueMatrix.ts`, `AdministrativeChargeFields.tsx`, `administrativeCharges.ts`.

## Relatório final e painel sem repetição

- Não imprimir campos sem preenchimento, linhas monetárias opcionais sem lançamento ou receitas com valor não informado.
- Mostrar parcelas em atraso e parcelas da notificação **uma única vez**, no quadro específico.
- Evitar repetir o detalhamento inteiro das receitas no **Resumo final — conciliação e Provisionado**; ali manter a base, totais relevantes e o valor final.
- Preservar informações **realmente preenchidas**, incluindo data e número do processo de pagamento quando o valor monetário da linha estiver zero.
- Preservar os **totais calculados essenciais**, inclusive zero quando for o resultado real da conciliação. Omissão visual não altera o Firestore, os cálculos ou o histórico financeiro.
- Manter histórico de lançamentos antigos. Não migre silenciosamente despesas existentes para outras categorias.

Arquivos: `reportRows.ts`, `processPdfExport.ts`, `appendFinancialSummary.ts`, `FinancialSummary.tsx`.

## Verificações

Execute `npm run check`; testes acrescentados:
- `tests/administrativeInstallmentValidation.test.ts`
- `tests/quickSumAndMatrix.test.tsx`
- `tests/reportRows.test.ts`

A compilação e os testes de componentes **não substituem** validação de PDF emitido, salvamento de processo e navegação com usuários de teste. Confirme a implantação do Cloudflare separadamente do GitHub Actions.

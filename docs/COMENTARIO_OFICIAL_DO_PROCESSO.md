# FLOWTASK — Comentário Padronizado Oficial do Processo (seção 6)

A seção **Comentário Padronizado do Processo → Cancelamento Administrativo / Distrato Bilateral / Cancelamento Judicial** utiliza a categoria real do processo. O comentário de **pagamento / tesouraria continua separado** do texto oficial; esta alteração não modifica parcelas, retenções nem saldos.

## Distrato unilateral — cancelamento administrativo por inadimplência

Formato conciso, em maiúsculas e por linhas:

```text
CONTRATO CANCELADO ADMINISTRATIVAMENTE (INADIMPLENCIA)
POSSUI VISTORIA COM FOTO - SIM/NAO
POSSUI BENFEITORIA - SIM/NAO
CLIENTE TEM VALOR A SER RESTITUIDO: SIM/NAO
CLIENTE INADIMPLENTE DESDE: DD/MM/AAAA
TAXA DE IPTU REF. AAAA A AAAA E LIXO REF. AAAA A AAAA
ID CLIENTE: [IDENTIFICADOR] QUADRA [QUADRA] LOTE [LOTE]
LOTEAMENTO [LOTEAMENTO] ([SUBLOTE])
PROCESSO ENCAMINHADO PARA CONFERENCIA E APROVACAO
VALORES
CUSTAS: [VALOR]
TAXA DE IPTU REF. ... E LIXO REF. ...: [VALOR]
PROVISIONADO: [VALOR FINAL A DEVOLVER]
```

O texto apresenta **somente os campos preenchidos ou calculados**. Nenhum valor de exemplo é fixo. A data da inadimplência vem de `defaultingSinceDate`, **não da data de abertura do processo**. As custas vêm do grupo de cartório/demais custas; o IPTU/lixo usa o montante informado ou calculado para esse grupo; o provisionado usa o valor final efetivamente calculado/salvo, sem descontar duas vezes.

## Acordo judicial — cancelamento judicial

```text
AUTORIZADO CANCELAMENTO DESTE CONTRATO - CONFORME ACORDO JUDICIAL.
O CLIENTE POSSUI [BRUTO] A SEREM RESTITUIDOS.
DESSE MONTANTE, FOI RETIDO O VALOR DE [IPTU RETIDO], REFERENTE AO IPTU DE [PERÍODO], JA QUITADO PELA EMPRESA.
DESSA FORMA, O VALOR LIQUIDO A SER DEVOLVIDO AO CLIENTE E DE [LIQUIDO].
O PAGAMENTO SERA REALIZADO EM [QUANTIDADE] PARCELAS, SENDO:
[PARCELAS, VALORES E VENCIMENTOS EFETIVAMENTE CADASTRADOS]
PARA ESSE DISTRATO HAVERA PAGAMENTO DE HONORARIOS ADVOCATICIOS, SENDO:
[HONORARIOS E PARCELAS EFETIVAMENTE CADASTRADOS]
LOTE COM/SEM CONSTRUÇÃO.
PARA ESSE DISTRATO NAO HAVERA PAGAMENTO DE IPTU.
MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: [MOTIVO].
ID DO CLIENTE: [ID] - [NOME] - QUADRA [QD] LOTE [LT] - [SUBLOTE] - LOTEAMENTO [NOME].
```

Frases opcionais são exibidas apenas quando a respectiva informação existe, especialmente retenção, honorários, vencimentos e motivos. **Retenção de IPTU do acordo é distinta de um novo pagamento de IPTU pelo distrato.** Datas e valores das parcelas vêm da simulação cadastrada, preservando ajuste da última parcela em centavos. Evite substituir esse comentário pelo texto de `COMENTÁRIO PROC DE PAGAMENTO`.

## Distrato bilateral sem restituição

```text
AUTORIZADO CANCELAMENTO DESTE CONTRATO.
LOTE SEM CONSTRUÇÃO.
NAO HA VALORES PARA SEREM RESTITUIDOS.
PARA ESSE DISTRATO NAO HAVERA PAGAMENTO DE IPTU.
MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: [MOTIVO].
ID DO CLIENTE: [ID] - [NOME] - QUADRA [QD] LOTE [LT] - LOTEAMENTO [NOME].
```

**Não atribuir automaticamente ausência de restituição** a processos sem informações financeiras: a frase é produzida quando os dados disponíveis indicam efetivamente resultado zero (ou negativo, exigindo conferência). Quando a restituição bilateral é positiva, apresenta o valor verdadeiro em vez de afirmar que não existe.

## Compatibilidade e manutenção

- Gerador oficial: `src/utils/officialProcessComment.ts`.
- Gerador separado de tesouraria: `src/utils/processCommentGenerator.ts` → `generatePaymentComment`.
- Interface e edições personalizadas: `src/components/ProcessStandardCommentCard.tsx`.
- Cálculos preservados: `src/utils/financialSummary.ts`, `src/utils/administrativeCharges.ts`.
- Testes: `tests/officialProcessComment.test.tsx`. Executar `npm run check`.

Comentários personalizados já salvos em `generatedProcessComment` e templates específicos definidos nas configurações avançadas continuam tendo precedência; use **Restaurar padrão** no cartão para regenerar com o novo modelo. Não altere comentários históricos inseridos em processos antigos sem consentimento.

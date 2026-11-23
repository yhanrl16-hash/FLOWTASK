# Gerador estruturado — modelos de comentários do RTF

## Fonte e escopo

Referência funcional: **MODELO DE COMENTARIOS.rtf**, disponibilizado pelo responsável em 23/11/2026. O arquivo contém um *termo de rescisão* como referência contratual e **11 padrões de comentários/históricos**. Somente as estruturas genéricas abaixo são representadas no gerador. Não copiar nomes, documentos, dados bancários, valores, datas ou outros dados pessoais do exemplo para este repositório.

| ID | Padrão do arquivo | Conteúdo estrutural |
| --- | --- | --- |
| `taxes` | IPTU/TAXAS – EMPRESA | PGTO de prefeitura; município/UF; IPTU/taxas; período; quadra/lote/loteamento |
| `taxes_history` | HISTÓRICO CONTÁBIL – IPTU/TAXAS – EMPRESA | IPTU/taxas; período; imóvel |
| `all_history` | HISTÓRICO CONTÁBIL – TODOS OS DISTRATOS | Devolução de venda cancelada; imóvel |
| `unilateral_with` | RESTITUIÇÃO UNILATERAL C/ IPTU/TAXAS | Restituição; valor por extenso; parcelas; vencimentos; período e destinação IPTU/titular |
| `unilateral_without` | RESTITUIÇÃO UNILATERAL S/ IPTU/TAXAS | Restituição; valor por extenso; parcelas e solicitação do cliente |
| `refund_without` | RESTITUIÇÃO SEM IPTU | Titular/CPF; restituição; parcelas; transferência e favorecido |
| `refund_with` | RESTITUIÇÃO COM IPTU | Titular/CPF; restituição; parcelas; IPTU; transferência e favorecido |
| `amort_without` | AMORTIZAÇÃO SEM IPTU | Titular/CPF; restituição; parcelas; boleto de amortização e imóvel de destino |
| `amort_with` | AMORTIZAÇÃO COM IPTU | Titular/CPF; restituição; parcelas; IPTU; boleto de amortização e imóvel de destino |
| `sentence_payment` | SENTENÇA | Favorecido; natureza jurídica; imóvel; valor; parcelas; meio de pagamento e processo judicial |
| `sentence_history` | SENTENÇA – HISTÓRICO CONTÁBIL | Natureza jurídica; imóvel e referência judicial |

O modelo histórico **IPTU/LIXO NÃO RECUPERÁVEL** permanece disponível por compatibilidade e recebe período manual no lugar do ano fixo 2026.

## Fonte única e comportamento

- Textos-base: `src/utils/financialCommentTemplates.ts`, por `GENERATOR_FINANCIAL_MODEL_IDS` e `generatorModelDefault`. Personalizações previamente aprovadas em Configurações continuam tendo precedência. O RTF define as **estruturas**, não valores reais ou dados fixos.
- Formulário: `src/components/StructuredFinancialCommentGenerator.tsx` e `src/utils/structuredFinancialComments.ts`. Cada ocorrência de `[CAMPO]` no modelo corresponde a um campo próprio e editável; repetições de um token usam o mesmo valor e são mostradas uma única vez no formulário.
- Processo selecionado **é opcional**. Quando selecionado, `financialCommentValues` fornece sugestões. Texto ou parcelas editados no gerador **não são persistidos no processo**; a gravação do texto só ocorre se o usuário clicar em salvar com processo vinculado e a função autorizada confirmar.
- Sem processo, não são criados dados nem processos no Firestore; pode-se preencher os campos e copiar o texto completo.
- Valor monetário e quantidade geram seus extensos automaticamente. Cada parcela cadastrada manualmente inclui **valor e vencimento**, e os valores são somados em centavos para conferir com o total; não se inventa cronograma.
- Campos vazios continuam como tokens visíveis na prévia e bloqueiam cópia/salvamento do texto incompleto. Datas inconsistentes, valores monetários inválidos e parcelas cuja soma diverge também bloqueiam a saída.
- Rascunhos no navegador via `useSessionDraftState`, segregados por usuário, modelo e identificador do processo ou modo independente; validade da sessão de oito horas. Nenhum rascunho é registro confirmado do Firestore.
- Comentários já publicados, edição manual deliberada de texto e os fluxos próprios de Comentário Oficial/CAPYS, Pagamentos, Boleto e Notas são preservados. O termo de rescisão do arquivo **não é reproduzido como um contrato novo**.

## Verificações e regressões

- `tests/structuredFinancialCommentGenerator.test.tsx`: catálogo dos 11 padrões, campos sem duplicação, ausência de processo, extensão automática, parcelas e vencimentos individuais, soma e bloqueio de resultados incoerentes.
- `tests/reactiveFinancialComments.test.ts`: fonte financeira canônica em processos vinculados.
- `tests/commentGeneratorManualOverrides.test.mjs`: compatibilidade do fluxo oficial/tesouraria, sem remover seus controles anteriores.
- `tests/commentSingleProcessSource.test.tsx`: fontes financeiras e permissões do fluxo original.

**Limitações:** o formulário não valida a existência de um débito, a validade jurídica de um termo, a titularidade bancária ou o pagamento real. Valores digitados devem ser conferidos antes de uso externo.

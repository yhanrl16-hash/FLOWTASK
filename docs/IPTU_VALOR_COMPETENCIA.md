# Valor correspondente à empresa no IPTU

A caixa **Valor correspondente à empresa** usa:

`IPTU integral atualizado hoje − competência do cliente no ano do distrato, calculada na data histórica e sem taxa administrativa`.

Exemplo: em 20/07/2026, base anual histórica de R$ 600,67, 201 dias inclusivos e divisor 360 resultam em R$ 335,37 para o cliente. Informando o IPTU integral atualizado de R$ 625,49, a empresa fica com **R$ 290,12**. Não substituir a base histórica pelo valor atualizado: são campos separados. Atualizar o valor de hoje não modifica a competência do cliente nem a data de cálculo.

A competência subtraída é exatamente a linha **Valor competente ao ano do distrato**. Outros exercícios e taxa administrativa continuam nos cálculos financeiros existentes, mas não entram nesta comparação do exercício. A data da venda continua excluindo os exercícios sem responsabilidade do cliente.

O campo de valor atualizado registra a referência do dia em America/Sao_Paulo. Valor e referência permanecem em `adminCancellationData.iptuOriginalPeriodAmount` e `iptuOriginalPeriodAsOf`, preservando registros anteriores. Cadastro, edição, cancelamento, visão administrativa e simulador usam o mesmo componente. Na simulação, os valores ficam apenas no cenário.

O resultado é informativo, calculado em centavos, sem outro desconto na restituição. Diferenças negativas reais continuam visíveis. Não há consulta externa para atualizar o IPTU. Sem valor informado ou data de cálculo válida, a caixa solicita os dados.

Regressões em `tests/iptuCompetence.test.tsx`: exemplo real de 20/07/2026, atualização apenas do integral atual, outros exercícios e taxa separados da comparação, centavos, zero, negativos, data brasileira, exclusão pelo ano da venda e preservação da restituição.

# Valor de competência no cálculo de IPTU

O quadro de IPTU/ITU passa a ter um campo editável **Valor original do período na data de hoje (R$)** e uma caixa de resultado **Valor de competência**.

Fórmula informada pela administração:

`Valor de competência = valor original informado − valor de competência do cliente com taxa administrativa`.

Exemplo: original de R$ 1.200,00 e cliente com taxa de R$ 660,00 resultam em R$ 540,00. O valor do cliente é o resultado já calculado pelo quadro de IPTU, respeitando receitas por exercício, data da venda, integral/proporcional, divisor e taxa administrativa. Não há uma segunda aplicação da taxa.

O valor original deve ser informado conforme o extrato atualizado, para o mesmo período do cálculo; ele não é presumido como o valor anual e não é atualizado por consulta externa. Ao informar/editar, registra-se a data de referência do dia em America/Sao_Paulo. Original e referência são salvos em `adminCancellationData.iptuOriginalPeriodAmount` e `iptuOriginalPeriodAsOf`, com rascunhos por sessão/usuário. Ficam disponíveis no cadastro, edição, cancelamento, visão administrativa e cenário do simulador. Na simulação, os dados permanecem apenas no cenário.

O resultado é derivado em centavos e somente informativo: não vira receita, custa, parcela ou outro desconto. Diferenças negativas são exibidas, sem limitação artificial a zero. Sem original informado ou sem data de cálculo válida, a caixa solicita os dados em vez de inventar um resultado. Registros anteriores sem os campos continuam funcionando.

Validação: `npm run check`, com 50/50 testes. O teste `iptuCompetence.test.tsx` verifica a fórmula, taxa já incluída, arredondamento em centavos, zero, negativos, ausência de valores, dia brasileiro de referência, ano da venda e preservação da restituição sem desconto duplicado.

A entrega inclui a aba Simulação do PR #36 para que o novo campo também esteja disponível no simulador extraído.

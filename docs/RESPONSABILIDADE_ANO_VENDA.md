# Data da venda e responsabilidade pelas receitas

Regra operacional solicitada pela administração: **exercício da receita menor ou igual ao ano da venda não é débito do cliente**, incluindo todo o próprio ano da venda, independentemente de mês ou dia. Não é um parecer jurídico nem uma inferência de responsabilidade da incorporadora.

O campo Data da venda está disponível no quadro de receitas/IPTU do cadastro, edição e cancelamento, e no cartão Venda / Contrato da visão administrativa. É salvo em `adminCancellationData.saleDate`. Datas cadastrais importadas no formato ISO ou DD/MM/AAAA inicializam o campo, que permanece editável. Rascunhos preservam a edição. A regra é recalculada ao alterar a venda.

Receitas municipais por exercício (IPTU, lixo e CIP), custas e outras receitas com ano identificável são preservadas com seus valores originais, mas não descontadas da restituição quando excluídas. Também não geram taxa administrativa de IPTU sobre a parcela excluída. O resumo e o PDF discriminam o motivo; o formulário de baixa não inclui essas linhas como custas do cliente.

Nas receitas avulsas há um campo Ano / exercício. Este prevalece sobre o período textual; por compatibilidade, um único ano explícito no período também pode identificar o exercício. Períodos com vários anos não são divididos nem excluídos automaticamente. Valores-base manuais sem referência anual, parcelas de restituição e débitos já incluídos na base não são reclassificados por suposição. Deve-se identificar o exercício de cada receita no lançamento detalhado para aplicar a regra.

Sem data de venda válida, o comportamento anterior é mantido. Lançamentos anteriores não são apagados nem migrados. A data é a regra de comparação anual; anos posteriores continuam sujeitos às demais regras existentes (integral, proporcional, exercício futuro e marcação de desconto).

Validação: `node scripts/run-tests.mjs revenueResponsibility administrativeCharges financialSummary quickSum`, TypeScript, suíte completa e build. O teste de comentários oficiais tem falha anterior documentada no PR anterior.

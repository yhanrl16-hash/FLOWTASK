# Comentários finais com informações preenchidas

O modelo de pagamentos monta cada trecho somente com o valor disponível: fornecedor, UF, natureza, período, valor, insumo, venda, quadra, lote e loteamento. A renomeação de arquivo omite data, fornecedor ou número do processo quando vazios, sem deixar rótulos, hífens soltos ou marcadores de preenchimento. Todos os campos vazios produzem texto vazio e o botão de copiar continua habilitado: ao clicar, informa que ainda não há conteúdo, sem copiar a orientação da tela.

Campos vazios não bloqueiam a cópia de um comentário parcial. Valores digitados inválidos continuam sinalizados, por exemplo valor monetário inválido ou data impossível. Um zero explicitamente informado continua sendo valor conhecido. O campo de período é texto livre: aceita ano, faixa como 2024 A 2026 ou expressões como EXERCÍCIOS ANTERIORES e ATÉ OUTUBRO DE 2026. Seu conteúdo preenchido vai ao comentário sem conversão ou validação como número. Natureza, venda e identificação do imóvel também preservam textos e códigos alfanuméricos.

Os tokens [PGTO_NUMNF] e [PGTO_NOMEFORNECEDOR] dos históricos contábeis são instruções literais do sistema externo e continuam intactos, conforme o padrão solicitado. Não são placeholders de campos ausentes do formulário.

A prévia e a cópia do gerador geral omitem trechos com variáveis não resolvidas ou avisos de dado ausente. Uma cláusula combinada de quadra/lote mantém a parte conhecida. Os modelos e rascunhos permanecem editáveis; não há migração nem reescrita automática de comentários já gravados. O painel e o PDF também aplicam a limpeza ao texto final. A data de inadimplência ausente deixa de gerar um aviso no comentário; fatos anteriores digitados manualmente são preservados.

Comentários automáticos de pagamento omitem CPF, identificação do imóvel, valor de indenização e cronograma quando desconhecidos. A ordem de escolha dos valores financeiros já existente e seus cálculos foram mantidos; não se presume zero ou uma parcela na apresentação quando não há informação.

Esta alteração consolida os ajustes de listas pesquisáveis e formulário compacto do PR 45 e a identificação genérica do modelo de pagamentos do PR 46. Não exige mudança de regras Firestore.

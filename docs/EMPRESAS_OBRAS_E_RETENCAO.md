# Empresas, obras e retenção decimal

O cadastro e a edição de processos oferecem seletores de empresa e obra com os 16 vínculos fornecidos pela administração em `src/services/companyWorks.ts`. A identificação inicial da consulta cadastral também permite selecionar o código da obra. Selecionar uma opção oficial preenche a empresa, a obra e os metadados de código da empresa, código da obra, cidade da empresa e CNPJ da empresa. O documento da empresa não substitui o CPF/CNPJ do cliente. Os valores anteriores/importados e opções adicionais do catálogo permanecem selecionáveis.

Os CNPJs são strings de 14 dígitos: STANCORP `04193768000180` e LAGUNA `09523089000145` preservam o zero inicial. O catálogo não identifica automaticamente a empresa a partir de nomes parecidos de loteamentos e não migra processos já salvos.

A porcentagem de retenção pode ser digitada na caixa ao lado do símbolo `%`, com vírgula ou ponto e até duas casas decimais, entre 0 e 100. Ao sair do campo aparece a formatação brasileira com duas casas. A barra usa passo de 0,01 e compartilha o mesmo estado numérico. A fórmula financeira existente é preservada; o valor decimal é salvo em `retentionPercentage`.

Validação: `node scripts/run-tests.mjs companyWorks retentionPercentageInput`, `npm run lint`, `npm run build`. A publicação do frontend no Cloudflare é independente do envio ao GitHub.

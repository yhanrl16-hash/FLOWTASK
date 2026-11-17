# Importação do CSV administrativo de distratos

Acesso administrativo: botão **Importar CSV / backup** no topo do sistema → **Importar CSV ou backup JSON**. Upload aparece antes da autorização Google e não exige conexão com o Sheets.

O modelo é identificado pelos cabeçalhos CÓD. OBRA, CHAVE, VENDA, NOME DO CLIENTE e TIPO DO DISTRATO, mesmo havendo instruções anteriores. A linha “COBRANÇA ADMINISTRATIVA” e nomes/prazos no banner são referências preservadas em csvImport.preamble; não criam processos, responsáveis, aprovações ou novos prazos automáticos.

A associação usa os nomes dos cabeçalhos, sem depender da ordem, tolerando caixa, acentos e pontuação. Aceita vírgula ou ponto e vírgula, aspas escapadas, quebras de linha, BOM UTF-8 e Windows-1252. Acentuação corrompida reconhecível é reparada; os valores brutos são preservados.

## Aproveitar apenas os dados disponíveis

- Rodapés/modelos com “-” e custas zero, mas sem identidade de cliente/venda, são ignorados.
- Campos vazios, traços e “R$ -” não são convertidos em valores monetários conhecidos. Zero escrito como “R$ 0,00” é preservado como zero.
- Textos como “VALOR NEGATIVO” são situações originais, sem inventar um valor numérico.
- Datas incompletas ou inválidas, como 16/10/206 e 21/, permanecem no original com aviso. Não são corrigidas presumindo ano/dia.
- Identificadores “QUADRA 12A LOTE 46”, “QUADRA 25 - LOTE 01” e “QD 29 LT 42” são reconhecidos. Zeros iniciais são preservados.
- G6 possui associação explícita ao cadastro SPE G6. Código/descrição original continua no CSV.
- Linhas sem nome do cliente ou tipo de distrato, ou com colunas desalinhadas, ficam pendentes sem impedir as demais. Chave ausente pode ser sugerida por obra + venda e é indicada na prévia. Não se inventa um titular ou categoria.
- Chaves repetidas, inclusive com diferença de caixa, são agrupadas. O administrador escolhe uma ocorrência ou deixa o grupo pendente. As outras ocorrências são preservadas como referência no registro escolhido.
- Chaves que já existem no sistema são preservadas; as demais podem ser incluídas. Não há atualização silenciosa dos processos existentes.

Até 10.000 linhas por arquivo, com confirmação por lotes de até 100 processos. Cabeçalhos duplicados ou aspas abertas continuam bloqueando o arquivo, pois impedem associar células com segurança. Pendências podem ser baixadas em CSV para revisão.

## Financeiro sem recálculo por padrão

A opção padrão é **Preservar os valores do arquivo, sem recalcular**. Valor do distrato, custas totais e provisionado são mantidos independentemente; não se presume que uma única fórmula explique todas as linhas. IPTU agregado não é dividido entre exercícios, proporcionalizado nem acrescido de outra taxa. Custas detalhadas continuam nos campos próprios, sem novo desconto sobre o provisionado original.

Exemplo de regressão: distrato R$ 8.046,65, IPTU R$ 1.628,07, custas R$ 2.746,82 e provisionado R$ 2.907,71 permanecem exatamente como informados. O importador não tenta reconstituir o saldo por subtrações.

Os valores conhecidos e a situação em texto são registrados em adminCancellationData.importedFinancials. A memória é preservada enquanto os campos financeiros não forem alterados; alterações de observações, referências de pagamento ou simples abertura/salvamento não recalculam. Ao editar entradas financeiras, o sistema volta às regras normais. O resumo visual, o painel principal e o resumo final de PDF mostram os valores originais, com “Não informado” nos campos desconhecidos. Um provisionado textual permanece textual e não gera cache numérico zero ao salvar. Datas e números de processo de pagamento continuam disponíveis sem recalcular os valores importados. Bases numéricas de operação dos formulários não tornam um campo ausente do CSV em valor confirmado.

As opções avançadas de recálculo (base antes de custas ou saldo final) permanecem disponíveis e exigem valor do distrato numérico; saldo recalculado negativo bloqueia aquele modo. A etapa de entrada é operacional, com contagem e auditoria da importação atual, sem falsificar datas ou autores externos.

## Associação das 36 colunas

| Coluna | Destino |
|---|---|
| CÓD. OBRA | enterprise; empresa/SPE e metadados pelo catálogo de obras quando houver correspondência |
| CHAVE | processNumber, identidade determinística do novo processo e Chave original |
| LOTEAMENTO | loteamento |
| VENDA | customFields.Venda (Venda / Contrato) |
| IDENTIFICADOR | quadra e lote quando reconhecíveis; texto integral preservado |
| CÓD. CLIENTE | clientId |
| NOME DO CLIENTE | clientName |
| CPF/CNPJ DO CLIENTE | clientDoc como texto, sem pontuação; original preservado |
| VALOR DO DISTRATO | Valor original preservado no modo padrão; base/saldo somente em recálculo explícito |
| IPTU EM ABERTO (CLIENTE) | iptuPendingAmount agregado, sem proporcionalizar nem aplicar outra taxa |
| ANO REF. IPTU | iptuYearsDescription; vários anos não são repartidos artificialmente |
| INADIMPLÊNCIA DESDE | defaultingSinceDate se data válida |
| Nº DE PARCELAS | dado original, sem confundir dívida com restituição |
| VALOR NOTIF. CARTÓRIO | costRevenueItems, notificação via cartório |
| PUBLICAÇÃO EDITAL | costRevenueItems, publicação de edital |
| TAXA CARTÓRIO | cartorioCostsAmount |
| CARTA COBRANÇA | costRevenueItems, carta de cobrança ADM |
| CUSTAS DE IPTU | iptuCostsAmount |
| STATUS DA VISTORIA | status externo original; não presume validade sem data da foto |
| VALOR DA VISTORIA | inspectionCost em unilateral; no bilateral somente original |
| VISTORIA COM FOTO | hasInspectionPhoto quando SIM/NÃO |
| TIPO DO DISTRATO | category unilateral/bilateral e processType com descrição integral |
| VALOR DAS CUSTAS | Total original preservado; não duplica custas detalhadas |
| VALOR A SER PROVISIONADO | Provisionado original preservado; textos como VALOR NEGATIVO não viram zero |
| USR. CADASTRO | usuário externo original |
| DATA E HORA QUE O ACORDO FOI FEITO | data/hora externa original |
| DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA) | data/hora externa original |
| STATUS DO PROCESSO DE DISTRATO | forwardingStatusText e original |
| DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO). | data/hora externa original; aceita também grafia APROVAÇÃO |
| DATA E HORA DA APROVAÇÃO | data/hora externa original; não registra decisão no FLOWTASK |
| INSUMO DISTRATO | dado original |
| INSUMO IPTU | dado original |
| DATA E HORA DA ASSISTENTE | data/hora externa original |
| N° ASSISTENTE | dado original |
| STATUS DO PROCESSO | estado original preservado; pode ser usado como coluna da etapa quando selecionado ou identificado com segurança |
| Coluna1 | dado original preservado |


Cabeçalhos e valores brutos permanecem em csvImport.headers/row, com linha, operador, significado dos valores, campos ausentes, avisos, banner e outras ocorrências da chave. Somente dados originais não vazios aparecem em customFields, na aba Dados do cliente. Número de parcelas sem indicação de finalidade não é transformado em parcelamento de restituição.

A inclusão compartilhada continua transacional e administrativa, com releitura dos IDs e sucesso somente após commit. A importação CSV não altera regras financeiras de registros anteriores. O cadastro de participantes sem login é separado: consulte PARTICIPANTES_SEM_LOGIN.md. Backups e codificação: BACKUP_FORMATOS_E_CODIFICACAO.md.

Testes cobrem o padrão representativo fornecido, incluindo instruções, rodapés, ausências, traços, datas inválidas, chaves repetidas, QD/LT, G6, preservação do provisionado, mudança financeira explícita e restauração do backup. Nenhum teste importa dados na base real.

A faixa anterior ao cabeçalho é gravada em `csvImport.preamble` como uma lista de objetos `{row: string[]}`. Essa estrutura preserva cada célula e é compatível com o Firestore, que não aceita listas diretamente dentro de listas.

Nome e número oficiais seguem [Identificação dos processos](IDENTIFICACAO_PROCESSOS.md): o CSV conserva a chave externa, mas a inclusão reserva a sequência PROC no Firestore. Publique a regra flowtaskProcessSequences antes de criar/importar pela nova versão.

## Etapa por linha (17/11/2026)

A etapa deve ser obtida do arquivo para **cada registro**, sem definir uma etapa global de entrada. A associação automática considera cabeçalhos como `ETAPA`, `ETAPA ATUAL`, `ETAPA DO PROCESSO`, `STATUS DO PROCESSO` e `STATUS DO PROCESSO DE DISTRATO`, preferindo a coluna com informações reais em vez de status vazio. **Se nenhuma coluna for detectada com segurança, mostrar uma seleção obrigatória com todas as colunas identificadas.** A prévia informa o texto original da etapa e a etapa final do FLOWTASK para cada linha. Descrições sem correspondência exata exigem associação manual por valor distinto; não inferir automaticamente que "encaminhado para conferência" é "em conferência", nem colocar todos na etapa inicial. Não liberar a confirmação enquanto houver etapa pendente; permitir apenas etapas cadastradas, inclusive as de aprovação e pagamento, se o arquivo informar essas etapas. Preservar a íntegra do CSV, a auditoria, a data de importação e as permissões existentes. Arquivos: `src/utils/csvStageMapping.ts`, `src/components/CsvColumnMappingPreview.tsx`, `src/components/AdministrativeCsvPreview.tsx`; teste: `tests/csvPerRowStageMapping.test.tsx`.

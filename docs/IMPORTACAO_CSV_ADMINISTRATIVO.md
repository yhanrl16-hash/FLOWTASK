# Importação do CSV administrativo de distratos

Acesso: Configurações → Abrir importação e Google Sheets → Importar CSV ou backup JSON. Disponível para administrador, sem exigir conexão Google para ler arquivo local.

O importador reconhece o modelo com CÓD. OBRA, CHAVE, VENDA, NOME DO CLIENTE e TIPO DO DISTRATO. A associação usa nomes de cabeçalhos, sem depender da ordem, tolerando caixa, acentos e pontuação. Aceita vírgula ou ponto e vírgula, aspas escapadas, quebras de linha em células, BOM UTF-8 e arquivos Windows-1252. Repara casos reconhecíveis de acentuação corrompida sem substituir textos que não possam ser decodificados com segurança. Aspas abertas, colunas desalinhadas, cabeçalhos duplicados, valores monetários inválidos e chaves duplicadas bloqueiam o lote.

## Prévia antes de gravar

Até 100 linhas por arquivo. A prévia apresenta todas as associações, identificação de cada registro, avisos e totais. São escolhas obrigatórias:

- Significado de VALOR DO DISTRATO: base antes de IPTU/custas ou saldo final já líquido. Não é presumido como total pago, principal ou retenção.
- Etapa de entrada no FLOWTASK. Status externos são preservados, sem aprovar, pagar ou concluir automaticamente o processo.

Se o valor representa base, R$ 6.099,92 menos IPTU de R$ 1.234,65 resulta em R$ 4.865,27. Se representa saldo final, a base é reconstruída com as despesas informadas para manter os R$ 6.099,92 líquidos, sem novo desconto. Provisionado e custas totais originais são referências de conferência; divergências com o calculado aparecem na prévia. Saldo negativo bloqueia a confirmação.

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
| VALOR DO DISTRATO | refundBaseAmount segundo a escolha da prévia; não cria total pago fictício |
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
| VALOR DAS CUSTAS | total original para conferência; não duplica custas detalhadas |
| VALOR A SER PROVISIONADO | provisionado original para conferência; não sobrescreve resultado calculado |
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
| STATUS DO PROCESSO | status externo original; etapa interna escolhida na prévia |
| Coluna1 | dado original preservado |

Todos os cabeçalhos e valores originais são preservados em csvImport.headers/row, junto de operador, referência de importação e significado escolhido para o valor. As versões legíveis ficam em customFields, exibidas em Dados do cliente → Informações Específicas do Tipo de Processo. Campos vazios e zeros continuam distinguíveis no original. Datas externas não substituem auditoria, autoria ou aprovações internas. Datas brasileiras com ano de dois dígitos são interpretadas como 20xx para validação; o texto original não é alterado. Divergência de sequência entre conferência/aprovação gera aviso.

O total agregado de IPTU continua preservado no painel administrativo, edição e conferência detalhada enquanto não houver data ou lançamentos de um novo cálculo. Um aviso explica que uma nova base/data/exercícios substituem o agregado. A importação não conhece a data da venda nem a parcela de cada ano e não inventa esses dados.

## Gravação e compatibilidade

Somente novos processos são incluídos: chaves/IDs já existentes bloqueiam o lote, sem substituir registros. A gravação no Firestore é transacional, com até 100 documentos, releitura dos IDs antes das escritas e mensagem de sucesso somente após o commit. Os IDs determinísticos bloqueiam repetição concorrente do mesmo CSV. A consulta prévia verifica também chaves presentes nos dados cadastrais de processos existentes. Permissões reais continuam sujeitas às regras Firestore atuais; não há mudança de regras.

O CSV nativo do FLOWTASK continua disponível: a leitura local preserva as partes JSON completas. A divisão do JSON na exportação foi corrigida para capturar todos os caracteres. Arquivos antigos com JSON já corrompido são recusados, sem tentativa de reconstrução silenciosa.

Validação: testes de associação pelo exemplo de 36 colunas, cabeçalhos reordenados, codificação, moeda, aspas, divergências, financeiro com saldo bruto/líquido, IPTU agregado preservado, compatibilidade exportação/importação nativa e persistência transacional simulada. Os testes não gravam dados reais e não substituem uma importação revisada no ambiente autenticado.


## Formatos adicionais e correção de caracteres

Ver [Backup, importação e codificação](BACKUP_FORMATOS_E_CODIFICACAO.md). A correção reconhece sequências corrompidas mesmo dentro de uma célula que também contém palavras corretamente acentuadas. O texto original continua disponível em csvImport. Informações específicas de processos já existentes recebem a correção somente na exibição, sem migração em massa.

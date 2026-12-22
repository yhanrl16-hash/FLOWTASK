# Dashboard — Microfase 01/24: diagnóstico do filtro por período

Escopo: diagnóstico de leitura e documentação, sem alteração da lógica, interface ou dados. Base consultada: main, 22/12/2026.

## Pontos de entrada confirmados
- `src/App.tsx`, linhas 2156–2169 na versão consultada (blob 21ac47600bcac63c2e066947628cb8b7553e3237): monta OperationsCenter com tasks/stages/users/now canônicos, dataReady e clockReady. ReportsView recebe tasks integrais; renderIntelligence recebe escopo explícito.
- `src/components/OperationsCenter.tsx`, blob a593ae6f4d2e0a5923b5f4365d642e80b2ce8bb9: contém cabeçalho ops-filters, estado category e period ('month'), filtro de categoria scope e cálculo dos painéis. A alteração de period chega ao trend, detalhe e auditoria, mas não ao snapshot, SLA, etapas ou finanças.
- `src/utils/operationsCenter.ts`: OperationsPeriod contém today/week/month/year; operationsPeriodStart inicia a semana na segunda-feira e usa calendário local do navegador. operationsTrend agrupa hoje por hora, ano por mês e demais opções por dia; ignora eventos futuros e limita a 366 buckets.
- `src/components/DashboardOverviewBands.tsx`: apresenta snapshot financeiro e operacional, com links para filtros/listas.
- `src/components/DashboardDetail.tsx` e `src/utils/dashboardTrendDetail.ts`: detalhe da tendência tem filtro próprio; depende de OperationsPeriod e deve preservar a correspondência de eventos.
- `src/components/DashboardView.tsx`: complemento overviewSupplement; possui cálculos e filtros locais próprios.
- `src/components/ReportsView.tsx`: relatórios incorporados; controlPeriod usa reportPeriodTasks (all/7/30/90, data de abertura, janela móvel em milissegundos).
- `src/utils/dashboardDataAudit.ts`: exporta auditoria de dados e usa OperationsPeriod, snapshot e tendência; manter fórmulas e linhas de origem coerentes com a apresentação.

## Mapa de indicadores
| Grupo | Função/origem atual | Referência temporal atual | Diretriz para as próximas fases |
| --- | --- | --- | --- |
| Total e categorias | dashboardSnapshot | tasks recebidos, sem recorte temporal | Cadastros: openedAt; manter totais e detalhamentos consistentes |
| Em andamento, conferência, aprovação, pagamento, arquivo, finalizados, cancelados | dashboardSnapshot, dashboardMetrics, funções de navegação | Estado/etapa corrente; regras de elegibilidade atuais | Separar estoque de eventos; não excluir automaticamente processos abertos antes do intervalo |
| Entradas e conclusões | operationsTrend, dashboardTrendDetail | openedAt e completionRegistration.registeredAt | Filtrar cada evento independentemente, sem inferir conclusão pela etapa |
| Encaminhamentos para aprovação | dashboardApprovalForwardings | approvalForwardedAt, última data registrada, uma ocorrência por ID, Brasília; mês próprio | Mesmo evento, respeitando intervalo global; não reconstruir encaminhamentos anteriores sobrescritos |
| Movimentações | flowCommandMovements | history[].timestamp; mês próprio ou últimos 35 dias | Filtrar eventos, preservar ID original, intersectar etapa/responsável e período |
| Desempenho por etapa | flowCommandStages e buildReportOperationalMetrics | currentStageId para ativos; timers[].startedAt/endedAt para passagens encerradas e duração | Ativos como estoque; passagens por endedAt, duração completa preservada |
| SLA | operationsSlaHealth, dashboardSlaBucket | now, currentStageStartedAt (ou processCalculationDate/openedAt); aprovação usa approvalForwardedAt; calendário de expediente | Preservar relógio atual e isenções; para histórico usar passagens aferidas, sem simular SLA retroativo sem evidência |
| Prioridades, vistoria, riscos | resolveProcessPriority, inspectionState, buildFlowIntelligence, flowCommandRisks | Situação corrente/now; foto de vistoria, calendário de pagamento e pendências | Não confundir risco presente com evento histórico; preservar regras de prioridade |
| Produtividade, conclusão média | dashboardSnapshot, summarizeCompletionWork, summarizeReviewWork | Responsável atual, estado corrente, openedAt e completionRegistration.registeredAt para duração | Diferenciar estoque do responsável atual de conclusão no período; não atribuir autoria por inferência |
| Retrabalho e analytics | hasCorrectionRework, buildReportOperationalMetrics, buildAdvancedFlowAnalytics | history, registros de aprovação/conclusão, temporizadores, pendências | Aplicar data apropriada por evento; manter preexistência e contexto do processo |
| Relatórios | reportPeriodTasks, buildReportOperationalMetrics, ReportsView | Recorte de abertura atualmente independente | Integrar contrato compartilhado; evitar diferenças entre tela, exportação e detalhe |
| Acordo judicial, restituição, IPTU, custas, honorários | dashboardFinancialTotals | Valores correntes de agreementData/distratoData/adminCancellationData e buildFinancialSummary, sem data de movimento | Definir referência comprovada por rubrica, distinguindo cálculo/provisão de pagamento efetivo; valor corrente não prova saldo histórico |
| Pagamentos programados/pagos | dashboardFinancialTotals, validatePaymentEntry | ProcessPaymentEntry.status, amountCents; atualmente sem recorte por data | Usar plannedDate para programação e paidDate para baixa efetiva; data ausente/inválida não é substituída por cadastro; preservar validação, deduplicação por ID e exclusão de cancelados |

## Finanças — cuidados específicos
dashboardFinancialTotals trabalha em centavos, conta amostras válidas e sinaliza unverified/invalidPayments. Retenção judicial e IPTU administrativo permanecem separados por possível sobreposição. Pagamentos registrados são independentes de parcelas calculadas. Não somar registros explícitos novamente via paymentAllocations ou valores do extrato. Não alterar critérios de baixa automática/manual nem gravar dados financeiros pelo filtro. Data prevista não comprova pagamento real. A regra atual de valores pagos usa status pago; conferir sem alterar silenciosamente essa semântica na fase financeira.

## Contrato recomendado (a implementar, não vigente)
- Um intervalo central, com início inclusivo e fim exclusivo no calendário operacional America/Sao_Paulo, datas personalizadas inclusivas no dia final, sem restrição para Todo o período.
- Opções: hoje, ontem, esta semana, semana anterior, este mês, mês anterior, últimos 30/90 dias, este ano, todo o período e personalizado. Semana domingo como escolha proposta (a regra atual começa segunda). Não alterar silenciosamente o significado do gráfico existente.
- Diferenciar cortes de eventos de saldos/estoques. Se histórico disponível não permite reconstrução fiel de estado passado, identificar expressamente indicador como situação atual ou indisponível no recorte histórico.
- Não filtrar a coleção canônica tasks nem modificar histórico original, navegar com os IDs originais. Usar recortes derivados por métrica e conforme permissões existentes.
- Conservar dataReady/clockReady, categoria, layout, cores, rotação, acesso de administração e logs JSON.
- Detalhes locais devem respeitar a interseção com o intervalo global e apresentar os mesmos eventos/totais.
- Flow Risk hoje usa tasks integrais de propósito, inclusive entre categorias. Não desmontar essa proteção inadvertidamente ao integrar período.
- Não expor seletor global como funcional enquanto os indicadores ainda não estiverem ligados; usar rascunho ou ativação controlada durante as etapas intermediárias.

## Testes planejados (não executados nesta microfase)
Limites de dia/mês/ano, ano bissexto, semana, UTC/Brasília, data ausente, período vazio, eventos futuros, processo cadastrado antes e concluído/encaminhado dentro, múltiplas movimentações, status cancelado e arquivado, pagamentos programados/pagos/cancelados, IDs repetidos, consistência de detalhes/exportação e desempenho. Comandos existentes a confirmar: npm run lint, npm test, npm run build.

## Encerramento
Microfase 01: leitura de código e mapa inicial concluídos. Nenhuma execução de build/testes, acesso ao banco de produção, alteração de código executável ou publicação. A referência temporal exata de cada rubrica de provisão e a disponibilidade de reconstrução histórica são verificações pendentes para microfases 05–07. Próximo passo: microfase 02, adaptar seletor em OperationsCenter e planejar compatibilidade de OperationsPeriod/detalhe/auditoria sem ativar cálculos incompletos.

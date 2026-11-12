# FLOWTASK — Sistema Âncora de manutenção

> Complementa o **Sistema Castelo de Cartas** definido em [AGENTS.md](../AGENTS.md).
> Objetivo: impedir regressões silenciosas em correções já identificadas, sem bloquear evoluções legitimamente aprovadas.
> **Limite:** este é um protocolo de manutenção assistida; não é um bloqueio automático de arquivos, firewall,
> controle de acesso ou garantia de que toda ferramenta externa cumprirá as orientações. As verificações automatizadas
> disponíveis detectam apenas os contratos explicitamente testados.

## Sistema Corrente (complemento)

O [Sistema Corrente](MODO_CORRENTE.md) amplia a busca de erros equivalentes para as demais telas e obriga a identificar fontes únicas e consumidores. A correção automática em execução restringe-se a problemas seguros e determináveis de contraste; não substitui autorização nem manutenção de contratos.

## Diferença entre os dois sistemas

- **Castelo de Cartas:** antes de mudar, mapear dependências e repercussões; editar minimamente, testar e registrar o resultado.
- **Âncora:** antes de mudar algo já corrigido, consultar sua âncora, **confirmar no código atual e nos testes** que a correção
  continua válida e pedir **confirmação explícita do responsável** se a nova alteração for alterar ou retirar aquela regra.
  Um pedido genérico para "melhorar o layout" não é autorização para desfazer uma âncora de contraste.

## Procedimento obrigatório para mudanças que atinjam uma âncora

1. **Localizar:** consultar este registro, o código atual, os testes e o histórico da alteração antes de editar.
2. **Confirmar:** verificar a situação real do comportamento protegido (implementado, parcialmente validado ou em falha).
3. **Comparar:** explicar o que a nova mudança preserva, altera ou remove e quais contratos adjacentes são afetados.
4. **Autorizar alteração deliberada:** se houver divergência com regra previamente fixada, solicitar aprovação explícita
   do responsável, descrevendo o impacto antes de substituir o comportamento. Na ausência dessa autorização,
   manter a regra anterior e propor uma alternativa compatível.
5. **Executar:** aplicar mudanças pequenas, preferir reutilizar utilitários e adicionar/atualizar testes de regressão.
6. **Validar:** executar TypeScript, testes relevantes e build; registrar falhas conhecidas sem falsificar sucesso.
7. **Rastrear:** atualizar âncora afetada com o motivo, decisão, arquivos, testes e commit. Não declarar publicação apenas por haver commit.

**Exceção:** corrigir defeito, erro de segurança ou impossibilidade de compilar não dá autorização automática para apagar
uma regra protegida. Quando uma nova solicitação do responsável identificar claramente a mudança na regra, esta
instrução deve ser interpretada de forma compatível com essa solicitação, documentando a decisão.

## Registro inicial de âncoras

| ID | Correção/contrato preservado | Ponto de verificação | Como validar antes de mexer |
| --- | --- | --- | --- |
| UI-NOTIF-CONTRAST | Notificações claras devem manter texto principal escuro, descrições legíveis, links com cor distinta e nenhuma opacidade global em itens lidos | `src/components/Navbar.tsx`, `src/index.css` | `tests/anchorContracts.test.ts` e verificação visual da lista lida/não lida |
| NOTES-LAST-EDITOR | Cada nota compartilhada mostra nome do último editor confirmado e data/hora do servidor em pt-BR; edições autenticadas gravam UID/nome validados no Firestore; dados legados sem autoria não recebem identificação inventada; conteúdo, cor e sincronização permanecem preservados | `src/components/NotesView.tsx`, `src/services/sharedNotes.ts`, `firestore.rules` | `tests/notesUniformColor.test.tsx`, `npm run check` e revisão em dois usuários/dispositivos; publicar regras Firestore antes do frontend |
| ACCESS-REMOVAL-PARTIAL | Remoção de contas exige administrador ativo e departamento ativo verificados no backend; resultado parcial Firestore/Auth não pode ser anunciado como sucesso nem reenviado automaticamente; preservar auditoria, contas protegidas e demais processos | `functions/index.js`, `src/services/accountAccess.ts`, `src/components/accounts/AccountRemovalDialog.tsx` | `tests/managedAccessRemoval.test.mjs`, testes integrados com emulador e conferência de logs/regras publicadas |
| UI-GLOBAL-CONTRAST | Controles visíveis com fundo conhecido e texto ilegível recebem contraste seguro e reversível; notas preservam fundo uniforme em título e textarea | `src/utils/globalContrastGuard.ts`, `src/main.tsx`, `src/components/NotesView.tsx` | `tests/globalContrastGuard.test.ts`, `tests/notesUniformColor.test.tsx`, `npm run check:consistency` |
| DATA-CANONICAL-SYNC | Campos de processo têm fonte canônica única; módulos dependentes devem ser revisados ao adicionar dados | `src/App.tsx`, `src/types/index.ts`, `src/services/sharedProcesses.ts`, `src/services/advancedSettings.ts` | `tests/globalConsistency.test.mjs`, mapa de impactos e testes por domínio |
| UI-ACCOUNT-EDIT-CONTRAST | Formulário de edição de usuário mantém superfície branca com rótulos, legendas e opção de acesso em tinta escura; botão de salvar conserva texto branco sobre azul. Não alterar valores de permissão, autenticação ou gravação | `src/components/accounts/EditAccountForm.tsx`, `src/index.css` | `tests/layoutContrast.test.tsx`, revisão visual em Usuários e departamentos e `npm run check` |
| UI-PROCESS-TABS-BORDER | Barra de abas do detalhe tem apenas uma borda externa; abas internas não recebem caixas e a aba ativa é indicada por sublinhado, mantendo múltiplas linhas centralizadas e contraste. | `src/components/ProcessDetailModal.tsx`, `src/index.css` | `tests/processTabBorder.test.mjs`, `tests/processTabsWrap.test.mjs` e revisão visual |
| UI-GLASSY-CONTRAST | Fundo escuro exige texto claro; fundo branco exige texto escuro, incluindo placeholders e menus de seleção | `src/index.css`, formulários principais | `tests/layoutContrast.test.tsx` e testes visuais pertinentes |
| PROCESS-ENTITY | Seleção de loteamento preenche a SPE correspondente, sem duplicar Obra/Loteamento | `src/components/CompanyWorkFields.tsx` | `tests/companyWorks.test.tsx` e validação do vínculo A3/P4 |
| PROCESS-ARCHIVE-UNIFIED | Mostrar uma única aba Arquivo para arquivados, finalizados e a categoria Concluído, sem duplicar processos nem modificar etapas, aprovação ou histórico; lista e contador usam a mesma fonte. | `src/utils/processNavigationCounts.ts`, `src/components/Sidebar.tsx`, `src/App.tsx`, `src/components/DashboardView.tsx` | `tests/processNavigationCounts.test.ts` e revisão visual da navegação |
| PROCESS-NAV-COUNT | O menu, dashboard e listas devem contar os mesmos processos quando exibem a mesma aba; agrupamento em Finalizados não comprova conclusão, e vencimento deve respeitar SLA pausado e aprovação | `src/utils/processNavigationCounts.ts`, `src/components/DashboardView.tsx`, `src/components/Sidebar.tsx`, `src/App.tsx` | `tests/processNavigationCounts.test.ts` e `tests/slaApprovalBoundary.test.ts` |
| PROCESS-IPTU-UI-HISTORY | Quadros informativos de comparação IPTU atualizado e taxa lixo anual duplicada foram retirados da tela principal; preservar dados antigos, cálculo do cliente, lançamentos por exercício e taxa proporcional legada sem base anual até confirmação de exclusão | `src/components/AdministrativeChargeFields.tsx`, `src/components/CancelamentoAdminTab.tsx`, `src/utils/financialSummary.ts` | `tests/iptuCompetence.test.tsx`, `tests/removeIptuExtraPanels.test.tsx`, `tests/administrativeCharges.test.ts` |
| ZOHO-FIRST-EMPTY-ROW | Cadastro novo conserva o Firestore como fonte, verifica a Chave única Obra + Venda e identifica a primeira linha física inteiramente vazia de cima para baixo na aba Zoho configurada; proíbe sobrescrever linhas parciais, cabeçalhos ou posições ambíguas; confirma linha e Chave após gravar; reserva D1 evita reenvios cegos e publicação do Worker v3 é exigida | `cloudflare/zoho-worker/src/index.js`, `src/services/zohoProcessInsert.ts`, `src/services/zohoSheet.ts`, `src/App.tsx` | `tests/zohoFirstEmptyRow.test.mjs`, `tests/zohoKeyLookupFallback.test.mjs`, `tests/zohoReliabilityAudit.test.mjs` |
| ZOHO-WORK-CANONICAL | A Chave Zoho deve usar o código físico da obra cadastrado (`B1E02`), nunca substituir pelo apelido do loteamento (`B1`); apelidos apenas resolvem a obra. Confirmação de Chave e Venda permanece obrigatória. | `src/services/companyWorks.ts`, `src/services/zohoSyncKey.ts`, `src/services/syncedSaleLookup.ts` | `tests/companyWorks.test.tsx`, `npm run check` |
| COST-TYPES-SINGLE-CATALOG | O cadastro deve listar todos os tipos ativos do catálogo no seletor de custas, direcionando IPTU/custas IPTU para a ficha IPTU e demais custas para cartório, preservando exclusões bilaterais. Custas são integrais e dispensam ano/período; exercícios seguem obrigatórios apenas quando pertinentes à responsabilidade tributária de receitas de IPTU. Totais e resumos usam a mesma regra, sem dados paralelos. | `src/components/AdministrativeChargeFields.tsx`, `src/utils/administrativeCharges.ts`, `src/utils/financialSummary.ts` | `tests/formCatalog.test.tsx`, `tests/administrativeCharges.test.ts` |
| PROCESS-MANUAL-ZOHO-PENDING | O cadastro manual autorizado no Firestore é permitido mesmo quando a consulta Zoho está indisponível; identidade Obra + Venda continua sujeita à proteção de duplicidade e não pode importar dados de venda anterior. Processos com conferência pendente não executam inclusão nem atualização automática na Zoho até confirmação explícita, sem alterar autenticação, integridade financeira ou auditoria. | `src/components/NewProcessModal.tsx`, `src/App.tsx`, `src/services/zohoProcessInsert.ts` | testes de regressão de cadastro manual, duplicidade e fluxo Zoho |
| ZOHO-KEY-EXACT | Cadastro Zoho exige correspondência única Obra + Venda na mesma aba; critério inválido 2895 só admite busca alternativa read-only completa e verificação da linha; nunca preencher venda anterior ou ampliar permissões | `cloudflare/zoho-worker/src/index.js`, `src/services/zohoProcessLookup.ts`, `src/services/zohoSyncKey.ts`, `src/services/zohoSheet.ts` | `tests/zohoKeyLookupFallback.test.mjs`, `tests/zohoReliabilityAudit.test.mjs`, `tests/zohoCloudflareWorker.test.mjs` |
| PROCESS-SLA-PAUSE | Durante pausa manual do SLA, o cronômetro e o saldo ficam congelados e o processo não acumula atraso ativo nem gera alertas de vencimento; retomada preserva atraso já ocorrido antes da pausa e desconta integralmente o intervalo pausado, sem apagar o histórico. | `src/utils/sla.ts`, `src/components/ProcessDetailModal.tsx`, painel, lista e navegação | `tests/slaApprovalBoundary.test.ts`, `tests/processNavigationCounts.test.ts` |
| PROCESS-SLA-APPROVAL | SLA de 48h até aprovação nas etapas habilitadas (padrão legado); administrador pode desabilitar por etapa sem apagar a medição de duração; depois da aprovação somente duração, sem vencimento mesmo com opção marcada | `src/utils/sla.ts`, painel, relatórios e transições | `tests/slaApprovalBoundary.test.ts` |
| ADMIN-INSTALLMENTS-OPTIONAL | Parcelas em atraso e notificação são listas opcionais; linhas incompletas, sem número, valor ou correspondência (assim como foto de vistoria pendente) geram apenas aviso para conferência e não bloqueiam cadastro nem edição; os dados digitados são preservados e nenhum abatimento é criado; a validação segue sinalizando inconsistências, enquanto autenticação, duplicidade, chave Obra + Venda e integridade financeira continuam bloqueios obrigatórios | `src/utils/administrativeInstallmentValidation.ts`, `src/components/AdministrativeInstallmentFields.tsx`, `src/components/NewProcessModal.tsx`, `src/components/EditProcessModal.tsx` | `tests/administrativeInstallmentValidation.test.ts`, `npm run check` |
| PROCESS-COMMENT-COST-AGGREGATION | Comentário administrativo usa uma linha de CUSTAS somando custos canônicos e outras receitas explicitamente descontadas (sem dupla dedução), uma linha de IPTU EM ABERTO apenas com saldo tributário confirmado e mantém outras receitas meramente registradas visíveis separadamente. Preserve provisionado, valores legados não confirmados e texto manual. | `src/utils/officialProcessComment.ts`, `src/utils/financialSummary.ts` | `tests/officialProcessComment.test.tsx` |
| PROCESS-COMMENT-IPTU-BALANCE | Comentários de restituição com IPTU exibem o saldo do titular somente quando o cronograma bruto fecha em centavos com IPTU + custas + provisionado; manutenção já líquida não pode sofrer nova dedução nem ser anunciada como outras parcelas | `src/utils/commentProcessBindings.ts`, `src/utils/financialCommentTemplates.ts` | `tests/commentIptuBalance.test.ts`, `tests/officialProcessComment.test.tsx`, `tests/iptuCompetence.test.tsx` |
| PROCESS-RETENTION-MULTIPLE | Percentuais adicionais são somados ao percentual original sobre a mesma base de valor pago, sem cobrança sucessiva nem duplicação; total não ultrapassa 100%, aceita até três casas decimais nos percentuais novos (ex.: 25,506%), preserva registros legados e arredondamento financeiro | `src/utils/retentionBreakdown.ts`, `src/utils/processCalculations.ts`, `src/components/AdditionalRetentionFields.tsx`, `src/components/NewProcessModal.tsx`, `src/components/EditProcessModal.tsx` | `tests/multipleRetention.test.tsx`, `tests/iptuCompetence.test.tsx`, `npm run check` |
| PROCESS-STAGE-COMMENT-TEMPLATE | Administrador configura modelo por etapa no catálogo compartilhado do Firestore; campos opcionais e marcadores usam somente ProcessTask canônico, omitem linhas com dados ausentes, não duplicam comentários e nunca substituem edição manual; modelo vazio mantém padrão anterior de aprovação e encaminhamento | `src/components/StageManagerModal.tsx`, `src/services/sharedStages.ts`, `src/utils/stageTransitionComment.ts`, `src/components/StageChangeModal.tsx` | `tests/stageTransitionComment.test.ts`, `npm run check` |
| PROCESS-STAGE-AUTO-COMMENT | Cada alteração efetiva de etapa acrescenta um comentário: no modal individual, o destino é sugerido na própria caixa editável, e a aprovação inclui somente categoria, prioridade, identificação e caminho realmente cadastrado, permitindo editar/restaurar o texto antes de salvar uma única vez; em lote, usa o padrão; comentários manuais anteriores, histórico e auditoria são preservados e o mesmo evento não gera duplicidade | `src/utils/stageTransitionComment.ts`, `src/App.tsx`, `src/services/sharedProcesses.ts`, `src/components/StageChangeModal.tsx` | `tests/stageTransitionComment.test.ts`, `npm run check` |
| AUDIT-PROCESS-NAV | ID do processo na Auditoria abre somente o registro vivo com `taskId` exato; registros legados sem ID só podem usar número único, sem corresponder a outro processo ou tentar abrir excluídos; auditoria permanece íntegra e read-only | `src/components/AuditLogView.tsx`, `src/utils/auditProcessTarget.ts`, `src/App.tsx` | `tests/auditOpenProcess.test.tsx`, `npm run check` |
| PROCESS-COMMENT-EDIT | Comentário manual salvo não é sobrescrito por regeneração automática | `src/components/ProcessStandardCommentCard.tsx`, `src/utils/officialProcessComment.ts` | `tests/officialProcessComment.test.tsx` |
| PROCESS-COMMENT-PATTERNS | Modelos configurados podem ser editados sem sobrescrever comentários históricos | `src/components/CommentPatternSettings.tsx`, `src/services/advancedSettings.ts` | `tests/commentPatternSettings.test.tsx` |
| SETTINGS-SOURCE-REUSE | Parâmetros deve reutilizar os editores e chaves existentes; não duplicar configurações, nem transferir preferências locais ao Firestore sem autorização | `src/components/ConfigurationParametersView.tsx`, `src/App.tsx`, `src/services/advancedSettings.ts`, `src/components/SystemPreferencesView.tsx` | `tests/configurationParametersHub.test.tsx`, navegação e testes de domínio; confira `docs/CENTRAL_PARAMETROS.md` |
| PROCESS-TABLE-COLUMNS | Células sem quebra de linha; colunas ajustáveis persistem no navegador | `src/components/ProcessListView.tsx`, `src/index.css` | teste de interface e revisão visual |
| PROCESS-COMMISSION-NOTE | Processo aprovado exibe orientação de cancelamento manual da venda da comissão, sem cancelar automaticamente | `src/components/ProcessDetailModal.tsx` | `tests/commissionSaleCancellationObservation.test.ts` |

## Registro de alteração de âncora

Ao alterar uma regra acima, documentar no PR ou mensagem de revisão:

- **Âncora/ID:** ...
- **Estado anterior confirmado:** ...
- **Mudança solicitada e motivo:** ...
- **Impacto e compatibilidade:** ...
- **Confirmação do responsável quando houver alteração do contrato:** ...
- **Testes executados/resultado:** ...
- **Commit/PR e estado da publicação:** ...

Este registro **não substitui** revisão humana e não é, sozinho, uma restrição executável. O controle mais confiável
é a combinação de revisão, testes de regressão e permissões de branch configuradas no GitHub.

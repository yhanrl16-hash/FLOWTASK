# Flow Intelligence — primeira entrega
Dashboard → Flow Intelligence: fila sugerida, Flow Risk, linha do tempo, indicadores e automações da sessão.
- Fonte canônica: ProcessTask, Stage e relógio compartilhado. Não grava processos nem altera Firestore, calendário, regras de aprovação, cálculos ou comentários.
- Riscos: SLA existente (inclui pausa e expediente), vistoria, prazo prioritário, pendências, etapa sem movimentação, integridade, reconciliação financeira somente leitura e suspeitas de duplicidade.
- Regras pessoais da sessão (armazenamento existente com validade de 8 horas): condição por categoria/gravidade, sinalizar ou promover na fila. Sem execução remota ou monitoramento quando a central está fechada.
- Previsão: mediana de abertura até conclusão registrada, por categoria, mínimo cinco registros; ausência de amostra não vira data fictícia. Estimativa, não prazo contratual.
- Histórico: eventos existentes do processo, identificados pela fonte. Não inventa alterações históricas nem permite restaurar versões.
- Analytics: primeira decisão registrada, repetição de etapa como sinal de retrabalho, espera até aprovação efetiva, SLA histórico, pendências ativas e conclusões por registrador. Sem inferir produtividade de responsáveis históricos ou volumes financeiros não confirmados.
- Validação: tests/flowIntelligence.test.ts; executar npm run check e revisão visual. A execução CI e publicação devem ser verificadas independentemente. Conferir também configuração financeira compartilhada, comportamento em duas sessões e permissões de acesso.
- Próxima fase: automações persistidas com autorização e auditoria no servidor; notificações reais, comparação/restauração autorizada de versões, indicadores financeiros reconciliados e previsão de demanda com amostra suficiente.

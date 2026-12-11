/** Seções do mesmo FLOWREPORT EPR; não modifica o processo nem o modelo institucional. */
export const INDIVIDUAL_REPORT_SECTIONS=[
 {id:'executive',label:'Ficha executiva (EPR)',detail:'Identificação resumida, valores financeiros, indicadores e totais de pagamento'},
 {id:'identification',label:'Identificação do processo e imóvel',detail:'Titular, CPF/CNPJ, obra, loteamento, quadra/lote, responsável e departamento'},
 {id:'customFields',label:'Campos adicionais cadastrados',detail:'Campos extras preenchidos no processo'},
 {id:'distrato',label:'Memória de cálculo do distrato',detail:'Principal, juros, correção, retenção e restituição'},
 {id:'judicial',label:'Parâmetros do acordo judicial',detail:'Valores, descontos, honorários e condições'},
 {id:'judicialSchedule',label:'Cronograma judicial',detail:'Parcelas do titular e advogado'},
 {id:'maintenance',label:'Grupos de manutenção confirmados',detail:'Parcelas e planejamento'},
 {id:'administrative',label:'Cancelamento administrativo',detail:'Vistoria, construção, cartório e resumo do IPTU'},
 {id:'adminInstallments',label:'Parcelas em atraso e notificações',detail:'Origem, vencimentos e valores'},
 {id:'adminRefund',label:'Restituição e deduções administrativas',detail:'Parcelas, abatimentos e provisionado'},
 {id:'adminNotes',label:'Observações e datas administrativas',detail:'Solicitação, formalização, analista e motivo'},
 {id:'taxes',label:'Composição de tributos, custas e receitas',detail:'Exercícios, proporcionalidade, valores e tratamento'},
 {id:'blocks',label:'Bloqueios do Sistema S',detail:'Códigos e situação cadastral'},
 {id:'financialSummary',label:'Resumo financeiro final',detail:'Conciliação, provisionado e referências de pagamento'},
 {id:'payments',label:'Controle de pagamentos',detail:'Registros, datas, processos e parcelas de origem'},
 {id:'checklist',label:'Checklist de conferência',detail:'Documentação, requisitos, consulta cadastral e itens de revisão'},
 {id:'sla',label:'Etapa, SLA e arquivo',detail:'Prazos, situação operacional e arquivamento'},
 {id:'history',label:'Histórico de tramitação',detail:'Movimentações, aprovação e conclusão'},
 {id:'officialComment',label:'Comentário oficial do processo',detail:'Texto oficial salvo ou gerado'},
 {id:'paymentComment',label:'Comentário de pagamento / tesouraria',detail:'Texto de pagamento salvo ou gerado'},
 {id:'accountingComments',label:'Registros contábeis salvos',detail:'Comentários financeiros por modelo'},
 {id:'signatures',label:'Assinaturas e homologação',detail:'Campos de conferência e assinatura'},
] as const;
export type IndividualReportSection=typeof INDIVIDUAL_REPORT_SECTIONS[number]['id'];
export function normalizeIndividualReportSections(selection?:readonly IndividualReportSection[]):IndividualReportSection[]{
 const allowed=selection===undefined?undefined:new Set(selection);
 return INDIVIDUAL_REPORT_SECTIONS.map(section=>section.id).filter(id=>!allowed||allowed.has(id));
}

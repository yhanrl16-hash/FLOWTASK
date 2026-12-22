export type Priority = 'baixa' | 'normal' | 'alta' | 'urgente';

export type UserRole = 'Administrador' | 'Gestor' | 'Responsável' | 'Aprovador' | 'Visualização';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  department: string;
  /** Cargo profissional, independente do perfil de acesso. */
  jobTitle?: string;
  email: string;
  avatar: string;
  tasksCount?: number;
}

export interface Stage {
  id: string;
  name: string;
  order: number;
  color: string;
  badgeBg: string;
  badgeText: string;
  isInitial?: boolean;
  isApprovalStage?: boolean;
  /** false desativa vencimentos nesta etapa; ausente preserva o comportamento histórico. */
  countsSla?: boolean;
  /** Modelo sugestivo configurável por etapa; tokens são resolvidos do ProcessTask. */
  commentSuggestionTemplate?: string;
  isPaymentStage?: boolean;
  /** Aba do menu lateral que reúne esta etapa (apenas organização visual). */
  sidebarGroup?: string;
  sidebarGroups?: string[];
  /** Destino exclusivo da fila e do contador do Dock; não altera a etapa real. */
  dockDestination?: 'all_tasks'|'conference'|'correction'|'approvals'|'payments'|'archive'|'none';
  isFinal?: boolean;
  isCanceled?: boolean;
}

export type SLAStatus = 'dentro_do_prazo' | 'proximo_do_vencimento' | 'vencendo' | 'prazo_vencido';

export interface StageTimerRecord {
  id: string;
  stageId: string;
  stageName: string;
  startedAt: string; // ISO
  deadlineAt: string; // ISO (48h from startedAt)
  endedAt?: string; // ISO when stage changed
  endedBy?: string;
  status: 'em_andamento' | 'concluido_no_prazo' | 'concluido_com_atraso' | 'concluido_sem_afericao' | 'cancelado';
  elapsedMs: number;
  reason?: string;
  previousStageName?: string;
  delayMs?: number; // ms past deadline if overdue
}

export interface AttachmentItem {
  id: string;
  name: string;
  fileType: string;
  size: string;
  url?: string;
}

export interface CommentItem {
  id: string;
  /** Identidade funcional para atualizar textos automáticos sem duplicar registros. */
  generatedCommentKey?: 'official' | 'accounting-36' | 'accounting-24';
  /** ID autenticado do autor; comentários legados não têm esse identificador. */
  authorId?: string;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
  /** Última edição preserva a publicação original; alterações ficam no log de auditoria. */
  editedAt?: string;
  editedBy?: string;
  editedById?: string;
  attachments?: AttachmentItem[];
  mentions?: string[];
  /** IDs do diretório; nomes permanecem como referência histórica. */
  mentionIds?: string[];
  isResolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  parentId?: string;
  replies?: CommentItem[];
}

export type PendingStatus = 'pendente' | 'em_andamento' | 'concluida' | 'cancelada';

export interface PendingItem {
  /** Snapshot fiscal confirmado no Controle de Tributos, sem efeito sobre pagamentos. */
  taxDebtRegistrationSignature?: string;
  id: string;
  description: string;
  assignee: string;
  assigneeId?: string;
  createdAt: string;
  deadline: string;
  status: PendingStatus;
  completedAt?: string;
  notes?: string;
  stageId?: string;
  stageName?: string;
}

export interface DocumentVersionItem {
  version: number;
  uploadedAt: string;
  uploadedBy: string;
  stageName: string;
  notes?: string;
  size: string;
  url?: string;
}

export type DocumentMedium = 'fisico' | 'digital';

export interface DocumentItem {
  medium?: DocumentMedium;
  id: string;
  name: string;
  fileType: string;
  size: string;
  uploadedAt: string;
  uploadedBy: string;
  stageName: string;
  version: number;
  notes?: string;
  url?: string;
  versionHistory: DocumentVersionItem[];
}

export type PaymentMethod = 'Boleto' | 'PIX' | 'TED' | 'DOC';
export type PaymentStatus = 'solicitado' | 'em_aprovacao' | 'aprovado' | 'pago' | 'rejeitado';

export interface PaymentDetails {
  amount: number;
  beneficiary: string;
  bank: string;
  agency: string;
  account: string;
  pixKey?: string;
  dueDate: string;
  paymentType: PaymentMethod;
  barcode?: string;
  requestedAt: string;
  approvedAt?: string;
  paidAt?: string;
  receiptAttachment?: {
    name: string;
    uploadedAt: string;
    url?: string;
    size?: string;
  };
  responsiblePayer: string;
  status: PaymentStatus;
  notes?: string;
}

export type ApprovalDecision = 'aprovado' | 'reprovado' | 'correcao_solicitada';

export interface ApprovalAction {
  id: string;
  deciderName: string;
  decision: ApprovalDecision;
  justification: string;
  decidedAt: string;
  stageName: string;
}

export interface StageHistoryEntry {
  id: string;
  archiveEffectiveDate?: string;
  timestamp: string;
  user: string;
  previousStageName: string;
  newStageName: string;
  reason?: string;
  comment?: string;
  previousTimerDurationMs?: number;
  completedOnTime?: boolean;
  previousDeadline?: string;
  newDeadline?: string;
}

export interface AuditLogEntry {
  id: string;
  taskId?: string;
  processNumber?: string;
  timestamp: string;
  user: string;
  action: string;
  previousValue?: string;
  newValue?: string;
  details?: string;
}

export type NotificationType =
  | 'sla_24h'
  | 'sla_12h'
  | 'sla_4h'
  | 'sla_breach'
  | 'assignment'
  | 'transfer'
  | 'comment'
  | 'mention'
  | 'pending'
  | 'stage_change';

export interface NotificationItem {
  id: string;
  taskId?: string;
  processNumber?: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  severity: 'info' | 'warning' | 'error' | 'success';
  /** Aviso operacional atual; não pode ser dispensado antes de resolver a causa. */
  pinned?: boolean;
}

// ==========================================
// NOVOS TIPOS ESPECÍFICOS - GESTÃO DE DISTRATOS E ACORDOS
// ==========================================

export type ProcessCategory = 'Distrato Unilateral' | 'Distrato Bilateral' | 'Acordo Jurídico';

export interface InstallmentSimulation {
  isFixed?: boolean; // Valor fixado manualmente na distribuição judicial
  number: number;
  dueDate: string; // YYYY-MM-DD
  amount: number;
  status?: 'Pendente' | 'Pago' | 'Atrasado';
  beneficiaryType?: 'Requerente' | 'Advogado';
}

export interface SettlementAgreementData {
  // Acordo Jurídico (Cancelamento sob Acordo Judicial)
  agreementAmount: number; // Valor bruto do acordo
  agreementDiscounts?: import('../utils/judicialAgreementDiscounts').JudicialAgreementDiscount[];
  agreementDiscountTotal?: number; // Total dos descontos adicionais, sem IPTU ou honorários
  financialAddendumAmount?: number;
  /** Legado: demonstrativos antigos são lidos até serem salvos na Tela de Distrato. */
  judicialCalculation?: import('../utils/judicialRetentionCalculation').JudicialCalculation;
  lawyerFeesIncludedInAgreement?: boolean;
  manualApplicantSchedule?: boolean;
  manualLawyerSchedule?: boolean;
  iptuWithheldAmount: number; // Valor retido de IPTU caso haja
  iptuPeriod?: string; // Período do IPTU (ex: Jan/2023 - Dez/2024)
  netAmountToReceive: number; // Valor Líquido a Receber do Processo (Acordo - IPTU retido)
  installmentsCount: number; // Quantidade de parcelas do requerente
  installmentAmount: number; // Valor da parcela do requerente (calculado do valor líquido)
  lastInstallmentAmount: number; // Valor da última parcela caso não dê exato
  firstDueDate: string; // Vencimento da 1ª parcela
  applicantInstallments?: InstallmentSimulation[]; // Simulação para as parcelas subsequentes

  // Advogado
  hasLawyerFeesOutsideAgreement: boolean; // Se há honorários fora do acordo
  lawyerFeesAmount?: number; // Valor dos honorários do advogado
  lawyerInstallmentsCount?: number; // Quantidade de parcelas do advogado
  lawyerInstallmentAmount?: number; // Valor da parcela do advogado
  lawyerLastInstallmentAmount?: number; // Valor da última parcela do advogado
  lawyerFirstDueDate?: string; // Vencimento da 1ª parcela do advogado
  lawyerInstallments?: InstallmentSimulation[]; // Simulação para parcelas subsequentes do advogado

  // Características do processo
  hasConstruction: boolean; // Se o imóvel possui construção
  hasIptuPayment: boolean; // Se para o processo existe pagamento de IPTU
  iptuPaymentAmount?: number; // Se sim: valor do IPTU
  iptuPaymentPeriod?: string; // Se sim: período do IPTU
  terminationReason: string; // Motivo do Distrato (Inadimplência, Desistência, Atraso de Obra, Acordo Judicial, etc.)

  // Telas / Sub-registros
  hasAddendum?: boolean; // Aditivo
  addendumNumber?: string;
  addendumDate?: string;
  addendumNotes?: string;
  hasCompensation?: boolean; // Indenização
  compensationAmount?: number;
  compensationNotes?: string;

  // Sublote / Etapa e Dados Bancários para Processo de Pagamento
  sublote?: string; // ex: 'L6'
  agreementReferenceType?: string; // ex: 'ACORDO JUDICIAL' | 'ACORDO EXTRAJUDICIAL' | 'DISTRATO'
  hasSecondBeneficiary?: boolean;
  clientBankDetails?: BankAccountDetails;
  lawyerBankDetails?: BankAccountDetails;
  secondBeneficiaryBankDetails?: BankAccountDetails;
}

export interface BankAccountDetails {
  beneficiaryName: string;
  cpfCnpj: string;
  bankName: string;
  bankCode?: string;
  agency: string;
  accountNumber: string;
  pixKey?: string;
  paymentMethodType?: string; // 'TRANSFERÊNCIA BANCÁRIA' | 'PIX'
  installmentsSummary?: string; // Detalhamento de parcelas (ex: "PARC. 1: 15/10/2026 DE 1.924,79...")
}

export interface DistratoScreenData {
  /** Automático: fixos antes dos percentuais sobre valor pago; original explícito preserva regra alternativa. */
  retentionCalculationMode?: 'auto' | 'subtotal' | 'original';
  /** Fonte única dos demonstrativos jurídicos; o campo legado em agreementData permanece apenas para leitura. */
  judicialCalculation?: import('../utils/judicialRetentionCalculation').JudicialCalculation;
  // Tela de Distrato: Valor pago pelo cliente de onde deverá calcular
  paidPrincipalAmount: number; // Valor Principal
  contractInterestAmount: number; // Juros Contratual
  monetaryCorrectionAmount: number; // Correção
  additionAmount: number; // Acréscimo
  discountAmount: number; // Desconto
  assignmentOfRightsAmount: number; // Cessão de Direito
  totalPaidAmount: number; // Total Pago pelo cliente (calculado)
  retentionPercentage: number; // Percentual contratual original (legado)
  retentionMode?: 'percentage' | 'fixed';
  /** Explicitly informed only for bilateral cancellations; legacy records keep their original basis until reviewed. */
  bilateralRetention?: {contractAmount:number;fruitionAmount:number;base?:'contract'|'paid'};
  fixedRetentionAmount?: number;
  retentionEntries?: import('../utils/retentionBreakdown').RetentionEntry[]; // Retenções adicionais sobre a mesma base
  calculatedRetentionAmount: number; // Valor da retenção calculado
  totalToReceive: number; // Total a receber / restituir após retenção
  outstandingIptuAmount?: number;
  outstandingIptuSource?: 'manual' | 'calculated';
  outstandingSaleCostsAmount?: number;
  outstandingSaleCostsSource?: 'manual' | 'calculated';
  outstandingDebtAmount?: number;
  balanceDueAmount?: number;
  distratoNotes?: string;
}

export interface SistemaSBlockCategory {
  code: string; // ex: '11', '5', '6', '12'
  label: string;
  isActive: boolean;
  appliedDate?: string;
  notes?: string;
}

export interface AdminConferenceDocumentItem {
  evidenceDocumentId?: string;
  id: string;
  name: string;
  checked: boolean;
  notApplicable?: boolean;
  applicableCondition?: string;
  notes?: string;
}

export interface AdminConferenceRuleItem {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  /** Dispensa expressa: não gera pendência e não conta como item em aberto. */
  notApplicable?: boolean;
  isPriority?: boolean; // ex: tela de distrato gravada no sistema (início prioritário)
  isAraguainaSpecific?: boolean;
  ruleCategory?: 'vendas_extratos' | 'vistoria' | 'inadimplencia' | 'iptu' | 'tela_distrato' | 'spe_comissao';
  notes?: string;
}

export interface AdminClientBlockItem {
  code: string; // '11', '05', '06', '12'
  label: string;
  description: string;
  checked: boolean;
  /** Dispensa expressa do item após análise da aplicabilidade. */
  notApplicable?: boolean;
  status: 'bloqueado' | 'liberado' | 'nao_verificado';
  notes?: string;
}

export interface AdminConferenceData {
  /** Resultado manual da consulta ao SPC; ausência significa não informado, nunca Não. */
  clientIncludedInSpc?: 'sim' | 'nao' | '';
  /** Número da venda identificado manualmente no extrato da comissão, inclusive venda anterior por cessão. */
  commissionSaleNumber?: string;
  /** Pendências encerradas manualmente na aba Pendências, sem afirmar conferência documental automática. */
  resolvedPendingIds?: string[];
  /** Pendências reabertas explicitamente na Revisão, para preservar a decisão nos próximos salvamentos. */
  reopenedPendingIds?: string[];
  documents: AdminConferenceDocumentItem[];
  rules: AdminConferenceRuleItem[];
  clientBlocks: AdminClientBlockItem[];
  hasClientBlockChecked: boolean;
  consultationResult: string; // 'Sem bloqueios impeditivos' | 'Bloqueio identificado e encaminhado'
  blockForwardedToArea?: string; // Área responsável para a qual o bloqueio foi encaminhado
  blockProtocol?: string;
  blockForwardedNotes?: string;
  conferidoPor?: string;
  conferidoEm?: string;
  statusGeral?: 'pendente' | 'em_conferencia' | 'conforme' | 'com_ressalvas';
}

export interface RefundDeduction {
  includedInCharges?: boolean; // Apenas discriminação de IPTU/custas já abatidos automaticamente.
  id: string;
  installment: string;
  dueDate: string;
  amount: number;
}

export interface AnnualRevenue {
  /** Receitas anuais municipais do exercício usam a data automaticamente; outras respeitam a marcação. */
  useCalculationDate?: boolean;
  /** Exceção expressa, quando o valor informado já corresponde ao montante devido. */
  annualCalculationOverride?: 'auto' | 'integral';
  costTypeId?: string;
  calculationMode?: 'annual_proportional' | 'integral';
  id: string;
  description: string;
  period: string;
  year?: number;
  amount: number;
}

export interface AdditionalRevenue {
  year?: number; // Exercício explícito para responsabilidade por ano da venda.
  costTypeId?: string;
  id: string;
  description: string;
  period: string;
  amount: number;
  discountFromRefund: boolean;
}

export interface ImportedFinancialSnapshot {distrato?:number;costs?:number;provisioned?:number;provisionedStatus?:string;basis:string;}

export interface AdministrativeCancellationData {
  /** Espelho auditável da Manutenção. Não confirma débito tributário nem altera lançamentos de origem. */
  maintenanceFinancialAllocation?:import('../utils/maintenanceAdminSynchronization').MaintenanceFinancialAllocation;
  /** Valores do CSV preservados até alteração explícita dos campos financeiros. */
  importedFinancials?:ImportedFinancialSnapshot;
  /** Valor original do extrato para o mesmo período: comparação informativa. */
  iptuOriginalPeriodAmount?: number;
  iptuOriginalPeriodAsOf?: string;
  /** Data da venda; exercícios até este ano não são débitos do cliente. */
  saleDate?: string;
  iptuYearDivisor?: number; // Divisor configurado no processo; padrão 360.
  /** Resultado final calculado para devolução; distinto do campo bruto legado provisionedAmount. */
  provisionedRefundAmount?: number;
  iptuStartDate?: string;
  iptuRevenueItems?: AnnualRevenue[];
  costRevenueItems?: AdditionalRevenue[];
  additionalRevenues?: AdditionalRevenue[];
  /** Parcelas em atraso e notificadas; opcionais para processos legados já existentes. */
  overdueInstallments?: import('../utils/administrativeInstallmentValidation').AdministrativeInstallment[];
  notificationInstallments?: import('../utils/administrativeInstallmentValidation').AdministrativeInstallment[];
  administrativeNotes?: string;
  requestDate?: string;
  formalizationDate?: string;
  analystName?: string;
  refundBaseAmount?: number;
  refundDeductions?: RefundDeduction[];
  refundFinalDueDate?: string;

  // Para cancelamentos administrativos (Distrato Unilateral / Bilateral)
  inspectionCost: number; // Cálculo de vistoria
  inspectionPhotoDate: string; // Data que foi tirada a foto da vistoria (YYYY-MM-DD)
  // Validação: (Data de hoje - Data que foi tirada a foto) >= 30 dias considerada VENCIDA!
  inspectionStatus: 'valida' | 'vencida';
  daysSincePhoto: number;
  inspectionNotes?: string;
  hasConstruction: boolean; // Se o imóvel possui construção

  // Roteiro Oficial de Conferência do Cancelamento Administrativo
  conferenceData?: AdminConferenceData;

  // Conferência Obrigatória de Bloqueios no Sistema S
  sistemaSBlocks?: SistemaSBlockCategory[];

  // Notificação via Cartório
  hadCartorioNotification: boolean; // Notificação via cartório?
  cartorioName?: string; // Cartório / Comarca
  cartorioNotificationNumber?: string; // Número da Notificação / Prenotação
  cartorioSentDate?: string; // Data de envio ao cartório
  cartorioReturnDate?: string; // Data de retorno / recebimento
  cartorioStatus?: string; // Status da notificação (Entregue, Notificado, Devolvido, etc.)
  cartorioCostsAmount: number; // Custas de Cartório (R$)

  // Custas de IPTU e IPTU em Aberto
  iptuCostsAmount: number; // Custa de IPTU
  iptuBaseValue: number; // Valor base do IPTU
  iptuAdminRate: number; // Percentual efetivamente aplicado no cálculo
  iptuIncludeAdminFee?: boolean; // Ausente em processos legados: manter comportamento anterior
  iptuProportionalMonths: number; // Período proporcional (meses em aberto)
  iptuPendingAmount: number; // IPTU em aberto: cálculo atual ou valor agregado legado, sem discriminação
  /** Somente uma conferência explícita permite abater IPTU legado sem exercício/data/base. */
  legacyIptuConfirmed?: boolean;
  wasteFeeAnnualAmount?: number; // Valor anual da taxa de lixo (R$)
  wasteFeeProportionalAmount?: number; // Taxa de lixo proporcional à data do cancelamento (R$)

  // Campos para Comentário Padronizado Administrativo
  hasInspectionPhoto?: boolean; // POSSUI VISTORIA COM FOTO - SIM / NÃO
  hasImprovements?: boolean; // POSSUI BENFEITORIA - SIM / NÃO
  defaultingSinceDate?: string; // CLIENTE INADIMPLENTE DESDE: ex: 2025-10-10
  iptuYearsDescription?: string; // ex: "2025 e 2026"
  wasteFeeYearsDescription?: string; // TAXA DE LIXO DE ex: "2022, 2025 e 2026"
  iptuAndWasteTotalAmount?: number; // R$ Custas totais (IPTU, Lixo, Cartório)
  provisionedAmount?: number; // R$ PROVISIONADO a restituir
  retainedAmount?: number; // R$ RETIDO do montante
  refundInstallmentsCount?: number; // Quantidade de parcelas de restituição
  refundInstallmentAmount?: number; // Valor de cada parcela de restituição
  refundFirstDueDate?: string; // Vencimento da 1ª parcela de restituição
  hasIptuPayment?: boolean; // Se haverá pagamento de IPTU
  iptuPaymentAmount?: number; // Valor de IPTU a ser pago se houver
  terminationReason?: string; // Motivo do cancelamento relatado pelo cliente
  calculationDate?: string; // Data de cálculo fornecida (para o cálculo proporcional do dia inicial do ano vigente)
  sublote?: string; // ex: "A5", "L6"
  forwardingStatusText?: string; // ex: "PROCESSO ENCAMINHADO PARA CONFERENCIA E APROVACAO"
}

export interface ProcessNote {id:string;category:string;title:string;content:string;priority:boolean;author:string;createdAt:string;updatedAt:string;}
export interface MaintenancePaymentRecord {id:string;groupId:string;number:number;amountCents:number;dueDate:string;status:'pendente'|'programado'|'encaminhado'|'pago'|'cancelado';processNumber:string;plannedDate:string;paidDate:string;proof:string;updatedAt:string;updatedBy:string;}
export interface InstallmentMaintenanceGroup {id:string;title:string;recipient:string;purpose:string;confirmed:boolean;firstDueDate:string;dueDates?:Record<number,string>;simulation:InstallmentMaintenanceData;}
export interface InstallmentMaintenanceData {
  groups?: InstallmentMaintenanceGroup[];
  groupsOnly?: boolean;
  totalAmount: number;
  count: number;
  fixedCents: Record<number, number>;
  rows: {number: number; amountCents: number; isFixed: boolean}[];
  updatedAt: string;
}

export type RemittanceDestination='Arquivo Geral'|'Depto Financeiro'|'Arquivo & Financeiro';
export interface ProcessRemittance {id:string;batchId:string;destination:RemittanceDestination;notes:string;sentAt:string;effectiveSentDate?:string;effectiveSentAt?:string;sentById:string;sentBy:string;}
export interface ProcessPaymentEntry {
  notes?:string;
  /** Exceção individual preservada nos reajustes mensais. */
  plannedDateManual?:boolean;
  id:string;
  sourceId?:string; // Identificador estável da parcela financeira de origem
  parcel:string;
  purpose:string;
  amountCents:number;
  plannedDate:string;
  processNumber:string;
  status:'programado'|'pago'|'cancelado';
  paidDate:string;
  proof:string;
  updatedAt:string;
  updatedBy:string;
}
export interface ProcessTask {
  /** Composição de conferência FlowTax vinculada ao processo, sem gerar pagamento. */
  flowTaxComposition?:import('../utils/flowTaxComposition').FlowTaxComposition;
  /** Motivo cadastral único, independente da etapa e dos módulos financeiros. */
  terminationReason?: string;
  /** Formato do dossiê inteiro, escolhido explicitamente na aba Documentos. */
  archiveMedium?: DocumentMedium;
  /** Registros explícitos de pagamentos; não são parcelas calculadas do distrato. */
  paymentEntries?: ProcessPaymentEntry[];
  completionRegistration?:{registeredAt:string;registeredBy:string;registeredById:string;stageId:string};
  standardProcessNumber?: string;
  workflowParticipants?: import('../utils/workflowParticipants').ParticipantSelection;
  /** Proveniência do CSV: valores externos não substituem auditoria/decisões internas. */
  csvImport?: {source: 'administrative-csv'; key:string; importedAt:string; importedBy:string; amountMeaning:'beforeCharges'|'finalRefund'|'sourceValues'; categoryOverride?:'Distrato Unilateral'|'Distrato Bilateral'; columnMapping?:Record<string,string>; headers:string[]; row:string[]; line?:number; missingFields?:string[]; issues?:string[]; preamble?:{row:string[]}[]; otherOccurrences?:{line:number;row:string[]}[]};
  remittances?: ProcessRemittance[];
  /** Retorno explícito à fila do Arquivo, válido apenas na etapa atual. */
  archiveReturnPendingStageId?: string;
  /** Entrada explícita na fila financeira, vinculada à passagem atual da etapa. */
  financeQueueRequest?:{stageId:string;stageStartedAt:string;kind:'copy'|'return';at:string;byId:string};
  /** Dados de pagamento independentes para IPTU, custas e saldo provisionado. */
  paymentAllocations?: import('../utils/paymentAllocations').PaymentAllocations;
  /** Data prevista/registrada do pagamento do saldo, não altera cálculos financeiros. */
  paymentDate?: string; // YYYY-MM-DD
  /** Referência ao processo administrativo de pagamento do provisionado. */
  paymentProcessNumber?: string;
  /** Data/hora real informada do encaminhamento para aprovação (ISO 8601).
   * Nunca preenchida por inferência do SLA ou da entrada na etapa. */
  approvalForwardedAt?: string;
  /** Usuário que registrou a data/hora; histórico da ação fica no auditLogs. */
  approvalForwardedBy?: string;
  /** Registro informado da aprovação efetiva, distinto da decisão e da transição de etapa. */
  approvalEffectiveRegistration?: {approvedAt:string;registeredAt:string;registeredBy:string;registeredById:string};
  /** Bloqueios identificados para o titular; opções administradas nas configurações. */
  clientBlocks?: string[];
  installmentMaintenance?: InstallmentMaintenanceData;
  installmentMaintenanceGroups?: InstallmentMaintenanceGroup[];
  maintenancePayments?: MaintenancePaymentRecord[];
  processNotes?: ProcessNote[];
  customFieldLabels?: Record<string, string>;
  /** Colunas originais da aba Dados Cadastrais do Google Sheets. */
  customFields?: Record<string, string>;
  id: string;
  taskName: string;
  processNumber: string; // Identificador do processo
  processType: string;
  
  // Categorias Obrigatórias
  category: ProcessCategory; // 'Distrato Unilateral' | 'Distrato Bilateral' | 'Acordo Jurídico'
  
  // Dados Obrigatórios para Revisão do Processo
  clientId: string; // ID do Cliente
  clientName: string; // Nome do Titular
  clientDoc: string; // CPF
  enterprise: string; // Obra / Empreendimento
  loteamento: string; // Loteamento
  quadra: string; // Quadra
  lote: string; // Lote
  sublote?: string; // Sublote / Etapa complementar (ex: 'A5', 'L6')
  
  companySpe: string; // SPE/Empresa responsável
  /** Classificação comercial registrada, independente da empresa cadastrada. Ausência em processos legados usa Venda SPE como padrão, sem gravação automática. */
  saleModality?: 'intermediacao' | 'spe';
  currentAssignee: string; // Responsável atual
  /** Identificador oficial (conta ou participant:ID), ausente em registros legados. */
  currentAssigneeId?: string;
  previousAssignee?: string;
  assignedAt: string;
  department: string;
  priority: Priority;
  /** Substituição manual: quando preenchida, prevalece sobre o cálculo de prazos até voltar ao automático. */
  priorityOverride?: Priority;
  openedAt: string;
  /** Data de geração do processo; referência oficial do cálculo proporcional do IPTU. */
  processCalculationDate?: string;
  expectedEndAt: string;
  description: string;
  notes?: string;
  /** Personalizações explícitas por modelo; não alteram os dados financeiros do processo. */
  editedProcessComments?: Record<string,{content:string;baseText:string;updatedAt:string;updatedById:string;updatedByName:string}>;
  generatedProcessComment?: string; // Comentário padronizado do processo
  generatedPaymentComment?: string; // Comentário padronizado de pagamento (tesouraria)
  /** IDs de comentários/respostas excluídos; impede reaparecimento após sincronização. */
  deletedCommentIds?: string[];
  generatedFinancialComments?: Record<string,string>; // Comentários contábeis personalizados por modelo; preservados sem regeneração
  currentStageId: string;
  currentStageStartedAt: string; // ISO - início do relógio de 48 horas úteis
  currentStageDeadlineAt: string; // ISO - prazo calculado pelo expediente configurado
  slaPause?: {pausedAt?:string;totalPausedMs:number;reason?:string};
  isOverdueEver: boolean;
  hasPayment?: boolean;

  // Telas e Módulos Financeiros & Administrativos
  agreementData?: SettlementAgreementData; // Para Acordo Jurídico / Cancelamento sob Acordo Judicial
  distratoData?: DistratoScreenData; // Tela de Distrato (Obrigatória para todos)
  /** Demonstrativo independente do aditivo judicial; não representa pagamento nem altera o distrato original. */
  addendumData?: DistratoScreenData;
  adminCancellationData?: AdministrativeCancellationData; // Para Distrato Unilateral / Bilateral
  
  // Status de Arquivamento
  isArchived?: boolean;
  archivedAt?: string;
  archiveEffectiveDate?: string;
  archivedBy?: string;
  archiveDestination?: 'Arquivo Geral' | 'Depto Financeiro' | 'Arquivo & Financeiro';
  archiveNotes?: string;

  // Sub-entities
  timers: StageTimerRecord[];
  comments: CommentItem[];
  pendings: PendingItem[];
  documents: DocumentItem[];
  payment?: PaymentDetails;
  approvals: ApprovalAction[];
  history: StageHistoryEntry[];
  auditLogs: AuditLogEntry[];
}


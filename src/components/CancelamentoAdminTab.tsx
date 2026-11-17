import type {Stage,User} from '../types';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import {SearchableSelect} from './SearchableSelect';
import {importedProvisionedValue} from '../utils/importedFinancials';

import {normalizeSaleDate} from '../utils/revenueResponsibility';
import {RefundAllocation} from './RefundAllocation';
import {FinancialSummary} from './FinancialSummary';
import type {FinancialSourceTab,AdminFinancialSection} from '../utils/financialSourceNavigation';
import {legacyProvisionedPayment,resolvePaymentAllocations} from '../utils/paymentAllocations';
import type {PaymentAllocations} from '../utils/paymentAllocations';
import type {FinancialSummarySource} from '../utils/financialSummary';
import {allowedCostItems} from '../services/formCatalog';
import { IptuPeriodFields, AdditionalRevenueFields } from './AdministrativeChargeFields';
import { optionalIptuPeriod } from '../utils/administrativeCharges';
import {buildFinancialSummary} from '../utils/financialSummary';
import type { AdditionalRevenue, AnnualRevenue } from '../types';
import { NewBadge } from './NewBadge';
import { getAdministrativeRefund } from '../utils/refundDeductions';
import type { RefundDeduction } from '../types';
import React, { useState } from 'react';
import {useSessionDraftState,clearSessionDraftScope} from '../hooks/useSessionDraftState';
import {adminDraftSourceVersion} from '../utils/adminDraftSourceVersion';
import {reviewRulesForDocument} from '../utils/reviewDocumentChecks';
import {
  Camera,
  AlertTriangle,
  CheckCircle2,
  Building,
  FileCheck,
  Calendar,
  DollarSign,
  Calculator,
  Save,
  AlertOctagon,
  Clock,
  ExternalLink,
  Shield,
  ShieldCheck,
  ShieldAlert,
  ListChecks,
  FileText,
  CheckSquare,
  Square,
  UserCheck,
  MapPin,
  AlertCircle,
  Info,
  Copy,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  ClipboardList,
} from 'lucide-react';
import {
  AdministrativeCancellationData,
  ProcessTask,
  SistemaSBlockCategory,
  AdminConferenceData,
  AdminConferenceDocumentItem,
  AdminConferenceRuleItem,
  AdminClientBlockItem,
} from '../types';
import {
  validateInspectionPhotoDate,
  calculateProportionalFromDates,
  formatBRL,
} from '../utils/processCalculations';
import { ProcessStandardCommentCard } from './ProcessStandardCommentCard';

export const DEFAULT_CONFERENCE_DOCUMENTS: AdminConferenceDocumentItem[] = [
  { id: 'doc-1', name: 'Checklist do processo de distrato.', checked: false },
  { id: 'doc-2', name: 'Tela do distrato (confirmar que está gravada no sistema).', checked: false },
  { id: 'doc-3', name: 'Extrato da comissão.', checked: false },
  { id: 'doc-4', name: 'Extrato da SPE, quando aplicável ao caso.', checked: false, applicableCondition: 'Quando aplicável ao caso' },
  { id: 'doc-5', name: 'Laudo de avaliação, se houver mais de uma construção / quando aplicável.', checked: false, applicableCondition: 'Se houver mais de uma construção / quando aplicável' },
  { id: 'doc-6', name: 'E-mail de autorização, quando houver necessidade de autorização.', checked: false, applicableCondition: 'Quando houver necessidade de autorização' },
  { id: 'doc-7', name: 'Notificação administrativa.', checked: false },
  { id: 'doc-8', name: 'Notificação de interpelação/protesto, se aplicável — confirmar nomenclatura e exigência no procedimento interno.', checked: false, applicableCondition: 'Se aplicável / procedimento interno' },
  { id: 'doc-9', name: 'Aviso de Recebimento (AR).', checked: false },
  { id: 'doc-10', name: 'Notificação extrajudicial e retorno do cartório (certidão).', checked: false },
  { id: 'doc-11', name: 'Extrato de IPTU ou Certidão Negativa.', checked: false },
  { id: 'doc-12', name: 'Termo de rescisão contratual.', checked: false },
  { id: 'doc-13', name: 'Comentário do CAPYS (igual ao Comentário Oficial do Processo).', checked: false },
];

// Texto atual do item 9; o identificador conf-9 e a categoria histórica
// continuam estáveis para preservar processos e pendências existentes.
const REVIEW_SPC_TITLE = 'Verificar se o cliente está incluído no SPC quando a comissão estiver em aberto.';
const REVIEW_SPC_DESCRIPTION = 'Conferir a inclusão do cliente no Serviço de Proteção ao Crédito (SPC) quando a comissão estiver em aberto.';

export const DEFAULT_CONFERENCE_RULES: AdminConferenceRuleItem[] = [
  {
    id: 'conf-7',
    title: 'Verificar se a tela de distrato está gravada no sistema (a conferência deve começar por este item).',
    description: 'A conferência deve começar por este item prioritário. Confirmar se a tela e os valores foram gravados.',
    checked: false,
    isPriority: true,
    ruleCategory: 'tela_distrato',
  },
  {
    id: 'conf-1',
    title: 'Conferir se a venda constante no extrato da comissão corresponde à mesma venda identificada no extrato da SPE.',
    description: 'Cruzamento mandatório entre o extrato da comissão e o extrato da SPE para validação da titularidade da venda.',
    checked: false,
    ruleCategory: 'vendas_extratos',
  },
  {
    id: 'conf-2',
    title: 'Verificar se as vendas/lançamentos dos extratos conferem entre si e se os dados correspondem ao cliente e ao contrato.',
    description: 'Auditoria minuciosa de lançamentos financeiros, número do contrato, CPF/CNPJ e titular do loteamento.',
    checked: false,
    ruleCategory: 'vendas_extratos',
  },
  {
    id: 'conf-3',
    title: 'Verificar se o prazo da vistoria está válido, dentro do prazo de 30 dias.',
    description: 'Validade estrita de 30 dias a partir da data em que a foto de vistoria foi tirada.',
    checked: false,
    ruleCategory: 'vistoria',
  },
  {
    id: 'conf-4',
    title: 'Para empreendimentos de Araguaína, verificar a notificação administrativa e a notificação extrajudicial, conforme o procedimento aplicável.',
    description: 'Procedimento mandatório na praça de Araguaína: requer validação conjunta de notificação administrativa e notificação extrajudicial.',
    checked: false,
    isAraguainaSpecific: true,
    ruleCategory: 'inadimplencia',
  },
  {
    id: 'conf-5',
    title: 'Confirmar a condição de inadimplência exigida: notificação administrativa — pelo menos 1 parcela em aberto; notificação extrajudicial — pelo menos 2 parcelas em atraso.',
    description: 'Regra de corte: Notificação Administrativa (≥ 1 parcela em aberto) | Notificação Extrajudicial (≥ 2 parcelas em atraso).',
    checked: false,
    ruleCategory: 'inadimplencia',
  },
  {
    id: 'conf-6',
    title: 'Conferir o valor de IPTU a descontar. Conforme a anotação, utilizar o valor com a taxa administrativa; validar o cálculo no sistema/procedimento vigente.',
    description: 'Validar o valor do IPTU e a taxa administrativa conforme o procedimento vigente; não presumir percentual fixo.',
    checked: false,
    ruleCategory: 'iptu',
  },
  {
    id: 'conf-8',
    title: 'Conferir se as opções/valores na tela de distrato estão corretamente discriminados: Principal; Juros contratuais; Correção; Acréscimo; Desconto.',
    description: 'Discriminação individual de cada rubrica financeira: Principal, Juros Contratuais, Correção Monetária, Acréscimo e Desconto.',
    checked: false,
    ruleCategory: 'tela_distrato',
  },
  {
    id: 'conf-9',
    title: REVIEW_SPC_TITLE,
    description: REVIEW_SPC_DESCRIPTION,
    checked: false,
    ruleCategory: 'spe_comissao',
  },
  {
    id: 'conf-10',
    title: 'Se houver parcelas em aberto, conferir se as parcelas indicadas são as mesmas que constam no sistema/extratos.',
    description: 'Auditoria de paridade entre as parcelas inadimplidas informadas no processo e o espelho financeiro do sistema.',
    checked: false,
    ruleCategory: 'vendas_extratos',
  },
];

export const DEFAULT_CONFERENCE_BLOCKS: AdminClientBlockItem[] = [
  {
    code: '11',
    label: 'Código 11 — Clientes inelegíveis',
    description: 'Bloqueio cadastral que impede o cliente de firmar novas negociações ou cessões.',
    checked: false,
    status: 'nao_verificado',
  },
  {
    code: '05',
    label: 'Código 05 — Bloqueio de inclusão no SPE',
    description: 'Conferir no sistema o bloqueio de inclusão na SPE; não presumir a existência do bloqueio.',
    checked: false,
    status: 'nao_verificado',
  },
  {
    code: '06',
    label: 'Código 06 — Bloqueio de carta de cobrança',
    description: 'Suspensão de envio de cartas automáticas de cobrança e avisos postais de mora.',
    checked: false,
    status: 'nao_verificado',
  },
  {
    code: '12',
    label: 'Código 12 — Inelegíveis destinados à ADM (confirmar a descrição exata no sistema)',
    description: 'Classificação mandatória para lote em cancelamento unilateral/bilateral administrativo em processamento.',
    checked: false,
    status: 'nao_verificado',
  },
];

const DEFAULT_SISTEMA_S_BLOCKS: SistemaSBlockCategory[] = [
  {
    code: '11',
    label: '11 - CLIENTES INELEGÍVEIS',
    isActive: true,
    appliedDate: '2026-02-15',
    notes: 'Bloqueio preventivo no Sistema S para impedir novas negociações ou transferências.',
  },
  {
    code: '5',
    label: '5 - BLOQUEIO INCLUSÃO NO SPC',
    isActive: true,
    appliedDate: '2026-02-15',
    notes: 'Suspensão de envio de negativação para proteção de crédito durante o distrato.',
  },
  {
    code: '6',
    label: '6 - BLOQUEIO CARTA COBRANÇA E INCLUSÃO NO SPC',
    isActive: true,
    appliedDate: '2026-02-15',
    notes: 'Interrupção imediata de réguas automáticas de cobrança e cartas de inadimplência.',
  },
  {
    code: '12',
    label: '12 - INELEGÍVEIS DISTRATAR ADM',
    isActive: true,
    appliedDate: '2026-02-15',
    notes: 'Classificação mandatória para lote em cancelamento unilateral/bilateral administrativo.',
  },
];

interface CancelamentoAdminTabProps {
  /** A revisão usa exclusivamente conferenceData; os campos financeiros continuam em Cancelamento ADM. */
  mode?:'admin'|'review';
  stages?:Stage[];
  task: ProcessTask;
  userId: string;
  now?: Date;
  onUpdateAdminCancellation?: (
    data: AdministrativeCancellationData,
    updatedTaskPartial?: Partial<ProcessTask>,
    savedFromReview?: boolean
  ) => Promise<boolean>;
  canEdit?: boolean;
  onInsertCommentIntoTask?: (commentText: string) => void;
  onSaveCustomComment?: (updatedTask:ProcessTask)=>boolean|void;
  commentEditorUser?: User;
  onNavigateToSource?: (tab:FinancialSourceTab)=>void;
}

export const CancelamentoAdminTab: React.FC<CancelamentoAdminTabProps> = ({
  mode='admin',
  stages=[],
  task,
  userId,
  now = new Date(),
  onUpdateAdminCancellation,
  canEdit = true,
  onInsertCommentIntoTask,
  onSaveCustomComment,
  commentEditorUser,
  onNavigateToSource,
}) => {
  const draftScope=`admin-cancellation:${task.id}:${adminDraftSourceVersion(task.adminCancellationData,task.distratoData,task.agreementData)}`;
  // Um processo novo inicia sem débitos, custas, vistorias ou notificações fictícias.
  const initial: AdministrativeCancellationData = task.adminCancellationData || {
    inspectionCost:0,inspectionPhotoDate:'',inspectionStatus:'valida',daysSincePhoto:0,
    inspectionNotes:'',hasConstruction:false,hadCartorioNotification:false,
    cartorioCostsAmount:0,iptuCostsAmount:0,iptuBaseValue:0,iptuAdminRate:0,
    iptuProportionalMonths:0,iptuPendingAmount:0,legacyIptuConfirmed:false
  };

  const [inspectionCost, setInspectionCost] = useSessionDraftState<number>(userId,draftScope,'inspectionCost',initial.inspectionCost || 0);
  const [photoDate, setPhotoDate] = useSessionDraftState<string>(userId,draftScope,'photoDate',
    initial.inspectionPhotoDate || ''
  );
  const [inspectionNotes, setInspectionNotes] = useSessionDraftState<string>(userId,draftScope,'inspectionNotes',initial.inspectionNotes || '');
  const [hasConstruction, setHasConstruction] = useSessionDraftState<boolean>(userId,draftScope,'hasConstruction',Boolean(initial.hasConstruction));

  // Bloqueios Obrigatórios no Sistema S
  const [blocks, setBlocks] = useSessionDraftState<SistemaSBlockCategory[]>(userId,draftScope,'blocks',() => {
    if (initial.sistemaSBlocks && initial.sistemaSBlocks.length > 0) {
      return initial.sistemaSBlocks;
    }
    return DEFAULT_SISTEMA_S_BLOCKS;
  });

  // Cartório
  const [hadCartorio, setHadCartorio] = useSessionDraftState<boolean>(userId,draftScope,'hadCartorio',Boolean(initial.hadCartorioNotification));
  const [cartorioName, setCartorioName] = useSessionDraftState<string>(userId,draftScope,'cartorioName',initial.cartorioName || '');
  const [cartorioNumber, setCartorioNumber] = useSessionDraftState<string>(userId,draftScope,'cartorioNumber',
    initial.cartorioNotificationNumber || ''
  );
  const [cartorioSentDate, setCartorioSentDate] = useSessionDraftState<string>(userId,draftScope,'cartorioSentDate',initial.cartorioSentDate || '');
  const [cartorioReturnDate, setCartorioReturnDate] = useSessionDraftState<string>(userId,draftScope,'cartorioReturnDate',
    initial.cartorioReturnDate || ''
  );
  const [cartorioStatus, setCartorioStatus] = useSessionDraftState<string>(userId,draftScope,'cartorioStatus',
    initial.cartorioStatus || 'Notificado com Sucesso'
  );
  const [cartorioCosts, setCartorioCosts] = useSessionDraftState<number>(userId,draftScope,'cartorioCosts',initial.cartorioCostsAmount || 0);

  // IPTU
  const [iptuCosts, setIptuCosts] = useSessionDraftState<number>(userId,draftScope,'iptuCosts',initial.iptuCostsAmount || 0);
  const [legacyIptuAmount,setLegacyIptuAmount]=useSessionDraftState<number>(userId,draftScope,'legacyIptuAmount',initial.iptuPendingAmount||0);
  const [legacyIptuConfirmed,setLegacyIptuConfirmed]=useSessionDraftState<boolean>(userId,draftScope,'legacyIptuConfirmed',initial.legacyIptuConfirmed===true);
  const [iptuBase, setIptuBase] = useSessionDraftState<number>(userId,draftScope,'iptuBase',initial.iptuBaseValue || 0);
  const [iptuDivisor,setIptuDivisor]=useSessionDraftState<number>(userId,draftScope,'iptuDivisor',initial.iptuYearDivisor ?? 360);
  const [iptuRate, setIptuRate] = useSessionDraftState<number>(userId,draftScope,'iptuRate',initial.iptuAdminRate ?? 10);
  const [wasteFeeAnnual, setWasteFeeAnnual] = useSessionDraftState<number>(userId,draftScope,'wasteFeeAnnual',initial.wasteFeeAnnualAmount ?? 0);
  const [ignoreHistoricalWaste,setIgnoreHistoricalWaste]=useSessionDraftState<boolean>(userId,draftScope,'ignoreHistoricalWaste',false);
  const [iptuOriginalPeriodAmount,setIptuOriginalPeriodAmount]=useSessionDraftState<number|undefined>(userId,draftScope,'iptuOriginalPeriodAmount',initial?.iptuOriginalPeriodAmount);
  const [iptuOriginalPeriodAsOf,setIptuOriginalPeriodAsOf]=useSessionDraftState<string>(userId,draftScope,'iptuOriginalPeriodAsOf',initial?.iptuOriginalPeriodAsOf||'');
  const [saleDate,setSaleDate]=useSessionDraftState<string>(userId,draftScope,'saleDate',normalizeSaleDate(initial?.saleDate || task.customFields?.['Data da venda']));
  const [calculationDate, setCalculationDate] = useSessionDraftState<string>(userId,draftScope,'calculationDate',
    task.processCalculationDate || initial.calculationDate || task.openedAt?.slice(0,10) || ''
  );

  // Estados para Comentário Oficial de Cancelamento (Inadimplência)
  const [hasInspectionPhoto, setHasInspectionPhoto] = useSessionDraftState<boolean>(userId,draftScope,'hasInspectionPhoto',
    initial.hasInspectionPhoto !== undefined
      ? initial.hasInspectionPhoto
      : Boolean(initial.inspectionPhotoDate)
  );
  const [hasImprovements, setHasImprovements] = useSessionDraftState<boolean>(userId,draftScope,'hasImprovements',
    initial.hasImprovements !== undefined ? initial.hasImprovements : Boolean(initial.hasConstruction)
  );
  const [defaultingSinceDate, setDefaultingSinceDate] = useSessionDraftState<string>(userId,draftScope,'defaultingSinceDate',
    initial.defaultingSinceDate || (task.csvImport ? '' : task.openedAt ? task.openedAt.slice(0, 10) : '')
  );
  const [iptuYearsDescription, setIptuYearsDescription] = useSessionDraftState<string>(userId,draftScope,'iptuYearsDescription',
    initial.iptuYearsDescription || ''
  );
  const [wasteFeeYearsDescription, setWasteFeeYearsDescription] = useSessionDraftState<string>(userId,draftScope,'wasteFeeYearsDescription',
    initial.wasteFeeYearsDescription || ''
  );
  const [iptuAndWasteTotal, setIptuAndWasteTotal] = useSessionDraftState<number>(userId,draftScope,'iptuAndWasteTotal',
    initial.iptuAndWasteTotalAmount ?? 0
  );
  const [provisionedAmount, setProvisionedAmount] = useSessionDraftState<number>(userId,draftScope,'provisionedAmount',
    initial.provisionedAmount !== undefined ? initial.provisionedAmount : (task.distratoData?.totalPaidAmount || 0)
  );
  const [retainedAmount, setRetainedAmount] = useSessionDraftState<number>(userId,draftScope,'retainedAmount',
    initial.retainedAmount !== undefined ? initial.retainedAmount : (task.distratoData?.calculatedRetentionAmount || 0)
  );
  const [iptuStartDate, setIptuStartDate] = useSessionDraftState<string>(userId,draftScope,'iptuStartDate',initial.iptuStartDate || '');
  const [iptuRevenueItems, setIptuRevenueItems] = useSessionDraftState<AnnualRevenue[]>(userId,draftScope,'iptuRevenueItems',initial.iptuRevenueItems || []);
  // Preferência de exibição do formulário, sem interferir nos valores financeiros salvos.
  const [iptuSheetChoice,setIptuSheetChoice]=useSessionDraftState<'pending'|'yes'|'no'>(userId,draftScope,'iptuSheetChoice','pending');
  const [costRevenueItems, setCostRevenueItems] = useSessionDraftState<AdditionalRevenue[]>(userId,draftScope,'costRevenueItems',initial.costRevenueItems || []);
  const [additionalRevenues, setAdditionalRevenues] = useSessionDraftState<AdditionalRevenue[]>(userId,draftScope,'additionalRevenues',initial.additionalRevenues || []);
  const [refundBaseAmount, setRefundBaseAmount] = useSessionDraftState(userId,draftScope,'refundBaseAmount',initial.refundBaseAmount ?? task.distratoData?.totalToReceive ?? Math.max(0, provisionedAmount - retainedAmount));
  const [refundDeductions, setRefundDeductions] = useSessionDraftState<RefundDeduction[]>(userId,draftScope,'refundDeductions',initial.refundDeductions || []);
  const [refundFinalDueDate, setRefundFinalDueDate] = useSessionDraftState(userId,draftScope,'refundFinalDueDate',initial.refundFinalDueDate || '');
  const [paymentAllocations, setPaymentAllocations] = useSessionDraftState<PaymentAllocations>(userId,draftScope,'paymentAllocations',()=>resolvePaymentAllocations(task));
  const updateRefundDeduction = (id: string, changes: Partial<RefundDeduction>) => setRefundDeductions(items => items.map(item => item.id === id ? { ...item, ...changes } : item));

  const [refundInstallmentsCount, setRefundInstallmentsCount] = useSessionDraftState<number>(userId,draftScope,'refundInstallmentsCount',
    initial.refundInstallmentsCount || (task.agreementData?.installmentsCount || (task.csvImport?0:1))
  );
  const [refundInstallmentAmount, setRefundInstallmentAmount] = useSessionDraftState<number>(userId,draftScope,'refundInstallmentAmount',
    initial.refundInstallmentAmount || 0
  );
  const [refundFirstDueDate, setRefundFirstDueDate] = useSessionDraftState<string>(userId,draftScope,'refundFirstDueDate',
    initial.refundFirstDueDate || (task.agreementData?.firstDueDate || '')
  );
  const [hasIptuPayment, setHasIptuPayment] = useSessionDraftState<boolean>(userId,draftScope,'hasIptuPayment',
    initial.hasIptuPayment ?? (task.agreementData?.hasIptuPayment || false)
  );
  const [iptuPaymentAmount, setIptuPaymentAmount] = useSessionDraftState<number>(userId,draftScope,'iptuPaymentAmount',
    initial.iptuPaymentAmount ?? (task.agreementData?.iptuPaymentAmount || 0)
  );
  const [terminationReason, setTerminationReason] = useSessionDraftState<string>(userId,draftScope,'terminationReason',
    initial.terminationReason || task.agreementData?.terminationReason || task.description || ''
  );
  const [sublote, setSublote] = useSessionDraftState<string>(userId,draftScope,'sublote',task.sublote || initial.sublote || '');
  const [forwardingStatusText, setForwardingStatusText] = useSessionDraftState<string>(userId,draftScope,'forwardingStatusText',
    initial.forwardingStatusText || 'PROCESSO ENCAMINHADO PARA CONFERENCIA E APROVACAO'
  );

  // Conferência do Processo de Cancelamento Administrativo
  const [conferenceDocs, setConferenceDocs] = useSessionDraftState<AdminConferenceDocumentItem[]>(userId,draftScope,'conferenceDocs',() => {
    if (initial.conferenceData?.documents && initial.conferenceData.documents.length > 0) {
      const saved=initial.conferenceData.documents.map(doc => doc.id === 'doc-10' ? {...doc,name:'Notificação extrajudicial e retorno do cartório (certidão).'} : doc);
      if(!saved.some(doc=>doc.id==='doc-13'))saved.push({id:'doc-13',name:'Comentário do CAPYS (igual ao Comentário Oficial do Processo).',checked:false});
      return saved;
    }
    return DEFAULT_CONFERENCE_DOCUMENTS;
  });

  const [allConferenceRules, setConferenceRules] = useSessionDraftState<AdminConferenceRuleItem[]>(userId,draftScope,'allConferenceRules',() => {
    if (initial.conferenceData?.rules && initial.conferenceData.rules.length > 0) {
      return initial.conferenceData.rules;
    }
    return DEFAULT_CONFERENCE_RULES;
  });

  const conferenceRules = allConferenceRules
    .filter(rule=>task.category!=='Distrato Bilateral'||rule.ruleCategory!=='vistoria')
    // Processos antigos têm o texto da SPE salvo. Corrigir a visualização e o
    // próximo salvamento sem redefinir checked, notApplicable ou o ID conf-9.
    .map(rule=>rule.id==='conf-9'
      ? {...rule,title:REVIEW_SPC_TITLE,description:REVIEW_SPC_DESCRIPTION}
      : rule);
  // CAPYS é o encerramento da Revisão, e não mais um documento do primeiro bloco.
  // Mantém o mesmo ID (doc-13) para preservar dados antigos e pendências.
  const regularConferenceDocs = conferenceDocs.filter(doc=>doc.id!=='doc-13');
  const capysConferenceDoc = conferenceDocs.find(doc=>doc.id==='doc-13');


  const [clientBlocks, setClientBlocks] = useSessionDraftState<AdminClientBlockItem[]>(userId,draftScope,'clientBlocks',() => {
    if (initial.conferenceData?.clientBlocks && initial.conferenceData.clientBlocks.length > 0) {
      return initial.conferenceData.clientBlocks;
    }
    return DEFAULT_CONFERENCE_BLOCKS;
  });

  const [resolvedPendingIds,setResolvedPendingIds]=useSessionDraftState<string[]>(
    userId,draftScope,'resolvedPendingIds',()=>[
      ...new Set([
        ...(initial.conferenceData?.resolvedPendingIds||[]),
        ...(task.pendings||[]).filter(p=>p.id.startsWith('review-pending:')&&p.status==='concluida'&&
          !(initial.conferenceData?.reopenedPendingIds||[]).includes(p.id)).map(p=>p.id),
      ]),
    ]
  );
  const [reopenedPendingIds,setReopenedPendingIds]=useSessionDraftState<string[]>(
    userId,draftScope,'reopenedPendingIds',initial.conferenceData?.reopenedPendingIds||[]
  );
  const reviewPendingId=(kind:'doc'|'rule'|'block'|'consultation',id:string)=>
    'review-pending:'+kind+':'+encodeURIComponent(id);
  const isResolvedInPendings=(kind:'doc'|'rule'|'block'|'consultation',id:string)=>
    resolvedPendingIds.includes(reviewPendingId(kind,id));
  const clearPendingResolution=(kind:'doc'|'rule'|'block'|'consultation',id:string)=>{
    const ref=reviewPendingId(kind,id);
    setResolvedPendingIds(prev=>prev.filter(item=>item!==ref));
    setReopenedPendingIds(prev=>[...new Set([...prev,ref])]);
  };
  const reopenFromReview=(kind:'doc'|'rule'|'block'|'consultation',id:string)=>
    clearPendingResolution(kind,id);

  const [hasClientBlockChecked, setHasClientBlockChecked] = useSessionDraftState<boolean>(userId,draftScope,'hasClientBlockChecked',
    initial.conferenceData?.hasClientBlockChecked ?? false
  );
  const [consultationResult, setConsultationResult] = useSessionDraftState<string>(userId,draftScope,'consultationResult',
    initial.conferenceData?.consultationResult || ''
  );
  const [blockForwardedToArea, setBlockForwardedToArea] = useSessionDraftState<string>(userId,draftScope,'blockForwardedToArea',
    initial.conferenceData?.blockForwardedToArea || ''
  );
  const [blockProtocol, setBlockProtocol] = useSessionDraftState<string>(userId,draftScope,'blockProtocol',
    initial.conferenceData?.blockProtocol || ''
  );
  const [blockForwardedNotes, setBlockForwardedNotes] = useSessionDraftState<string>(userId,draftScope,'blockForwardedNotes',
    initial.conferenceData?.blockForwardedNotes || ''
  );

  const [activeSubTab, setActiveSubTab] = useSessionDraftState<'conferencia' | 'vistoria_cartorio' | 'iptu_calculos' | 'comentario' | 'todos'>(userId,draftScope,'activeSubTab','vistoria_cartorio');
  // Sessões anteriores podem manter a subaba conferência, agora movida para Revisão.
  React.useEffect(()=>{if(mode==='admin'&&activeSubTab==='conferencia')setActiveSubTab('vistoria_cartorio');},[mode,activeSubTab,setActiveSubTab]);
  const openFinancialSource=(tab:FinancialSourceTab,section?:AdminFinancialSection)=>{
    if(tab!=='admin'){onNavigateToSource?.(tab);return;}
    setActiveSubTab(section||'todos');
    requestAnimationFrame(()=>document.getElementById('admin-financial-sections-'+task.id)
      ?.scrollIntoView({behavior:'smooth',block:'start'}));
  };
  const [copiedConferenceSummary, setCopiedConferenceSummary] = useState(false);
  const [openDocsSection, setOpenDocsSection] = useSessionDraftState(userId,draftScope,'openDocsSection',true);
  const [openRulesSection, setOpenRulesSection] = useSessionDraftState(userId,draftScope,'openRulesSection',true);
  const [openBlocksSection, setOpenBlocksSection] = useSessionDraftState(userId,draftScope,'openBlocksSection',true);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [savingAdmin,setSavingAdmin]=useState(false);
  const [saveAdminError,setSaveAdminError]=useState('');

  // Detecção de Empreendimentos de Araguaína
  const isAraguaina = Boolean(
    task.enterprise?.toLowerCase().includes('araguaína') ||
    task.enterprise?.toLowerCase().includes('araguaina') ||
    task.loteamento?.toLowerCase().includes('araguaína') ||
    task.loteamento?.toLowerCase().includes('araguaina')
  );

  // Validação dinâmica da data da foto (Hoje - Data da Foto >= 30 dias -> VENCIDA)
  const validation = validateInspectionPhotoDate(photoDate, now);

  // Retorno positivo ou negativo: exige data e status documentados, não apenas envio.
  const hasCartorioReturn = hadCartorio && Boolean(cartorioReturnDate && cartorioStatus.trim() && cartorioStatus !== 'Aguardando Cumprimento');
  const isDocumentConforme = (doc:AdminConferenceDocumentItem) => Boolean(doc.checked && (doc.id !== 'doc-10' || hasCartorioReturn));

  // Contadores de Conferência
  const docsCheckedCount = regularConferenceDocs.filter(d=>isDocumentConforme(d)||d.notApplicable||isResolvedInPendings('doc',d.id)).length;
  const capysCheckedCount = capysConferenceDoc && (isDocumentConforme(capysConferenceDoc)||capysConferenceDoc.notApplicable||
    isResolvedInPendings('doc',capysConferenceDoc.id)) ? 1 : 0;
  const rulesCheckedCount = conferenceRules.filter(r=>(r.checked||r.notApplicable||isResolvedInPendings('rule',r.id))).length;
  const blocksCheckedCount = clientBlocks.filter(b=>b.checked||b.notApplicable||isResolvedInPendings('block',b.code)).length;
  const totalConferenceItems = conferenceDocs.length + conferenceRules.length + clientBlocks.length + 1;
  const totalCompletedItems =
    docsCheckedCount + capysCheckedCount + rulesCheckedCount + blocksCheckedCount + (hasClientBlockChecked||isResolvedInPendings('consultation','client-blocks') ? 1 : 0);
  const consultationReviewed = Boolean(hasClientBlockChecked&&consultationResult.trim()&&
    !/pend[eê]ncia|bloqueio identificado/i.test(consultationResult));
  const isConferenceFullyCompleted = totalCompletedItems === totalConferenceItems;
  // Pendência encerrada não equivale à conferência documental formal.
  // Evita declarar "conforme" na ausência de comprovação.
  const isConferenceFullyVerified = conferenceDocs.every(doc=>isDocumentConforme(doc)||doc.notApplicable)
    &&conferenceRules.every(rule=>rule.checked||rule.notApplicable)
    &&clientBlocks.every(block=>block.notApplicable||(block.checked&&block.status!=='bloqueado'))
    &&Boolean(hasClientBlockChecked&&consultationResult.trim()&&
      !/pend[eê]ncia|bloqueio identificado/i.test(consultationResult));

  // Cálculo proporcional do IPTU (Considerando 01/01 do ano vigente e data de cálculo fornecida)
  const datePropCalc = optionalIptuPeriod(calculationDate, iptuBase, iptuRate, iptuStartDate, allowedCostItems(iptuRevenueItems,task.category),iptuDivisor,saleDate);
  const wasteFeeCalc = optionalIptuPeriod(calculationDate, wasteFeeAnnual, 0, iptuStartDate,[],360,saleDate);
  // Registros antigos podem conter SOMENTE o proporcional, sem base anual.
  // Não zerar esse dinheiro ao salvar um campo oculto/ausente: manter o valor
  // até que o usuário o substitua ou confirme sua exclusão explicitamente.
  const historicalWasteWithoutAnnual=wasteFeeAnnual===0
    &&!( (initial.wasteFeeAnnualAmount??0)>0 )
    &&(initial.wasteFeeProportionalAmount??0)>0;
  const wasteFeeProportional=historicalWasteWithoutAnnual&&!ignoreHistoricalWaste
    ?initial.wasteFeeProportionalAmount!
    :wasteFeeCalc.proportionalAmount;


  const iptuCalc = {
    proportionalIptu: datePropCalc.proportionalAmount,
    adminFeeAmount: datePropCalc.adminFeeAmount,
    // O agregado legado continua gravado em iptuPendingAmount, mas só é
    // cobrado quando houver confirmação expressa ou cálculo por exercício.
    totalPendingAmount: calculationDate||iptuRevenueItems.length?datePropCalc.totalPendingAmount:legacyIptuAmount,
  };

  const financialSummarySource:FinancialSummarySource={...task,adminCancellationData:{...initial,iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,iptuBaseValue:iptuBase,iptuAdminRate:iptuRate,iptuYearDivisor:iptuDivisor,iptuStartDate,iptuRevenueItems:allowedCostItems(iptuRevenueItems,task.category),costRevenueItems:allowedCostItems(costRevenueItems,task.category),additionalRevenues,cartorioCostsAmount:cartorioCosts,iptuCostsAmount:iptuCosts,iptuPendingAmount:iptuCalc.totalPendingAmount,legacyIptuConfirmed,inspectionCost:task.category==='Distrato Bilateral'?0:inspectionCost,wasteFeeProportionalAmount:wasteFeeProportional,refundBaseAmount,refundDeductions,refundFinalDueDate}};

  const refundBalance=getAdministrativeRefund(financialSummarySource);
   const officialFinance=buildFinancialSummary(financialSummarySource);
   const confirmedIptu=refundBalance.allocationRows.find(item=>item.number===1)?.amount||0;
  const invalidRefund=refundBalance.finalAmount<0;

  const handleToggleBlock = (code: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.code === code ? { ...b, isActive: !b.isActive } : b))
    );
  };

  const handleToggleDoc = (id: string) => {
    if (!canEdit || (id === 'doc-10' && !hasCartorioReturn)) return;
    clearPendingResolution('doc',id);
    setConferenceDocs((prev) =>
      prev.map((d) => (d.id === id ? { ...d, checked: !d.checked } : d))
    );
  };

  const handleToggleDocNotApplicable = (id: string) => {
    if (!canEdit) return;
    clearPendingResolution('doc',id);
    setConferenceDocs((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const willBeNotApplicable = !d.notApplicable;
        return {
          ...d,
          notApplicable: willBeNotApplicable,
          // Um documento dispensado não pode permanecer simultaneamente como conferido.
          checked: willBeNotApplicable ? false : d.checked,
        };
      })
    );
  };

  const handleToggleRule = (id: string) => {
    if (!canEdit) return;
    clearPendingResolution('rule',id);
    setConferenceRules((prev) =>
      prev.map((r) => (r.id === id && !r.notApplicable ? { ...r, checked: !r.checked } : r))
    );
  };

  const handleToggleClientBlock = (code: string) => {
    if (!canEdit) return;
    clearPendingResolution('block',code);
    setClientBlocks((prev) =>
      prev.map((b) => (b.code === code && !b.notApplicable ? { ...b, checked: !b.checked } : b))
    );
  };

  const handleSetClientBlockStatus = (code: string, status: 'bloqueado' | 'liberado' | 'nao_verificado') => {
    if (!canEdit) return;
    clearPendingResolution('block',code);
    setClientBlocks((prev) =>
      prev.map((b) => (b.code === code && !b.notApplicable ? { ...b, status, checked: true } : b))
    );
  };

  const handleToggleRuleNotApplicable=(id:string)=>{
    if(!canEdit)return;
    clearPendingResolution('rule',id);
    setConferenceRules(prev=>prev.map(rule=>rule.id!==id?rule:{
      ...rule,notApplicable:!rule.notApplicable,checked:false
    }));
  };
  const handleToggleBlockNotApplicable=(code:string)=>{
    if(!canEdit)return;
    clearPendingResolution('block',code);
    setClientBlocks(prev=>prev.map(block=>block.code!==code?block:{
      ...block,notApplicable:!block.notApplicable,checked:false,
      status:!block.notApplicable?'nao_verificado':block.status
    }));
  };
    const handleMarkAllDocs = (checked: boolean) => {
    if (!canEdit) return;
    // A ação em massa cobre apenas os 12 documentos: CAPYS é a última etapa individual.
    const documentIds=new Set(regularConferenceDocs.map(doc=>doc.id));
    const documentPendingIds=new Set(regularConferenceDocs.map(doc=>reviewPendingId('doc',doc.id)));
    setResolvedPendingIds(prev=>prev.filter(item=>!documentPendingIds.has(item)));
    setReopenedPendingIds(prev=>[...new Set([...prev,...documentPendingIds])]);
    setConferenceDocs((prev) => prev.map((d) =>
      !documentIds.has(d.id)?d:{...d,checked:!d.notApplicable&&checked&&(d.id!=='doc-10'||hasCartorioReturn)}
    ));
  };

  const handleMarkAllRules = (checked: boolean) => {
    if (!canEdit) return;
    setResolvedPendingIds(prev=>prev.filter(item=>!item.startsWith('review-pending:rule:')));
    setReopenedPendingIds(prev=>[...new Set([...prev,...conferenceRules.map(rule=>reviewPendingId('rule',rule.id))])]);
    setConferenceRules((prev) => prev.map((r) => ({ ...r, checked:checked&&!r.notApplicable })));
  };

  const generateConferenceSummaryText = () => {
    const lines = [
      `=== RESUMO DE CONFERÊNCIA DE CANCELAMENTO ADMINISTRATIVO ===`,
      `Processo: ${task.processNumber} | Cliente: ${task.clientName || 'N/A'}`,
      `Imóvel: ${task.enterprise || 'Loteamento'} - Quadra ${task.quadra || '-'} Lote ${task.lote || '-'}`,
      `Data da Conferência: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`,
      ``,
      `1. DOCUMENTOS QUE DEVEM COMPOR O PROCESSO (${docsCheckedCount}/${regularConferenceDocs.length} Conformes):`,
      ...regularConferenceDocs.map(
        (d) =>
          `  [${isDocumentConforme(d) ? 'OK' : d.notApplicable ? 'N/A' : isResolvedInPendings('doc',d.id)?'RESOLVIDO NA ABA PENDÊNCIAS':'PENDENTE'}] ${d.name}${d.notApplicable ? ' (Não aplicável)' : ''}`
      ),
      ``,
      `2. CONFERÊNCIAS DO PROCESSO (${rulesCheckedCount}/${conferenceRules.length} Conformes):`,
      ...conferenceRules.map(
        (r) =>
          `  [${r.notApplicable ? 'N/A' : r.checked ? 'OK' : 'PENDENTE'}] ${r.title}`
      ),
      ``,
      `3. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE:`,
      `  Consulta realizada: ${hasClientBlockChecked ? 'SIM' : 'NÃO'}`,
      ...clientBlocks.map(
        (b) =>
          `  - ${b.label}: ${b.status === 'bloqueado' ? 'BLOQUEADO' : b.status === 'liberado' ? 'LIBERADO/SEM BLOQUEIO' : 'NÃO VERIFICADO'}`
      ),
      `  Resultado da Consulta: ${consultationResult}`,
      blockForwardedToArea ? `  Bloqueio Encaminhado para: ${blockForwardedToArea} (Protocolo: ${blockProtocol || 'S/N'})` : `  Sem encaminhamento de bloqueio pendente`,
      blockForwardedNotes ? `  Observações: ${blockForwardedNotes}` : '',
      ``,
      `4. CAPYS — ETAPA FINAL (${capysCheckedCount}/1 Conforme):`,
      capysConferenceDoc ? `  [${isDocumentConforme(capysConferenceDoc)?'OK':capysConferenceDoc.notApplicable?'N/A':isResolvedInPendings('doc',capysConferenceDoc.id)?'RESOLVIDO NA ABA PENDÊNCIAS':'PENDENTE'}] ${capysConferenceDoc.name}` : '  [PENDENTE] Comentário do CAPYS',
      `============================================================`,
    ];
    return lines.filter(Boolean).join('\n');
  };

  const handleCopyConferenceSummary = async () => {
    try {
      const summary = generateConferenceSummaryText();
      await navigator.clipboard.writeText(summary);
      setCopiedConferenceSummary(true);
      setTimeout(() => setCopiedConferenceSummary(false), 3000);
    } catch (e) {
      console.warn('Erro ao copiar resumo de conferência', e);
    }
  };

  const handleInsertConferenceSummary = () => {
    if (onInsertCommentIntoTask) {
      const summary = generateConferenceSummaryText();
      onInsertCommentIntoTask(summary);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    }
  };

  const handleSave = async () => {
    if (!onUpdateAdminCancellation || !canEdit || savingAdmin) return;
    setSavingAdmin(true);setSaveAdminError('');setSavedSuccess(false);
    try{

    const conferenceData: AdminConferenceData = {
      resolvedPendingIds,
      reopenedPendingIds,
      documents: conferenceDocs.map(doc => doc.id === 'doc-10' && !hasCartorioReturn ? {...doc,checked:false} : doc),
      rules: conferenceRules.filter(rule => task.category !== 'Distrato Bilateral' || rule.ruleCategory !== 'vistoria'),
      clientBlocks,
      hasClientBlockChecked,
      consultationResult,
      blockForwardedToArea,
      blockProtocol,
      blockForwardedNotes,
      conferidoPor: task.currentAssignee || 'Conferente',
      conferidoEm: new Date().toISOString(),
      statusGeral: isConferenceFullyCompleted
        ?(isConferenceFullyVerified?'conforme':'com_ressalvas')
        :'em_conferencia',
    };

    if(mode==='review'){
      // Revisão independente: manter TODOS os valores financeiros do último processo
      // recebido por props, mesmo se Simulação ou outra sessão os alterou após abrir a aba.
      // Este é o único fluxo que gera pendências do checklist.
      const confirmed=await onUpdateAdminCancellation({...(task.adminCancellationData || initial),conferenceData},undefined,true);
      if(!confirmed){setSaveAdminError('O Firestore não confirmou a revisão. As alterações foram preservadas neste formulário. Confira permissões e sincronização.');return;}
      setSavedSuccess(true);
      return;
    }

    const data: AdministrativeCancellationData = {
      ...initial,
      inspectionCost: task.category !== 'Distrato Bilateral' ? inspectionCost : 0,
      inspectionPhotoDate: task.category !== 'Distrato Bilateral' ? photoDate : '',
      inspectionStatus: inspectionDeadlineApplies(task,stages)?validation.status:(task.adminCancellationData?.inspectionStatus||validation.status),
      daysSincePhoto: task.category==='Distrato Bilateral'?0:inspectionDeadlineApplies(task,stages)?validation.daysSincePhoto:(task.adminCancellationData?.daysSincePhoto||0),
      inspectionNotes: task.category !== 'Distrato Bilateral' ? inspectionNotes : '',
      hasConstruction,
      conferenceData,
      sistemaSBlocks: blocks,
      hadCartorioNotification: hadCartorio,
      cartorioName,
      cartorioNotificationNumber: cartorioNumber,
      cartorioSentDate,
      cartorioReturnDate,
      cartorioStatus,
      cartorioCostsAmount: cartorioCosts,
      iptuCostsAmount: iptuCosts,
      iptuBaseValue: iptuBase,
      iptuAdminRate: iptuRate, iptuYearDivisor:iptuDivisor,
      iptuProportionalMonths: datePropCalc.proportionalMonths,
      iptuPendingAmount: iptuCalc.totalPendingAmount,
      provisionedRefundAmount: importedProvisionedValue(refundBalance.finalAmount,refundBalance.importedFinancials),
       wasteFeeAnnualAmount: wasteFeeAnnual,
       wasteFeeProportionalAmount: wasteFeeCalc.proportionalAmount,
      hasInspectionPhoto: task.category !== 'Distrato Bilateral' && hasInspectionPhoto,
      hasImprovements,
      defaultingSinceDate,
      iptuYearsDescription,
      wasteFeeYearsDescription,
      iptuAndWasteTotalAmount: iptuAndWasteTotal,
      provisionedAmount,
      retainedAmount,
      additionalRevenues, iptuStartDate, iptuRevenueItems: allowedCostItems(iptuRevenueItems,task.category), costRevenueItems: allowedCostItems(costRevenueItems,task.category),
      refundBaseAmount,
      refundDeductions,
      refundFinalDueDate,
      refundInstallmentsCount,
      refundInstallmentAmount,
      refundFirstDueDate,
      hasIptuPayment,
      iptuPaymentAmount,
      terminationReason,
      iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,
      forwardingStatusText,
    };
    const confirmed=await onUpdateAdminCancellation(data, { processCalculationDate: calculationDate, sublote, paymentAllocations, ...legacyProvisionedPayment(paymentAllocations) });
    if(!confirmed){setSaveAdminError('O Firestore não confirmou os dados administrativos. As alterações continuam neste formulário. Confira o aviso de sincronização.');return;}
    clearSessionDraftScope(userId,draftScope);
    setSavedSuccess(true);
  }catch(error){
    setSaveAdminError('Falha ao salvar os dados administrativos: '+(error instanceof Error?error.message:String(error)));
  }finally{setSavingAdmin(false);}
  };

  return (
    <div className={`space-y-6 ${mode==='review'?'ft-review-audit':''}`}>
      {/* Banner Principal */}
      <div className="bg-gradient-to-r from-slate-900 to-amber-950 text-white rounded-xl p-5 shadow-sm border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/30 text-amber-200 border border-amber-400/30">
                {mode==='review'?'Revisão do Processo':'Cancelamento Administrativo'}
              </span>
              <span className="text-xs text-slate-300">
                Processo: <strong className="text-white">{task.processNumber}</strong>
              </span>
              <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-medium">
                {task.category}
              </span>
            </div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              {mode==='review'?<ListChecks className="w-5 h-5 text-amber-400"/>:<Camera className="w-5 h-5 text-amber-400" />}
              {mode==='review'?'Roteiro de Conferência Obrigatória do Processo':'Notificação via Cartório e Custas Administrativas'}
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              {mode==='review'?'Conferência dos documentos, regras e bloqueios. O salvamento desta aba não altera lançamentos financeiros.':'Controle rigoroso do prazo limite de 30 dias para foto de vistoria, certidão cartorária de notificação e cálculo proporcional de IPTU com taxa administrativa.'}
            </p>
          </div>

          {canEdit && onUpdateAdminCancellation && (
            <button
              type="button"
              onClick={()=>void handleSave()}
              disabled={savingAdmin}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow transition"
            >
              <Save className="w-4 h-4" />
              {savingAdmin?'Confirmando no Firestore…':mode==='review'?'Salvar Revisão':'Salvar Dados Administrativos'}
            </button>
          )}
        </div>

        {saveAdminError&&<p role="alert" className="mt-3 rounded border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-950">{saveAdminError}</p>}
        {savedSuccess && (
          <div className="mt-3 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 rounded-md text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {mode==='review'?'Revisão registrada no processo.':'Dados do cancelamento administrativo atualizados com sucesso!'}
          </div>
        )}
      </div>

      {/* Barra de Navegação de Módulos da Aba Administrativa */}
      <div id={'admin-financial-sections-'+task.id} className="scroll-mt-20 bg-white rounded-xl border border-slate-200 p-2 shadow-xs flex flex-wrap items-center justify-between gap-2">
        {mode==='admin'&&<div role="tablist" aria-label="Seções do cancelamento administrativo" className="ft-admin-subtabs flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'vistoria_cartorio'}
            onClick={() => setActiveSubTab('vistoria_cartorio')}
            className={`ft-navigation-tab flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSubTab === 'vistoria_cartorio'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>{task.category === 'Distrato Bilateral' ? 'Cartório' : 'Vistoria & Cartório'}</span>
            {inspectionDeadlineApplies(task,stages)?(validation.isExpired ? (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-rose-500 text-white">
                Vencida ({validation.daysSincePhoto}d)
              </span>
            ) : (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                OK (30d)
              </span>
            )):(<span className="text-xs text-slate-600">Sem contagem de prazo — processo concluído</span>)}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'iptu_calculos'}
            onClick={() => setActiveSubTab('iptu_calculos')}
            className={`ft-navigation-tab flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSubTab === 'iptu_calculos'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Calculator className="w-4 h-4" />
            <span>IPTU Proporcional & Taxas</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-slate-200 text-slate-700">
              {formatBRL(confirmedIptu)}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'comentario'}
            onClick={() => setActiveSubTab('comentario')}
            className={`ft-navigation-tab flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSubTab === 'comentario'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Comentário Oficial</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'todos'}
            onClick={() => setActiveSubTab('todos')}
            className={`ft-navigation-tab flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSubTab === 'todos'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>Visualizar Tudo</span>
          </button>
        </div>}

        {mode==='review'&&<div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyConferenceSummary}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold transition cursor-pointer shadow-2xs"
            title="Copiar relatório completo da conferência para colar em chamados ou atas"
          >
            {copiedConferenceSummary ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-bold">Resumo Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Copiar Resumo</span>
              </>
            )}
          </button>

          {onInsertCommentIntoTask && (
            <button
              type="button"
              onClick={handleInsertConferenceSummary}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 text-xs font-bold transition cursor-pointer shadow-2xs"
              title="Inserir resumo como novo comentário no processo"
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Inserir no Processo</span>
            </button>
          )}
        </div>}
      </div>

      {/* ======================================================== */}
      {/* MÓDULO OFICIAL DE CONFERÊNCIA DO PROCESSO DE CANCELAMENTO ADM */}
      {/* ======================================================== */}
      {mode==='review' && (
        <div className="space-y-6">
          {/* Card de Status Geral da Auditoria de Conferência */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                    Procedimento Operacional Padrão
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Cancelamento Administrativo • Auditoria Prévia
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ListChecks className="w-5 h-5 text-amber-600" />
                  Roteiro de Conferência Obrigatória do Processo
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 max-w-3xl">
                  Checklist e validações em quatro etapas: <strong>1. Documentos</strong>, <strong>2. Regras</strong>, <strong>3. Bloqueios</strong> e <strong>4. CAPYS (conferência final)</strong>.
                </p>
              </div>

              <div className="flex flex-col sm:items-end gap-1.5">
                {isConferenceFullyCompleted ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    {isConferenceFullyVerified?'CONFORME (100% AUDITADO)':'PENDÊNCIAS ENCERRADAS — COM RESSALVAS'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-2xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    EM CONFERÊNCIA ({Math.round((totalCompletedItems / totalConferenceItems) * 100)}% CONCLUÍDO)
                  </span>
                )}
                <div className="text-[11px] text-slate-500">
                  Total auditado: <strong>{totalCompletedItems}</strong> de <strong>{totalConferenceItems}</strong> itens normativos
                </div>
              </div>
            </div>

            {/* Barra de Progresso: CAPYS sempre por último */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-4">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">1. Documentos</span>
                  <span className="font-mono font-bold text-slate-900">
                    {docsCheckedCount}/{regularConferenceDocs.length}
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2 transition-all duration-300"
                    style={{ width: `${(docsCheckedCount / Math.max(1,regularConferenceDocs.length)) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">2. Conferências</span>
                  <span className="font-mono font-bold text-slate-900">
                    {rulesCheckedCount}/{conferenceRules.length}
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-indigo-600 h-2 transition-all duration-300"
                    style={{ width: `${(rulesCheckedCount / conferenceRules.length) * 100}%` }}
                  />
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">3. Bloqueios</span>
                  <span className="font-mono font-bold text-slate-900">
                    {blocksCheckedCount + (hasClientBlockChecked ? 1 : 0)}/{clientBlocks.length + 1}
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-purple-600 h-2 transition-all duration-300"
                    style={{
                      width: `${
                        ((blocksCheckedCount + (hasClientBlockChecked ? 1 : 0)) /
                          (clientBlocks.length + 1)) *
                        100
                      }%`,
                    }}
                  />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">4. CAPYS (final)</span>
                  <span className="font-mono font-bold text-slate-900">{capysCheckedCount}/1</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-2 bg-emerald-600 transition-all duration-300"
                    style={{width:`${capysCheckedCount*100}%`}}/>
                </div>
              </div>
            </div>
          </div>

          {/* OK 1. DOCUMENTOS QUE DEVEM COMPOR O PROCESSO */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 to-emerald-50/30 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-md text-xs font-black bg-emerald-700 text-white shadow-2xs">
                  OK 1
                </span>
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-emerald-600" />
                    1. DOCUMENTOS QUE DEVEM COMPOR O PROCESSO
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Confira os itens específicos dentro de cada documento. As verificações relacionadas usam as mesmas marcações do bloco 2; o CAPYS permanece na etapa final.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {docsCheckedCount} / {regularConferenceDocs.length} Conformes
                </span>

                {canEdit && (
                  <div className="flex items-center gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={() => handleMarkAllDocs(true)}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded border border-emerald-200 transition cursor-pointer"
                    >
                      Marcar Todos
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkAllDocs(false)}
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded border border-slate-200 transition cursor-pointer"
                    >
                      Desmarcar
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setOpenDocsSection(!openDocsSection)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
                >
                  {openDocsSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {openDocsSection && (
              <div className="p-4 sm:p-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {regularConferenceDocs.map((doc, idx) => {
                    const isChecked = isDocumentConforme(doc);
                    const isNotApp = doc.notApplicable;
                    const isResolvedViaPendings=isResolvedInPendings('doc',doc.id);
                    const relatedRules=reviewRulesForDocument(doc.id,conferenceRules);
                    return (
                      <div
                        key={doc.id}
                        className={`p-3.5 rounded-xl border transition flex items-start gap-3 ${
                          isChecked
                            ? 'bg-emerald-50/50 border-emerald-200 text-slate-900 shadow-2xs'
                            : isNotApp
                            ? 'bg-slate-50 border-slate-200 text-slate-400 opacity-80'
                            : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`ft-review-state-text text-xs font-semibold leading-snug cursor-pointer select-none ${
                                isNotApp?'ft-review-state-text--waived line-through':
                                isChecked?'ft-review-state-text--complete font-bold':
                                'ft-review-state-text--pending'
                              }`}
                              onClick={() => !isNotApp && handleToggleDoc(doc.id)}
                            >
                              <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                                #{idx + 1}
                              </span>
                              {doc.name}
                            </span>

                            <div className="shrink-0 flex items-center gap-1">
                              {isChecked ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  Conforme
                                </span>
                              ) : isNotApp ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                                  N/A (Dispensado)
                                </span>
                              ) : isResolvedViaPendings ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200">
                                  Resolvido em Pendências
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
                                  Pendente
                                </span>
                              )}
                            </div>
                          </div>

                          {isResolvedViaPendings&&canEdit&&<button type="button" onClick={()=>reopenFromReview('doc',doc.id)}
                            className="mt-2 text-[11px] font-semibold text-indigo-700 hover:underline">Reabrir pendência</button>}
                          {/* Seção Condicional / Botão N/A */}
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                            {doc.applicableCondition && (
                              <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 font-medium">
                                Condição: {doc.applicableCondition}
                              </span>
                            )}

                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleToggleDocNotApplicable(doc.id)}
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded transition cursor-pointer ${
                                  isNotApp
                                    ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                                }`}
                              >
                                {isNotApp ? 'Tornar obrigatório' : 'Dispensar documento'}
                              </button>
                            )}
                          </div>
                          {/* Conferências incorporadas ao cartão: todos os controles
                              usam os mesmos IDs e estados do bloco 2. */}
                          <fieldset className="mt-3 min-w-0 space-y-2 rounded-lg border border-slate-600 bg-slate-900 p-3">
                            <legend className="px-1 text-[11px] font-bold text-slate-100">
                              Itens a conferir neste documento
                            </legend>
                            <label className="flex cursor-pointer items-start gap-2.5">
                              <input
                                type="checkbox"
                                aria-label={`Confirmar conferência do documento ${doc.name}`}
                                checked={isChecked}
                                disabled={!canEdit || isNotApp || (doc.id==='doc-10'&&!hasCartorioReturn)}
                                onChange={()=>handleToggleDoc(doc.id)}
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-500 disabled:opacity-40"
                              />
                              <span className={`ft-review-state-text text-xs font-semibold leading-snug ${
                                isNotApp?'ft-review-state-text--waived':isChecked
                                  ?'ft-review-state-text--complete':'ft-review-state-text--pending'
                              }`}>
                                Documento recebido, identificado e conferido
                              </span>
                            </label>
                            {relatedRules.map(rule=>{
                              const resolvedRule=isResolvedInPendings('rule',rule.id);
                              return (
                                <div key={rule.id} className="border-t border-slate-600/70 pt-2">
                                  <label className="flex cursor-pointer items-start gap-2.5">
                                    <input
                                      type="checkbox"
                                      aria-label={`Conferir ${rule.id} no documento ${doc.name}`}
                                      checked={Boolean(rule.checked)}
                                      disabled={!canEdit || Boolean(rule.notApplicable) || Boolean(isNotApp)}
                                      onChange={()=>handleToggleRule(rule.id)}
                                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-500 disabled:opacity-40"
                                    />
                                    <span className="min-w-0 flex-1">
                                      <span className={`ft-review-state-text text-xs font-semibold leading-relaxed ${
                                        rule.notApplicable?'ft-review-state-text--waived':
                                        rule.checked?'ft-review-state-text--complete':'ft-review-state-text--pending'
                                      }`}>{rule.title}</span>
                                      <span className="mt-1 block text-[10px] font-medium text-slate-200">
                                        {rule.notApplicable?'Não aplicável':
                                          rule.checked?'Conferido':
                                          resolvedRule?'Resolvido em Pendências':'Pendente — mesma conferência do bloco 2'}
                                      </span>
                                    </span>
                                  </label>
                                </div>
                              );
                            })}
                            {relatedRules.length===0&&(
                              <p className="text-[10px] text-slate-300">
                                Sem regra complementar vinculada. Utilize a caixa acima para confirmar este documento.
                              </p>
                            )}
                            {isNotApp&&<p className="text-[10px] text-slate-300">
                              Documento dispensado: as conferências vinculadas continuam disponíveis no bloco 2.
                            </p>}
                          </fieldset>
                          {doc.id === 'doc-10' && (
                            <div className="mt-3 rounded-lg border border-sky-500/40 bg-slate-900/70 p-3 text-xs text-slate-100">
                              <p className="mb-2 font-bold">Retorno do cartório — obrigatório para marcar Conforme</p>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <label className="font-medium">Data do retorno / certidão
                                  <input aria-label="Data do retorno do cartório da notificação extrajudicial" type="date" value={cartorioReturnDate} disabled={!canEdit} onChange={e=>setCartorioReturnDate(e.target.value)} className="mt-1 w-full rounded border border-slate-500 bg-slate-800 p-2 text-white" />
                                </label>
                                <label className="font-medium">Resultado do retorno
                                  <select aria-label="Resultado do retorno do cartório" value={cartorioStatus} disabled={!canEdit} onChange={e=>setCartorioStatus(e.target.value)} className="mt-1 w-full rounded border border-slate-500 bg-slate-800 p-2 text-white">
                                    <option value="">Selecione o resultado</option>
                                    <option value="Notificado e constituído em mora">Notificado e constituído em mora</option>
                                    <option value="Notificado com Sucesso">Notificado com sucesso</option>
                                    <option value="Devolvido sem Cumprimento (Não Localizado)">Devolvido sem cumprimento (não localizado)</option>
                                    <option value="Edital de Notificação Publicado">Edital de notificação publicado</option>
                                    <option value="Aguardando Cumprimento">Aguardando cumprimento</option>
                                  </select>
                                </label>
                              </div>
                              {!hadCartorio && <p className="mt-2 text-amber-200">Ative “Notificação Cartorária?” na aba Vistoria & Cartório para validar este documento.</p>}
                              {!hasCartorioReturn && <p className="mt-2 text-amber-200">Pendente: registre a data, o resultado e confirme a notificação cartorária. O envio sozinho não é suficiente.</p>}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* OK 2. CONFERÊNCIAS DO PROCESSO */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 to-indigo-50/30 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-md text-xs font-black bg-indigo-700 text-white shadow-2xs">
                  OK 2
                </span>
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-indigo-600" />
                    2. CONFERÊNCIAS DO PROCESSO
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Resumo das mesmas verificações que aparecem dentro dos documentos, sem duplicar marcações ou pendências.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">
                  {rulesCheckedCount} / {conferenceRules.length} Conferidas
                </span>

                {canEdit && (
                  <div className="flex items-center gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={() => handleMarkAllRules(true)}
                      className="text-[11px] font-semibold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded border border-indigo-200 transition cursor-pointer"
                    >
                      Marcar Todas
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkAllRules(false)}
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded border border-slate-200 transition cursor-pointer"
                    >
                      Desmarcar
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setOpenRulesSection(!openRulesSection)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
                >
                  {openRulesSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {openRulesSection && (
              <div className="p-4 sm:p-5 space-y-3.5">
                {/* Banner de Empreendimento de Araguaína (se detectado) */}
                {isAraguaina && (
                  <div className="p-3.5 bg-amber-500/10 border-2 border-amber-500/40 rounded-xl flex items-start gap-3 text-amber-900">
                    <MapPin className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1 text-xs">
                      <strong className="font-extrabold text-amber-900 block text-xs sm:text-sm">
                        📍 EMPREENDIMENTO LOCALIZADO EM ARAGUAÍNA ({task.enterprise || task.loteamento})
                      </strong>
                      <p className="mt-0.5 text-amber-800">
                        Atenção redobrada para a regra nº 4: para empreendimentos de Araguaína, é <strong>obrigatório</strong> verificar conjuntamente a <strong>notificação administrativa</strong> e a <strong>notificação extrajudicial</strong> conforme o procedimento operacional aplicável.
                      </p>
                    </div>
                  </div>
                )}

                {/* Lista Completa das 10 Conferências */}
                <div className="space-y-3">
                  {conferenceRules.filter(rule => task.category !== 'Distrato Bilateral' || rule.ruleCategory !== 'vistoria').map((rule, idx) => {
                    const isChecked = rule.checked;
                    const isNotApplicable=Boolean(rule.notApplicable);
                    const isResolvedViaPendings=isResolvedInPendings('rule',rule.id);
                    const isPriority = rule.isPriority;

                    return (
                      <div
                        key={rule.id}
                        className={`p-4 rounded-xl border transition ${
                          isPriority
                            ? isChecked
                              ? 'bg-amber-50/70 border-amber-300 shadow-xs ring-1 ring-amber-300'
                              : 'bg-amber-50 border-amber-400 shadow-sm ring-2 ring-amber-400 animate-pulse-once'
                            : isChecked
                            ? 'bg-indigo-50/30 border-indigo-200 shadow-2xs'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="pt-0.5">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={!canEdit || isNotApplicable}
                              onChange={() => handleToggleRule(rule.id)}
                              className={`h-4.5 w-4.5 rounded cursor-pointer ${
                                isPriority
                                  ? 'border-amber-400 text-amber-600 focus:ring-amber-500'
                                  : 'border-slate-300 text-indigo-600 focus:ring-indigo-500'
                              }`}
                            />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-xs font-extrabold text-slate-500">
                                  #{idx + 1}
                                </span>

                                {isPriority && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-600 text-white shadow-2xs animate-pulse">
                                    ⭐ ITEM PRIORITÁRIO Nº 1 (COMEÇAR POR AQUI)
                                  </span>
                                )}

                                {rule.isAraguainaSpecific && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
                                    Regra Araguaína
                                  </span>
                                )}

                                <h5
                                  className={`ft-review-state-text text-xs sm:text-sm font-extrabold cursor-pointer select-none ${
                                    isNotApplicable?'ft-review-state-text--waived':
                                    isChecked?'ft-review-state-text--complete':
                                    'ft-review-state-text--pending'
                                  }`}
                                  onClick={() => !isNotApplicable && handleToggleRule(rule.id)}
                                >
                                  {rule.title}
                                </h5>
                              </div>

                              <span
                                className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                                  isNotApplicable?'bg-slate-200 text-slate-600':isChecked
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    :isResolvedViaPendings?'bg-sky-100 text-sky-800 border border-sky-200'
                                    : 'bg-rose-100 text-rose-800 border border-rose-200'
                                }`}
                              >
                                {isNotApplicable?'Dispensado':isChecked ? 'Conferido OK' : isResolvedViaPendings?'Resolvido em Pendências':'A Conferir'}
                              </span>
                            </div>

                            <p className="text-xs leading-relaxed">
                              <span className={`ft-review-state-text ${isNotApplicable?'ft-review-state-text--waived':
                                isChecked?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
                                {rule.description}
                              </span>
                            </p>
                            {isResolvedViaPendings&&canEdit&&<button type="button" onClick={()=>reopenFromReview('rule',rule.id)}
                              className="mt-2 text-[11px] font-semibold text-indigo-700 hover:underline">Reabrir pendência</button>}
                            {canEdit&&<button type="button" onClick={()=>handleToggleRuleNotApplicable(rule.id)}
                              className="mt-2 rounded px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100">
                              {isNotApplicable?'Tornar conferência obrigatória':'Dispensar conferência'}
                            </button>}

                            {/* Detalhes Contextuais Integrados para Regras Específicas */}
                            {rule.id === 'conf-7' && (
                              <div className="mt-2.5 p-2.5 rounded-lg bg-amber-100/60 border border-amber-300 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Info className="w-4 h-4 text-amber-700 shrink-0" />
                                  <span>
                                    A conferência deve começar por este item: validar se a tela de distrato e valores constam no sistema.
                                  </span>
                                </div>
                                {task.distratoData?.totalPaidAmount ? (
                                  <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-bold text-[11px]">
                                    Gravada: R$ {task.distratoData.totalPaidAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded bg-amber-700 text-white font-bold text-[11px]">
                                    Pendente de Gravação
                                  </span>
                                )}
                              </div>
                            )}

                            {rule.id === 'conf-3' && (
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                <span className="text-slate-500 font-medium">Status da Foto:</span>
                                {inspectionDeadlineApplies(task,stages)?(validation.isExpired ? (
                                  <span className="inline-flex items-center gap-1 font-bold text-red-700 bg-red-100 px-2 py-0.5 rounded border border-red-300">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    Vistoria Vencida ({validation.daysSincePhoto} dias) — Exige nova foto in loco!
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Vistoria Válida ({validation.daysSincePhoto} dias decorridos, restam {validation.daysRemaining} dias)
                                  </span>
                                )):(<span className="text-xs text-slate-600">Sem contagem de prazo — processo concluído</span>)}
                              </div>
                            )}

                            {rule.id === 'conf-5' && (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-semibold text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded border border-indigo-200">
                                  Notificação Administrativa: ≥ 1 parcela em aberto
                                </span>
                                <span className="text-[11px] font-semibold text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded border border-purple-200">
                                  Notificação Extrajudicial: ≥ 2 parcelas em atraso
                                </span>
                              </div>
                            )}

                            {rule.id === 'conf-6' && (
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-emerald-900">
                                <span className="text-slate-500 font-medium">Cálculo no Sistema:</span>
                                <strong className="font-mono bg-emerald-100 text-emerald-950 px-2 py-0.5 rounded border border-emerald-200">
                                  IPTU confirmado no cálculo: {formatBRL(confirmedIptu)}{!calculationDate&&!iptuRevenueItems.length&&legacyIptuAmount>0&&!legacyIptuConfirmed?' · agregado antigo não confirmado excluído':''}
                                </strong>
                              </div>
                            )}

                            {rule.id === 'conf-8' && (
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  1. Principal
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  2. Juros Contratuais
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  3. Correção Monetária
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  4. Acréscimo
                                </span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  5. Desconto
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* OK 3. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 to-purple-50/30 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-md text-xs font-black bg-purple-700 text-white shadow-2xs">
                  OK 3
                </span>
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-purple-600" />
                    3. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Consulta cadastral e operacional dos códigos 11, 05, 06 e 12 com registro e encaminhamento obrigatório.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                  {blocksCheckedCount} / {clientBlocks.length} Códigos Verificados
                </span>

                <button
                  type="button"
                  onClick={() => setOpenBlocksSection(!openBlocksSection)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
                >
                  {openBlocksSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {openBlocksSection && (
              <div className="p-4 sm:p-5 space-y-5">
                {/* Item Mandatório 1: Consulta Cadastral ou Operacional */}
                <div className="p-4 rounded-xl border-2 border-purple-200 bg-purple-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      id="check-consultation"
                      checked={hasClientBlockChecked}
                      disabled={!canEdit}
                      onChange={() => {clearPendingResolution('consultation','client-blocks');setHasClientBlockChecked(!hasClientBlockChecked);}}
                      className="mt-1 h-5 w-5 rounded border-purple-400 text-purple-600 focus:ring-purple-500 cursor-pointer"
                    />
                    <div>
                      <label
                        htmlFor="check-consultation"
                        className={`ft-review-state-text text-xs sm:text-sm font-extrabold cursor-pointer block ${
                          consultationReviewed?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}
                      >
                        Consultar se há bloqueio cadastral ou operacional para o cliente *
                      </label>
                      <p className="text-xs mt-0.5">
                        <span className={`ft-review-state-text ${consultationReviewed?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
                          Varredura compulsória no sistema interno (ERP / Sistema S) antes de qualquer validação financeira ou minuta de rescisão.
                        </span>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-extrabold px-3 py-1 rounded-full self-start sm:self-auto shrink-0 ${
                      hasClientBlockChecked
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-100 text-rose-800 border border-rose-200'
                    }`}
                  >
                    {hasClientBlockChecked ? '✅ Consulta Realizada' : isResolvedInPendings('consultation','client-blocks')?'Resolvido em Pendências':'⚠️ Consulta Pendente'}
                  </span>
                </div>

                {isResolvedInPendings('consultation','client-blocks')&&canEdit&&<button type="button"
                  onClick={()=>reopenFromReview('consultation','client-blocks')}
                  className="text-[11px] font-semibold text-indigo-700 hover:underline">Reabrir pendência da consulta</button>}
                {/* Grade dos 4 Códigos Específicos */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                    Auditoria Individual por Código de Bloqueio:
                  </span>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {clientBlocks.map((block) => {
                      const isResolvedViaPendings=isResolvedInPendings('block',block.code);
                      const isBloqueado = block.status === 'bloqueado';
                      const isLiberado = block.status === 'liberado';
                      const blockReviewed = Boolean(block.checked&&block.status!=='bloqueado');

                      return (
                        <div
                          key={block.code}
                          className={`p-3.5 rounded-xl border transition ${
                            isBloqueado
                              ? 'bg-purple-50/60 border-purple-300 text-purple-950'
                              : isLiberado
                              ? 'bg-emerald-50/40 border-emerald-200 text-slate-900'
                              : 'bg-slate-50 border-slate-200 text-slate-600'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded bg-purple-700 text-white font-mono text-xs font-black shadow-2xs">
                                {block.code}
                              </span>
                              <span className={`ft-review-state-text text-xs font-extrabold ${block.notApplicable?'ft-review-state-text--waived':
                                blockReviewed?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
                                {block.label}
                              </span>
                            </div>

                            <input
                              type="checkbox"
                              checked={block.checked}
                              disabled={!canEdit || block.notApplicable}
                              onChange={() => handleToggleClientBlock(block.code)}
                              className="h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500 cursor-pointer"
                              title="Marcar como verificado"
                            />
                          </div>

                          <p className="text-xs mb-2.5">
                            <span className={`ft-review-state-text ${block.notApplicable?'ft-review-state-text--waived':
                              blockReviewed?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
                              {block.description}
                            </span>
                          </p>
                          {block.notApplicable&&<span className="text-[10px] font-bold text-slate-600">Dispensado</span>}
                          {isResolvedViaPendings&&<span className="text-[10px] font-bold text-sky-800">Resolvido em Pendências</span>}
                          {isResolvedViaPendings&&canEdit&&<button type="button" onClick={()=>reopenFromReview('block',block.code)}
                            className="ml-2 text-[11px] font-semibold text-indigo-700 hover:underline">Reabrir pendência</button>}
                          {canEdit&&<button type="button" onClick={()=>handleToggleBlockNotApplicable(block.code)}
                            className="mb-2 ml-2 rounded px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100">
                            {block.notApplicable?'Tornar bloqueio obrigatório':'Dispensar verificação'}
                          </button>}

                          {canEdit && !block.notApplicable && (
                            <div className="flex items-center gap-2 pt-1 border-t border-slate-200/60">
                              <span className="text-[10px] font-semibold text-slate-500">Status:</span>
                              <button
                                type="button"
                                onClick={() => handleSetClientBlockStatus(block.code, 'bloqueado')}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded transition cursor-pointer ${
                                  isBloqueado
                                    ? 'bg-purple-700 text-white shadow-2xs'
                                    : 'bg-slate-200 text-slate-700 hover:bg-purple-100 hover:text-purple-800'
                                }`}
                              >
                                Bloqueio Ativo
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetClientBlockStatus(block.code, 'liberado')}
                                className={`text-[10px] font-bold px-2 py-0.5 rounded transition cursor-pointer ${
                                  isLiberado
                                    ? 'bg-emerald-700 text-white shadow-2xs'
                                    : 'bg-slate-200 text-slate-700 hover:bg-emerald-100 hover:text-emerald-800'
                                }`}
                              >
                                Sem Bloqueio / Liberado
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Registro do Resultado e Encaminhamento Obrigatório */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-purple-600" />
                    <h5 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Registrar Resultado da Consulta & Encaminhamento à Área Responsável
                    </h5>
                  </div>
                  <p className="text-xs text-slate-500">
                    Conforme o procedimento: <em>"Registrar o resultado da consulta e encaminhar eventual bloqueio para a área responsável antes de prosseguir."</em>
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Resultado da Consulta Cadastral *
                      </label>
                      <SearchableSelect
                        value={consultationResult}
                        disabled={!canEdit}
                        onChange={(e) => {clearPendingResolution('consultation','client-blocks');setConsultationResult(e.target.value);}}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-medium"
                      >
                        <option value="Sem bloqueios impeditivos identificados no cliente">
                          Sem bloqueios impeditivos (Liberado)
                        </option>
                        <option value="Bloqueio identificado — Encaminhado para regularização antes do prosseguimento">
                          Bloqueio identificado (Encaminhado para área)
                        </option>
                        <option value="Cliente com pendência cadastral em análise">
                          Cliente com pendência cadastral em análise
                        </option>
                      </SearchableSelect>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Área Responsável Encaminhada
                      </label>
                      <input
                        type="text"
                        value={blockForwardedToArea}
                        disabled={!canEdit}
                        onChange={(e) => setBlockForwardedToArea(e.target.value)}
                        placeholder="Ex: Setor de Cobrança / Jurídico / Contratos"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-medium"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Protocolo do Chamado / Despacho
                      </label>
                      <input
                        type="text"
                        value={blockProtocol}
                        disabled={!canEdit}
                        onChange={(e) => setBlockProtocol(e.target.value)}
                        placeholder="Ex: CHAM-2026/8940"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Observações e Despacho de Bloqueio
                      </label>
                      <textarea
                        rows={2}
                        value={blockForwardedNotes}
                        disabled={!canEdit}
                        onChange={(e) => setBlockForwardedNotes(e.target.value)}
                        placeholder="Descreva detalhes do bloqueio identificado, providências solicitadas e resposta da área antes de concluir o distrato..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          {/* CAPYS é a última etapa, após documentos, regras, consulta e bloqueios. */}
          <section aria-label="Etapa final CAPYS" className="space-y-3 rounded-xl border border-indigo-300 bg-slate-900/90 p-4 sm:p-5">
            <h4 className={`ft-review-state-text text-sm font-extrabold ${
              capysConferenceDoc?.notApplicable?'ft-review-state-text--waived':
              capysConferenceDoc&&isDocumentConforme(capysConferenceDoc)?'ft-review-state-text--complete':
              'ft-review-state-text--pending'
            }`}>4. CAPYS — Comentário Oficial e Conferência Final</h4>
            <p className="text-xs text-slate-200">Revise o comentário oficial do processo antes de concluir esta última verificação.</p>
            <ProcessStandardCommentCard purpose="capys" task={task} onInsertCommentIntoTask={onInsertCommentIntoTask}
              currentUser={commentEditorUser} onSaveCustomComment={onSaveCustomComment}/>
            {capysConferenceDoc && (
              <div className="flex flex-wrap items-start gap-3 rounded-lg border border-indigo-300/70 bg-slate-800 p-3 text-white">
                <input type="checkbox" aria-label="Confirmar comentário do CAPYS"
                  checked={isDocumentConforme(capysConferenceDoc)} disabled={!canEdit || capysConferenceDoc.notApplicable}
                  onChange={()=>handleToggleDoc(capysConferenceDoc.id)}
                  className="mt-0.5 h-4 w-4 accent-emerald-500"/>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className={`ft-review-state-text text-xs font-bold ${capysConferenceDoc.notApplicable?'ft-review-state-text--waived':
                    isDocumentConforme(capysConferenceDoc)?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
                    {capysConferenceDoc.name}
                  </p>
                  <p className={`ft-review-state-text text-xs ${capysConferenceDoc.notApplicable?'ft-review-state-text--waived':
                    isDocumentConforme(capysConferenceDoc)?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
                    {isDocumentConforme(capysConferenceDoc)?'Conferido OK':
                      capysConferenceDoc.notApplicable?'Dispensado':
                      isResolvedInPendings('doc',capysConferenceDoc.id)?'Resolvido em Pendências':'Pendente de conferência'}
                  </p>
                  {isResolvedInPendings('doc',capysConferenceDoc.id)&&canEdit&&
                    <button type="button" onClick={()=>reopenFromReview('doc',capysConferenceDoc.id)}
                      className="text-xs font-semibold text-sky-200 underline">Reabrir pendência CAPYS</button>}
                </div>
                {canEdit&&<button type="button" onClick={()=>handleToggleDocNotApplicable(capysConferenceDoc.id)}
                  className="rounded border border-slate-400 px-2 py-1 text-xs text-white hover:bg-slate-700">
                  {capysConferenceDoc.notApplicable?'Tornar obrigatório':'Dispensar verificação'}
                </button>}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ======================================================== */}
      {/* MÓDULOS DE VISTORIA & CARTÓRIO (30 DIAS) */}
      {/* ======================================================== */}
      {mode==='admin'&&(activeSubTab === 'vistoria_cartorio' || activeSubTab === 'todos') && (
        <div className="space-y-6">
          {task.category !== 'Distrato Bilateral' && (<>
          {/* ALERTA CRÍTICO: VALIDAÇÃO DA DATA DE VISTORIA */}
          {inspectionDeadlineApplies(task,stages)?(validation.isExpired ? (
            <div className="ft-vistoria-alert ft-vistoria-alert--expired p-4 rounded-xl border-2 border-red-500 bg-red-50 text-red-900 shadow-sm animate-pulse-once">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shrink-0 shadow-md">
                  <AlertOctagon className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h4 className="text-base font-extrabold text-red-800 uppercase tracking-wide flex items-center gap-2">
                      ⚠️ VISTORIA VENCIDA (≥ 30 DIAS)
                    </h4>
                    <span className="ft-vistoria-alert__badge text-xs px-2.5 py-1 rounded-full font-bold bg-red-200 text-red-900 border border-red-300">
                      {validation.daysSincePhoto} dias desde a foto
                    </span>
                  </div>
                  <p className="text-xs text-red-800 font-medium mt-1">
                    A foto da vistoria foi tirada em{' '}
                    <strong>{new Date(photoDate + 'T00:00:00').toLocaleDateString('pt-BR')}</strong> (há {validation.daysSincePhoto} dias). De acordo com a norma regulamentar de cancelamentos administrativos, vistorias com 30 dias ou mais são consideradas <strong>VENCIDAS</strong> e exigem a realização de nova vistoria presencial no lote antes da conclusão do processo.
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <span className="ft-vistoria-alert__action text-[11px] font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded border border-red-200">
                      Ação necessária: Solicitar nova vistoria fotográfica
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="ft-vistoria-alert ft-vistoria-alert--valid p-4 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-emerald-800 uppercase tracking-wide">
                      ✅ Vistoria Válida
                    </h4>
                    <span className="ft-vistoria-alert__badge text-xs px-2.5 py-0.5 rounded-full font-semibold bg-emerald-200 text-emerald-800 border border-emerald-300">
                      {validation.daysRemaining} dias restantes
                    </span>
                  </div>
                  <p className="text-xs text-emerald-700 mt-0.5">
                    Foto tirada em{' '}
                    <strong>{new Date(photoDate + 'T00:00:00').toLocaleDateString('pt-BR')}</strong> (há {validation.daysSincePhoto} dias). Laudo apto para instrução do distrato.
                  </p>
                </div>
              </div>
            </div>
          )):(<span className="text-xs text-slate-600">Sem contagem de prazo — processo concluído</span>)}

          {/* Seção 1: Cálculo e Dados da Vistoria */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Camera className="w-4 h-4 text-amber-600" />
              Cálculo de Vistoria do Imóvel & Data da Foto
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data em que a Foto foi Tirada *
                </label>
                <input
                  type="date"
                  value={photoDate}
                  onChange={(e) => setPhotoDate(e.target.value)}
                  className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-hidden font-semibold ${
                    (inspectionDeadlineApplies(task,stages)&&validation.isExpired)
                      ? 'border-red-400 bg-red-50 text-red-900 focus:ring-2 focus:ring-red-500'
                      : 'border-slate-300 focus:ring-2 focus:ring-amber-500'
                  }`}
                />
                <span
                  className={`text-[11px] font-medium mt-1 block ${
                    (inspectionDeadlineApplies(task,stages)&&validation.isExpired) ? 'text-red-700' : 'text-slate-500'
                  }`}
                >
                  {inspectionDeadlineApplies(task,stages)?validation.message:'Sem contagem de prazo — processo concluído'}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custo da Vistoria (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={inspectionCost}
                  onChange={(e) => setInspectionCost(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-400">Taxa de deslocamento e perícia</span>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/70">
                <Building className="w-5 h-5 text-slate-500" />
                <div className="flex-1">
                  <span className="text-xs font-semibold text-slate-800 block">
                    Possui Construção no Lote?
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Demanda laudo fotográfico específico
                  </span>
                </div>
                <SearchableSelect
                  value={hasConstruction ? 'sim' : 'nao'}
                  onChange={(e) => setHasConstruction(e.target.value === 'sim')}
                  className="text-xs font-semibold px-2 py-1 rounded border border-slate-300 bg-white"
                >
                  <option value="nao">Não</option>
                  <option value="sim">Sim</option>
                </SearchableSelect>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observações e Laudo da Vistoria
              </label>
              <textarea
                rows={2}
                value={inspectionNotes}
                onChange={(e) => setInspectionNotes(e.target.value)}
                placeholder="Informações sobre o estado do imóvel, cerca, marcos de loteamento, vegetação..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
              />
            </div>
          </div>

          </>)}
          {/* Seção 2: Notificação via Cartório */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-indigo-600" />
                Notificação via Cartório (Interpelação Cartorária)
              </h4>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-700">
                  Notificação Cartorária?
                </label>
                <button
                  type="button"
                  onClick={() => setHadCartorio(!hadCartorio)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    hadCartorio ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      hadCartorio ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-xs font-bold text-slate-700 ml-1">
                  {hadCartorio ? 'SIM' : 'NÃO'}
                </span>
              </div>
            </div>

            {hadCartorio ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nome do Cartório / Comarca
                  </label>
                  <input
                    type="text"
                    value={cartorioName}
                    onChange={(e) => setCartorioName(e.target.value)}
                    placeholder="Ex: 1º Ofício de Registro de Títulos"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nº Notificação / Prenotação
                  </label>
                  <input
                    type="text"
                    value={cartorioNumber}
                    onChange={(e) => setCartorioNumber(e.target.value)}
                    placeholder="Ex: NOT-2026/8940"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Custas de Cartório (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={cartorioCosts}
                    onChange={(e) => setCartorioCosts(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de Envio ao Cartório
                  </label>
                  <input
                    type="date"
                    value={cartorioSentDate}
                    onChange={(e) => setCartorioSentDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data de Retorno / Certidão
                  </label>
                  <input
                    type="date"
                    value={cartorioReturnDate}
                    onChange={(e) => setCartorioReturnDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status da Notificação
                  </label>
                  <SearchableSelect
                    value={cartorioStatus}
                    onChange={(e) => setCartorioStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-medium"
                  >
                    <option value="Notificado e constituído em mora">
                      Notificado e constituído em mora
                    </option>
                    <option value="Notificado com Sucesso">Notificado com Sucesso</option>
                    <option value="Aguardando Cumprimento">Aguardando Cumprimento</option>
                    <option value="Devolvido sem Cumprimento (Não Localizado)">
                      Devolvido sem Cumprimento (Não Localizado)
                    </option>
                    <option value="Edital de Notificação Publicado">
                      Edital de Notificação Publicado
                    </option>
                  </SearchableSelect>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-1">
                Cancelamento administrativo sem exigência de notificação cartorária prévia.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MÓDULOS DE IPTU PROPORCIONAL & BLOQUEIOS NO SISTEMA S */}
      {/* ======================================================== */}
      {mode==='admin'&&(activeSubTab === 'iptu_calculos' || activeSubTab === 'todos') && (
        <div className="space-y-6">
          {/* Seção 2.5: CONFERÊNCIA OBRIGATÓRIA DE BLOQUEIOS NO SISTEMA S */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 uppercase tracking-wider">
                    Sistema S
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-purple-600" />
                    Conferência Obrigatória de Bloqueios no Sistema S
                  </h4>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Para processos de cancelamento administrativo, é compulsório verificar e registrar o bloqueio nas 4 categorias regulamentares do Sistema S.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {blocks.filter((b) => b.isActive).length === 4 ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    4/4 Bloqueios Ativos (Conforme)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    {blocks.filter((b) => b.isActive).length}/4 Bloqueios Ativos (Pendente)
                  </span>
                )}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setBlocks((prev) => prev.map((b) => ({ ...b, isActive: true })))
                    }
                    className="text-xs font-medium text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded border border-purple-200 transition"
                  >
                    Ativar Todos
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {blocks.map((block) => (
                <div
                  key={block.code}
                  className={`p-3.5 rounded-xl border transition flex items-start gap-3 ${
                    block.isActive
                      ? 'bg-purple-50/40 border-purple-200 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={block.isActive}
                    disabled={!canEdit}
                    onChange={() => handleToggleBlock(block.code)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500 cursor-pointer"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-purple-600 text-white font-mono text-[11px] font-black">
                          {block.code}
                        </span>
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {block.label}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          block.isActive
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {block.isActive ? 'BLOQUEADO NO S' : 'NÃO BLOQUEADO'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">{block.notes}</p>
                    {block.appliedDate && block.isActive && (
                      <span className="text-[10px] text-purple-700 font-medium mt-1 inline-block">
                        Registrado em: {block.appliedDate}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <AdditionalRevenueFields saleDate={saleDate} title="Notificação via cartório e demais custas (exceto IPTU)" costsOnly category={task.category} base={cartorioCosts} items={costRevenueItems} onChange={setCostRevenueItems} disabled={!canEdit} onAddIptuType={type=>setIptuRevenueItems(current=>[...current,{
 id:crypto.randomUUID(),costTypeId:type.id,description:type.label,
 calculationMode:type.calculationMode,useCalculationDate:false,period:'',amount:0
}])} />
          {/* Seção 3: Custas de IPTU & IPTU em Aberto com Taxa Administrativa e Período Proporcional */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-600" />
                Custas de IPTU & IPTU em Aberto Proporcional
              </h4>
              <span className="text-xs text-slate-500">
                Cálculo sob taxa administrativa e período proporcional
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custas de IPTU (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={iptuCosts}
                  onChange={(e) => setIptuCosts(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <span className="text-[10px] text-slate-400">Taxas de emissão/certidão</span>
              </div>

            </div>
{!calculationDate&&!iptuRevenueItems.length&&legacyIptuAmount>0&&<div role="alert" className="space-y-2 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
  <strong>IPTU legado sem lançamento por exercício: {formatBRL(legacyIptuAmount)}</strong>
  <p>Este valor está guardado em <code>iptuPendingAmount</code>{task.csvImport?' e pode ter vindo do CSV importado':''}. Não há receita anual ou data de cálculo que confirme sua composição. O registro original será preservado, mas não será abatido da restituição como IPTU até que seja conferido.</p>
  <label className="flex items-start gap-2 text-xs font-bold">
   <input type="checkbox" checked={legacyIptuConfirmed} disabled={!canEdit} onChange={e=>setLegacyIptuConfirmed(e.target.checked)} className="mt-0.5"/>
   Confirmo que este valor corresponde a um débito de IPTU existente e deve ser considerado no cálculo, mesmo sem discriminação anual.
  </label>
  {canEdit&&<button type="button" onClick={()=>{setLegacyIptuAmount(0);setLegacyIptuConfirmed(false);}} className="cursor-pointer rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-bold text-rose-950">
    Desconsiderar o valor legado e zerar ao salvar
  </button>}
  <p className="text-xs font-semibold">Para recalcular por exercício, informe as receitas na tabela. Após conferir, salve o processo.</p>
 </div>}
            <div className="space-y-3 rounded-xl border border-slate-300 bg-slate-100 p-4" aria-label="Consulta sobre IPTU">
              <p className="text-sm font-bold text-slate-950">Há IPTU para calcular neste processo?</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Há IPTU?">
                <button type="button" aria-pressed={iptuSheetChoice==='yes'} onClick={()=>setIptuSheetChoice('yes')}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold ${iptuSheetChoice==='yes'?'border-blue-700 bg-blue-700 text-white':'border-slate-400 bg-white text-slate-900'}`}>Sim</button>
                <button type="button" aria-pressed={iptuSheetChoice==='no'} onClick={()=>setIptuSheetChoice('no')}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold ${iptuSheetChoice==='no'?'border-blue-700 bg-blue-700 text-white':'border-slate-400 bg-white text-slate-900'}`}>Não</button>
              </div>
              {iptuSheetChoice==='no'&&<p className="text-xs text-slate-700">
                A ficha de cálculo ficará oculta. A resposta não altera, exclui ou zera valores de IPTU já registrados.
              </p>}
              {iptuSheetChoice==='no'&&(iptuRevenueItems.length>0||Boolean(calculationDate)||iptuBase>0||legacyIptuAmount>0)&&
                <p role="status" className="text-xs font-semibold text-amber-900">
                  Este processo contém informações de IPTU. Elas permanecem no financeiro; escolha “Sim” para conferir ou editar a ficha.
                </p>}
            </div>
            {iptuSheetChoice==='yes'&&<IptuPeriodFields originalPeriodAmount={iptuOriginalPeriodAmount} originalPeriodAsOf={iptuOriginalPeriodAsOf} onOriginalPeriod={(amount,asOf)=>{setIptuOriginalPeriodAmount(amount);setIptuOriginalPeriodAsOf(asOf);}} saleDate={saleDate} onSaleDate={setSaleDate} divisor={iptuDivisor} onDivisor={setIptuDivisor} category={task.category} startDate={iptuStartDate} items={iptuRevenueItems} onStartDate={setIptuStartDate} onItems={setIptuRevenueItems} date={calculationDate} annualBase={iptuBase} rate={iptuRate} onDate={setCalculationDate} onBase={setIptuBase} onRate={setIptuRate} disabled={!canEdit} />}
            {/* A taxa de lixo por exercício é cadastrada no quadro de receitas acima.
                Um valor antigo separado NÃO pode ser apagado ou tornado invisível:
                manter edição excepcional recolhida, somente quando há dado legado. */}
            {(wasteFeeAnnual>0||(initial.wasteFeeAnnualAmount??0)>0||(initial.wasteFeeProportionalAmount??0)>0)&&(
              <details className="rounded-lg border border-amber-300 bg-amber-50/50 p-3">
                <summary className="cursor-pointer text-xs font-semibold text-amber-950">
                  Conferir taxa de lixo legada registrada separadamente
                </summary>
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-amber-950">
                    Este lançamento antigo pode continuar compondo o financeiro. Confira se não existe
                    o mesmo exercício na tabela de IPTU/LIXO antes de alterá-lo. A migração e a
                    exclusão de valores históricos não são automáticas.
                  </p>
                  <label className="block text-xs font-semibold text-amber-950">
                    Valor anual legado de lixo (R$)
                    <input type="number" min="0" step="0.01" value={wasteFeeAnnual}
                      disabled={!canEdit}
                      onChange={(event)=>setWasteFeeAnnual(Math.max(0,Number(event.target.value)||0))}
                      className="mt-1 w-full rounded-lg border border-amber-400 bg-white p-2 text-sm text-slate-950"/>
                  </label>
                  {historicalWasteWithoutAnnual&&(
                    <div className="space-y-2 rounded-lg border border-amber-400 bg-white p-3">
                      <p className="text-xs text-amber-950">
                        O histórico contém somente o valor proporcional, sem a base anual.
                        Ele permanece no financeiro até a exclusão expressa.
                      </p>
                      <label className="flex items-center gap-2 text-xs font-semibold text-amber-950">
                        <input type="checkbox" checked={ignoreHistoricalWaste} disabled={!canEdit}
                          onChange={event=>setIgnoreHistoricalWaste(event.target.checked)}/>
                        Confirmo que desejo desconsiderar esse valor proporcional legado ao salvar.
                      </label>
                    </div>
                  )}
                  <p className="text-xs text-amber-950">
                    Parcela proporcional preservada: {formatBRL(wasteFeeProportional)}
                  </p>
                </div>
              </details>
            )}

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MÓDULO DE COMENTÁRIO PADRONIZADO & PARÂMETROS */}
      {/* ======================================================== */}
      {mode==='admin'&&(activeSubTab === 'comentario' || activeSubTab === 'todos') && (
        <div className="space-y-6">
          {/* Seção 4: Dados Específicos para o Comentário Oficial de Cancelamento (Inadimplência) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-indigo-600" />
                Parâmetros do Comentário Oficial de Inadimplência
              </h4>
              <span className="text-xs text-slate-500">
                Alimenta a geração dinâmica do texto padronizado do processo
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
{task.category !== 'Distrato Bilateral' && (              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Possui Vistoria com Foto? *
                </label>
                <div className="flex items-center gap-4 mt-1">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="radio"
                      name="hasInspectionPhoto"
                      checked={hasInspectionPhoto === true}
                      onChange={() => setHasInspectionPhoto(true)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    SIM
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="radio"
                      name="hasInspectionPhoto"
                      checked={hasInspectionPhoto === false}
                      onChange={() => setHasInspectionPhoto(false)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    NÃO
                  </label>
                </div>
              </div>)}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Possui Benfeitoria? *
                </label>
                <div className="flex items-center gap-4 mt-1">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="radio"
                      name="hasImprovements"
                      checked={hasImprovements === true}
                      onChange={() => setHasImprovements(true)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    SIM
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-800 cursor-pointer">
                    <input
                      type="radio"
                      name="hasImprovements"
                      checked={hasImprovements === false}
                      onChange={() => setHasImprovements(false)}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    NÃO
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cliente Inadimplente Desde *
                </label>
                <input
                  type="date"
                  value={defaultingSinceDate}
                  onChange={(e) => setDefaultingSinceDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-indigo-500 font-mono"
                />
                <span className="text-[10px] text-slate-400">Data de início da inadimplência</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Taxa de IPTU (Anos/Exercícios)
                </label>
                <input
                  type="text"
                  value={iptuYearsDescription}
                  onChange={(e) => setIptuYearsDescription(e.target.value)}
                  placeholder="Ex: 2025 e 2026"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Taxa de Lixo (Anos/Exercícios)
                </label>
                <input
                  type="text"
                  value={wasteFeeYearsDescription}
                  onChange={(e) => setWasteFeeYearsDescription(e.target.value)}
                  placeholder="Ex: 2022, 2025 e 2026"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sublote / Etapa do Empreendimento
                </label>
                <input
                  type="text"
                  value={sublote}
                  onChange={(e) => setSublote(e.target.value)}
                  placeholder="Ex: A5"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-bold uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Referência histórica IPTU/Lixo (R$) — não altera os cálculos
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={iptuAndWasteTotal}
                  onChange={(e) => setIptuAndWasteTotal(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                />
                <p className="mt-1 text-[11px] text-amber-900">Referência histórica somente: não gera cobrança. Informe os encargos na tabela por exercício ou no cadastro de custas para que entrem no cálculo.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Montante bruto histórico (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={provisionedAmount}
                  onChange={(e) => setProvisionedAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Valor Retido do Montante (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={retainedAmount}
                  onChange={(e) => setRetainedAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
        <AdditionalRevenueFields saleDate={saleDate} items={additionalRevenues} onChange={setAdditionalRevenues} disabled={!canEdit} /><p className="rounded bg-blue-50 p-3 text-sm font-bold">Total geral das receitas e custas registradas no resumo: {formatBRL(officialFinance.recordedTotal)}</p></div>
              <section className="sm:col-span-2 lg:col-span-3 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <h4 className="text-sm font-bold text-slate-800">Parcelas a descontar da restituição<NewBadge feature="refund-deductions-v1" label="Parcelas a descontar" /></h4>
                <label className="block text-xs font-semibold">Valor a restituir antes das parcelas (R$)
                  <input aria-label="Valor a restituir antes das parcelas" type="number" min="0" step="0.01" value={refundBaseAmount} disabled={!canEdit} onChange={e => setRefundBaseAmount(Math.max(0, Number(e.target.value) || 0))} className="mt-1 block w-full rounded border p-2" />
                </label>
                <p className="text-xs text-slate-600">IPTU e custas são abatidos automaticamente; marque Já incluída no IPTU/custas quando a parcela apenas discrimina esses valores. O saldo final é calculado automaticamente. Parcela e vencimento são opcionais.</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead><tr><th className="p-2 text-left">Parcela</th><th className="p-2 text-left">Dt. de vencimento</th><th className="p-2 text-left">Valor (R$)</th><th className="p-2">Ações</th></tr></thead>
                    <tbody>{refundDeductions.map((item, index) => <tr key={item.id}>
                      <td className="p-1"><input aria-label={`Parcela ${index + 1}`} value={item.installment} disabled={!canEdit} onChange={e => updateRefundDeduction(item.id, { installment: e.target.value })} className="w-full rounded border p-2" /><label className="mt-1 flex items-center gap-1 text-[10px]"><input type="checkbox" disabled={!canEdit} checked={Boolean(item.includedInCharges)} onChange={e=>updateRefundDeduction(item.id,{includedInCharges:e.target.checked})}/>Já incluída no IPTU/custas</label></td>
                      <td className="p-1"><input aria-label={`Vencimento da parcela ${index + 1}`} type="date" value={item.dueDate} disabled={!canEdit} onChange={e => updateRefundDeduction(item.id, { dueDate: e.target.value })} className="w-full rounded border p-2" /></td>
                      <td className="p-1"><input aria-label={`Valor da parcela ${index + 1}`} type="number" min="0" step="0.01" value={item.amount} disabled={!canEdit} onChange={e => updateRefundDeduction(item.id, { amount: Math.max(0, Number(e.target.value) || 0) })} className="w-full rounded border p-2" /></td>
                      <td className="p-1"><button type="button" disabled={!canEdit} onClick={() => setRefundDeductions(items => items.filter(row => row.id !== item.id))} className="text-rose-700">Remover</button></td>
                    </tr>)}</tbody>
                    <tfoot><tr className="font-bold text-emerald-900"><td className="p-2">Provisionado</td><td className="p-1"><input aria-label="Vencimento do saldo final" type="date" value={refundFinalDueDate} disabled={!canEdit} onChange={e => setRefundFinalDueDate(e.target.value)} className="w-full rounded border p-2" /></td><td className="p-2" colSpan={2}>{formatBRL(refundBalance.finalAmount)}</td></tr></tfoot>
                  </table>
                </div>
                <button type="button" disabled={!canEdit} onClick={() => setRefundDeductions(items => [...items, { id: crypto.randomUUID(), installment: String(items.length + 1), dueDate: '', amount: 0 }])} className="rounded bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Adicionar parcela</button>
                <p className="text-xs">Total das parcelas a descontar: <strong>{formatBRL(refundBalance.deductionsTotal)}</strong></p>
                <p className="text-sm font-bold text-emerald-900">Provisionado — valor a devolver ao cliente: {formatBRL(refundBalance.finalAmount)}<NewBadge feature="refund-balance-v1" label="Saldo final de restituição" /></p>
                {invalidRefund && <p role="alert" className="text-xs font-bold text-rose-700">Os abatimentos superam a base disponível. O saldo negativo será preservado; confira os valores lançados.</p>}
              </section>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parcelas de Restituição (Qtd)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={refundInstallmentsCount}
                  onChange={(e) => {
                    const count = parseInt(e.target.value) || 1;
                    setRefundInstallmentsCount(count);
                    if (refundBalance.finalAmount > 0) {
                      setRefundInstallmentAmount(Math.round((refundBalance.finalAmount / count) * 100) / 100);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Valor de Cada Parcela (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={refundInstallmentAmount}
                  onChange={(e) => setRefundInstallmentAmount(parseFloat(e.target.value) || 0)}
                  placeholder="Ex: 769.91"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vencimento da 1ª Parcela
                </label>
                <input
                  type="date"
                  value={refundFirstDueDate}
                  onChange={(e) => setRefundFirstDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pagamento de IPTU no Distrato?
                </label>
                <SearchableSelect
                  value={hasIptuPayment ? 'sim' : 'nao'}
                  onChange={(e) => setHasIptuPayment(e.target.value === 'sim')}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                >
                  <option value="nao">NÃO HAVERÁ PAGAMENTO DE IPTU</option>
                  <option value="sim">HAVERÁ PAGAMENTO DE IPTU</option>
                </SearchableSelect>
              </div>

              {hasIptuPayment && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Valor do IPTU a ser Pago (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={iptuPaymentAmount}
                    onChange={(e) => setIptuPaymentAmount(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motivo do Cancelamento Relatado pelo Cliente *
                </label>
                <input
                  type="text"
                  value={terminationReason}
                  onChange={(e) => setTerminationReason(e.target.value)}
                  placeholder="Ex: 69 - JR - DESISTENCIA DO LOTE"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-medium"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Encaminhamento / Status do Despacho
                </label>
                <input
                  type="text"
                  value={forwardingStatusText}
                  onChange={(e) => setForwardingStatusText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg text-xs"
                />
              </div>
            </div>
          </div>

          {/* Card do Comentário Oficial Gerado */}
          <ProcessStandardCommentCard
            task={{
              ...task,
              sublote,
              adminCancellationData: {
                ...initial,
                ...task.adminCancellationData,
                inspectionCost: task.category !== 'Distrato Bilateral' ? inspectionCost : 0,
                inspectionPhotoDate: task.category !== 'Distrato Bilateral' ? photoDate : '',
                inspectionStatus: inspectionDeadlineApplies(task,stages)?validation.status:(task.adminCancellationData?.inspectionStatus||validation.status),
                daysSincePhoto: task.category==='Distrato Bilateral'?0:inspectionDeadlineApplies(task,stages)?validation.daysSincePhoto:(task.adminCancellationData?.daysSincePhoto||0),
                inspectionNotes: task.category !== 'Distrato Bilateral' ? inspectionNotes : '',
                hasConstruction,
                conferenceData: {
                  resolvedPendingIds,
                  reopenedPendingIds,
                  documents: conferenceDocs,
                  rules: conferenceRules.filter(rule => task.category !== 'Distrato Bilateral' || rule.ruleCategory !== 'vistoria'),
                  clientBlocks,
                  hasClientBlockChecked,
                  consultationResult,
                  blockForwardedToArea,
                  blockProtocol,
                  blockForwardedNotes,
                  conferidoPor: task.currentAssignee || 'Conferente',
                  conferidoEm: new Date().toISOString(),
                  statusGeral: isConferenceFullyCompleted
        ?(isConferenceFullyVerified?'conforme':'com_ressalvas')
        :'em_conferencia',
                },
                sistemaSBlocks: blocks,
                hadCartorioNotification: hadCartorio,
                cartorioName,
                cartorioNotificationNumber: cartorioNumber,
                cartorioSentDate,
                cartorioReturnDate,
                cartorioStatus,
                cartorioCostsAmount: cartorioCosts,
                iptuCostsAmount: iptuCosts,
                iptuBaseValue: iptuBase,
                iptuAdminRate: iptuRate, iptuYearDivisor:iptuDivisor,
                iptuProportionalMonths: datePropCalc.proportionalMonths,
                iptuPendingAmount: iptuCalc.totalPendingAmount,
       legacyIptuConfirmed,
      provisionedRefundAmount: importedProvisionedValue(refundBalance.finalAmount,refundBalance.importedFinancials),
       wasteFeeAnnualAmount: wasteFeeAnnual,
       wasteFeeProportionalAmount: wasteFeeCalc.proportionalAmount,
                hasInspectionPhoto: task.category !== 'Distrato Bilateral' && hasInspectionPhoto,
                hasImprovements,
                defaultingSinceDate,
                iptuYearsDescription,
                wasteFeeYearsDescription,
                iptuAndWasteTotalAmount: iptuAndWasteTotal,
                provisionedAmount,
                retainedAmount,
                additionalRevenues, iptuStartDate, iptuRevenueItems: allowedCostItems(iptuRevenueItems,task.category), costRevenueItems: allowedCostItems(costRevenueItems,task.category),
      refundBaseAmount,
                refundDeductions,
                refundFinalDueDate,
                refundInstallmentsCount,
                refundInstallmentAmount,
                refundFirstDueDate,
                hasIptuPayment,
                iptuPaymentAmount,
                terminationReason,
                iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,
                forwardingStatusText,
              },
            }}
            onInsertCommentIntoTask={onInsertCommentIntoTask}
            currentUser={commentEditorUser} onSaveCustomComment={onSaveCustomComment}
          />
        </div>
      )}
      {mode==='admin'&&<RefundAllocation source={financialSummarySource}/>}
    {mode==='admin'&&<FinancialSummary source={financialSummarySource}
      paymentAllocations={paymentAllocations}
      onPaymentAllocationsChange={canEdit?setPaymentAllocations:undefined}
      onNavigateToSource={openFinancialSource}/>}
    </div>
  );
};


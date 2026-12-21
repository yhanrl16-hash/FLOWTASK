import { b1ConferenceBlocks, b1SistemaSBlocks, clientBlockApplies, isB1BlockProcess, preserveHistoricalClientBlocks, scopedClientBlockRows } from '../services/clientBlocks';
import {createPortal} from 'react-dom';
import {administrativePendingPanel,isAdministrativeReviewComplete} from '../utils/administrativeTabCompletion';
import {AdminCancellationWorkspace,type AdminWorkspaceView,type AdminPanelId} from './AdminCancellationWorkspace';
import {isProvisionedPayment,operationalPaymentStatus} from '../utils/paymentEntries';
import {TerminationReasonSelect} from './ConfiguredProcessFields';
import {processTerminationReason,terminationReasonPatch} from '../utils/terminationReason';
import {mergeJudicialDocuments,judicialReviewRuleApplies,reviewClientBlocksApply,officialCommentDestination} from '../utils/judicialReviewChecklist';
import {paymentAllocationsFromEntries,isSplitPaymentAllocation} from '../utils/adminPaymentSynchronization';
import './reviewDocumentGrid.css';
import {mergeBilateralDocuments,bilateralDocumentGroup,bilateralReviewRuleApplies,BILATERAL_FILE_ORDER} from '../utils/bilateralReviewChecklist';
import {CurrencyInput} from './CurrencyInput';
import {reviewSpeReferences} from '../utils/reviewSpeReferences';
import {isReviewBlockChecked} from '../utils/reviewPendings';
import {normalizeReviewReopenMarkers} from '../utils/reviewPendings';
import type {Stage,User} from '../types';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import {SearchableSelect} from './SearchableSelect';
import {QuickSumInput} from './QuickSumInput';
import {importedProvisionedValue} from '../utils/importedFinancials';
import {configuredIptuAdminRate} from '../services/advancedSettings';

import {normalizeSaleDate} from '../utils/revenueResponsibility';
import {RefundAllocation} from './RefundAllocation';
import {resolveMaintenanceFinancialAllocation,withoutStaleMaintenanceAllocation} from '../utils/maintenanceAdminSynchronization';
import {canonicalDistratoAllocation,alignPaymentsWithDistrato,withLinkedDistratoCosts} from '../utils/canonicalDistratoAllocation';
import {FinancialSummary} from './FinancialSummary';
import type {FinancialSourceTab,AdminFinancialSection} from '../utils/financialSourceNavigation';
import {legacyProvisionedPayment} from '../utils/paymentAllocations';
import type {PaymentAllocations} from '../utils/paymentAllocations';
import type {FinancialSummarySource} from '../utils/financialSummary';
import {allowedCostItems,costIsInspection} from '../services/formCatalog';
import { IptuPeriodFields, AdditionalRevenueFields } from './AdministrativeChargeFields';
import { normalizeIptuCalculationDay,optionalIptuPeriod,isIptuCost } from '../utils/administrativeCharges';
import {buildFinancialSummary} from '../utils/financialSummary';
import type { AdditionalRevenue, AnnualRevenue } from '../types';
import { NewBadge } from './NewBadge';
import { getAdministrativeRefund } from '../utils/refundDeductions';
import type { RefundDeduction } from '../types';
import React, { useState } from 'react';
import {useSessionDraftState,clearSessionDraftScope} from '../hooks/useSessionDraftState';
import {adminDraftSourceVersion} from '../utils/adminDraftSourceVersion';
import {ARAGUAINA_NOTICE_RULE_ID,isAraguainaReviewProcess,activeReviewRules,RECENT_SALE_RECEIPTS_RULE,EXTRAJUDICIAL_PROPERTY_RULE,IPTU_PROPERTY_RULE,reviewRulesForDocument,toggleReviewDocumentWaiver,toggleReviewRuleWaiver,reviewAssignmentOfRightsAlert} from '../utils/reviewDocumentChecks';
import {INSPECTION_PHOTO_DOCUMENT_ID,INSPECTION_PHOTO_REVIEW_DOCUMENT,inspectionPhotoReviewSatisfied,reviewDocumentApplies,visibleConferenceDocuments,mergeAdminReviewDocuments,ADMIN_AR_DOCUMENT_ID,ADMIN_COST_FORM_DOCUMENT_ID} from '../utils/reviewInspectionEvidence';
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
  { id: 'doc-2', name: 'Tela do distrato (confirmar que está gravada no sistema).', checked: false },
  { id: 'doc-3', name: 'Extrato da comissão.', checked: false },
  { id: 'doc-4', name: 'Extrato da SPE, quando aplicável ao caso.', checked: false, applicableCondition: 'Quando aplicável ao caso' },
  { id: 'doc-5', name: 'Laudo de avaliação, se houver mais de uma construção / quando aplicável.', checked: false, applicableCondition: 'Se houver mais de uma construção / quando aplicável' },
  { id: 'doc-6', name: 'E-mail de autorização, quando houver necessidade de autorização.', checked: false, applicableCondition: 'Quando houver necessidade de autorização' },
  { id: 'doc-7', name: 'Notificação administrativa.', checked: false },
  { id: 'doc-8', name: 'Notificação de interpelação/protesto, se aplicável — confirmar nomenclatura e exigência no procedimento interno.', checked: false, applicableCondition: 'Se aplicável / procedimento interno' },
  { id: 'doc-9', name: 'Aviso de Recebimento (AR).', checked: false },
  { id: 'doc-10', name: 'Notificação extrajudicial (quando aplicável).', checked: false, applicableCondition: 'Quando aplicável; retorno cartorário não obrigatório' },
  { id: 'doc-11', name: 'Extrato de IPTU ou Certidão Negativa.', checked: false },
  { id: 'doc-12', name: 'Termo de rescisão contratual.', checked: false },
  {...INSPECTION_PHOTO_REVIEW_DOCUMENT},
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
  RECENT_SALE_RECEIPTS_RULE,
  EXTRAJUDICIAL_PROPERTY_RULE,
  IPTU_PROPERTY_RULE,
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
    savedFromReview?: boolean,
    reviewComment?: string
  ) => Promise<boolean>;
  canEdit?: boolean;
  onInsertCommentIntoTask?: (commentText: string) => void;
  onSaveCustomComment?: (updatedTask:ProcessTask)=>boolean|void;
  commentEditorUser?: User;
  onNavigateToSource?: (tab:FinancialSourceTab)=>void;
  saveToolbarTarget?: HTMLElement|null;
}

function ReviewDocumentGrid({children}:{children:React.ReactNode}){
 const ref=React.useRef<HTMLDivElement>(null);
 React.useLayoutEffect(()=>{
  const grid=ref.current;
  if(!grid||typeof ResizeObserver==='undefined')return;
  const cards=Array.from(grid.children).filter((child):child is HTMLElement=>child instanceof HTMLElement);
  const resize=(card:HTMLElement)=>{
   const height=card.getBoundingClientRect().height;
   card.style.setProperty('--ft-review-rows',String(Math.max(1,Math.ceil((height+12)/4))));
  };
  const observer=new ResizeObserver(entries=>{
   for(const {target} of entries)if(target instanceof HTMLElement)resize(target);
  });
  cards.forEach(card=>{
   resize(card);
   observer.observe(card);
  });
  grid.dataset.compact='true';
  return ()=>observer.disconnect();
 },[children]);
 return <div ref={ref} className="ft-review-document-grid grid grid-cols-1 items-start gap-3 md:grid-cols-2">{children}</div>;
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
  saveToolbarTarget,
}) => {
  // Rascunhos de Cancelamento ADM e Revisão não podem sobrescrever um ao outro.
  const draftScope=`admin-cancellation:${task.id}:${mode}:${adminDraftSourceVersion(task.adminCancellationData,task.distratoData,task.agreementData)}`;
  // Um processo novo inicia sem débitos, custas, vistorias ou notificações fictícias.
  const isJudicial=task.category==='Acordo Jurídico';
  const pendingAdminPanel=administrativePendingPanel(task,stages,now);
  const savedReviewIncomplete=!isAdministrativeReviewComplete(task);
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
  const [hasConstruction, setHasConstruction] = useSessionDraftState<boolean>(userId,draftScope,'hasConstruction',Boolean(isJudicial?(task.agreementData?.hasConstruction??initial.hasConstruction):initial.hasConstruction));

  // Bloqueios Obrigatórios no Sistema S
  const [storedBlocks, setStoredBlocks] = useSessionDraftState<SistemaSBlockCategory[]>(userId,draftScope,'blocks',() => {
    if (initial.sistemaSBlocks && initial.sistemaSBlocks.length > 0) {
      return initial.sistemaSBlocks;
    }
    return isB1BlockProcess(task)?b1SistemaSBlocks():DEFAULT_SISTEMA_S_BLOCKS;
  });
  const blocks=scopedClientBlockRows(task,storedBlocks,DEFAULT_SISTEMA_S_BLOCKS,b1SistemaSBlocks());
  const allBlocks=preserveHistoricalClientBlocks(task,storedBlocks,blocks);
  const setBlocks=(update:(previous:SistemaSBlockCategory[])=>SistemaSBlockCategory[])=>setStoredBlocks(previous=>preserveHistoricalClientBlocks(task,previous,update(scopedClientBlockRows(task,previous,DEFAULT_SISTEMA_S_BLOCKS,b1SistemaSBlocks()))));

  // Manter a base financeira legada no módulo de custas, sem editar metadados da notificação.
  const [cartorioCosts, setCartorioCosts] = useSessionDraftState<number>(userId,draftScope,'cartorioCosts',initial.cartorioCostsAmount || 0);

  // IPTU
  const [iptuCosts, setIptuCosts] = useSessionDraftState<number>(userId,draftScope,'iptuCosts',initial.iptuCostsAmount || 0);
  const [legacyIptuAmount,setLegacyIptuAmount]=useSessionDraftState<number>(userId,draftScope,'legacyIptuAmount',initial.iptuPendingAmount||0);
  const [legacyIptuConfirmed,setLegacyIptuConfirmed]=useSessionDraftState<boolean>(userId,draftScope,'legacyIptuConfirmed',initial.legacyIptuConfirmed===true);
  const [iptuBase, setIptuBase] = useSessionDraftState<number>(userId,draftScope,'iptuBase',initial.iptuBaseValue || 0);
  const [iptuDivisor,setIptuDivisor]=useSessionDraftState<number>(userId,draftScope,'iptuDivisor',initial.iptuYearDivisor ?? 360);
  const configuredAdminRate = configuredIptuAdminRate();
  const [includeIptuAdminFee,setIncludeIptuAdminFee]=useSessionDraftState<boolean>(userId,draftScope,'includeIptuAdminFee',initial.iptuIncludeAdminFee!==false);
  const iptuRate = includeIptuAdminFee ? configuredAdminRate : 0;
  const [wasteFeeAnnual, setWasteFeeAnnual] = useSessionDraftState<number>(userId,draftScope,'wasteFeeAnnual',initial.wasteFeeAnnualAmount ?? 0);
  const [ignoreHistoricalWaste,setIgnoreHistoricalWaste]=useSessionDraftState<boolean>(userId,draftScope,'ignoreHistoricalWaste',false);
  const [iptuOriginalPeriodAmount,setIptuOriginalPeriodAmount]=useSessionDraftState<number|undefined>(userId,draftScope,'iptuOriginalPeriodAmount',initial?.iptuOriginalPeriodAmount);
  const [iptuOriginalPeriodAsOf,setIptuOriginalPeriodAsOf]=useSessionDraftState<string>(userId,draftScope,'iptuOriginalPeriodAsOf',initial?.iptuOriginalPeriodAsOf||'');
  const [saleDate,setSaleDate]=useSessionDraftState<string>(userId,draftScope,'saleDate',normalizeSaleDate(initial?.saleDate || task.customFields?.['Data da venda']));
  const [calculationDate, setCalculationDate] = useSessionDraftState<string>(userId,draftScope,'calculationDate',
    normalizeIptuCalculationDay(task.processCalculationDate||'') ||
    normalizeIptuCalculationDay(initial.calculationDate||'') ||
    normalizeIptuCalculationDay(task.openedAt||'') || ''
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
    initial.defaultingSinceDate || ''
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
  const inspectionRows=costRevenueItems.filter(item=>costIsInspection(item));
  const iptuCostRows=iptuRevenueItems.filter(isIptuCost);
  const sumCostRows=(rows: {amount:number}[])=>rows.reduce((sum,item)=>sum+Math.round(item.amount*100),0);
  const inspectionDisplayed=(Math.round(inspectionCost*100)+sumCostRows(inspectionRows))/100;
  const iptuCostsDisplayed=(Math.round(iptuCosts*100)+sumCostRows(iptuCostRows))/100;
  const inspectionSplit=inspectionRows.length>1||(inspectionRows.length>0&&inspectionCost>0);
  const iptuCostSplit=iptuCostRows.length>1||(iptuCostRows.length>0&&iptuCosts>0);
  const changeInspectionTotal=(value:number)=>{
   if(inspectionSplit)return;
   if(inspectionRows.length===1)setCostRevenueItems(costRevenueItems.map(item=>item.id===inspectionRows[0].id?{...item,amount:value}:item));
   else setInspectionCost(value);
  };
  const changeIptuCostTotal=(value:number)=>{
   if(iptuCostSplit)return;
   if(iptuCostRows.length===1)setIptuRevenueItems(iptuRevenueItems.map(item=>item.id===iptuCostRows[0].id?{...item,amount:value}:item));
   else setIptuCosts(value);
  };
  const [additionalRevenues, setAdditionalRevenues] = useSessionDraftState<AdditionalRevenue[]>(userId,draftScope,'additionalRevenues',initial.additionalRevenues || []);
  const [refundBaseAmount, setRefundBaseAmount] = useSessionDraftState(userId,draftScope,'refundBaseAmount',initial.refundBaseAmount ?? (isJudicial?task.agreementData?.netAmountToReceive:undefined) ?? task.distratoData?.totalToReceive ?? Math.max(0, provisionedAmount - retainedAmount));
  const [refundDeductions, setRefundDeductions] = useSessionDraftState<RefundDeduction[]>(userId,draftScope,'refundDeductions',initial.refundDeductions || []);
  const [refundFinalDueDate, setRefundFinalDueDate] = useSessionDraftState(userId,draftScope,'refundFinalDueDate',initial.refundFinalDueDate || '');
  const paymentDraftScope=draftScope+':payments:'+JSON.stringify(paymentAllocationsFromEntries(task));
  const [paymentAllocations, setPaymentAllocations] = useSessionDraftState<PaymentAllocations>(userId,paymentDraftScope,'paymentAllocations',()=>paymentAllocationsFromEntries(task));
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
    (isJudicial?task.agreementData?.hasIptuPayment:undefined) ?? initial.hasIptuPayment ?? false
  );
  const [iptuPaymentAmount, setIptuPaymentAmount] = useSessionDraftState<number>(userId,draftScope,'iptuPaymentAmount',
    (isJudicial?task.agreementData?.iptuPaymentAmount:undefined) ?? initial.iptuPaymentAmount ?? 0
  );
  const judicialAgreementFacts=isJudicial&&task.agreementData?{
    ...task.agreementData,
    ...(hasConstruction!==Boolean(task.agreementData.hasConstruction??initial.hasConstruction)?{hasConstruction}:{}),
    ...(hasIptuPayment!==(task.agreementData.hasIptuPayment??initial.hasIptuPayment??false)?{hasIptuPayment}:{}),
    ...(iptuPaymentAmount!==(task.agreementData.iptuPaymentAmount??initial.iptuPaymentAmount??0)?{iptuPaymentAmount}:{}),
  }:undefined;
  const [terminationReason, setTerminationReason] = useSessionDraftState<string>(userId,draftScope,'terminationReason',
    processTerminationReason(task)
  );
  const [sublote, setSublote] = useSessionDraftState<string>(userId,draftScope,'sublote',task.sublote || initial.sublote || '');

  // Conferência do Processo de Cancelamento Administrativo
  const speReferences=reviewSpeReferences(task);
  const [clientIncludedInSpc,setClientIncludedInSpc]=useSessionDraftState<'sim'|'nao'|''>(userId,draftScope,'clientIncludedInSpc',initial.conferenceData?.clientIncludedInSpc??'');
  const [commissionSaleNumber,setCommissionSaleNumber]=useSessionDraftState<string>(userId,draftScope,'commissionSaleNumber',initial.conferenceData?.commissionSaleNumber||'');
  const [conferenceDocs, setConferenceDocs] = useSessionDraftState<AdminConferenceDocumentItem[]>(userId,draftScope,'conferenceDocs',() => {
    if(task.category==='Acordo Jurídico'&&mode==='review')return mergeJudicialDocuments(initial.conferenceData?.documents||[]);
    if (initial.conferenceData?.documents && initial.conferenceData.documents.length > 0) {
      const saved=initial.conferenceData.documents.map(doc => doc.id === 'doc-10' ? {...doc,name:'Notificação extrajudicial (quando aplicável).',applicableCondition:'Quando aplicável; retorno cartorário não obrigatório'} : doc);
      if(!saved.some(doc=>doc.id==='doc-13'))saved.push({id:'doc-13',name:'Comentário do CAPYS (igual ao Comentário Oficial do Processo).',checked:false});
      // Não apagar o antigo doc-1 do registro de auditoria, mas nunca exibi-lo
      // nem cobrá-lo. Nova foto é acrescentada com ID estável nos legados.
      if(task.category!=='Distrato Bilateral'&&!saved.some(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID))
        saved.splice(saved.findIndex(doc=>doc.id==='doc-13'),0,{...INSPECTION_PHOTO_REVIEW_DOCUMENT});
      return task.category==='Distrato Bilateral'&&mode==='review'?mergeBilateralDocuments(saved):mergeAdminReviewDocuments(saved,task);
    }
    return task.category==='Distrato Bilateral'&&mode==='review'?mergeBilateralDocuments([]):mergeAdminReviewDocuments(DEFAULT_CONFERENCE_DOCUMENTS,task);
  });

  // Sessões de revisão antigas podem conter um rascunho anterior à nova foto.
  // Acrescentar apenas o item novo sem redefinir checkboxes ou apagar o doc-1
  // preservado em dados históricos, nem tocar no formulário administrativo.
  React.useEffect(()=>{
    if(mode!=='review')return;
    if(task.category==='Acordo Jurídico'){
      setConferenceDocs(previous=>{const next=mergeJudicialDocuments(previous);return JSON.stringify(next)===JSON.stringify(previous)?previous:next;});
      return;
    }
    if(task.category==='Distrato Bilateral'){
      setConferenceDocs(previous=>{const next=mergeBilateralDocuments(previous);return JSON.stringify(next)===JSON.stringify(previous)?previous:next;});
      return;
    }
    setConferenceDocs(previous=>{
      const documents=mergeAdminReviewDocuments(previous,task);
      if(documents.some(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID))return documents;
      const next=documents.slice();
      const capys=next.findIndex(doc=>doc.id==='doc-13');
      next.splice(capys<0?next.length:capys,0,{...INSPECTION_PHOTO_REVIEW_DOCUMENT});
      return next;
    });
  },[mode,task.category,task.adminCancellationData,task.distratoData,setConferenceDocs]);

  const [allConferenceRules, setConferenceRules] = useSessionDraftState<AdminConferenceRuleItem[]>(userId,draftScope,'allConferenceRules',() => {
    if (initial.conferenceData?.rules && initial.conferenceData.rules.length > 0) {
      return initial.conferenceData.rules;
    }
    return DEFAULT_CONFERENCE_RULES;
  });

  const isAraguaina=isAraguainaReviewProcess(task);
  const conferenceRules = activeReviewRules(allConferenceRules)
    .filter(rule=>judicialReviewRuleApplies(rule,task.category))
    .filter(rule=>bilateralReviewRuleApplies(rule,task.category,conferenceDocs))
    .filter(rule=>rule.id!==EXTRAJUDICIAL_PROPERTY_RULE.id||conferenceDocs.some(doc=>doc.id==='doc-10'))
    .filter(rule=>rule.id!==IPTU_PROPERTY_RULE.id||conferenceDocs.some(doc=>doc.id==='doc-11'||doc.id==='judicial-debt-extract'))
    .filter(rule=>rule.id!==ARAGUAINA_NOTICE_RULE_ID||isAraguaina)
    .filter(rule=>task.category!=='Distrato Bilateral'||rule.ruleCategory!=='vistoria')
    // Processos antigos têm o texto da SPE salvo. Corrigir a visualização e o
    // próximo salvamento sem redefinir checked, notApplicable ou o ID conf-9.
    .map(rule=>rule.id==='conf-9'
      ? {...rule,title:REVIEW_SPC_TITLE,description:REVIEW_SPC_DESCRIPTION}
      : rule);
  // CAPYS é o encerramento da Revisão, e não mais um documento do primeiro bloco.
  // Mantém o mesmo ID (doc-13) para preservar dados antigos e pendências.
  const numberedConferenceDocs=visibleConferenceDocuments(conferenceDocs,task.category).filter(doc=>doc.id!==ADMIN_AR_DOCUMENT_ID||task.category!=='Distrato Unilateral');
  const documentNumbers=new Map(numberedConferenceDocs.filter(doc=>doc.id!=='doc-13').map((doc,index)=>[doc.id,index+1]));
  const visibleConferenceDocs=numberedConferenceDocs.filter(doc=>reviewDocumentApplies(task,doc.id));
  const regularConferenceDocs = visibleConferenceDocs.filter(doc=>doc.id!=='doc-13');
  const capysConferenceDoc = visibleConferenceDocs.find(doc=>doc.id==='doc-13');


  const [storedClientBlocks, setStoredClientBlocks] = useSessionDraftState<AdminClientBlockItem[]>(userId,draftScope,'clientBlocks',() => {
    if (initial.conferenceData?.clientBlocks && initial.conferenceData.clientBlocks.length > 0) {
      return initial.conferenceData.clientBlocks;
    }
    return isB1BlockProcess(task)?b1ConferenceBlocks():DEFAULT_CONFERENCE_BLOCKS;
  });
  const clientBlocks=scopedClientBlockRows(task,storedClientBlocks,DEFAULT_CONFERENCE_BLOCKS,b1ConferenceBlocks());
  const allClientBlocks=preserveHistoricalClientBlocks(task,storedClientBlocks,clientBlocks);
  const setClientBlocks=(update:(previous:AdminClientBlockItem[])=>AdminClientBlockItem[])=>setStoredClientBlocks(previous=>preserveHistoricalClientBlocks(task,previous,update(scopedClientBlockRows(task,previous,DEFAULT_CONFERENCE_BLOCKS,b1ConferenceBlocks()))));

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
  const reopenFromReview=(kind:'doc'|'rule'|'block'|'consultation',id:string)=>{
    clearPendingResolution(kind,id);
    if(kind==='doc')setConferenceDocs(prev=>prev.map(d=>d.id===id?{...d,checked:false,notApplicable:false}:d));
    if(kind==='rule')setConferenceRules(prev=>activeReviewRules(prev).map(r=>r.id===id?{...r,checked:false,notApplicable:false}:r));
    if(kind==='block')setClientBlocks(prev=>prev.map(r=>r.code===id?{...r,checked:false,notApplicable:false}:r));
    if(kind==='consultation')setHasClientBlockChecked(false);
  };

  const [hasClientBlockChecked, setHasClientBlockChecked] = useSessionDraftState<boolean>(userId,draftScope,'hasClientBlockChecked',
    initial.conferenceData?.hasClientBlockChecked ?? false
  );
  const [consultationResult] = useSessionDraftState<string>(userId,draftScope,'consultationResult',
    initial.conferenceData?.consultationResult || ''
  );
  const [blockForwardedToArea] = useSessionDraftState<string>(userId,draftScope,'blockForwardedToArea',
    initial.conferenceData?.blockForwardedToArea || ''
  );
  const [blockProtocol] = useSessionDraftState<string>(userId,draftScope,'blockProtocol',
    initial.conferenceData?.blockProtocol || ''
  );
  const [blockForwardedNotes] = useSessionDraftState<string>(userId,draftScope,'blockForwardedNotes',
    initial.conferenceData?.blockForwardedNotes || ''
  );

  const [activeSubTab,setActiveSubTab]=useSessionDraftState<AdminWorkspaceView>(userId,draftScope,'accView','todos');
  const [adminPanelTarget,setAdminPanelTarget]=useState<{id:AdminPanelId;seq:number}>();
  const openFinancialSource=(tab:FinancialSourceTab,section?:AdminFinancialSection)=>{
    if(tab!=='admin'){onNavigateToSource?.(tab);return;}
    const target:AdminPanelId=section==='vistoria_cartorio'?'vistoria':section==='iptu_calculos'?'iptu':section==='custas'?'custas':section==='receitas'?'receitas':section==='restituicao'||section==='comentario'?'restituicao':'resumo';
    setActiveSubTab(target==='vistoria'?'operacional':target==='resumo'?'consolidacao':'financeiro');
    setAdminPanelTarget(old=>({id:target,seq:(old?.seq||0)+1}));
  };
  const [copiedConferenceSummary, setCopiedConferenceSummary] = useState(false);
  const [openDocsSection, setOpenDocsSection] = useSessionDraftState(userId,draftScope,'openDocsSection',true);
  const [openBlocksSection, setOpenBlocksSection] = useSessionDraftState(userId,draftScope,'openBlocksSection',true);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [savingAdmin,setSavingAdmin]=useState(false);
  const [saveAdminError,setSaveAdminError]=useState('');

  // Validação dinâmica da data da foto (Hoje - Data da Foto >= 30 dias -> VENCIDA)
  const validation = validateInspectionPhotoDate(photoDate, now);
  const validInspectionDate=Boolean(photoDate&&/^\d{4}-\d{2}-\d{2}$/.test(photoDate)&&Number.isFinite(Date.parse(photoDate))&&new Date(photoDate).toISOString().slice(0,10)===photoDate&&Date.parse(photoDate)<=now.getTime());

  // A foto é conferida manualmente no sistema de origem, sem depender de upload.
  const isDocumentConforme = (doc:AdminConferenceDocumentItem) =>
    doc.id===INSPECTION_PHOTO_DOCUMENT_ID?inspectionPhotoReviewSatisfied(task,doc):Boolean(doc.checked && !doc.notApplicable);

  const requiresClientBlocks=reviewClientBlocksApply(task.category);
  const capysStep=requiresClientBlocks?3:2;
  const commentDestination=officialCommentDestination(task.category);
  // Contadores de Conferência
  const docsCheckedCount = regularConferenceDocs.filter(d=>isDocumentConforme(d)||
    (d.id!==INSPECTION_PHOTO_DOCUMENT_ID&&(d.notApplicable||isResolvedInPendings('doc',d.id)))).length;
  const capysCheckedCount = capysConferenceDoc && (isDocumentConforme(capysConferenceDoc)||capysConferenceDoc.notApplicable||
    isResolvedInPendings('doc',capysConferenceDoc.id)) ? 1 : 0;
  const rulesCheckedCount = conferenceRules.filter(r=>(r.checked||r.notApplicable||isResolvedInPendings('rule',r.id))).length;
  const blocksCheckedCount = clientBlocks.filter(b=>isReviewBlockChecked(b)||b.notApplicable||isResolvedInPendings('block',b.code)).length;
  const totalConferenceItems = visibleConferenceDocs.length + conferenceRules.length + (requiresClientBlocks?clientBlocks.length+1:0);
  const totalCompletedItems =
    docsCheckedCount + capysCheckedCount + rulesCheckedCount + (requiresClientBlocks?blocksCheckedCount + (hasClientBlockChecked||isResolvedInPendings('consultation','client-blocks') ? 1 : 0):0);
  const isConferenceFullyCompleted = totalCompletedItems === totalConferenceItems;
  // Pendência encerrada não equivale à conferência documental formal.
  // Evita declarar "conforme" na ausência de comprovação.
  const isConferenceFullyVerified = visibleConferenceDocs.every(doc=>isDocumentConforme(doc)||
    (doc.id!==INSPECTION_PHOTO_DOCUMENT_ID&&doc.notApplicable))
    &&conferenceRules.every(rule=>rule.checked||rule.notApplicable)
    &&(!requiresClientBlocks||(clientBlocks.every(block=>block.notApplicable||(block.checked&&block.status==='liberado'))&&hasClientBlockChecked));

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
    // Data isolada não cria IPTU: somente base anual ou lançamento por
    // exercício justifica substituir o agregado legado no salvamento.
    totalPendingAmount: iptuRevenueItems.length>0||iptuBase>0?datePropCalc.totalPendingAmount:legacyIptuAmount,
  };

  const financialSummarySource:FinancialSummarySource={...task,adminCancellationData:{...initial,iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,iptuBaseValue:iptuBase,iptuAdminRate:iptuRate,iptuIncludeAdminFee:includeIptuAdminFee,iptuYearDivisor:iptuDivisor,iptuStartDate,iptuRevenueItems:allowedCostItems(iptuRevenueItems,task.category),costRevenueItems:allowedCostItems(costRevenueItems,task.category),additionalRevenues,cartorioCostsAmount:cartorioCosts,iptuCostsAmount:iptuCosts,iptuPendingAmount:iptuCalc.totalPendingAmount,legacyIptuConfirmed,inspectionCost:task.category==='Distrato Bilateral'?0:inspectionCost,wasteFeeProportionalAmount:wasteFeeProportional,refundBaseAmount,refundDeductions,refundFinalDueDate,refundInstallmentsCount,refundInstallmentAmount,refundFirstDueDate}};

  if(mode==='admin'&&financialSummarySource.distratoData)financialSummarySource.distratoData=withLinkedDistratoCosts(financialSummarySource,financialSummarySource.distratoData);
  const canonicalDistrato=canonicalDistratoAllocation(financialSummarySource);
  const maintenanceLinked=canonicalDistrato?undefined:resolveMaintenanceFinancialAllocation(financialSummarySource);
  const refundBalance=getAdministrativeRefund(financialSummarySource);
   const officialFinance=buildFinancialSummary(financialSummarySource);
   // Revisão consulta somente receitas confirmadas no processo, não rascunhos do ADM.
   const reviewRevenueSummary=mode==='review'&&task.category==='Distrato Unilateral'?buildFinancialSummary(task):null;
   const reviewRevenueRows=reviewRevenueSummary?.revenueGroups.filter(group=>group.key.startsWith('cost:')||group.key==='iptu:cost'||group.key==='iptu:iptu-cost'||group.key==='inspection'||group.key==='waste').flatMap(group=>group.items.filter(item=>Math.round(item.amount*100)!==0))??[];
   const reviewCostFormTotal=reviewRevenueRows.reduce((sum,item)=>sum+Math.round(item.amount*100),0)/100;
   const confirmedIptu=refundBalance.allocationRows.find(item=>item.number===1)?.amount||0;
  const invalidRefund=refundBalance.accountingBalance<0;

  const handleToggleBlock = (code: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.code === code ? { ...b, isActive: !b.isActive } : b))
    );
  };

  const handleToggleDoc = (id: string) => {
    if (!canEdit) return;
    clearPendingResolution('doc',id);
    setConferenceDocs(prev=>prev.map(doc=>{
      if(doc.id!==id)return doc;
      // A notificação dispensada pode ser reativada e marcada em um clique.
      if((doc.id==='doc-10'||doc.id===INSPECTION_PHOTO_DOCUMENT_ID)&&doc.notApplicable)return {...doc,notApplicable:false,checked:true};
      return doc.notApplicable?doc:{...doc,checked:!doc.checked};
    }));
  };

  const handleToggleDocNotApplicable = (id: string) => {
    if (!canEdit||id===INSPECTION_PHOTO_DOCUMENT_ID) return;
    clearPendingResolution('doc',id);
    setConferenceDocs(prev=>toggleReviewDocumentWaiver(prev,id));
  };

  const handleToggleRule = (id: string) => {
    if (!canEdit) return;
    clearPendingResolution('rule',id);
    setConferenceRules((prev) =>
      activeReviewRules(prev).map((r) => (r.id === id && !r.notApplicable ? { ...r, checked: !r.checked } : r))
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
    setConferenceRules(prev=>toggleReviewRuleWaiver(activeReviewRules(prev),id));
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
    // A foto exige confirmação individual após conferência no sistema de origem;
    // CAPYS também é conferido apenas na última etapa.
    const documentIds=new Set(regularConferenceDocs.filter(doc=>doc.id!==INSPECTION_PHOTO_DOCUMENT_ID).map(doc=>doc.id));
    const documentPendingIds=new Set(regularConferenceDocs.map(doc=>reviewPendingId('doc',doc.id)));
    setResolvedPendingIds(prev=>prev.filter(item=>!documentPendingIds.has(item)));
    setReopenedPendingIds(prev=>[...new Set([...prev,...documentPendingIds])]);
    setConferenceDocs((prev) => prev.map((d) =>
      !documentIds.has(d.id)?d:{...d,checked:!d.notApplicable&&checked}
    ));
  };

  const generateConferenceSummaryText = () => {
    const lines = [
      task.category==='Acordo Jurídico'?'=== RESUMO DE CONFERÊNCIA DE ACORDO JUDICIAL ===':task.category==='Distrato Bilateral'?'=== RESUMO DE CONFERÊNCIA DE RESCISÃO BILATERAL ===':'=== RESUMO DE CONFERÊNCIA DE CANCELAMENTO ADMINISTRATIVO ===',
      `Processo: ${task.processNumber} | Cliente: ${task.clientName || 'N/A'}`,
      `Imóvel: ${task.enterprise || 'Loteamento'} - Quadra ${task.quadra || '-'} Lote ${task.lote || '-'}`,
      `Data da Conferência: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`,
      ``,
      `1. DOCUMENTOS E CONFERÊNCIAS INDIVIDUAIS (${docsCheckedCount+rulesCheckedCount}/${regularConferenceDocs.length+conferenceRules.length} itens):`,
      ...regularConferenceDocs.flatMap(d=>[
        `  [${isDocumentConforme(d)?'OK':d.notApplicable?'N/A':isResolvedInPendings('doc',d.id)?'RESOLVIDO NA ABA PENDÊNCIAS':'PENDENTE'}] ${d.name}`,
        ...(d.id==='doc-3'&&commissionSaleNumber.trim()?[`    Número da venda referente à comissão: ${commissionSaleNumber.trim()}`]:[]),
        ...(d.id==='doc-3'&&clientIncludedInSpc?[`    Cliente incluído no SPC: ${clientIncludedInSpc==='sim'?'SIM':'NÃO'}`]:[]),
        ...reviewRulesForDocument(d.id,conferenceRules).map(r=>
          `    [${r.notApplicable?'N/A':r.checked?'OK':isResolvedInPendings('rule',r.id)?'RESOLVIDO NA ABA PENDÊNCIAS':'PENDENTE'}] ${r.title}`
        ),
      ]),
      ``,
      ...(requiresClientBlocks?[`2. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE:`,
      `  Consulta realizada: ${hasClientBlockChecked ? 'SIM' : 'NÃO'}`,
      ...clientBlocks.map(
        (b) =>
          `  - ${b.label}: ${b.notApplicable?'DISPENSADO':b.status === 'bloqueado' ? 'BLOQUEADO' : b.status === 'liberado' ? 'LIBERADO/SEM BLOQUEIO' : b.checked?'CONFERIDO — RESULTADO CADASTRAL NÃO INFORMADO':'NÃO VERIFICADO'}`
      ),
      `  Resultado da Consulta: ${consultationResult}`,
      blockForwardedToArea ? `  Bloqueio Encaminhado para: ${blockForwardedToArea} (Protocolo: ${blockProtocol || 'S/N'})` : `  Sem encaminhamento de bloqueio pendente`,
      blockForwardedNotes ? `  Observações: ${blockForwardedNotes}` : '']:[]),
      ``,
      `${capysStep}. ${commentDestination} — ETAPA FINAL (${capysCheckedCount}/1 Conforme):`,
      capysConferenceDoc ? `  [${isDocumentConforme(capysConferenceDoc)?'OK':capysConferenceDoc.notApplicable?'N/A':isResolvedInPendings('doc',capysConferenceDoc.id)?'RESOLVIDO NA ABA PENDÊNCIAS':'PENDENTE'}] ${capysConferenceDoc.name}` : `  [PENDENTE] Comentário do ${commentDestination}`,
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
    if(mode==='admin'&&task.category==='Distrato Bilateral'&&!terminationReason.trim()){setSaveAdminError('Informe o motivo do cancelamento relatado pelo cliente.');return;}
    setSavingAdmin(true);setSaveAdminError('');setSavedSuccess(false);
    try{

    const conferenceData: AdminConferenceData = {
      commissionSaleNumber:commissionSaleNumber.trim(),
      clientIncludedInSpc,
      resolvedPendingIds,
      reopenedPendingIds,
      documents: mergeAdminReviewDocuments(conferenceDocs,task).map(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID?{...doc,name:INSPECTION_PHOTO_REVIEW_DOCUMENT.name}:doc),
      rules: [...conferenceRules,...allConferenceRules.filter(rule=>!conferenceRules.some(active=>active.id===rule.id)&&(task.category==='Acordo Jurídico'||task.category==='Distrato Bilateral'||(!isAraguaina&&rule.id===ARAGUAINA_NOTICE_RULE_ID)))],
      // Preserve apenas dados de bloqueios já registrados; não invente consulta para acordo judicial.
      clientBlocks:requiresClientBlocks?allClientBlocks:task.adminCancellationData?.conferenceData?.clientBlocks??[],
      hasClientBlockChecked:requiresClientBlocks?hasClientBlockChecked:task.adminCancellationData?.conferenceData?.hasClientBlockChecked??false,
      consultationResult:requiresClientBlocks?consultationResult:task.adminCancellationData?.conferenceData?.consultationResult??'',
      blockForwardedToArea:requiresClientBlocks?blockForwardedToArea:task.adminCancellationData?.conferenceData?.blockForwardedToArea,
      blockProtocol:requiresClientBlocks?blockProtocol:task.adminCancellationData?.conferenceData?.blockProtocol,
      blockForwardedNotes:requiresClientBlocks?blockForwardedNotes:task.adminCancellationData?.conferenceData?.blockForwardedNotes,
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
      const confirmed=await onUpdateAdminCancellation({...(task.adminCancellationData || initial),conferenceData:normalizeReviewReopenMarkers(task,conferenceData)},undefined,true,generateConferenceSummaryText());
      if(!confirmed){setSaveAdminError('O Firestore não confirmou a revisão. As alterações foram preservadas neste formulário. Confira permissões e sincronização.');return;}
      // Limpar somente após a confirmação: não reidratar checklist antigo em
      // nova aba ou etapa; se falhar, manter intacto o rascunho do operador.
      clearSessionDraftScope(userId,draftScope);
      setSavedSuccess(true);
      return;
    }

    const data: AdministrativeCancellationData = {
      ...initial,
      inspectionCost: task.category !== 'Distrato Bilateral' ? inspectionCost : 0,
      inspectionPhotoDate: isJudicial?initial.inspectionPhotoDate:task.category !== 'Distrato Bilateral' ? photoDate : '',
      inspectionStatus: isJudicial?initial.inspectionStatus:inspectionDeadlineApplies(task,stages)?validation.status:(task.adminCancellationData?.inspectionStatus||validation.status),
      daysSincePhoto: isJudicial?initial.daysSincePhoto:task.category==='Distrato Bilateral'?0:inspectionDeadlineApplies(task,stages)?validation.daysSincePhoto:(task.adminCancellationData?.daysSincePhoto||0),
      inspectionNotes: task.category !== 'Distrato Bilateral' ? inspectionNotes : '',
      hasConstruction,
      // O formulário ADM salva dados administrativos, nunca um checklist
      // da Revisão retido em sessão (possivelmente de outra etapa).
      conferenceData:task.adminCancellationData?.conferenceData,
      sistemaSBlocks: allBlocks,
      cartorioCostsAmount: cartorioCosts,
      iptuCostsAmount: iptuCosts,
      iptuBaseValue: iptuBase,
      iptuAdminRate: iptuRate, iptuIncludeAdminFee:includeIptuAdminFee, iptuYearDivisor:iptuDivisor,
      iptuProportionalMonths: datePropCalc.proportionalMonths,
      iptuPendingAmount: iptuCalc.totalPendingAmount,
      ...(!isJudicial?{provisionedRefundAmount:canonicalDistrato?.provisioned??(maintenanceLinked?maintenanceLinked.refundCents/100:importedProvisionedValue(refundBalance.finalAmount,refundBalance.importedFinancials))}:{}),
       wasteFeeAnnualAmount: wasteFeeAnnual,
       wasteFeeProportionalAmount: wasteFeeProportional,
      hasInspectionPhoto: task.category !== 'Distrato Bilateral' && hasInspectionPhoto,
      hasImprovements,
      defaultingSinceDate:isJudicial?initial.defaultingSinceDate:defaultingSinceDate,
      iptuYearsDescription,
      wasteFeeYearsDescription,
      iptuAndWasteTotalAmount: iptuAndWasteTotal,
      provisionedAmount,
      retainedAmount,
      additionalRevenues, iptuStartDate, iptuRevenueItems: allowedCostItems(iptuRevenueItems,task.category), costRevenueItems: allowedCostItems(costRevenueItems,task.category),
      ...(!isJudicial?{refundBaseAmount:canonicalDistrato?.base??refundBaseAmount,refundDeductions,refundFinalDueDate,refundInstallmentsCount,refundInstallmentAmount,refundFirstDueDate}:{}),
      ...(isJudicial?{hasIptuPayment,iptuPaymentAmount}:{hasIptuPayment:confirmedIptu>0,iptuPaymentAmount:confirmedIptu}),
      terminationReason,
      iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,
    };
    const checkedData=withoutStaleMaintenanceAllocation(task,data);
    // Não perpetuar espelho de parcelas se as rubricas-base foram editadas no ADM.
    // A fonte real dos lançamentos é preservada para revisão sem sobrescrever CSV.
    const scheduled=canonicalDistrato?alignPaymentsWithDistrato(paymentAllocations,canonicalDistrato):paymentAllocations;
    const confirmed=await onUpdateAdminCancellation(checkedData, {
      ...terminationReasonPatch(task,terminationReason),processCalculationDate:calculationDate,sublote,
      ...(judicialAgreementFacts?{agreementData:{...judicialAgreementFacts,terminationReason:terminationReason.trim()}}:{}),
      ...(!isJudicial?{paymentAllocations:scheduled,...legacyProvisionedPayment(scheduled)}:{}),
    });
    if(!confirmed){setSaveAdminError('O Firestore não confirmou os dados administrativos. As alterações continuam neste formulário. Confira o aviso de sincronização.');return;}
    clearSessionDraftScope(userId,draftScope);
    clearSessionDraftScope(userId,paymentDraftScope);
    setSavedSuccess(true);
  }catch(error){
    setSaveAdminError('Falha ao salvar os dados administrativos: '+(error instanceof Error?error.message:String(error)));
  }finally{setSavingAdmin(false);}
  };

  const saveButton=canEdit && onUpdateAdminCancellation ? (
            <button
              type="button"
              onClick={()=>void handleSave()}
              disabled={savingAdmin}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow transition"
            >
              <Save className="w-4 h-4" />
              {savingAdmin?'Confirmando no Firestore…':mode==='review'?'Salvar Revisão':'Salvar'}
            </button>
  ):null;

  return (
    <div className={`space-y-6 ${mode==='review'?'ft-review-audit':''}`}>
      {/* Banner Principal */}
      <div className={`bg-gradient-to-r from-slate-900 to-amber-950 text-white rounded-xl p-4 shadow-sm border border-slate-800 ${mode==='admin'?'ft-acc-save-header':''}`}>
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
              {mode==='admin'&&<span className="text-xs">{stages.find(s=>s.id===task.currentStageId)?.name||'Etapa não identificada'}</span>}
            </div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              {mode==='review'?<ListChecks className="w-5 h-5 text-amber-400"/>:<Camera className="w-5 h-5 text-amber-400" />}
              {mode==='review'?'Roteiro de Conferência Obrigatória do Processo':'Central Integrada de Cancelamento Administrativo'}
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              {mode==='review'?(requiresClientBlocks?'Conferência dos documentos, regras e bloqueios. O salvamento desta aba não altera lançamentos financeiros.':`Conferência dos documentos, regras e ${commentDestination}. O salvamento desta aba não altera lançamentos financeiros.`):'Área operacional, financeira e de consolidação — um único salvamento.'}
            </p>
            {mode==='admin'&&<p className="text-xs text-slate-200 mt-2 break-words">{task.clientName} · QD {task.quadra} LT {task.lote} · {task.enterprise}</p>}
          </div>

          {mode==='admin'&&saveToolbarTarget&&saveButton?createPortal(saveButton,saveToolbarTarget):saveButton}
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
      <div hidden={mode==='admin'} className="scroll-mt-20 bg-white rounded-xl border border-slate-200 p-2 shadow-xs flex flex-wrap items-center justify-between gap-2">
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
                    {task.category==='Acordo Jurídico'?'Acordo Judicial • Auditoria Prévia':'Cancelamento Administrativo • Auditoria Prévia'}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ListChecks className="w-5 h-5 text-amber-600" />
                  Roteiro de Conferência Obrigatória do Processo
                </h3>
                <p className="text-xs text-slate-600 mt-0.5 max-w-3xl">
                  {requiresClientBlocks?<>Conferência em três etapas: <strong>1. Documentos com verificações individuais</strong>, <strong>2. Bloqueios</strong> e <strong>3. CAPYS (conferência final)</strong>. O antigo checklist do distrato foi descontinuado; a foto da vistoria deve ser conferida no sistema de origem, sem necessidade de anexo no FLOWTASK.</>:<>Conferência em duas etapas: <strong>1. Documentos com verificações individuais</strong> e <strong>2. {commentDestination} (conferência final)</strong>.</>}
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
            <div className={`grid grid-cols-1 ${requiresClientBlocks?'sm:grid-cols-3':'sm:grid-cols-2'} gap-3 pt-4`}>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">1. Documentos e itens</span>
                  <span className="font-mono font-bold text-slate-900">
                    {docsCheckedCount + rulesCheckedCount}/{regularConferenceDocs.length + conferenceRules.length}
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-600 h-2 transition-all duration-300"
                    style={{ width: `${((docsCheckedCount + rulesCheckedCount) / Math.max(1,regularConferenceDocs.length + conferenceRules.length)) * 100}%` }}
                  />
                </div>
              </div>

              {requiresClientBlocks&&<div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">2. Bloqueios</span>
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
              </div>}
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">{capysStep}. {commentDestination} (final)</span>
                  <span className="font-mono font-bold text-slate-900">{capysCheckedCount}/1</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-2 bg-emerald-600 transition-all duration-300"
                    style={{width:`${capysCheckedCount*100}%`}}/>
                </div>
              </div>
            </div>
          </div>

          {savedReviewIncomplete&&isConferenceFullyCompleted&&<p role="status" data-pending-highlight="true" className="rounded-lg border p-3 text-sm font-semibold">Conferência preenchida. Salve a Revisão para atualizar a luz de pendência.</p>}
          {/* OK 1. DOCUMENTOS QUE DEVEM COMPOR O PROCESSO */}
          <div data-pending-highlight={docsCheckedCount+rulesCheckedCount<regularConferenceDocs.length+conferenceRules.length||undefined} className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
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
                    Confira cada documento e seus itens internos. Cada caixa pode ser dispensada individualmente, sem alterar outras verificações. O {commentDestination} permanece na etapa final.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {docsCheckedCount + rulesCheckedCount} / {regularConferenceDocs.length + conferenceRules.length} itens concluídos
                </span>

                {canEdit && (
                  <div className="flex items-center gap-1.5 ml-2">
                    <button
                      type="button"
                      onClick={() => handleMarkAllDocs(true)}
                      className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded border border-emerald-200 transition cursor-pointer"
                    >
                      Marcar documentos
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkAllDocs(false)}
                      className="text-[11px] font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded border border-slate-200 transition cursor-pointer"
                    >
                      Desmarcar documentos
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
                <ReviewDocumentGrid>
                  {regularConferenceDocs.map((doc,docIndex) => {
                    const isChecked = isDocumentConforme(doc);
                    const isNotApp = doc.id!==INSPECTION_PHOTO_DOCUMENT_ID&&doc.notApplicable;
                    const isResolvedViaPendings=isResolvedInPendings('doc',doc.id);
                    const relatedRules=reviewRulesForDocument(doc.id,conferenceRules);
                    const group=task.category==='Distrato Bilateral'?bilateralDocumentGroup(doc.id):undefined;
                    return (
                      <React.Fragment key={doc.id}>
                      {group&&(docIndex===0||bilateralDocumentGroup(regularConferenceDocs[docIndex-1].id)!==group)&&<h4 className="md:col-span-2 border-b border-slate-500 pb-2 pt-2 text-sm font-bold">{group}</h4>}
                      <div
                        key={doc.id}
                        data-pending-highlight={(!isChecked&&!isNotApp&&!isResolvedViaPendings)||relatedRules.some(rule=>!rule.checked&&!rule.notApplicable&&!isResolvedInPendings('rule',rule.id))||undefined}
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
                              onClick={() => (!isNotApp || doc.id==='doc-10') && handleToggleDoc(doc.id)}
                            >
                              <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                                #{documentNumbers.get(doc.id)}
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
                          {doc.id===INSPECTION_PHOTO_DOCUMENT_ID&&(
                            <p className="mt-2 text-[11px] text-slate-200">
                              Confira a foto no sistema de origem. Não é necessário anexá-la ao FLOWTASK. A marcação registra sua conferência manual.
                            </p>
                          )}
                          {task.category==='Distrato Bilateral'&&(doc.id==='bilateral-names'||doc.id==='bilateral-pdf')&&<div className="mt-2 space-y-1 rounded border border-slate-500 p-3 text-xs"><p><strong>Nome da pasta:</strong> {task.clientName||'Nome completo do cliente'}</p><p className="font-bold">Ordem dos documentos — exemplos de nomenclatura:</p><ol className="list-decimal space-y-1 pl-5">{BILATERAL_FILE_ORDER.map(name=><li key={name}>{name}</li>)}</ol><p>Substitua os exemplos de venda e obra pelas referências reais de cada documento. Não use a venda atual para documentos de outra venda.</p><p><strong>PDF final:</strong> {task.clientName||'NOME DO CLIENTE'} – {speReferences.saleNumber} – {task.enterprise||'OBRA'}.pdf</p><p>Conferência manual: reunir os arquivos na ordem indicada, convertendo os documentos Word para PDF. Itens condicionais somente quando aplicáveis.</p></div>}
                          {task.category==='Distrato Unilateral'&&doc.id===ADMIN_COST_FORM_DOCUMENT_ID&&reviewRevenueSummary&&(
                            <section aria-label="Descritivo das receitas e custas" className="mt-2 rounded-lg border border-slate-600 bg-slate-900 p-3 text-xs text-slate-100">
                              <h5 className="font-bold">Descritivo das custas registradas</h5>
                              {reviewRevenueRows.length>0?<div className="mt-2 space-y-2">
                                {reviewRevenueRows.map((item,index)=><div key={index} className="flex items-start justify-between gap-2 border-b border-slate-600 pb-1.5">
                                  <div className="min-w-0 break-words"><strong>{item.label}</strong>{item.period&&<span className="block text-[11px]">{item.period}</span>}<span className="block text-[10px]">{item.deduct?'Abate a restituição':'Somente registro'}</span></div>
                                  <span className="shrink-0 font-semibold tabular-nums">{formatBRL(item.amount)}</span>
                                </div>)}
                                <div className="flex justify-between gap-2 font-bold"><span>Total das custas (sem IPTU em aberto)</span><span className="shrink-0 tabular-nums">{formatBRL(reviewCostFormTotal)}</span></div>
                              </div>:<p className="mt-2">Nenhuma receita ou custa discriminada nos lançamentos salvos. Confira a origem das custas na Tela de Distrato.</p>}
                              <p className="mt-2 text-[10px]">Dados salvos do processo, somente para conferência. A exibição não confirma o documento automaticamente.</p>
                            </section>
                          )}
                          {doc.applicableCondition && (
                            <p className="mt-1.5 text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 font-medium">
                              Condição: {doc.applicableCondition}
                            </p>
                          )}
                          {/* Os controles independentes preservam o ID original de
                              cada documento e regra, inclusive pendências antigas. */}
                          <fieldset className="mt-3 min-w-0 space-y-2 rounded-lg border border-slate-600 bg-slate-900 p-3">
                            <legend className="px-1 text-[11px] font-bold text-slate-100">
                              Itens a conferir neste documento
                            </legend>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                                <input
                                  type="checkbox"
                                  aria-label={`Confirmar conferência do documento ${doc.name}`}
                                  checked={isChecked}
                                  disabled={!canEdit || (isNotApp && doc.id!=='doc-10')}
                                  onChange={()=>handleToggleDoc(doc.id)}
                                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-500 disabled:opacity-40"
                                />
                                <span className={`ft-review-state-text text-xs font-semibold leading-snug ${
                                  isNotApp?'ft-review-state-text--waived':isChecked
                                    ?'ft-review-state-text--complete':'ft-review-state-text--pending'
                                }`}>
                                  {doc.id===INSPECTION_PHOTO_DOCUMENT_ID
                                    ?'Confirme após localizar e conferir a foto da vistoria no sistema de origem'
                                    :'Documento recebido, identificado e conferido'}
                                </span>
                              </label>
                              {canEdit&&doc.id!==INSPECTION_PHOTO_DOCUMENT_ID&&(
                                <button type="button" aria-pressed={Boolean(isNotApp)}
                                  aria-label={`${isNotApp?'Reativar':'Dispensar'} somente o documento ${doc.name}`}
                                  onClick={()=>handleToggleDocNotApplicable(doc.id)}
                                  className="shrink-0 rounded-md border border-slate-400 px-2 py-1 text-[10px] font-bold text-slate-100 hover:bg-slate-700">
                                  {isNotApp?'Reativar documento':'Dispensar documento'}
                                </button>
                              )}
                            </div>
                            {doc.id==='doc-3'&&<div className="rounded-lg border border-slate-600 p-3 space-y-1">
                              <label htmlFor={`commission-sale-number-${task.id}`} className="block text-xs font-bold text-slate-100">Número da venda referente à comissão</label>
                              <input id={`commission-sale-number-${task.id}`} type="text" data-collab-field="adminCancellationData.conferenceData.commissionSaleNumber" value={commissionSaleNumber} onChange={e=>setCommissionSaleNumber(e.target.value)} disabled={!canEdit||Boolean(isNotApp)} maxLength={120} placeholder="Informe o número constante no extrato da comissão" className="w-full max-w-md rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-60"/>
                              <p className="text-[11px] text-slate-200">Informe a venda identificada no extrato da comissão. Pode ser diferente da venda atual em casos de cessão de direitos. O preenchimento não confirma automaticamente a conferência.</p>
                            </div>}
                            {doc.id==='doc-4'&&<section aria-label="Dados cadastrados para conferência do extrato da SPE" className="rounded-lg border border-slate-600 bg-slate-800 p-3 space-y-2 text-slate-100">
                              <h4 className="text-xs font-bold">Dados salvos no processo</h4>
                              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <div><dt className="text-[11px] text-slate-200">Número da venda</dt><dd className="break-words text-sm font-bold">{speReferences.saleNumber}</dd></div>
                                <div><dt className="text-[11px] text-slate-200">Data de início da inadimplência</dt><dd className="break-words text-sm font-bold">{speReferences.defaultingSinceDate}</dd></div>
                              </dl>
                              <p className="text-[10px] text-slate-200">Referência somente leitura para comparação com o extrato da SPE.</p>
                            </section>}
                            {relatedRules.map(rule=>{
                              const resolvedRule=isResolvedInPendings('rule',rule.id);
                              const assignmentAlert=reviewAssignmentOfRightsAlert(rule.id,task.distratoData?.assignmentOfRightsAmount);
                              return (
                                <div key={rule.id} className="border-t border-slate-600/70 pt-2">
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                                      <input
                                        type="checkbox"
                                        aria-label={`Conferir ${rule.id} no documento ${doc.name}`}
                                        checked={Boolean(rule.checked)}
                                        disabled={!canEdit || Boolean(rule.notApplicable)}
                                        onChange={()=>handleToggleRule(rule.id)}
                                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-emerald-500 disabled:opacity-40"
                                      />
                                      <span className="min-w-0 flex-1">
                                        <span className={`ft-review-state-text text-xs font-semibold leading-relaxed ${
                                          rule.notApplicable?'ft-review-state-text--waived':
                                          rule.checked?'ft-review-state-text--complete':'ft-review-state-text--pending'
                                        }`}>{rule.title}</span>
                                        <span className="mt-1 block text-[10px] font-medium text-slate-200">
                                          {rule.notApplicable?'Dispensado individualmente':
                                            rule.checked?'Conferido':
                                            resolvedRule?'Resolvido em Pendências':'Pendente de conferência'}
                                        </span>
                                      </span>
                                    </label>
                                    {canEdit&&(
                                      <button type="button" aria-pressed={Boolean(rule.notApplicable)}
                                        aria-label={`${rule.notApplicable?'Reativar':'Dispensar'} somente ${rule.title}`}
                                        onClick={()=>handleToggleRuleNotApplicable(rule.id)}
                                        className="shrink-0 rounded-md border border-slate-400 px-2 py-1 text-[10px] font-bold text-slate-100 hover:bg-slate-700">
                                        {rule.notApplicable?'Reativar item':'Dispensar item'}
                                      </button>
                                    )}
                                  </div>
                                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-200">
                                    {rule.description}
                                  </p>
                                  {rule.id==='conf-9'&&<fieldset className="mt-2 rounded-md border border-slate-600 bg-slate-800 p-3 text-slate-100" disabled={!canEdit||Boolean(rule.notApplicable)}>
                                    <legend className="px-1 text-xs font-bold text-slate-100">Cliente incluído no SPC?</legend>
                                    <div className="flex flex-wrap items-center gap-3">
                                      {(['sim','nao'] as const).map(value=><label key={value} className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-500 px-3 py-2 text-xs font-bold text-slate-100"><input type="radio" name={`spc-status-${task.id}`} value={value} checked={clientIncludedInSpc===value} onChange={()=>setClientIncludedInSpc(value)} className="accent-indigo-500"/>{value==='sim'?'Sim':'Não'}</label>)}
                                      {!clientIncludedInSpc&&<span className="text-[11px] text-slate-200">Não informado</span>}
                                    </div>
                                    <p className="mt-2 text-[11px] text-slate-200">O resultado será registrado nos dados do processo ao salvar a revisão. A conferência continua independente desta resposta.</p>
                                  </fieldset>}
                                  {assignmentAlert&&(
                                    <div role="note" className="mt-2 flex items-start gap-2 rounded-md border border-amber-500 bg-amber-950/70 p-2 text-xs leading-relaxed text-amber-100">
                                      <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"/>
                                      <div><strong className="block">Atenção — Cessão de direito ({formatBRL(task.distratoData?.assignmentOfRightsAmount??0)})</strong>{assignmentAlert}</div>
                                    </div>
                                  )}
                                  {rule.isPriority&&(
                                    <p className="mt-1 text-[10px] font-bold text-amber-200">
                                      Prioridade: comece pela conferência da tela do distrato.
                                    </p>
                                  )}
                                  {rule.isAraguainaSpecific&&isAraguaina&&(
                                    <p className="mt-1 text-[10px] font-bold text-amber-200">
                                      Regra Araguaína: conferir notificação administrativa e extrajudicial.
                                    </p>
                                  )}
                                  {rule.id==='conf-3'&&(
                                    <p className="mt-1 text-[10px] font-bold text-slate-200">
                                      Vistoria: {inspectionDeadlineApplies(task,stages)
                                        ?validation.isExpired?`Vencida há ${validation.daysSincePhoto} dias — exige nova foto.`
                                          :`Válida: ${validation.daysSincePhoto} dias decorridos, restam ${validation.daysRemaining} dias.`
                                        :'Prazo não exigido na etapa atual'}
                                    </p>
                                  )}
                                  {rule.id==='conf-5'&&(
                                    <p className="mt-1 text-[10px] font-bold text-amber-200">
                                      Administrativa: ≥ 1 parcela em aberto · Extrajudicial: ≥ 2 em atraso
                                    </p>
                                  )}
                                  {(rule.id===EXTRAJUDICIAL_PROPERTY_RULE.id||rule.id===IPTU_PROPERTY_RULE.id)&&(
                                    <p className="mt-2 rounded-md border border-slate-600 bg-slate-800 p-2 text-[11px] font-medium text-slate-100">
                                      Dados cadastrados para comparação: Obra: {task.enterprise?.trim()||'Não informada'} · Quadra: {task.quadra?.trim()||'Não informada'} · Lote: {task.lote?.trim()||'Não informado'}{rule.id===IPTU_PROPERTY_RULE.id&&<> · Loteamento: {task.loteamento?.trim()||'Não informado'}</>}
                                    </p>
                                  )}
                                  {rule.id==='conf-6'&&(
                                    <p className="mt-1 text-[10px] font-bold text-sky-200">
                                      IPTU confirmado no cálculo: {formatBRL(confirmedIptu)}
                                    </p>
                                  )}
                                  {rule.id==='conf-8'&&(
                                    <p className="mt-1 text-[10px] font-bold text-slate-200">
                                      Discriminar: Principal · Juros contratuais · Correção monetária · Acréscimo · Desconto
                                    </p>
                                  )}
                                  {resolvedRule&&canEdit&&!rule.notApplicable&&(
                                    <button type="button" onClick={()=>reopenFromReview('rule',rule.id)}
                                      className="mt-1 text-[10px] font-semibold text-sky-200 underline">
                                      Reabrir pendência desta conferência
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                            {relatedRules.length===0&&(
                              <p className="text-[10px] text-slate-300">
                                Sem regra complementar vinculada. Utilize a caixa acima para confirmar este documento.
                              </p>
                            )}
                            {isNotApp&&<p className="text-[10px] text-slate-300">
                              Documento dispensado: os itens internos continuam independentes. Confira ou dispense cada item separadamente.
                            </p>}
                          </fieldset>
                        </div>
                      </div>
                      </React.Fragment>
                    );
                  })}
                </ReviewDocumentGrid>
              </div>
            )}
          </div>

          {/* OK 2. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE */}
          {requiresClientBlocks&&<div data-pending-highlight={(blocksCheckedCount<clientBlocks.length||(!hasClientBlockChecked&&!isResolvedInPendings('consultation','client-blocks')))||undefined} className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50 to-purple-50/30 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-md text-xs font-black bg-purple-700 text-white shadow-2xs">
                  OK 2
                </span>
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-purple-600" />
                    2. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Consulta cadastral e operacional dos códigos 11, 05, 06 e 12 com registro e encaminhamento obrigatório.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${blocksCheckedCount===clientBlocks.length?'bg-emerald-100 text-emerald-800 border-emerald-300':'bg-purple-100 text-purple-800 border-purple-200'}`}>
                  {blocksCheckedCount} / {clientBlocks.length} Códigos sem pendência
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
                          hasClientBlockChecked?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}
                      >
                        Consultar se há bloqueio cadastral ou operacional para o cliente *
                      </label>
                      <p className="text-xs mt-0.5">
                        <span className={`ft-review-state-text ${hasClientBlockChecked?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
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
                    {storedClientBlocks.some(block=>!clientBlockApplies(task,block.code))&&<p className="text-xs text-slate-500">Códigos fora do catálogo da obra preservados no histórico: {storedClientBlocks.filter(block=>!clientBlockApplies(task,block.code)).map(block=>block.code).join(', ')}</p>}
                    {clientBlocks.map((block) => {
                      const isResolvedViaPendings=isResolvedInPendings('block',block.code);
                      const isBloqueado = block.status === 'bloqueado';
                      const isLiberado = block.status === 'liberado';
                      const blockReviewed = Boolean(block.checked&&!block.notApplicable);

                      return (
                        <div
                          key={block.code}
                          data-pending-highlight={(!isReviewBlockChecked(block)&&!block.notApplicable&&!isResolvedViaPendings)||undefined}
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
                            {blockReviewed&&<span className="rounded-full border border-emerald-300 bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">{isBloqueado?'Conferido · regularização pendente':'Verificado'}</span>}
                          </div>

                          <p className="text-xs mb-2.5">
                            <span className={`ft-review-state-text ${block.notApplicable?'ft-review-state-text--waived':
                              blockReviewed?'ft-review-state-text--complete':'ft-review-state-text--pending'}`}>
                              {block.description}
                            </span>
                          </p>
                          {blockReviewed&&isBloqueado&&<p className="mb-2 text-[10px] font-semibold text-purple-800">Conferido — bloqueio ativo: exige regularização. Verificar não significa liberar.</p>}
                          {blockReviewed&&!isBloqueado&&!isLiberado&&<p className="mb-2 text-[10px] font-semibold text-amber-700">Conferido — encerra a pendência de verificação ao salvar. Resultado cadastral não informado; não equivale à liberação.</p>}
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


              </div>
            )}
          </div>}
          {/* CAPYS é a última etapa, após os requisitos aplicáveis. */}
          <section aria-label={`Etapa final ${commentDestination}`} data-pending-highlight={!capysCheckedCount||undefined} className="space-y-3 rounded-xl border border-indigo-300 bg-slate-900/90 p-4 sm:p-5">
            <h4 className={`ft-review-state-text text-sm font-extrabold ${
              capysConferenceDoc?.notApplicable?'ft-review-state-text--waived':
              capysConferenceDoc&&isDocumentConforme(capysConferenceDoc)?'ft-review-state-text--complete':
              'ft-review-state-text--pending'
            }`}>{capysStep}. {commentDestination} — Comentário Oficial e Conferência Final</h4>
            <p className="text-xs text-slate-200">Revise o comentário oficial do processo antes de concluir esta última verificação.</p>
            <ProcessStandardCommentCard purpose="capys" task={task} onInsertCommentIntoTask={onInsertCommentIntoTask}
              currentUser={commentEditorUser} onSaveCustomComment={onSaveCustomComment}/>
            {capysConferenceDoc && (
              <div className="flex flex-wrap items-start gap-3 rounded-lg border border-indigo-300/70 bg-slate-800 p-3 text-white">
                <input type="checkbox" aria-label={`Confirmar comentário do ${commentDestination}`}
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
                      className="text-xs font-semibold text-sky-200 underline">Reabrir pendência {commentDestination}</button>}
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

      {mode==='admin'&&<div id={'admin-financial-sections-'+task.id}><AdminCancellationWorkspace
       userId={userId} isAdmin={commentEditorUser?.role==='Administrador'} view={activeSubTab} onView={setActiveSubTab} target={adminPanelTarget}
       indicators={<>
        <div className="rounded-xl border border-sky-500/40 p-3"><div className="text-xs">IPTU previsto</div><button type="button" className="text-lg font-bold text-sky-600" onClick={()=>openFinancialSource('admin','iptu_calculos')}>{formatBRL(confirmedIptu)}</button></div>
        <div className="rounded-xl border border-amber-500/40 p-3"><div className="text-xs">Custas previstas</div><button type="button" className="text-lg font-bold text-amber-600" onClick={()=>openFinancialSource('admin','custas')}>{formatBRL(officialFinance.allocationRows.find(r=>r.number===2)?.amount||0)}</button></div>
        <div className="rounded-xl border border-emerald-500/40 p-3"><div className="text-xs">{isJudicial?'Saldo administrativo estimado':'Provisionado'}</div><button type="button" className="text-lg font-bold text-emerald-600" onClick={()=>openFinancialSource('admin','restituicao')}>{formatBRL(officialFinance.provisioned)}</button></div>
        {!isJudicial&&task.category!=='Distrato Bilateral'&&<div className="rounded-xl border border-violet-500/40 p-3"><div className="text-xs">Validade da vistoria</div><button type="button" className="text-sm font-bold" onClick={()=>openFinancialSource('admin','vistoria_cartorio')}>{!inspectionDeadlineApplies(task,stages)?'Não exigida nesta etapa':!validInspectionDate?'Data não informada':validation.isExpired?'Vencida':validation.daysRemaining+' dias restantes'}</button>{inspectionDeadlineApplies(task,stages)&&validInspectionDate&&<div className="mt-2 h-1.5 rounded bg-slate-500/30"><div className={'h-1.5 rounded '+(validation.isExpired?'bg-rose-500':'bg-emerald-500')} style={{width:Math.max(0,Math.min(100,validation.daysSincePhoto/30*100))+'%'}}/></div>}</div>}
       </>}
       sidebar={<><h3 className="text-sm font-bold">{isJudicial?'Demonstrativo administrativo (complementar)':'Resumo financeiro'}</h3>
         <dl className="mt-2 space-y-2 text-xs">
          <div className="flex justify-between gap-2"><dt>Base do distrato</dt><dd className="font-semibold">{formatBRL(officialFinance.base)}</dd></div>
          <div className="flex justify-between gap-2"><dt>IPTU previsto</dt><dd>{formatBRL(confirmedIptu)}</dd></div>
          <div className="flex justify-between gap-2"><dt>Custas previstas</dt><dd>{formatBRL(officialFinance.allocationRows.find(r=>r.number===2)?.amount||0)}</dd></div>
          <div className="flex justify-between gap-2"><dt>Total registrado (receitas e custas)</dt><dd>{formatBRL(officialFinance.recordedTotal)}</dd></div>
          <div className="flex justify-between gap-2 border-t border-slate-500/40 pt-2 font-bold"><dt>{isJudicial?'Saldo administrativo estimado':'Provisionado'}</dt><dd>{formatBRL(officialFinance.provisioned)}</dd></div>
         </dl>
         {(task.paymentEntries||[]).filter(entry=>isProvisionedPayment(entry)&&entry.status!=='cancelado').map(entry=><p className="mt-2 border-t border-slate-500/30 pt-2 text-xs" key={entry.id}>Parcela {entry.parcel} · {operationalPaymentStatus(entry,now,task.category)} · {formatBRL(entry.amountCents/100)}</p>)}
         <button className="mt-3 text-xs underline" type="button" onClick={()=>openFinancialSource('admin','todos')}>Abrir demonstrativo completo</button>
       </>}
       comment={          <ProcessStandardCommentCard
            task={{
              ...task,
              ...(judicialAgreementFacts?{agreementData:judicialAgreementFacts}:{}),
              terminationReason,
              sublote,
              adminCancellationData: {
                ...initial,
                ...task.adminCancellationData,
                inspectionCost: task.category !== 'Distrato Bilateral' ? inspectionCost : 0,
                inspectionPhotoDate: isJudicial?initial.inspectionPhotoDate:task.category !== 'Distrato Bilateral' ? photoDate : '',
                inspectionStatus: isJudicial?initial.inspectionStatus:inspectionDeadlineApplies(task,stages)?validation.status:(task.adminCancellationData?.inspectionStatus||validation.status),
                daysSincePhoto: isJudicial?initial.daysSincePhoto:task.category==='Distrato Bilateral'?0:inspectionDeadlineApplies(task,stages)?validation.daysSincePhoto:(task.adminCancellationData?.daysSincePhoto||0),
                inspectionNotes: task.category !== 'Distrato Bilateral' ? inspectionNotes : '',
                hasConstruction,
                conferenceData: {
                  commissionSaleNumber:task.adminCancellationData?.conferenceData?.commissionSaleNumber||'',
                  resolvedPendingIds,
                  reopenedPendingIds,
                  documents: conferenceDocs.map(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID?{...doc,name:INSPECTION_PHOTO_REVIEW_DOCUMENT.name}:doc),
                  rules: [...conferenceRules,...(!isAraguaina?allConferenceRules.filter(rule=>rule.id===ARAGUAINA_NOTICE_RULE_ID):[])],
                  clientBlocks:allClientBlocks,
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
                sistemaSBlocks: allBlocks,
                cartorioCostsAmount: cartorioCosts,
                iptuCostsAmount: iptuCosts,
                iptuBaseValue: iptuBase,
                iptuAdminRate: iptuRate, iptuIncludeAdminFee:includeIptuAdminFee, iptuYearDivisor:iptuDivisor,
                iptuProportionalMonths: datePropCalc.proportionalMonths,
                iptuPendingAmount: iptuCalc.totalPendingAmount,
       legacyIptuConfirmed,
      provisionedRefundAmount: canonicalDistrato?.provisioned??importedProvisionedValue(refundBalance.finalAmount,refundBalance.importedFinancials),
       wasteFeeAnnualAmount: wasteFeeAnnual,
       wasteFeeProportionalAmount: wasteFeeProportional,
                hasInspectionPhoto: task.category !== 'Distrato Bilateral' && hasInspectionPhoto,
                hasImprovements,
                defaultingSinceDate:isJudicial?initial.defaultingSinceDate:defaultingSinceDate,
                iptuYearsDescription,
                wasteFeeYearsDescription,
                iptuAndWasteTotalAmount: iptuAndWasteTotal,
                provisionedAmount,
                retainedAmount,
                additionalRevenues, iptuStartDate, iptuRevenueItems: allowedCostItems(iptuRevenueItems,task.category), costRevenueItems: allowedCostItems(costRevenueItems,task.category),
      refundBaseAmount:canonicalDistrato?.base??refundBaseAmount,
                refundDeductions,
                refundFinalDueDate,
                refundInstallmentsCount,
                refundInstallmentAmount,
                refundFirstDueDate,
                ...(isJudicial?{hasIptuPayment,iptuPaymentAmount}:{hasIptuPayment:confirmedIptu>0,iptuPaymentAmount:confirmedIptu}),
                terminationReason,
                iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,
              },
            }}
            onInsertCommentIntoTask={onInsertCommentIntoTask}
            currentUser={commentEditorUser} onSaveCustomComment={onSaveCustomComment}
          />}
       panels={[{id:'dados',title:'Dados do cancelamento',pending:pendingAdminPanel==='dados',group:'operacional',summary:(<span>{terminationReason||'Motivo não informado'}{!isJudicial&&' · '+(defaultingSinceDate||'Inadimplência não informada')}</span>),content:(<><div className="ft-acc-form-grid grid grid-cols-1 gap-3">              {!isJudicial&&<div>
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
              </div>}              <div>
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
              </div>              <div className="ft-acc-field-full">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Motivo do Cancelamento Relatado pelo Cliente *
                </label>
                <TerminationReasonSelect value={terminationReason} required={task.category==='Distrato Bilateral'} disabled={!canEdit} onChange={setTerminationReason} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-medium"/>
              </div></div></>)},
{id:'vistoria',title:'Vistoria e benfeitorias',pending:pendingAdminPanel==='vistoria',group:'operacional',summary:(<span>{isJudicial?'Custas e benfeitorias':task.category==='Distrato Bilateral'?'Benfeitorias':inspectionDeadlineApplies(task,stages)?(!validInspectionDate?'Data ausente ou inválida':validation.message):'Sem contagem de prazo'}</span>),content:(<>{task.category!=='Distrato Bilateral'&&<>          {/* ALERTA CRÍTICO: VALIDAÇÃO DA DATA DE VISTORIA */}
          {!isJudicial&&(inspectionDeadlineApplies(task,stages)?(!validInspectionDate ? (<span role="status" className="text-xs font-semibold text-amber-600">Data da vistoria ausente ou inválida — conferir</span>) : validation.isExpired ? (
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
          )):(<span className="text-xs text-slate-600">Sem contagem de prazo — processo concluído</span>))}
<div className="ft-acc-inspection-card bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-3">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Camera className="w-4 h-4 text-amber-600" />
              {isJudicial?'Custas de vistoria do imóvel':'Cálculo de Vistoria do Imóvel & Data da Foto'}
            </h4>

            <div className="ft-acc-inspection-grid grid gap-3">
              {!isJudicial&&<div>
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
              </div>}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custo da Vistoria (R$) *
                </label>
                <CurrencyInput
                  type="number"
                  step="0.01"
                  min="0"
                  value={inspectionDisplayed}
                  disabled={!canEdit||inspectionSplit}
                  onChange={(e) => changeInspectionTotal(Math.max(0,parseFloat(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:outline-hidden"
                />
                <span className="text-[10px] text-slate-400">Taxa de deslocamento e perícia{inspectionSplit?' · Valores discriminados: edite cada lançamento em Custas.':''}</span>
              </div>

              <div className="ft-acc-construction flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50/70">
                <Building className="w-5 h-5 shrink-0 text-slate-500" />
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
                  className="w-full text-xs font-semibold px-2 py-1 rounded border border-slate-300 bg-white"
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
</>}<div className="ft-acc-form-grid grid grid-cols-1 gap-3">{task.category !== 'Distrato Bilateral' && (              <div>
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
              </div></div></>)},
{id:'bloqueios',title:'Bloqueios do Sistema S',group:'operacional',summary:(<span>Consultar os bloqueios cadastrados</span>),content:(<><div className="ft-acc-blocks-card bg-white rounded-xl border border-slate-200 p-3 shadow-xs space-y-3">
            <div className="ft-acc-blocks-heading flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="whitespace-nowrap px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 uppercase tracking-wider">
                    Sistema S
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-purple-600" />
                    Conferência Obrigatória de Bloqueios no Sistema S
                  </h4>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verifique e registre os bloqueios aplicáveis à obra ({blocks.length} códigos).
                </p>
              </div>

              <div className="ft-acc-blocks-actions flex flex-wrap items-center gap-2">
                {blocks.filter((b) => b.isActive).length === blocks.length ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    {blocks.length}/{blocks.length} Bloqueios Ativos (Conforme)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                    {blocks.filter((b) => b.isActive).length}/{blocks.length} Bloqueios Ativos (Pendente)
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

            <div className="ft-acc-blocks-grid grid gap-2">
              {storedBlocks.some(block=>!clientBlockApplies(task,block.code))&&<p className="text-xs text-slate-500">Códigos fora do catálogo da obra preservados no histórico: {storedBlocks.filter(block=>!clientBlockApplies(task,block.code)).map(block=>block.code).join(', ')}</p>}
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
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                      <div className="flex min-w-0 items-start gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-purple-600 text-white font-mono text-[11px] font-black">
                          {block.code}
                        </span>
                        <span className="text-xs font-bold text-slate-900 break-words">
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
                        {block.isActive ? 'BLOQUEADO NO S' : isB1BlockProcess(task)?'NÃO REGISTRADO':'NÃO BLOQUEADO'}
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
          </div></>)},
{id:'iptu',title:'Custas de IPTU & IPTU em Aberto Proporcional',group:'financeiro',summary:(<strong>{formatBRL(confirmedIptu)} — IPTU previsto</strong>),content:(<>          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-emerald-600" />
                IPTU e receitas municipais
              </h4>
              <span className="text-xs text-slate-500">
                Cálculo sob taxa administrativa e período proporcional
              </span>
            </div>

            <div className="ft-acc-form-grid ft-acc-form-grid--four grid gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custas de IPTU (R$)
                </label>
                <QuickSumInput><input
                  aria-label="Custas de IPTU (R$)"
                  type="number"
                  step="0.01"
                  min="0"
                  value={iptuCostsDisplayed}
                  disabled={!canEdit||iptuCostSplit}
                  onChange={(e) => changeIptuCostTotal(Math.max(0,parseFloat(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                /></QuickSumInput>
                <span className="text-[10px] text-slate-400">Taxas de emissão/certidão — valor integral, sem taxa administrativa{iptuCostSplit?' · Valores discriminados: edite cada lançamento em Custas.':''}</span>
                <p className="mt-2 text-xs font-bold">Total de custas de IPTU (base + lançamentos): {formatBRL((Math.round(iptuCosts*100)+Math.round(datePropCalc.iptuCostsAmount*100))/100)}</p>
              </div>

            </div>
{!iptuRevenueItems.length&&iptuBase<=0&&legacyIptuAmount>0&&<div role="alert" className="space-y-2 rounded-lg border-2 border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
  <strong>IPTU legado sem lançamento por exercício: {formatBRL(legacyIptuAmount)}</strong>
  <p>Este valor está guardado em <code>iptuPendingAmount</code>{task.csvImport?' e pode ter vindo do CSV importado':''}. Não há base anual nem lançamento por exercício que confirme sua composição; a data de cálculo isolada não comprova o débito. O registro original será preservado, mas não será abatido da restituição como IPTU até que seja conferido.</p>
  <label className="flex items-start gap-2 text-xs font-bold">
   <input type="checkbox" checked={legacyIptuConfirmed} disabled={!canEdit} onChange={e=>setLegacyIptuConfirmed(e.target.checked)} className="mt-0.5"/>
   Confirmo que este valor corresponde a um débito de IPTU existente e deve ser considerado no cálculo, mesmo sem discriminação anual.
  </label>
  {canEdit&&<button type="button" onClick={()=>{setLegacyIptuAmount(0);setLegacyIptuConfirmed(false);}} className="cursor-pointer rounded-lg border border-rose-300 bg-white px-3 py-2 text-xs font-bold text-rose-950">
    Desconsiderar o valor legado e zerar ao salvar
  </button>}
  <p className="text-xs font-semibold">Para recalcular por exercício, informe as receitas na tabela. Após conferir, salve o processo.</p>
 </div>}
            {isJudicial&&<div className="space-y-3 rounded-xl border border-slate-300 bg-slate-100 p-4" aria-label="Consulta sobre IPTU">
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
            </div>}
            {(!isJudicial||iptuSheetChoice==='yes')&&<IptuPeriodFields simplifyLaunches originalPeriodAmount={iptuOriginalPeriodAmount} originalPeriodAsOf={iptuOriginalPeriodAsOf} onOriginalPeriod={(amount,asOf)=>{setIptuOriginalPeriodAmount(amount);setIptuOriginalPeriodAsOf(asOf);}} saleDate={saleDate} onSaleDate={setSaleDate} divisor={iptuDivisor} onDivisor={setIptuDivisor} category={task.category} startDate={iptuStartDate} items={iptuRevenueItems} onStartDate={setIptuStartDate} onItems={setIptuRevenueItems} date={calculationDate} annualBase={iptuBase} rate={configuredAdminRate} includeAdminFee={includeIptuAdminFee} onIncludeAdminFee={setIncludeIptuAdminFee} onDate={setCalculationDate} onBase={setIptuBase} onRate={()=>{}} disabled={!canEdit} />}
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
                    <CurrencyInput type="number" min="0" step="0.01" value={wasteFeeAnnual}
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

          </div><div className="ft-acc-form-grid grid grid-cols-1 gap-3">              <div>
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
              </div>              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Referência histórica IPTU/Lixo (R$) — não altera os cálculos
                </label>
                <CurrencyInput
                  type="number"
                  step="0.01"
                  min="0"
                  value={iptuAndWasteTotal}
                  onChange={(e) => setIptuAndWasteTotal(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                />
                <p className="mt-1 text-[11px] text-amber-900">Referência histórica somente: não gera cobrança. Informe os encargos na tabela por exercício ou no cadastro de custas para que entrem no cálculo.</p>
              </div>              {isJudicial&&<><div>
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
                  <CurrencyInput
                    type="number"
                    step="0.01"
                    min="0"
                    value={iptuPaymentAmount}
                    onChange={(e) => setIptuPaymentAmount(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
              )}</>}</div></>)},
{id:'custas',title:'Custas administrativas, cartorárias e de IPTU',group:'financeiro',summary:(<strong>{formatBRL(officialFinance.allocationRows.find(r=>r.number===2)?.amount||0)} — custas previstas</strong>),content:(<>          {(initial.cartorioCostsAmount>0||cartorioCosts>0)&&<div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Custas de cartório — valor avulso anterior (R$)
              <CurrencyInput type="number" min="0" step="0.01" value={cartorioCosts} disabled={!canEdit}
                onChange={e=>setCartorioCosts(Math.max(0,Number(e.target.value)||0))}
                className="mt-1 block w-full max-w-xs rounded-lg border border-slate-300 px-3 py-2 text-sm"/>
            </label>
            <p className="text-xs text-slate-500">Valor já registrado na base financeira. Não lance a mesma custa novamente na lista abaixo.</p>
          </div>}
          <AdditionalRevenueFields saleDate={saleDate} title="Custas administrativas, cartorárias e de IPTU" costsOnly category={task.category} base={cartorioCosts} items={costRevenueItems} onChange={setCostRevenueItems} linkedCosts={[
 ...(task.category!=='Distrato Bilateral'&&inspectionCost>0?[{id:'inspection-base',label:'Taxa de vistoria',amount:inspectionCost,onChange:setInspectionCost}]:[]),
 ...(iptuCosts>0?[{id:'iptu-base-cost',label:'Custas de IPTU',amount:iptuCosts,onChange:setIptuCosts}]:[])
 ]} disabled={!canEdit} iptuItems={iptuRevenueItems} onIptuItemsChange={setIptuRevenueItems} onOpenIptu={()=>openFinancialSource('admin','iptu_calculos')} onAddIptuType={type=>{
 const id=crypto.randomUUID(),baseId=crypto.randomUUID();
 setIptuRevenueItems(current=>{
  // Uma lista de receitas passa a ser a fonte do cálculo. Preservar a base anual existente.
  const prior=!current.length&&iptuBase>0?[{id:baseId,costTypeId:'iptu',description:'IPTU',calculationMode:'annual_proportional' as const,useCalculationDate:true,period:String(datePropCalc.year),year:datePropCalc.year,amount:iptuBase}]:current;
  return [...prior,{id,costTypeId:type.id,description:type.label,
   calculationMode:type.id==='iptu-cost'?'integral':type.calculationMode,useCalculationDate:false,period:'',amount:0}];
 });
}} /></>)},
{id:'receitas',title:'Outras receitas',group:'financeiro',summary:(<span>Receitas registradas · {formatBRL(officialFinance.recordedTotal)}</span>),content:(<>              <div className="sm:col-span-2 lg:col-span-3">
        <AdditionalRevenueFields saleDate={saleDate} items={additionalRevenues} onChange={setAdditionalRevenues} disabled={!canEdit} /><p className="rounded bg-blue-50 p-3 text-sm font-bold">Total geral das receitas e custas registradas no resumo: {formatBRL(officialFinance.recordedTotal)}</p></div></>)},
{id:'restituicao',title:'Restituição e parcelamento',group:'financeiro',summary:(<strong>{formatBRL(officialFinance.provisioned)}</strong>),content:(<>{isJudicial?<div className="space-y-2 rounded-lg border p-3 text-sm"><p className="font-semibold">Valores e parcelamento do Acordo Judicial</p><p>Valor líquido do requerente: <strong>{typeof task.agreementData?.netAmountToReceive==='number'?formatBRL(task.agreementData.netAmountToReceive):'Não informado'}</strong></p><p>Honorários: <strong>{typeof task.agreementData?.lawyerFeesAmount==='number'?formatBRL(task.agreementData.lawyerFeesAmount):'Não informado'}</strong></p><p>As parcelas e os vencimentos do acordo são editados na aba Acordo Judicial. Os cálculos administrativos são complementares.</p><button type="button" className="rounded border px-3 py-2 text-xs font-bold" onClick={()=>openFinancialSource('acordo')}>Abrir Acordo Judicial</button></div>:<>              <section className="sm:col-span-2 lg:col-span-3 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                <h4 className="text-sm font-bold text-slate-800">Parcelas a descontar da restituição<NewBadge feature="refund-deductions-v1" label="Parcelas a descontar" /></h4>
                <label className="block text-xs font-semibold">Valor a restituir antes das parcelas (R$)
                  <CurrencyInput aria-label="Valor a restituir antes das parcelas" type="number" min="0" step="0.01" value={canonicalDistrato?.base??refundBaseAmount} disabled={!canEdit} readOnly={Boolean(canonicalDistrato)} title={canonicalDistrato?'Base após retenção calculada na Tela de Distrato. Altere o Distrato para atualizar.':undefined} onChange={e => setRefundBaseAmount(Math.max(0, Number(e.target.value) || 0))} className="mt-1 block w-full rounded border p-2" />
                </label>
                <p className="text-xs text-slate-600">Quando a Tela de Distrato fecha em centavos, a base e os valores da 1ª parcela (IPTU), 2ª (custas) e 3ª (cliente) são calculados exclusivamente naquela origem, sem descontos duplicados. Se não houver fechamento válido, aplicam-se as regras administrativas e a conferência manual. Parcela e vencimento são opcionais.</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead><tr><th className="p-2 text-left">Parcela</th><th className="p-2 text-left">Dt. de vencimento</th><th className="p-2 text-left">Valor (R$)</th><th className="p-2">Ações</th></tr></thead>
                    <tbody>{refundDeductions.map((item, index) => <tr key={item.id}>
                      <td className="p-1"><input aria-label={`Parcela ${index + 1}`} value={item.installment} disabled={!canEdit} onChange={e => updateRefundDeduction(item.id, { installment: e.target.value })} className="w-full rounded border p-2" /><label className="mt-1 flex items-center gap-1 text-[10px]"><input type="checkbox" disabled={!canEdit} checked={Boolean(item.includedInCharges)} onChange={e=>updateRefundDeduction(item.id,{includedInCharges:e.target.checked})}/>Já incluída no IPTU/custas</label></td>
                      <td className="p-1"><input aria-label={`Vencimento da parcela ${index + 1}`} type="date" value={item.dueDate} disabled={!canEdit} onChange={e => updateRefundDeduction(item.id, { dueDate: e.target.value })} className="w-full rounded border p-2" /></td>
                      <td className="p-1"><CurrencyInput aria-label={`Valor da parcela ${index + 1}`} type="number" min="0" step="0.01" value={item.amount} disabled={!canEdit} onChange={e => updateRefundDeduction(item.id, { amount: Math.max(0, Number(e.target.value) || 0) })} className="w-full rounded border p-2" /></td>
                      <td className="p-1"><button type="button" disabled={!canEdit} onClick={() => setRefundDeductions(items => items.filter(row => row.id !== item.id))} className="text-rose-700">Remover</button></td>
                    </tr>)}</tbody>
                    <tfoot><tr className="font-bold text-emerald-900"><td className="p-2">Provisionado</td><td className="p-1"><input aria-label="Vencimento do saldo final" type="date" value={refundFinalDueDate} disabled={!canEdit} onChange={e => setRefundFinalDueDate(e.target.value)} className="w-full rounded border p-2" /></td><td className="p-2" colSpan={2}>{formatBRL(refundBalance.finalAmount)}</td></tr></tfoot>
                  </table>
                </div>
                <button type="button" disabled={!canEdit} onClick={() => setRefundDeductions(items => [...items, { id: crypto.randomUUID(), installment: String(items.length + 1), dueDate: '', amount: 0 }])} className="rounded bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Adicionar parcela</button>
                <p className="text-xs">Total das parcelas a descontar: <strong>{formatBRL(refundBalance.deductionsTotal)}</strong></p>
                <p className="text-sm font-bold text-emerald-900">Provisionado — valor a devolver ao cliente: {formatBRL(refundBalance.finalAmount)}<NewBadge feature="refund-balance-v1" label="Saldo final de restituição" /></p>
                {invalidRefund && <p role="alert" className="text-xs font-bold text-rose-700">Os abatimentos superam a base disponível. O provisionado será R$ 0,00; a diferença contábil fica disponível somente para conferência.</p>}
              </section><div className="ft-acc-form-grid grid grid-cols-1 gap-3">              <div>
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
                <CurrencyInput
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
              </div></div></>}</>)},
{id:'resumo',title:'Demonstrativo financeiro detalhado',group:'consolidacao',summary:(<strong>{formatBRL(officialFinance.provisioned)} — provisionado</strong>),content:(<>      {maintenanceLinked&&<div role="status" className="rounded-xl border border-indigo-300 bg-indigo-50 p-4 text-xs text-indigo-950">
        <strong>Parcelas sincronizadas com a Manutenção</strong>
        <p className="mt-1">1ª parcela — IPTU previsto: {formatBRL(maintenanceLinked.iptuCents/100)} · 2ª parcela — custas previstas: {formatBRL(maintenanceLinked.costsCents/100)} · saldo final ao titular: {formatBRL(maintenanceLinked.refundCents/100)}.</p>
        <p className="mt-1">Total conferido: {formatBRL(maintenanceLinked.totalCents/100)}. Estes valores correspondem ao planejamento salvo, sem criar lançamentos de IPTU por exercício nem alterar recibos de custas ou o CSV original.</p>
        {Math.round(officialFinance.recordedTotal*100)!==maintenanceLinked.costsCents+maintenanceLinked.iptuCents&&<p role="alert" className="mt-2 font-semibold text-amber-900">Conferência necessária: os lançamentos de receitas/custas do processo totalizam {formatBRL(officialFinance.recordedTotal)} e podem não corresponder às parcelas planejadas. Confira as rubricas antes do pagamento.</p>}
      </div>}
      {!canonicalDistrato&&task.adminCancellationData?.maintenanceFinancialAllocation&&!maintenanceLinked&&<p role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-xs font-semibold text-amber-950">As parcelas da Manutenção foram alteradas ou as fontes financeiras mudaram. A sincronização do Cancelamento ADM precisa de nova conferência antes de utilizar esses valores.</p>}
      <RefundAllocation source={financialSummarySource}/>
    <FinancialSummary source={financialSummarySource}
      paymentAllocations={paymentAllocations}
      readOnlyPaymentKeys={(['iptu','costs','provisioned'] as const).filter(key=>isSplitPaymentAllocation(task,key)||(task.paymentEntries||[]).some(row=>row.status==='pago'&&(key==='provisioned'?row.sourceId?.startsWith('refund:'):row.sourceId===key)))}
      onPaymentAllocationsChange={canEdit&&!isJudicial?setPaymentAllocations:undefined}
      onNavigateToSource={openFinancialSource}/></>)}]}
      /></div>}
    </div>
  );
};


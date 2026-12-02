import {BilateralRetentionFields} from './BilateralRetentionFields';
import {CurrencyInput} from './CurrencyInput';
import {matchesLegacyIllustrativeDistrato,hasLegacyIllustrativeDraft,legacyDistratoDraftKey} from '../utils/legacyIllustrativeDistrato';
import {WindowGlobe} from './holograms/WindowGlobe';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import {changeProcessIdentity} from '../services/processIdentity';
import type {AccountProfile} from '../services/accessPolicy';
import {SearchableSelect} from './SearchableSelect';
import {standardTaskName} from '../utils/processIdentity';
import {importedProvisionedValue} from '../utils/importedFinancials';
import {preserveImportedIptu} from '../utils/administrativeCsv';
import {normalizeSaleDate} from '../utils/revenueResponsibility';
import {RetentionPercentageInput,formatRetentionPercentage} from './RetentionPercentageInput';
import {AdditionalRetentionFields} from './AdditionalRetentionFields';
import {totalRetentionPercent,retentionEquivalentPercent,validateFixedRetention,primaryForEquivalentRetention,validateMixedRetention,distratoRetentionBase,contractualRetentionAmount,validateBilateralRetention} from '../utils/retentionBreakdown';
import type {RetentionEntry} from '../utils/retentionBreakdown';
import {CompanyWorkFields} from './CompanyWorkFields';
import {companyWorkMetadata,lookupWorkCode} from '../services/companyWorks';
import {companyCorrectionConflictsWithSale} from '../utils/companyWorkCorrection';
import {invalidNewCompanyWorkLink} from '../utils/companyWorkAudit';
import { CpfCnpjInput } from './CpfCnpjInput';
import { loadClientBlockCatalog } from '../services/clientBlocks';
import {CollaborativeProcessScope} from './CollaborativeProcessScope';
import {FinancialSummary} from './FinancialSummary';
import {legacyProvisionedPayment,resolvePaymentAllocations} from '../utils/paymentAllocations';
import type {PaymentAllocations} from '../utils/paymentAllocations';
import {buildFinancialSummary,FinancialSummarySource} from '../utils/financialSummary';
import {ConfiguredDataLists,ConfiguredProcessFields} from './ConfiguredProcessFields';
import {CATEGORIES,catalogListId,snapshotFieldLabels,allowedCostItems,isConfiguredLoteamento,resolveLoteamentoOption,loteamentoKey} from '../services/formCatalog';
import { IptuPeriodFields, AdditionalRevenueFields } from './AdministrativeChargeFields';
import {AdministrativeInstallmentFields} from './AdministrativeInstallmentFields';
import {QuickSumInput} from './QuickSumInput';
import type {AdministrativeInstallment} from '../utils/administrativeInstallmentValidation';
import { optionalIptuPeriod, additionalRevenueTotal } from '../utils/administrativeCharges';
import type { AdditionalRevenue, AnnualRevenue } from '../types';
import { NewBadge } from './NewBadge';
import React, { useState } from 'react';
import { useSessionDraftState, clearSessionDraftScope, readSessionDraft } from '../hooks/useSessionDraftState';
import {
  X,
  Save,
  Building,
  User,
  Calendar,
  CreditCard,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Calculator,
  Gavel,
  Camera,
  AlertOctagon,
  Briefcase,
  Percent,
} from 'lucide-react';
import {
  ProcessTask,
  Stage,
  User as UserType,
  PaymentMethod,
  ProcessCategory,
  DistratoScreenData,
  SettlementAgreementData,
  AdministrativeCancellationData,
} from '../types';
import {resolveProcessPriority} from '../utils/processPriority';
import { SLA_MS } from '../utils/sla';
import {addWorkingMs,calculateWorkingMsBetween} from '../utils/slaWorkSchedule';
import {
  calculateDistratoTotals,
  calculateInstallmentsSchedule,
  validateInspectionPhotoDate,
  formatBRL,
} from '../utils/processCalculations';

interface EditProcessModalProps {
  task: ProcessTask;
  stages: Stage[];
  users: UserType[];
  currentUser: UserType;
  onClose: () => void;
  onSaveTask: (updatedTask: ProcessTask, expectedCorrectionName?: string) => boolean|Promise<boolean>;
  onReloadFromShared?:()=>void;
  onDeleteTask?: (taskId: string) => void;
}

function safeIsoSlice(val?: string): string {
  if (!val) return '';
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 16);
  } catch {
    return '';
  }
}

export const EditProcessModal: React.FC<EditProcessModalProps> = ({
  task,
  stages,
  users,
  currentUser,
  onClose,
  onSaveTask,
  onReloadFromShared,
  onDeleteTask,
}) => {
  const draftScope=`edit-process:${task.id}`;
  const [paymentAllocations, setPaymentAllocations] = useSessionDraftState<PaymentAllocations>(currentUser.id,draftScope,'paymentAllocations',()=>resolvePaymentAllocations(task));
  const [processNumber,setProcessNumber]=useSessionDraftState(currentUser.id,draftScope,'editableProcessNumber',task.processNumber);
  const [taskName,setTaskName]=useSessionDraftState(currentUser.id,draftScope,'editableTaskName',task.taskName);
  const [renameWithCompany,setRenameWithCompany]=useSessionDraftState(currentUser.id,draftScope,'renameWithCompany',false);
  const [identityBusy,setIdentityBusy]=React.useState(false);
  const identityBaseline=React.useRef({name:task.taskName,number:task.processNumber});
  const [category, setCategory] = useSessionDraftState<ProcessCategory>(currentUser.id,draftScope,'category',
    task.category || 'Distrato Bilateral'
  );
  const [customValues,setCustomValues]=useSessionDraftState<Record<string,string>>(currentUser.id,draftScope,'customValues',task.customFields || {});
  const [selectedClientBlocks, setSelectedClientBlocks] = useSessionDraftState<string[]>(currentUser.id,draftScope,'selectedClientBlocks',task.clientBlocks || []);
  const availableClientBlocks = [...new Set([...loadClientBlockCatalog(), ...selectedClientBlocks])];
  const [clientId, setClientId] = useSessionDraftState(currentUser.id,draftScope,'clientId',task.clientId || '');
  const [clientName, setClientName] = useSessionDraftState(currentUser.id,draftScope,'clientName',task.clientName);
  const [clientDoc, setClientDoc] = useSessionDraftState(currentUser.id,draftScope,'clientDoc',task.clientDoc);
  const [enterprise, setEnterprise] = useSessionDraftState(currentUser.id,draftScope,'enterprise',task.enterprise);
  const [loteamento, setLoteamento] = useSessionDraftState(currentUser.id,draftScope,'loteamento',task.loteamento || task.enterprise);
  const [quadra, setQuadra] = useSessionDraftState(currentUser.id,draftScope,'quadra',task.quadra);
  const [lote, setLote] = useSessionDraftState(currentUser.id,draftScope,'lote',task.lote);
  const [companySpe, setCompanySpe] = useSessionDraftState(currentUser.id,draftScope,'companySpe',task.companySpe);

  const [currentAssignee, setCurrentAssignee] = useSessionDraftState(currentUser.id,draftScope,'currentAssignee',task.currentAssignee);
  const [department, setDepartment] = useSessionDraftState(currentUser.id,draftScope,'department',task.department);
  const [currentStageId, setCurrentStageId] = useSessionDraftState(currentUser.id,draftScope,'currentStageId',task.currentStageId);
  const [openedAt, setOpenedAt] = useSessionDraftState(currentUser.id,draftScope,'openedAt',safeIsoSlice(task.openedAt));
  const [expectedEndAt, setExpectedEndAt] = useSessionDraftState(currentUser.id,draftScope,'expectedEndAt',safeIsoSlice(task.expectedEndAt));
  const [description, setDescription] = useSessionDraftState(currentUser.id,draftScope,'description',task.description || '');
  const [notes, setNotes] = useSessionDraftState(currentUser.id,draftScope,'notes',task.notes || '');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // ==========================================
  // ESTADOS DA TELA DE DISTRATO
  // ==========================================
  const initDistrato = task.distratoData || {
    paidPrincipalAmount: 0,
    contractInterestAmount: 0,
    monetaryCorrectionAmount: 0,
    additionAmount: 0,
    discountAmount: 0,
    assignmentOfRightsAmount: 0,
    totalPaidAmount: 0,
    retentionPercentage: 0,
    calculatedRetentionAmount: 0,
    totalToReceive: 0,
    distratoNotes: '',
  };

  // Um rascunho antigo pode conter o preenchimento automático já removido.
  // Isolar somente a combinação conhecida sem fonte salva, mantendo outros campos e o rascunho antigo até decisão do operador.
  // Ler as chaves originais primeiro: a escolha das chaves isoladas depende deste resultado.
  const [legacyDraftSuspect]=useState(()=>hasLegacyIllustrativeDraft(task.distratoData,field=>readSessionDraft(currentUser.id,draftScope,field,0)));
  const [legacyValuesReviewed,setLegacyValuesReviewed]=useState(false);
  const legacySavedSuspect=matchesLegacyIllustrativeDistrato(task.distratoData);
  const draftFinancialKey=(field:string)=>legacyDistratoDraftKey(field,legacyDraftSuspect);
  const [principal, setPrincipal] = useSessionDraftState<number>(currentUser.id,draftScope,draftFinancialKey('principal'),initDistrato.paidPrincipalAmount || 0);
  const [interest, setInterest] = useSessionDraftState<number>(currentUser.id,draftScope,draftFinancialKey('interest'),initDistrato.contractInterestAmount || 0);
  const [correction, setCorrection] = useSessionDraftState<number>(currentUser.id,draftScope,draftFinancialKey('correction'),initDistrato.monetaryCorrectionAmount || 0);
  const [addition, setAddition] = useSessionDraftState<number>(currentUser.id,draftScope,'addition',initDistrato.additionAmount || 0);
  const [discount, setDiscount] = useSessionDraftState<number>(currentUser.id,draftScope,'discount',initDistrato.discountAmount || 0);
  const [cession, setCession] = useSessionDraftState<number>(currentUser.id,draftScope,'cession',initDistrato.assignmentOfRightsAmount || 0);
  const [retentionPct, setRetentionPct] = useSessionDraftState<number>(currentUser.id,draftScope,draftFinancialKey('retentionPct'),initDistrato.retentionPercentage ?? 0);
  const [retentionEntries,setRetentionEntries] = useSessionDraftState<RetentionEntry[]>(currentUser.id,draftScope,'retentionEntries',initDistrato.retentionEntries||[]);
  const [retentionMode,setRetentionMode]=useSessionDraftState<'percentage'|'fixed'>(currentUser.id,draftScope,'retentionMode',task.distratoData?.retentionMode||'percentage');
  const [fixedRetention,setFixedRetention]=useSessionDraftState<number>(currentUser.id,draftScope,'fixedRetention',task.distratoData?.fixedRetentionAmount??0);
  const [retentionModeError,setRetentionModeError]=useState('');
  const fixedMode=retentionMode==='fixed';
  const [contractAmount,setContractAmount]=useSessionDraftState<number>(currentUser.id,draftScope,'bilateralContractAmount',task.distratoData?.bilateralRetention?.contractAmount??0);
  const [fruitionAmount,setFruitionAmount]=useSessionDraftState<number>(currentUser.id,draftScope,'bilateralFruitionAmount',task.distratoData?.bilateralRetention?.fruitionAmount??0);
  const bilateral=category==='Distrato Bilateral';
  const [bilateralBase,setBilateralBase]=useSessionDraftState<'contract'|'paid'>(currentUser.id,draftScope,'bilateralRetentionBase',task.distratoData?.bilateralRetention?.base??'contract');
  const bilateralFields=bilateral?{bilateralRetention:{contractAmount,fruitionAmount,base:bilateralBase}}:{};
  const [distratoNotes, setDistratoNotes] = useSessionDraftState<string>(currentUser.id,draftScope,'distratoNotes',initDistrato.distratoNotes || '');

  const distratoTotals = calculateDistratoTotals({
    paidPrincipalAmount: principal,
    contractInterestAmount: interest,
    monetaryCorrectionAmount: correction,
    additionAmount: addition,
    discountAmount: discount,
    assignmentOfRightsAmount: cession,
    retentionPercentage: retentionPct,
    retentionEntries,retentionMode,fixedRetentionAmount:fixedRetention,...bilateralFields,
  });
  const retentionBase=distratoRetentionBase(bilateralFields,distratoTotals.totalPaidAmount);
  const contractualAmount=contractualRetentionAmount(bilateralFields,distratoTotals.calculatedRetentionAmount);
  const equivalentPct=retentionEquivalentPercent(retentionBase,contractualAmount);
  const retentionTotalPct=fixedMode||retentionEntries.some(e=>e.mode==='fixed')?(equivalentPct??0):totalRetentionPercent(retentionPct,retentionEntries);
  const persistedRetention={retentionPercentage:fixedMode?(equivalentPct??0):retentionPct,retentionEntries,retentionMode,fixedRetentionAmount:contractualAmount,...bilateralFields};
  const switchRetentionMode=(mode:'percentage'|'fixed')=>{
    if(mode===retentionMode)return;
    if(mode==='fixed')setFixedRetention(contractualAmount);
    else {const primary=primaryForEquivalentRetention(retentionBase,fixedRetention,retentionEntries);if(primary===null||validateFixedRetention(retentionBase,fixedRetention)){setRetentionModeError('Ajuste o valor fixo ou a base para converter sem duplicar descontos.');return;}setRetentionPct(primary);}
    setRetentionModeError('');setRetentionMode(mode);
  };

  // ==========================================
  // ESTADOS DO ACORDO JURÍDICO
  // ==========================================
  const initAgreement = task.agreementData || {
    agreementAmount: 0,
    iptuWithheldAmount: 0,
    iptuPeriod: '',
    netAmountToReceive: 0,
    installmentsCount: 0,
    installmentAmount: 0,
    lastInstallmentAmount: 0,
    firstDueDate: '',
    hasLawyerFeesOutsideAgreement: false,
    lawyerFeesAmount: 0,
    lawyerInstallmentsCount: 0,
    lawyerFirstDueDate: '',
    hasConstruction: false,
    hasIptuPayment: false,
    iptuPaymentAmount: 0,
    iptuPaymentPeriod: '',
    terminationReason: '',
    hasAddendum: false,
    hasCompensation: false,
  };

  const [agreementAmount, setAgreementAmount] = useSessionDraftState<number>(currentUser.id,draftScope,'agreementAmount',initAgreement.agreementAmount || 0);
  const [iptuWithheldAmount, setIptuWithheldAmount] = useSessionDraftState<number>(currentUser.id,draftScope,'iptuWithheldAmount',
    initAgreement.iptuWithheldAmount || 0
  );
  const [iptuPeriod, setIptuPeriod] = useSessionDraftState<string>(currentUser.id,draftScope,'iptuPeriod',initAgreement.iptuPeriod || '');
  const [hasConstruction, setHasConstruction] = useSessionDraftState<boolean>(currentUser.id,draftScope,'hasConstruction',
    Boolean(initAgreement.hasConstruction)
  );
  const [hasIptuPayment, setHasIptuPayment] = useSessionDraftState<boolean>(currentUser.id,draftScope,'hasIptuPayment',
    Boolean(initAgreement.hasIptuPayment)
  );
  const [iptuPaymentAmount, setIptuPaymentAmount] = useSessionDraftState<number>(currentUser.id,draftScope,'iptuPaymentAmount',
    initAgreement.iptuPaymentAmount || 0
  );
  const [iptuPaymentPeriod, setIptuPaymentPeriod] = useSessionDraftState<string>(currentUser.id,draftScope,'iptuPaymentPeriod',
    initAgreement.iptuPaymentPeriod || ''
  );
  const [terminationReason, setTerminationReason] = useSessionDraftState<string>(currentUser.id,draftScope,'terminationReason',
    initAgreement.terminationReason || ''
  );
  const [installmentsCount, setInstallmentsCount] = useSessionDraftState<number>(currentUser.id,draftScope,'installmentsCount',
    initAgreement.installmentsCount || 0
  );
  const [firstDueDate, setFirstDueDate] = useSessionDraftState<string>(currentUser.id,draftScope,'firstDueDate',
    initAgreement.firstDueDate || ''
  );

  const [hasLawyerFees, setHasLawyerFees] = useSessionDraftState<boolean>(currentUser.id,draftScope,'hasLawyerFees',
    Boolean(initAgreement.hasLawyerFeesOutsideAgreement)
  );
  const [lawyerFeesAmount, setLawyerFeesAmount] = useSessionDraftState<number>(currentUser.id,draftScope,'lawyerFeesAmount',
    initAgreement.lawyerFeesAmount || 0
  );
  const [lawyerInstallmentsCount, setLawyerInstallmentsCount] = useSessionDraftState<number>(currentUser.id,draftScope,'lawyerInstallmentsCount',
    initAgreement.lawyerInstallmentsCount || 0
  );
  const [lawyerFirstDueDate, setLawyerFirstDueDate] = useSessionDraftState<string>(currentUser.id,draftScope,'lawyerFirstDueDate',
    initAgreement.lawyerFirstDueDate || ''
  );

  const [hasAddendum, setHasAddendum] = useSessionDraftState<boolean>(currentUser.id,draftScope,'hasAddendum',Boolean(initAgreement.hasAddendum));
  const [addendumNumber, setAddendumNumber] = useSessionDraftState<string>(currentUser.id,draftScope,'addendumNumber',initAgreement.addendumNumber || '');
  const [addendumDate, setAddendumDate] = useSessionDraftState<string>(currentUser.id,draftScope,'addendumDate',initAgreement.addendumDate || '');
  const [addendumNotes, setAddendumNotes] = useSessionDraftState<string>(currentUser.id,draftScope,'addendumNotes',initAgreement.addendumNotes || '');

  const [hasCompensation, setHasCompensation] = useSessionDraftState<boolean>(currentUser.id,draftScope,'hasCompensation',
    Boolean(initAgreement.hasCompensation)
  );
  const [compensationAmount, setCompensationAmount] = useSessionDraftState<number>(currentUser.id,draftScope,'compensationAmount',
    initAgreement.compensationAmount || 0
  );
  const [compensationNotes, setCompensationNotes] = useSessionDraftState<string>(currentUser.id,draftScope,'compensationNotes',
    initAgreement.compensationNotes || ''
  );

  const netAgreementToReceive = Math.max(0, agreementAmount - iptuWithheldAmount);
  // Sem data de vencimento informada, não inventar parcelas para hoje.
  const applicantSchedule = firstDueDate&&installmentsCount>0
   ?calculateInstallmentsSchedule(netAgreementToReceive,installmentsCount,firstDueDate,'Requerente')
   :{baseInstallmentAmount:0,lastInstallmentAmount:0,schedule:[]};
  const lawyerSchedule = hasLawyerFees&&lawyerFirstDueDate&&lawyerInstallmentsCount>0
   ?calculateInstallmentsSchedule(lawyerFeesAmount,lawyerInstallmentsCount,lawyerFirstDueDate,'Advogado')
   :{baseInstallmentAmount:0,lastInstallmentAmount:0,schedule:[]};

  // ==========================================
  // ESTADOS DO CANCELAMENTO ADMINISTRATIVO
  // ==========================================
  const initAdmin = task.adminCancellationData || {
    inspectionCost: 0,
    inspectionPhotoDate: '',
    inspectionStatus: 'vencida',
    daysSincePhoto: 0,
    inspectionNotes: '',
    hasConstruction: false,
    hadCartorioNotification: false,
    cartorioName: '',
    cartorioNotificationNumber: '',
    cartorioSentDate: '',
    cartorioReturnDate: '',
    cartorioStatus: '',
    cartorioCostsAmount: 0,
    iptuCostsAmount: 0,
    iptuBaseValue: 0,
    iptuAdminRate: 0,
    iptuProportionalMonths: 0,
    iptuPendingAmount: 0,
  };

  const [inspectionCost, setInspectionCost] = useSessionDraftState<number>(currentUser.id,draftScope,'inspectionCost',initAdmin.inspectionCost || 0);
  const [photoDate, setPhotoDate] = useSessionDraftState<string>(currentUser.id,draftScope,'photoDate',
    initAdmin.inspectionPhotoDate || ''
  );
  const [defaultingSinceDate, setDefaultingSinceDate] = useSessionDraftState<string>(currentUser.id,draftScope,'defaultingSinceDate',initAdmin.defaultingSinceDate || '');
  const [inspectionNotes, setInspectionNotes] = useSessionDraftState<string>(currentUser.id,draftScope,'inspectionNotes',initAdmin.inspectionNotes || '');
  const [hadCartorio, setHadCartorio] = useSessionDraftState<boolean>(currentUser.id,draftScope,'hadCartorio',Boolean(initAdmin.hadCartorioNotification));
  const [cartorioName, setCartorioName] = useSessionDraftState<string>(currentUser.id,draftScope,'cartorioName',initAdmin.cartorioName || '');
  const [cartorioNumber, setCartorioNumber] = useSessionDraftState<string>(currentUser.id,draftScope,'cartorioNumber',
    initAdmin.cartorioNotificationNumber || ''
  );
  const [cartorioSentDate, setCartorioSentDate] = useSessionDraftState<string>(currentUser.id,draftScope,'cartorioSentDate',initAdmin.cartorioSentDate || '');
  const [cartorioReturnDate, setCartorioReturnDate] = useSessionDraftState<string>(currentUser.id,draftScope,'cartorioReturnDate',
    initAdmin.cartorioReturnDate || ''
  );
  const [cartorioStatus, setCartorioStatus] = useSessionDraftState<string>(currentUser.id,draftScope,'cartorioStatus',
    initAdmin.cartorioStatus || ''
  );
  const [cartorioCosts] = useSessionDraftState<number>(currentUser.id,draftScope,'cartorioCosts',initAdmin.cartorioCostsAmount || 0);

  const [overdueInstallments,setOverdueInstallments]=useSessionDraftState<AdministrativeInstallment[]>(currentUser.id,draftScope,'overdueInstallments',initAdmin.overdueInstallments || []);
  const [notificationInstallments,setNotificationInstallments]=useSessionDraftState<AdministrativeInstallment[]>(currentUser.id,draftScope,'notificationInstallments',initAdmin.notificationInstallments || []);
  const [iptuCosts, setIptuCosts] = useSessionDraftState<number>(currentUser.id,draftScope,'iptuCosts',initAdmin.iptuCostsAmount || 0);
  const [iptuBase, setIptuBase] = useSessionDraftState<number>(currentUser.id,draftScope,'iptuBase',initAdmin.iptuBaseValue || 0);
  const [iptuDivisor,setIptuDivisor]=useSessionDraftState<number>(currentUser.id,draftScope,'iptuDivisor',initAdmin.iptuYearDivisor ?? 360);
  const [iptuRate, setIptuRate] = useSessionDraftState<number>(currentUser.id,draftScope,'iptuRate',initAdmin.iptuAdminRate ?? 0);
  const [iptuOriginalPeriodAmount,setIptuOriginalPeriodAmount]=useSessionDraftState<number|undefined>(currentUser.id,draftScope,'iptuOriginalPeriodAmount',initAdmin.iptuOriginalPeriodAmount);
  const [iptuOriginalPeriodAsOf,setIptuOriginalPeriodAsOf]=useSessionDraftState<string>(currentUser.id,draftScope,'iptuOriginalPeriodAsOf',initAdmin.iptuOriginalPeriodAsOf||'');
  const [saleDate,setSaleDate]=useSessionDraftState<string>(currentUser.id,draftScope,'saleDate',normalizeSaleDate(task.adminCancellationData?.saleDate || task.customFields?.['Data da venda']));
  const [calculationDate, setCalculationDate] = useSessionDraftState<string>(currentUser.id,draftScope,'calculationDate',task.processCalculationDate || initAdmin.calculationDate || safeIsoSlice(task.openedAt));
  const [iptuStartDate, setIptuStartDate] = useSessionDraftState<string>(currentUser.id,draftScope,'iptuStartDate',initAdmin.iptuStartDate || '');
  const [iptuRevenueItems, setIptuRevenueItems] = useSessionDraftState<AnnualRevenue[]>(currentUser.id,draftScope,'iptuRevenueItems',initAdmin.iptuRevenueItems || []);
  const [costRevenueItems, setCostRevenueItems] = useSessionDraftState<AdditionalRevenue[]>(currentUser.id,draftScope,'costRevenueItems',initAdmin.costRevenueItems || []);
  const [additionalRevenues, setAdditionalRevenues] = useSessionDraftState<AdditionalRevenue[]>(currentUser.id,draftScope,'additionalRevenues',initAdmin.additionalRevenues || []);

  const inspectionValidation = validateInspectionPhotoDate(photoDate);
  const iptuAdminCalc = optionalIptuPeriod(calculationDate, iptuBase, iptuRate, iptuStartDate, allowedCostItems(iptuRevenueItems,category),iptuDivisor,saleDate);
  const effectiveIptuAmount=preserveImportedIptu(task,initAdmin.iptuPendingAmount||0,iptuAdminCalc.totalPendingAmount,calculationDate,iptuRevenueItems);
  const financialSummarySource:FinancialSummarySource={category,distratoData:{paidPrincipalAmount:principal,contractInterestAmount:interest,monetaryCorrectionAmount:correction,additionAmount:addition,discountAmount:discount,assignmentOfRightsAmount:cession,...persistedRetention,...distratoTotals},agreementData:{agreementAmount,iptuWithheldAmount,netAmountToReceive:netAgreementToReceive},adminCancellationData:category==='Acordo Jurídico'?undefined:{...initAdmin,iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,iptuBaseValue:iptuBase,iptuAdminRate:iptuRate,iptuYearDivisor:iptuDivisor,iptuStartDate,iptuRevenueItems:allowedCostItems(iptuRevenueItems,category),costRevenueItems:allowedCostItems(costRevenueItems,category),additionalRevenues,cartorioCostsAmount:cartorioCosts,iptuCostsAmount:iptuCosts,iptuPendingAmount:effectiveIptuAmount}};
  const finalSummary=buildFinancialSummary(financialSummarySource);

  // Sub-abas de Edição
  const [activeTab, setActiveTab] = useSessionDraftState<
    'geral' | 'revisao' | 'distrato' | 'especifico' | 'pagamento'
  >(currentUser.id,draftScope,'activeTab','geral');
  const [error, setError] = useState('');

  // Payment section state
  const [hasPayment, setHasPayment] = useSessionDraftState<boolean>(currentUser.id,draftScope,'hasPayment',
    Boolean(task.hasPayment || task.payment)
  );
  const [paymentAmount, setPaymentAmount] = useSessionDraftState<number>(currentUser.id,draftScope,'paymentAmount',
    task.payment?.amount || 0
  );
  const [paymentBeneficiary, setPaymentBeneficiary] = useSessionDraftState(currentUser.id,draftScope,'paymentBeneficiary',
    task.payment?.beneficiary || task.clientName
  );
  const [paymentBank, setPaymentBank] = useSessionDraftState(currentUser.id,draftScope,'paymentBank',
    task.payment?.bank || '001 - Banco do Brasil S.A.'
  );
  const [paymentAgency, setPaymentAgency] = useSessionDraftState(currentUser.id,draftScope,'paymentAgency',
    task.payment?.agency || ''
  );
  const [paymentAccount, setPaymentAccount] = useSessionDraftState(currentUser.id,draftScope,'paymentAccount',
    task.payment?.account || ''
  );
  const [paymentPixKey, setPaymentPixKey] = useSessionDraftState(currentUser.id,draftScope,'paymentPixKey',
    task.payment?.pixKey || ''
  );
  const [paymentDueDate, setPaymentDueDate] = useSessionDraftState(currentUser.id,draftScope,'paymentDueDate',
    task.payment?.dueDate || ''
  );
  const [paymentType, setPaymentType] = useSessionDraftState<PaymentMethod>(currentUser.id,draftScope,'paymentType',
    task.payment?.paymentType || 'Boleto'
  );
  const [paymentBarcode, setPaymentBarcode] = useSessionDraftState(currentUser.id,draftScope,'paymentBarcode',
    task.payment?.barcode || ''
  );
  const [paymentNotes, setPaymentNotes] = useSessionDraftState(currentUser.id,draftScope,'paymentNotes',
    task.payment?.notes || ''
  );

  const handleAssigneeChange = (userName: string) => {
    setCurrentAssignee(userName);
    const selected = users.find((u) => u.name === userName);
    if (selected) {
      setDepartment(selected.department);
    }
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(identityBusy)return;
    setError('');
    if((legacySavedSuspect||legacyDraftSuspect)&&!legacyValuesReviewed){setError('Confira a composição financeira na aba Distrato e confirme os valores antes de salvar.');return;}
    const retentionIssue=validateBilateralRetention(bilateralFields)||(fixedMode?validateFixedRetention(retentionBase,fixedRetention):validateMixedRetention(retentionBase,retentionPct,retentionEntries));
    if(retentionIssue){setError(retentionIssue);return;}

    if (!taskName.trim() || !processNumber.trim()) {
      setError('Preencha o nome da tarefa e o número do processo. Os dados cadastrais são opcionais.');
      return;
    }

    // As parcelas administrativas são facultativas; inconsistências são exibidas
    // como pendências no editor, mas não impedem criar/salvar outro dado do processo.
    // A lista original é preservada para conferência posterior, sem gerar abatimentos.
    // Um processo antigo pode ter loteamento importado fora do catálogo:
    // preservá-lo não bloqueia a edição dos demais campos; alterações precisam
    // selecionar um loteamento padronizado ou previamente cadastrado.
    if(lookupWorkCode(enterprise)!==lookupWorkCode(task.enterprise)&&
      companyCorrectionConflictsWithSale(task.customFields||{},enterprise)){
      setError('A obra identificada pelo loteamento diverge da chave de venda registrada. Confira a origem da venda antes de alterar a obra.');
      return;
    }
    const companyError=invalidNewCompanyWorkLink({enterprise,companySpe,loteamento},task);
    if(companyError){setError(companyError);return;}
    if (loteamentoKey(loteamento) !== loteamentoKey(task.loteamento || '') && !isConfiguredLoteamento(loteamento)) {
      setError('Loteamento fora da lista. Escolha uma opção ou cadastre um novo nome em Configurações gerais → Cadastro e opções.');
      return;
    }

    const savedTaskName=renameWithCompany
      ?standardTaskName({clientId,clientName,quadra,lote,loteamento,customFields:{...task.customFields,...customValues}})
      :taskName.trim();
    const changedFields: string[] = [];
    if (savedTaskName !== task.taskName) changedFields.push(`Nome: "${task.taskName}" → "${savedTaskName}"`);
    if (category !== task.category) changedFields.push(`Categoria: "${task.category}" → "${category}"`);
    if (clientId !== task.clientId) changedFields.push(`ID Cliente: "${task.clientId}" → "${clientId}"`);
    if (clientName !== task.clientName) changedFields.push(`Cliente: "${task.clientName}" → "${clientName}"`);
    if (clientDoc !== task.clientDoc) changedFields.push(`CPF: "${task.clientDoc}" → "${clientDoc}"`);
    if (enterprise !== task.enterprise) changedFields.push(`Obra: "${task.enterprise}" → "${enterprise}"`);
    if (loteamento !== task.loteamento) changedFields.push(`Loteamento: "${task.loteamento}" → "${loteamento}"`);

    const nowIso = new Date().toISOString();

    let updatedTimers = task.timers;
    let updatedHistory = task.history;
    let stageStartedAt = task.currentStageStartedAt;
    let stageDeadlineAt = task.currentStageDeadlineAt;

    if (currentStageId !== task.currentStageId) {
      const oldStage = stages.find((s) => s.id === task.currentStageId);
      const newStage = stages.find((s) => s.id === currentStageId);
      const newDeadlineIso = addWorkingMs(new Date(nowIso),SLA_MS).toISOString();
      stageStartedAt = nowIso;
      stageDeadlineAt = newDeadlineIso;

      const prevStarted = new Date(task.currentStageStartedAt||task.processCalculationDate||task.openedAt);
      const elapsedMs = calculateWorkingMsBetween(prevStarted,new Date(nowIso));
      const wasOverdue = elapsedMs > SLA_MS;

      updatedTimers = task.timers.map((timer) => {
        if (timer.status === 'em_andamento') {
          return {
            ...timer,
            endedAt: nowIso,
            endedBy: currentUser.name,
            status: wasOverdue ? ('concluido_com_atraso' as const) : ('concluido_no_prazo' as const),
            elapsedMs,
            delayMs: wasOverdue ? elapsedMs - SLA_MS : undefined,
            reason: 'Alterado através da edição de informações do processo',
          };
        }
        return timer;
      });

      updatedTimers.push({
        id: `timer-${Date.now()}`,
        stageId: currentStageId,
        stageName: newStage?.name || 'Nova Etapa',
        startedAt: nowIso,
        deadlineAt: newDeadlineIso,
        status: 'em_andamento',
        elapsedMs: 0,
        previousStageName: oldStage?.name,
      });

      updatedHistory = [
        {
          id: `hist-${Date.now()}`,
          timestamp: nowIso,
          user: currentUser.name,
          previousStageName: oldStage?.name || '',
          newStageName: newStage?.name || '',
          reason: 'Etapa alterada na edição completa de dados',
          previousTimerDurationMs: elapsedMs,
          completedOnTime: !wasOverdue,
          newDeadline: newDeadlineIso,
        },
        ...task.history,
      ];
    }

    const distratoData: DistratoScreenData = {
      ...initDistrato, // Preserva campos financeiros legados não editados nesta tela.
      paidPrincipalAmount: principal,
      contractInterestAmount: interest,
      monetaryCorrectionAmount: correction,
      additionAmount: addition,
      discountAmount: discount,
      assignmentOfRightsAmount: cession,
      totalPaidAmount: distratoTotals.totalPaidAmount,
      ...persistedRetention,
      calculatedRetentionAmount: distratoTotals.calculatedRetentionAmount,
      totalToReceive: distratoTotals.totalToReceive,
      distratoNotes,
    };

    let agreementDataObj: SettlementAgreementData | undefined = undefined;
    if (category === 'Acordo Jurídico') {
      agreementDataObj = {
        agreementAmount,
        iptuWithheldAmount,
        iptuPeriod,
        netAmountToReceive: netAgreementToReceive,
        installmentsCount,
        installmentAmount: applicantSchedule.baseInstallmentAmount,
        lastInstallmentAmount: applicantSchedule.lastInstallmentAmount,
        firstDueDate,
        applicantInstallments: applicantSchedule.schedule,
        hasLawyerFeesOutsideAgreement: hasLawyerFees,
        lawyerFeesAmount: hasLawyerFees ? lawyerFeesAmount : 0,
        lawyerInstallmentsCount: hasLawyerFees ? lawyerInstallmentsCount : 0,
        lawyerInstallmentAmount: lawyerSchedule.baseInstallmentAmount,
        lawyerLastInstallmentAmount: lawyerSchedule.lastInstallmentAmount,
        lawyerFirstDueDate: hasLawyerFees ? lawyerFirstDueDate : undefined,
        lawyerInstallments: lawyerSchedule.schedule,
        hasConstruction,
        hasIptuPayment,
        iptuPaymentAmount: hasIptuPayment ? iptuPaymentAmount : 0,
        iptuPaymentPeriod: hasIptuPayment ? iptuPaymentPeriod : '',
        terminationReason,
        hasAddendum,
        addendumNumber,
        addendumDate,
        addendumNotes,
        hasCompensation,
        compensationAmount: hasCompensation ? compensationAmount : 0,
        compensationNotes,
      };
    }

    let adminCancellationDataObj: AdministrativeCancellationData | undefined = undefined;
    if (category === 'Distrato Unilateral' || category === 'Distrato Bilateral') {
      adminCancellationDataObj = {
        ...initAdmin,
        defaultingSinceDate,
        inspectionCost: category !== 'Distrato Bilateral' ? inspectionCost : 0,
        inspectionPhotoDate: category !== 'Distrato Bilateral' ? photoDate : '',
        inspectionStatus: inspectionDeadlineApplies({...task,category},stages)?inspectionValidation.status:(task.adminCancellationData?.inspectionStatus||inspectionValidation.status),
        daysSincePhoto: category==='Distrato Bilateral'?0:inspectionDeadlineApplies({...task,category},stages)?inspectionValidation.daysSincePhoto:(task.adminCancellationData?.daysSincePhoto||0),
        inspectionNotes: category !== 'Distrato Bilateral' ? inspectionNotes : '',
        hasConstruction,
        hadCartorioNotification: hadCartorio,
        cartorioName,
        cartorioNotificationNumber: cartorioNumber,
        cartorioSentDate,
        cartorioReturnDate,
        cartorioStatus,
        overdueInstallments, notificationInstallments,
        cartorioCostsAmount: cartorioCosts,
        iptuCostsAmount: iptuCosts,
        iptuBaseValue: iptuBase,
        iptuAdminRate: iptuRate, iptuYearDivisor:iptuDivisor,
        iptuProportionalMonths: iptuAdminCalc.proportionalMonths,
        iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,
        additionalRevenues, iptuStartDate, iptuRevenueItems: allowedCostItems(iptuRevenueItems,category), costRevenueItems: allowedCostItems(costRevenueItems,category),
        iptuPendingAmount: effectiveIptuAmount,
        provisionedRefundAmount: importedProvisionedValue(finalSummary.provisioned,finalSummary.importedFinancials),
      };
    }

    let updatedPayment = task.payment;
    if (hasPayment) {
      updatedPayment = {
        amount: Number(paymentAmount) || 0,
        beneficiary: paymentBeneficiary.trim(),
        bank: paymentBank.trim(),
        agency: paymentAgency.trim(),
        account: paymentAccount.trim(),
        pixKey: paymentPixKey.trim() || undefined,
        dueDate: paymentDueDate,
        paymentType,
        barcode: paymentBarcode.trim() || undefined,
        requestedAt: task.payment?.requestedAt || nowIso,
        approvedAt: task.payment?.approvedAt,
        paidAt: task.payment?.paidAt,
        receiptAttachment: task.payment?.receiptAttachment,
        responsiblePayer: task.payment?.responsiblePayer || currentAssignee,
        status: task.payment?.status || 'solicitado',
        notes: paymentNotes.trim() || undefined,
      };
    } else {
      updatedPayment = undefined;
    }

    const auditEntry = {
      id: `aud-edit-${Date.now()}`,
      taskId: task.id,
      processNumber: processNumber.trim(),
      timestamp: nowIso,
      user: currentUser.name,
      action: 'Edição Completa do Processo',
      previousValue: `Dados anteriores de ${task.processNumber}`,
      newValue: changedFields.length > 0 ? changedFields.join('; ') : 'Informações salvas',
      details: `Edição efetuada por ${currentUser.name}`,
    };

    // Preservar saldo negativo calculado, sem bloquear a edição do processo.

    const updatedTask: ProcessTask = {
      ...task,
      paymentAllocations,
      ...legacyProvisionedPayment(paymentAllocations),
      customFields: {...task.customFields,...customValues},
      clientBlocks: selectedClientBlocks,
      customFieldLabels: {...snapshotFieldLabels(),...task.customFieldLabels},
      taskName: savedTaskName,
      category,
      clientId: clientId.trim(),
      clientName: clientName.trim(),
      clientDoc: clientDoc.trim(),
      processNumber: processNumber.trim(),
      enterprise: enterprise.trim(),
      loteamento: isConfiguredLoteamento(loteamento)
        ? resolveLoteamentoOption(loteamento)
        : loteamento.trim(),
      quadra: quadra.trim(),
      lote: lote.trim(),
      companySpe: companySpe.trim(),
      currentAssignee,
      department,
      priority: task.priority, // Valor transitório recalculado ao salvar.
      openedAt: openedAt ? new Date(openedAt).toISOString() : task.openedAt,
      processCalculationDate: calculationDate || task.processCalculationDate || safeIsoSlice(task.openedAt),
      expectedEndAt: expectedEndAt ? new Date(expectedEndAt).toISOString() : task.expectedEndAt,
      description: description.trim(),
      notes: notes.trim() || undefined,
      currentStageId,
      currentStageStartedAt: stageStartedAt,
      currentStageDeadlineAt: stageDeadlineAt,
      distratoData,
      agreementData: agreementDataObj,
      adminCancellationData: adminCancellationDataObj,
      hasPayment,
      payment: updatedPayment,
      timers: updatedTimers,
      history: updatedHistory,
      auditLogs: [auditEntry, ...task.auditLogs],
    };

    if((!renameWithCompany&&taskName.trim()!==identityBaseline.current.name)||processNumber.trim().toUpperCase()!==identityBaseline.current.number){
      if(identityBusy)return;setIdentityBusy(true);
      try{const saved=await changeProcessIdentity(task.id,{taskName:renameWithCompany?identityBaseline.current.name:taskName,processNumber,expectedName:identityBaseline.current.name,expectedNumber:identityBaseline.current.number},currentUser as AccountProfile);if(!renameWithCompany)updatedTask.taskName=saved.taskName;updatedTask.processNumber=saved.processNumber;updatedTask.standardProcessNumber=saved.standardProcessNumber;identityBaseline.current={name:saved.taskName,number:saved.processNumber};}
      catch(error){setError(error instanceof Error?error.message:String(error));return;}finally{setIdentityBusy(false);}
    }
    updatedTask.priority=resolveProcessPriority(updatedTask,stages).level;
    setIdentityBusy(true);
    try{
      if(!await onSaveTask(updatedTask,renameWithCompany?identityBaseline.current.name:undefined)){
        setError('Não foi possível salvar as alterações. O rascunho foi mantido nesta aba.');
        return;
      }
    }catch(error){
      setError(error instanceof Error?error.message:String(error));
      return;
    }finally{setIdentityBusy(false);}
    clearSessionDraftScope(currentUser.id,draftScope);
    onClose();
  };

  return (
    <div className="flowtask-form-overlay fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="ft-globe-shell bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        <CollaborativeProcessScope user={currentUser} processId={task.id}>
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-white text-slate-900 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm sm:text-base font-black px-2.5 py-1 rounded-md bg-indigo-600 text-white shadow-xs">
              {task.processNumber}
            </span>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Editar Processo / Tarefa
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Categoria: <strong className="text-slate-800">{category}</strong> • ID Cliente:{' '}
                <strong className="text-slate-800">{clientId}</strong>
              </p>
            </div>
          </div>
          <WindowGlobe/>
          <div className="flex items-center gap-2">
          {onReloadFromShared&&<button type="button" onClick={()=>{
            if(window.confirm('Recarregar os dados atuais do processo? As alterações ainda não salvas neste editor serão descartadas, sem modificar os processos no Firestore.'))onReloadFromShared();
          }} className="rounded-lg border border-indigo-300 bg-white px-2 py-1.5 text-xs font-bold text-indigo-800 hover:bg-indigo-50">Recarregar cadastro atual</button>}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          </div>
        </div>

        {/* Sub-tabs Navigation */}
        <div role="tablist" aria-label="Etapas da edição do processo" className="ft-process-edit-tabs border-b border-slate-200 bg-slate-50 px-4 flex space-x-1 overflow-x-auto shrink-0">
          {[
            { id: 'geral', label: '1. Categoria & Geral', icon: Calendar },
            { id: 'revisao', label: '2. Dados Cadastrais', icon: User },
            { id: 'distrato', label: '3. Tela de Distrato', icon: Calculator },
            {
              id: 'especifico',
              label:
                category === 'Acordo Jurídico'
                  ? '4. Acordo Jurídico & Parcelas'
                  : '4. Vistoria & Cancelamento Admin',
              icon: category === 'Acordo Jurídico' ? Gavel : Camera,
            },
            { id: 'pagamento', label: '5. Dados de Pagamento', icon: CreditCard },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id as any)}
                className={`ft-navigation-tab flex items-center gap-1.5 py-2.5 px-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-indigo-600 bg-indigo-700 text-white shadow-md'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {(legacySavedSuspect||legacyDraftSuspect)&&<div role="alert" className="rounded border border-amber-500 p-3 text-sm"><strong>Conferência obrigatória da composição financeira</strong><p>{legacySavedSuspect?'Os valores salvos coincidem com um antigo preenchimento automático. Isso não prova que são fictícios; compare com o documento original.':'Um rascunho antigo coincidia com o preenchimento de demonstração. Os campos afetados iniciam sem esse exemplo; confira e informe os valores reais.'}</p><label className="flex gap-2 items-center mt-2"><input type="checkbox" checked={legacyValuesReviewed} onChange={ev=>setLegacyValuesReviewed(ev.target.checked)}/> Conferi a composição financeira com a fonte real.</label></div>}
          <ConfiguredDataLists/>
          <label className="block text-xs font-semibold text-slate-700">Departamento<input data-collab-field="department" list={catalogListId("department")} aria-label="Departamento" value={department} onChange={e=>setDepartment(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2 text-sm"/></label>
          <ConfiguredProcessFields category={category} values={customValues} onChange={setCustomValues}/>
          {Object.keys(task.customFields||{}).length>0&&<details className="rounded-xl border border-sky-300 bg-sky-50/50 p-4">
            <summary className="cursor-pointer text-sm font-bold text-sky-950">Editar campos importados / legados ({Object.keys(task.customFields||{}).length})</summary>
            <p className="mt-2 text-xs text-sky-950">Os valores abaixo são os registros originais do cadastro importado. Alterar um campo não substitui automaticamente os lançamentos canônicos de IPTU, custas, retenção ou provisionado. Para mudar valores financeiros, edite também a aba financeira correspondente e confira o resumo. Vínculos Obra/SPE e Venda exigem conferência antes de salvar.</p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {Object.keys(task.customFields||{}).map(key=><label key={key} className="min-w-0 break-words rounded-lg border border-sky-200 bg-white p-3 text-xs font-bold text-slate-900">
                {task.customFieldLabels?.[key]||key}
                <textarea aria-label={'Editar campo importado '+(task.customFieldLabels?.[key]||key)}
                  data-collab-field={'customFields.'+key} rows={2} maxLength={4000}
                  value={customValues[key]??''}
                  onChange={event=>setCustomValues(prev=>({...prev,[key]:event.target.value}))}
                  className="mt-2 w-full resize-y rounded-md border border-slate-400 bg-white p-2 text-xs font-medium text-slate-950"/>
              </label>)}
            </div>
          </details>}
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: GERAL & CATEGORIA */}
          {activeTab === 'geral' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 space-y-2 ">
                <h3 className="text-xs font-bold text-violet-800">Conferência de bloqueios no Sistema S</h3>
                <p className="text-xs text-slate-600">Marque todos os bloqueios existentes para o titular.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {availableClientBlocks.map(block => <label key={block} className="flex items-start gap-2 text-xs text-slate-800"><input type="checkbox" checked={selectedClientBlocks.includes(block)} onChange={e => setSelectedClientBlocks(prev => e.target.checked ? [...prev,block] : prev.filter(x => x !== block))}/><span>{block}</span></label>)}
                </div>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 space-y-3">
                <h3 className="text-xs font-bold text-sky-900">Verificação de inscrição no SPC — comissão em aberto</h3>
                <p className="text-xs text-slate-600">Após a conferência de bloqueios no Sistema S, informe se há comissão em aberto. Se houver, registre o resultado da consulta sobre inscrição do cliente no SPC. A pendência de comissão não comprova, por si só, uma inscrição.</p>
                <label className="block text-xs font-semibold text-slate-800">
                  Existe comissão em aberto?
                  <SearchableSelect value={customValues['Comissão em aberto'] || ''} onChange={e => setCustomValues(prev => ({...prev, 'Comissão em aberto': e.target.value, 'Inscrição no SPC — comissão em aberto': e.target.value === 'Sim' ? (prev['Inscrição no SPC — comissão em aberto'] || '') : ''}))} className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs">
                    <option value="">Não informado</option>
                    <option value="Sim">Sim</option>
                    <option value="Não">Não</option>
                  </SearchableSelect>
                </label>
                {customValues['Comissão em aberto'] === 'Sim' && (
                  <label className="block text-xs font-semibold text-slate-800">
                    O cliente possui inscrição no SPC?
                    <SearchableSelect value={customValues['Inscrição no SPC — comissão em aberto'] || ''} onChange={e => setCustomValues(prev => ({...prev, 'Inscrição no SPC — comissão em aberto': e.target.value}))} className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs">
                      <option value="">Consulta pendente</option>
                      <option value="Sim">Sim, inscrição confirmada</option>
                      <option value="Não">Não, sem inscrição identificada</option>
                    </SearchableSelect>
                  </label>
                )}
              </div>
              {/* Seletor das 3 Categorias */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Categoria do Processo (3 Tipos Obrigatórios) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {CATEGORIES.map((id) => {
                    const cat = {
                      id,
                      label: id,
                      color: id === 'Distrato Unilateral' ? 'bg-amber-500' : id === 'Distrato Bilateral' ? 'bg-emerald-600' : 'bg-blue-600',
                    };
                    return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`p-3 rounded-lg border text-xs font-bold transition flex items-center justify-between ${
                        category === cat.id
                          ? `${cat.color} text-white border-transparent shadow-xs`
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>{cat.label}</span>
                      {category === cat.id && <CheckCircle2 className="w-4 h-4" />}
                    </button>
                  );})}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nome da Tarefa *
                    <button type="button" disabled={identityBusy} onClick={async()=>{setIdentityBusy(true);try{const saved=await changeProcessIdentity(task.id,{taskName,processNumber,expectedName:identityBaseline.current.name,expectedNumber:identityBaseline.current.number,reset:true},currentUser as AccountProfile);setTaskName(saved.taskName);setProcessNumber(saved.processNumber);identityBaseline.current={name:saved.taskName,number:saved.processNumber};}catch(error){setError(error instanceof Error?error.message:String(error));}finally{setIdentityBusy(false);}}} className="ml-2 rounded border px-2 py-1 text-[10px] text-indigo-700">Redefinir padrão</button>
                  </label>
                  <input data-collab-field="taskName" list={catalogListId("taskName")}
                    type="text"
                    value={taskName}
                    onChange={e=>{setRenameWithCompany(false);setTaskName(e.target.value);}}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Identificador do Processo *
                  </label>
                  <input data-collab-field="processNumber" list={catalogListId("processNumber")}
                    type="text"
                    value={processNumber}
                    onChange={e=>setProcessNumber(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 font-mono font-bold text-indigo-700 border border-slate-300 rounded-lg"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Data de Cálculo/Processo</label>
                  <input type="date" value={calculationDate} onChange={e=>setCalculationDate(e.target.value)} className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"/>
                  <p className="mt-1 text-[10px] text-slate-500">Data de geração do processo e referência do cálculo proporcional do IPTU.</p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Etapa Atual
                  </label>
                  <SearchableSelect data-collab-field="currentStageId"
                    value={currentStageId}
                    onChange={(e) => setCurrentStageId(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  >
                    {stages.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} (#{st.order})
                      </option>
                    ))}
                  </SearchableSelect>
                </div>


                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Responsável Atual
                  </label>
                  <SearchableSelect data-collab-field="currentAssignee"
                    value={currentAssignee}
                    onChange={(e) => handleAssigneeChange(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.name}>
                        {u.name}
                      </option>
                    ))}
                  </SearchableSelect>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Descrição
                </label>
                <textarea data-collab-field="description"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}

          {/* TAB 2: DADOS DE REVISÃO OBRIGATÓRIOS */}
          {activeTab === 'revisao' && (
            <div className="space-y-4">
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 font-medium">
                Os dados cadastrais são opcionais. Preencha o que estiver disponível; campos vazios não impedem o salvamento.<NewBadge feature="optional-customer-data-v1" label="Dados cadastrais opcionais" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    ID do Cliente
                  </label>
                  <input data-collab-field="clientId" list={catalogListId("clientId")}
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nome do Titular
                  </label>
                  <input data-collab-field="clientName" list={catalogListId("clientName")}
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    CPF / CNPJ (opcional, apenas quando necessário)
                  </label>
                  <CpfCnpjInput data-collab-field="clientDoc" aria-label="CPF ou CNPJ do titular" list={catalogListId("clientDoc")}
                    value={clientDoc}
                    onValueChange={setClientDoc}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Identificador *
                  </label>
                  <input data-collab-field="processNumber" list={catalogListId("processNumber")}
                    type="text"
                    value={processNumber}
                    onChange={e=>setProcessNumber(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-indigo-700"
                    required
                  />
                </div>

                <CompanyWorkFields company={companySpe} work={enterprise} loteamento={loteamento}
                  onLoteamentoChange={setLoteamento}
                  onCompanyChange={setCompanySpe} onWorkChange={setEnterprise}
                  onCorrect={row=>{
                    setRenameWithCompany(true);
                    setTaskName(standardTaskName({clientId,clientName,quadra,lote,loteamento:row.loteamento||loteamento,customFields:customValues}));
                  }}
                  onSelect={row=>{setCompanySpe(row.company);setEnterprise(row.workCode);setCustomValues(prev=>({...prev,...companyWorkMetadata(row)}));}} />

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Quadra</label>
                    <input data-collab-field="quadra" list={catalogListId("quadra")}
                      type="text"
                      value={quadra}
                      onChange={(e) => setQuadra(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Lote</label>
                    <input data-collab-field="lote" list={catalogListId("lote")}
                      type="text"
                      value={lote}
                      onChange={(e) => setLote(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                
                </div>


              </div>
            </div>
          )}

          {/* TAB 3: TELA DE DISTRATO */}
          {activeTab === 'distrato' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Principal (R$)</label>
                  <QuickSumInput><input data-collab-field="distrato.paidPrincipalAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={principal}
                    onChange={(e) => setPrincipal(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  /></QuickSumInput>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Juros (R$)</label>
                  <QuickSumInput><input data-collab-field="distrato.contractInterestAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={interest}
                    onChange={(e) => setInterest(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  /></QuickSumInput>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Correção (R$)</label>
                  <QuickSumInput><input data-collab-field="distrato.monetaryCorrectionAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={correction}
                    onChange={(e) => setCorrection(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  /></QuickSumInput>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Acréscimo (R$)</label>
                  <QuickSumInput><input data-collab-field="distrato.additionAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={addition}
                    onChange={(e) => setAddition(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  /></QuickSumInput>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Desconto (R$)</label>
                  <QuickSumInput><input data-collab-field="distrato.discountAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  /></QuickSumInput>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Cessão (R$)</label>
                  <QuickSumInput><input data-collab-field="distrato.assignmentOfRightsAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={cession}
                    onChange={(e) => setCession(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  /></QuickSumInput>
                </div>
              </div>

              {/* Slider de Retenção */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                {bilateral&&<BilateralRetentionFields base={bilateralBase} paidAmount={distratoTotals.totalPaidAmount} onBase={value=>{setBilateralBase(value);setRetentionModeError('');}} contractAmount={contractAmount} fruitionAmount={fruitionAmount} onContract={setContractAmount} onFruition={setFruitionAmount} legacy={!task.distratoData?.bilateralRetention}/>}
          <label className="block text-xs font-bold">Modalidade de retenção<select className="block w-full rounded border p-2" value={retentionMode} onChange={e=>switchRetentionMode(e.target.value as 'percentage'|'fixed')}><option value="percentage">Percentual e descontos adicionais</option><option value="fixed">Valor fixo total (R$)</option></select></label>
                {retentionModeError&&<p role="alert" className="text-xs text-rose-600">{retentionModeError}</p>}
                {fixedMode?<div className="space-y-2"><label className="text-xs font-bold">Valor fixo total (R$)<CurrencyInput type="number" min="0" step="0.01" value={fixedRetention} onChange={e=>setFixedRetention(Math.round(Math.max(0,Number(e.target.value)||0)*100)/100)} className="block w-full rounded border p-2"/></label><p className="text-xs">Percentual equivalente: {equivalentPct===null?'Sem base':equivalentPct.toLocaleString('pt-BR',{maximumFractionDigits:6})+'%'}. Para combinar descontos, escolha Percentual e descontos adicionais.</p></div>:<><div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Desconto 1 · Retenção sobre {bilateral&&bilateralBase==='contract'?'o valor do contrato':'o valor pago'}:
                  </span>
                  <RetentionPercentageInput value={retentionPct} onChange={value=>{if(!validateMixedRetention(retentionBase,value,retentionEntries)){setRetentionPct(value);setRetentionModeError('');}else setRetentionModeError('A soma das retenções contratuais não pode ultrapassar a base da retenção.');}}/>
                </div>
                <input data-collab-field="distrato.retentionPercentage"
                  type="range"
                  min="0"
                  max="100"
                  step="0.001"
                  aria-label="Ajustar porcentagem de retenção"
                  value={retentionPct}
                  onChange={(e) => {const value=parseFloat(e.target.value)||0;if(!validateMixedRetention(retentionBase,value,retentionEntries)){setRetentionPct(value);setRetentionModeError('');}else setRetentionModeError('A soma das retenções contratuais não pode ultrapassar a base da retenção.');}}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
                <AdditionalRetentionFields primary={retentionPct} entries={retentionEntries} onEntries={setRetentionEntries} totalPaid={retentionBase} calculatedTotal={contractualAmount} contractBase={bilateral&&bilateralBase==='contract'} paidAmount={distratoTotals.totalPaidAmount}/></>}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500">Total Pago pelo Cliente:</span>
                    <div className="font-bold text-slate-900">{formatBRL(distratoTotals.totalPaidAmount)}</div>
                  </div>
                  <div>
                    <span className="text-amber-800">Valor da Retenção:</span>
                    <div className="font-bold text-amber-700">- {formatBRL(distratoTotals.calculatedRetentionAmount)}</div>
                  </div>
                  <div>
                    <span className="text-emerald-800 font-bold">Total a Devolver / Restituir:</span>
                    <div className="font-bold text-emerald-700 text-sm">{formatBRL(distratoTotals.totalToReceive)}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ESPECÍFICO (Acordo Jurídico OU Cancelamento Administrativo) */}
          {activeTab === 'especifico' && (
            <div className="space-y-4">
              {category === 'Acordo Jurídico' ? (
                /* Formulário do Acordo */
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Valor do Acordo (R$)
                      </label>
                      <QuickSumInput><input data-collab-field="agreement.agreementAmount"
                        type="number"
                        step="0.01"
                        min="0"
                        value={agreementAmount}
                        onChange={(e) => setAgreementAmount(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                      /></QuickSumInput>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Valor Retido de IPTU (R$)
                      </label>
                      <QuickSumInput><input data-collab-field="agreement.iptuWithheldAmount"
                        type="number"
                        step="0.01"
                        min="0"
                        value={iptuWithheldAmount}
                        onChange={(e) => setIptuWithheldAmount(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      /></QuickSumInput>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Período do IPTU Retido
                      </label>
                      <input data-collab-field="agreement.iptuPeriod" list={catalogListId("iptuPeriod")}
                        type="text"
                        value={iptuPeriod}
                        onChange={(e) => setIptuPeriod(e.target.value)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Qtd Parcelas Requerente
                      </label>
                      <input data-collab-field="agreement.installmentsCount"
                        type="number"
                        min="1"
                        value={installmentsCount}
                        onChange={(e) => setInstallmentsCount(parseInt(e.target.value) || 1)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        1º Vencimento Requerente
                      </label>
                      <input data-collab-field="agreement.firstDueDate"
                        type="date"
                        value={firstDueDate}
                        onChange={(e) => setFirstDueDate(e.target.value)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="bg-emerald-50 p-2.5 rounded-lg border border-emerald-200 text-xs">
                      <span className="text-emerald-800 font-bold block">Valor Líquido:</span>
                      <strong className="text-emerald-700 text-sm">{formatBRL(netAgreementToReceive)}</strong>
                      <div className="text-[10px] text-emerald-800">
                        {installmentsCount}x de {formatBRL(applicantSchedule.baseInstallmentAmount)} (Última: {formatBRL(applicantSchedule.lastInstallmentAmount)})
                      </div>
                    </div>
                  </div>

                  {/* Honorários Advogado */}
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">Honorários do Advogado</span>
                      <div className="flex items-center gap-1.5">
                        <input data-collab-field="agreement.hasLawyerFeesOutsideAgreement"
                          type="checkbox"
                          id="editLawyerCheck"
                          checked={hasLawyerFees}
                          onChange={(e) => setHasLawyerFees(e.target.checked)}
                          className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                        />
                        <label htmlFor="editLawyerCheck" className="text-xs font-semibold text-slate-700">
                          Há honorários fora do acordo
                        </label>
                      </div>
                    </div>

                    {hasLawyerFees && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div>
                          <span className="text-slate-500 text-[10px] block">Valor dos Honorários:</span>
                          <QuickSumInput><input data-collab-field="agreement.lawyerFeesAmount"
                            type="number"
                            step="0.01"
                            value={lawyerFeesAmount}
                            onChange={(e) => setLawyerFeesAmount(parseFloat(e.target.value) || 0)}
                            className="w-full p-1.5 border border-slate-300 rounded bg-white font-bold"
                          /></QuickSumInput>
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] block">Parcelas Advogado:</span>
                          <input data-collab-field="agreement.lawyerInstallmentsCount"
                            type="number"
                            min="1"
                            value={lawyerInstallmentsCount}
                            onChange={(e) => setLawyerInstallmentsCount(parseInt(e.target.value) || 1)}
                            className="w-full p-1.5 border border-slate-300 rounded bg-white font-bold"
                          />
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] block">1º Vencimento:</span>
                          <input data-collab-field="agreement.lawyerFirstDueDate"
                            type="date"
                            value={lawyerFirstDueDate}
                            onChange={(e) => setLawyerFirstDueDate(e.target.value)}
                            className="w-full p-1.5 border border-slate-300 rounded bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Formulário de Cancelamento Administrativo */
                <div className="space-y-4">
                  {inspectionDeadlineApplies({...task,category},stages) && (inspectionValidation.isExpired ? (
                    <div className="p-3 bg-red-50 border-2 border-red-500 rounded-xl text-xs text-red-900 flex items-center gap-2">
                      <AlertOctagon className="w-5 h-5 text-red-600 shrink-0" />
                      <span>
                        ⚠️ VISTORIA CONSIDERADA VENCIDA (≥ 30 DIAS). Tirada há {inspectionValidation.daysSincePhoto} dias.
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Vistoria Válida! Tirada há {inspectionValidation.daysSincePhoto} dias.
                      </span>
                    </div>
                  ))}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {category !== 'Distrato Bilateral' && (<div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Data que foi Tirada a Foto *
                      </label>
                      <input data-collab-field="admin.inspectionPhotoDate"
                        type="date"
                        value={photoDate}
                        onChange={(e) => setPhotoDate(e.target.value)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                      />
                    </div>)}
                    {category !== 'Distrato Bilateral' && (
                      <label className="block text-[11px] font-bold text-slate-700">
                        Cliente inadimplente desde
                        <input data-collab-field="admin.defaultingSinceDate" type="date" value={defaultingSinceDate} onChange={e => setDefaultingSinceDate(e.target.value)} className="mt-1 w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg" />
                      </label>
                    )}
                {category !== 'Distrato Bilateral' && (
                  <label className="block text-[11px] font-bold text-slate-700">
                    Possui foto da vistoria no sistema?
                    <SearchableSelect
                      data-collab-field="customFields.Foto da vistoria no sistema"
                      value={customValues['Foto da vistoria no sistema'] || ''}
                      onChange={(e) => setCustomValues(prev => ({ ...prev, 'Foto da vistoria no sistema': e.target.value }))}
                      className="mt-1 w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      <option value="">Não informado</option>
                      <option value="Sim">Sim</option>
                      <option value="Não">Não</option>
                    </SearchableSelect>
                  </label>
                )}

                    {category !== 'Distrato Bilateral' && (<div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Custo da Vistoria (R$)
                      </label>
                      <QuickSumInput><input data-collab-field="admin.inspectionCost"
                        type="number"
                        step="0.01"
                        value={inspectionCost}
                        onChange={(e) => setInspectionCost(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      /></QuickSumInput>
                    </div>)}
                    <div className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50">
                      <div className="flex-1 text-xs">
                        <span className="font-bold text-slate-800 block">Possui Construção?</span>
                      </div>
                      <SearchableSelect
                        value={hasConstruction ? 'sim' : 'nao'}
                        onChange={(e) => setHasConstruction(e.target.value === 'sim')}
                        className="text-xs p-1 rounded border border-slate-300 bg-white"
                      >
                        <option value="nao">Não</option>
                        <option value="sim">Sim</option>
                      </SearchableSelect>
                    </div>
                  </div>

              <div role="note" className="rounded-xl border-2 border-amber-300 bg-amber-50 p-3 space-y-1">
                <h4 className="text-xs font-extrabold text-amber-950">ATENÇÃO — Conferência obrigatória antes de informar as custas</h4>
                <p className="text-xs text-amber-900">Confira se os dados do extrato de pagamento correspondem exatamente aos do documento impresso, especialmente o número da venda, o nome do cliente e o identificador do lote. Em caso de divergência, revise os documentos antes de preencher os valores das custas.</p>
              </div>
              {category==='Distrato Unilateral'&&<AdministrativeInstallmentFields overdue={overdueInstallments} notice={notificationInstallments} onOverdue={setOverdueInstallments} onNotice={setNotificationInstallments} />}
{task.csvImport&&!calculationDate&&!iptuRevenueItems.length&&<p className="rounded bg-blue-50 p-3 text-sm text-blue-950">IPTU total importado: {formatBRL(effectiveIptuAmount)}. Este total será preservado ao salvar. Para substituí-lo pelo cálculo por exercício, informe a base anual, a data e os lançamentos correspondentes.</p>}
              <IptuPeriodFields originalPeriodAmount={iptuOriginalPeriodAmount} originalPeriodAsOf={iptuOriginalPeriodAsOf} onOriginalPeriod={(amount,asOf)=>{setIptuOriginalPeriodAmount(amount);setIptuOriginalPeriodAsOf(asOf);}} saleDate={saleDate} onSaleDate={setSaleDate} divisor={iptuDivisor} onDivisor={setIptuDivisor} category={category} startDate={iptuStartDate} items={iptuRevenueItems} onStartDate={setIptuStartDate} onItems={setIptuRevenueItems} date={calculationDate} annualBase={iptuBase} rate={iptuRate} onDate={setCalculationDate} onBase={setIptuBase} onRate={setIptuRate} />
              <AdditionalRevenueFields saleDate={saleDate} title="Custas administrativas e de cartório" costsOnly category={category} base={cartorioCosts} items={costRevenueItems} onChange={setCostRevenueItems} onAddIptuType={type=>setIptuRevenueItems(current=>[...current,{
 id:crypto.randomUUID(),costTypeId:type.id,description:type.label,
 calculationMode:type.calculationMode,useCalculationDate:false,period:'',amount:0
}])} />
        <AdditionalRevenueFields saleDate={saleDate} items={additionalRevenues} onChange={setAdditionalRevenues} />

                </div>
              )}
            </div>
          )}

          {/* TAB 5: DADOS DE PAGAMENTO */}
          {activeTab === 'pagamento' && (
            <div className="space-y-4">
              <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-sky-950 block">Módulo de Pagamento Bancário</span>
                  <span className="text-[11px] text-sky-700">Habilite dados para ordem de pagamento</span>
                </div>
                <input data-collab-field="hasPayment"
                  type="checkbox"
                  id="hasPaymentCheck"
                  checked={hasPayment}
                  onChange={(e) => setHasPayment(e.target.checked)}
                  className="rounded text-sky-600 focus:ring-sky-500 h-4 w-4"
                />
              </div>

              {hasPayment && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Valor (R$)</label>
                    <QuickSumInput><input data-collab-field="paymentAmount"
                      type="number"
                      step="0.01"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    /></QuickSumInput>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Forma</label>
                    <SearchableSelect data-collab-field="paymentType"
                      value={paymentType}
                      onChange={(e) => setPaymentType(e.target.value as PaymentMethod)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      <option value="Boleto">Boleto</option>
                      <option value="PIX">PIX</option>
                      <option value="TED">TED</option>
                      <option value="DOC">DOC</option>
                    </SearchableSelect>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Vencimento</label>
                    <input data-collab-field="paymentDueDate"
                      type="date"
                      value={paymentDueDate}
                      onChange={(e) => setPaymentDueDate(e.target.value)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <FinancialSummary source={financialSummarySource} paymentAllocations={paymentAllocations} onPaymentAllocationsChange={setPaymentAllocations}/>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            {onDeleteTask && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-3 py-2 text-xs font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition"
              >
                Excluir Processo
              </button>
            )}

            <div className="flex flex-wrap items-center gap-3 ml-auto">
              <span className="text-[11px] text-slate-500">Rascunho desta aba válido por até 8h.</span>
              <button type="button" onClick={()=>{clearSessionDraftScope(currentUser.id,draftScope);onClose();}} className="rounded px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50">Descartar rascunho</button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-md transition active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                Salvar Alterações
              </button>
            </div>
          </div>
        </form>

        {/* Modal de confirmação de exclusão */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-60 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="ft-globe-shell bg-white rounded-xl p-5 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-4">
              <div className="flex justify-end"><WindowGlobe/></div>
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 mx-auto flex items-center justify-center">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Confirmar Exclusão</h3>
              <p className="text-xs text-slate-500">
                Tem certeza que deseja excluir o processo <strong>{task.processNumber}</strong>? Esta ação não pode ser desfeita.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    if (onDeleteTask) onDeleteTask(task.id);
                    onClose();
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs"
                >
                  Sim, Excluir Processo
                </button>
              </div>
            </div>
          </div>
        )}
        </CollaborativeProcessScope>
      </div>
    </div>
  );
};


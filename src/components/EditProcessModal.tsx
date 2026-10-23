import { loadClientBlockCatalog } from '../services/clientBlocks';
import {FinancialSummary} from './FinancialSummary';
import {legacyProvisionedPayment,resolvePaymentAllocations} from '../utils/paymentAllocations';
import type {PaymentAllocations} from '../utils/paymentAllocations';
import {buildFinancialSummary,FinancialSummarySource} from '../utils/financialSummary';
import {ConfiguredDataLists,ConfiguredProcessFields} from './ConfiguredProcessFields';
import {catalogListId,snapshotFieldLabels,allowedCostItems,isConfiguredLoteamento,resolveLoteamentoOption,loteamentoKey} from '../services/formCatalog';
import {LoteamentoSelect} from './LoteamentoSelect';
import { IptuPeriodFields, AdditionalRevenueFields } from './AdministrativeChargeFields';
import { optionalIptuPeriod, additionalRevenueTotal } from '../utils/administrativeCharges';
import type { AdditionalRevenue, AnnualRevenue } from '../types';
import { NewBadge } from './NewBadge';
import React, { useState } from 'react';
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
  Priority,
  PaymentMethod,
  ProcessCategory,
  DistratoScreenData,
  SettlementAgreementData,
  AdministrativeCancellationData,
} from '../types';
import { SLA_MS } from '../utils/sla';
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
  onSaveTask: (updatedTask: ProcessTask) => void;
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
  onDeleteTask,
}) => {
  const [taskName, setTaskName] = useState(task.taskName);
  const [paymentAllocations, setPaymentAllocations] = useState<PaymentAllocations>(()=>resolvePaymentAllocations(task));
  const [processNumber, setProcessNumber] = useState(task.processNumber);
  const [category, setCategory] = useState<ProcessCategory>(
    task.category || 'Distrato Bilateral'
  );
  const [customValues,setCustomValues]=useState<Record<string,string>>(task.customFields || {});
  const [selectedClientBlocks, setSelectedClientBlocks] = useState<string[]>(task.clientBlocks || []);
  const availableClientBlocks = [...new Set([...loadClientBlockCatalog(), ...selectedClientBlocks])];
  const [clientId, setClientId] = useState(task.clientId || 'CLI-0001');
  const [clientName, setClientName] = useState(task.clientName);
  const [clientDoc, setClientDoc] = useState(task.clientDoc);
  const [enterprise, setEnterprise] = useState(task.enterprise);
  const [loteamento, setLoteamento] = useState(task.loteamento || task.enterprise);
  const [quadra, setQuadra] = useState(task.quadra);
  const [lote, setLote] = useState(task.lote);
  const [sublote, setSublote] = useState(task.sublote || task.agreementData?.sublote || 'A5');
  const [companySpe, setCompanySpe] = useState(task.companySpe);

  const [currentAssignee, setCurrentAssignee] = useState(task.currentAssignee);
  const [department, setDepartment] = useState(task.department);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [currentStageId, setCurrentStageId] = useState(task.currentStageId);
  const [openedAt, setOpenedAt] = useState(safeIsoSlice(task.openedAt));
  const [expectedEndAt, setExpectedEndAt] = useState(safeIsoSlice(task.expectedEndAt));
  const [description, setDescription] = useState(task.description || '');
  const [notes, setNotes] = useState(task.notes || '');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // ==========================================
  // ESTADOS DA TELA DE DISTRATO
  // ==========================================
  const initDistrato = task.distratoData || {
    paidPrincipalAmount: 80000,
    contractInterestAmount: 5000,
    monetaryCorrectionAmount: 3000,
    additionAmount: 0,
    discountAmount: 0,
    assignmentOfRightsAmount: 0,
    totalPaidAmount: 88000,
    retentionPercentage: 20,
    calculatedRetentionAmount: 17600,
    totalToReceive: 70400,
    distratoNotes: '',
  };

  const [principal, setPrincipal] = useState<number>(initDistrato.paidPrincipalAmount || 0);
  const [interest, setInterest] = useState<number>(initDistrato.contractInterestAmount || 0);
  const [correction, setCorrection] = useState<number>(initDistrato.monetaryCorrectionAmount || 0);
  const [addition, setAddition] = useState<number>(initDistrato.additionAmount || 0);
  const [discount, setDiscount] = useState<number>(initDistrato.discountAmount || 0);
  const [cession, setCession] = useState<number>(initDistrato.assignmentOfRightsAmount || 0);
  const [retentionPct, setRetentionPct] = useState<number>(initDistrato.retentionPercentage ?? 20);
  const [distratoNotes, setDistratoNotes] = useState<string>(initDistrato.distratoNotes || '');

  const distratoTotals = calculateDistratoTotals({
    paidPrincipalAmount: principal,
    contractInterestAmount: interest,
    monetaryCorrectionAmount: correction,
    additionAmount: addition,
    discountAmount: discount,
    assignmentOfRightsAmount: cession,
    retentionPercentage: retentionPct,
  });

  // ==========================================
  // ESTADOS DO ACORDO JURÍDICO
  // ==========================================
  const initAgreement = task.agreementData || {
    agreementAmount: 100000,
    iptuWithheldAmount: 4000,
    iptuPeriod: 'Exercício 2023/2024',
    netAmountToReceive: 96000,
    installmentsCount: 6,
    installmentAmount: 16000,
    lastInstallmentAmount: 16000,
    firstDueDate: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString().split('T')[0],
    hasLawyerFeesOutsideAgreement: true,
    lawyerFeesAmount: 10000,
    lawyerInstallmentsCount: 4,
    lawyerFirstDueDate: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString().split('T')[0],
    hasConstruction: false,
    hasIptuPayment: true,
    iptuPaymentAmount: 4000,
    iptuPaymentPeriod: '2023/2024',
    terminationReason: 'Cancelamento sob Acordo Judicial',
    hasAddendum: false,
    hasCompensation: false,
  };

  const [agreementAmount, setAgreementAmount] = useState<number>(initAgreement.agreementAmount || 0);
  const [iptuWithheldAmount, setIptuWithheldAmount] = useState<number>(
    initAgreement.iptuWithheldAmount || 0
  );
  const [iptuPeriod, setIptuPeriod] = useState<string>(initAgreement.iptuPeriod || '');
  const [hasConstruction, setHasConstruction] = useState<boolean>(
    Boolean(initAgreement.hasConstruction)
  );
  const [hasIptuPayment, setHasIptuPayment] = useState<boolean>(
    Boolean(initAgreement.hasIptuPayment)
  );
  const [iptuPaymentAmount, setIptuPaymentAmount] = useState<number>(
    initAgreement.iptuPaymentAmount || 0
  );
  const [iptuPaymentPeriod, setIptuPaymentPeriod] = useState<string>(
    initAgreement.iptuPaymentPeriod || ''
  );
  const [terminationReason, setTerminationReason] = useState<string>(
    initAgreement.terminationReason || 'Cancelamento sob Acordo Judicial'
  );
  const [installmentsCount, setInstallmentsCount] = useState<number>(
    initAgreement.installmentsCount || 6
  );
  const [firstDueDate, setFirstDueDate] = useState<string>(
    initAgreement.firstDueDate || new Date().toISOString().split('T')[0]
  );

  const [hasLawyerFees, setHasLawyerFees] = useState<boolean>(
    Boolean(initAgreement.hasLawyerFeesOutsideAgreement)
  );
  const [lawyerFeesAmount, setLawyerFeesAmount] = useState<number>(
    initAgreement.lawyerFeesAmount || 0
  );
  const [lawyerInstallmentsCount, setLawyerInstallmentsCount] = useState<number>(
    initAgreement.lawyerInstallmentsCount || 1
  );
  const [lawyerFirstDueDate, setLawyerFirstDueDate] = useState<string>(
    initAgreement.lawyerFirstDueDate || new Date().toISOString().split('T')[0]
  );

  const [hasAddendum, setHasAddendum] = useState<boolean>(Boolean(initAgreement.hasAddendum));
  const [addendumNumber, setAddendumNumber] = useState<string>(initAgreement.addendumNumber || '');
  const [addendumDate, setAddendumDate] = useState<string>(initAgreement.addendumDate || '');
  const [addendumNotes, setAddendumNotes] = useState<string>(initAgreement.addendumNotes || '');

  const [hasCompensation, setHasCompensation] = useState<boolean>(
    Boolean(initAgreement.hasCompensation)
  );
  const [compensationAmount, setCompensationAmount] = useState<number>(
    initAgreement.compensationAmount || 0
  );
  const [compensationNotes, setCompensationNotes] = useState<string>(
    initAgreement.compensationNotes || ''
  );

  const netAgreementToReceive = Math.max(0, agreementAmount - iptuWithheldAmount);
  const applicantSchedule = calculateInstallmentsSchedule(
    netAgreementToReceive,
    installmentsCount,
    firstDueDate,
    'Requerente'
  );
  const lawyerSchedule = calculateInstallmentsSchedule(
    hasLawyerFees ? lawyerFeesAmount : 0,
    lawyerInstallmentsCount,
    lawyerFirstDueDate,
    'Advogado'
  );

  // ==========================================
  // ESTADOS DO CANCELAMENTO ADMINISTRATIVO
  // ==========================================
  const initAdmin = task.adminCancellationData || {
    inspectionCost: 350,
    inspectionPhotoDate: new Date().toISOString().split('T')[0],
    inspectionStatus: 'valida',
    daysSincePhoto: 0,
    inspectionNotes: '',
    hasConstruction: false,
    hadCartorioNotification: true,
    cartorioName: '1º Ofício de Notas',
    cartorioNotificationNumber: 'NOT-0001',
    cartorioSentDate: '',
    cartorioReturnDate: '',
    cartorioStatus: 'Notificado',
    cartorioCostsAmount: 300,
    iptuCostsAmount: 150,
    iptuBaseValue: 2400,
    iptuAdminRate: 10,
    iptuProportionalMonths: 6,
    iptuPendingAmount: 1320,
  };

  const [inspectionCost, setInspectionCost] = useState<number>(initAdmin.inspectionCost || 0);
  const [photoDate, setPhotoDate] = useState<string>(
    initAdmin.inspectionPhotoDate || new Date().toISOString().split('T')[0]
  );
  const [inspectionNotes, setInspectionNotes] = useState<string>(initAdmin.inspectionNotes || '');
  const [hadCartorio, setHadCartorio] = useState<boolean>(Boolean(initAdmin.hadCartorioNotification));
  const [cartorioName, setCartorioName] = useState<string>(initAdmin.cartorioName || '');
  const [cartorioNumber, setCartorioNumber] = useState<string>(
    initAdmin.cartorioNotificationNumber || ''
  );
  const [cartorioSentDate, setCartorioSentDate] = useState<string>(initAdmin.cartorioSentDate || '');
  const [cartorioReturnDate, setCartorioReturnDate] = useState<string>(
    initAdmin.cartorioReturnDate || ''
  );
  const [cartorioStatus, setCartorioStatus] = useState<string>(
    initAdmin.cartorioStatus || 'Notificado'
  );
  const [cartorioCosts, setCartorioCosts] = useState<number>(initAdmin.cartorioCostsAmount || 0);

  const [iptuCosts, setIptuCosts] = useState<number>(initAdmin.iptuCostsAmount || 0);
  const [iptuBase, setIptuBase] = useState<number>(initAdmin.iptuBaseValue || 0);
  const [iptuDivisor,setIptuDivisor]=useState<number>(initAdmin.iptuYearDivisor ?? 360);
  const [iptuRate, setIptuRate] = useState<number>(initAdmin.iptuAdminRate ?? 10);
  const [calculationDate, setCalculationDate] = useState<string>(initAdmin.calculationDate || '');
  const [iptuStartDate, setIptuStartDate] = useState<string>(initAdmin.iptuStartDate || '');
  const [iptuRevenueItems, setIptuRevenueItems] = useState<AnnualRevenue[]>(initAdmin.iptuRevenueItems || []);
  const [costRevenueItems, setCostRevenueItems] = useState<AdditionalRevenue[]>(initAdmin.costRevenueItems || []);
  const [additionalRevenues, setAdditionalRevenues] = useState<AdditionalRevenue[]>(initAdmin.additionalRevenues || []);

  const inspectionValidation = validateInspectionPhotoDate(photoDate);
  const iptuAdminCalc = optionalIptuPeriod(calculationDate, iptuBase, iptuRate, iptuStartDate, allowedCostItems(iptuRevenueItems,category),iptuDivisor);
  const financialSummarySource:FinancialSummarySource={category,distratoData:{paidPrincipalAmount:principal,contractInterestAmount:interest,monetaryCorrectionAmount:correction,additionAmount:addition,discountAmount:discount,assignmentOfRightsAmount:cession,retentionPercentage:retentionPct,...distratoTotals},agreementData:{agreementAmount,iptuWithheldAmount,netAmountToReceive:netAgreementToReceive},adminCancellationData:category==='Acordo Jurídico'?undefined:{...initAdmin,calculationDate,iptuBaseValue:iptuBase,iptuAdminRate:iptuRate,iptuYearDivisor:iptuDivisor,iptuStartDate,iptuRevenueItems:allowedCostItems(iptuRevenueItems,category),costRevenueItems:allowedCostItems(costRevenueItems,category),additionalRevenues,cartorioCostsAmount:cartorioCosts,iptuCostsAmount:iptuCosts,iptuPendingAmount:iptuAdminCalc.totalPendingAmount}};
  const finalSummary=buildFinancialSummary(financialSummarySource);

  // Sub-abas de Edição
  const [activeTab, setActiveTab] = useState<
    'geral' | 'revisao' | 'distrato' | 'especifico' | 'pagamento'
  >('geral');
  const [error, setError] = useState('');

  // Payment section state
  const [hasPayment, setHasPayment] = useState<boolean>(
    Boolean(task.hasPayment || task.payment)
  );
  const [paymentAmount, setPaymentAmount] = useState<number>(
    task.payment?.amount || 0
  );
  const [paymentBeneficiary, setPaymentBeneficiary] = useState(
    task.payment?.beneficiary || task.clientName
  );
  const [paymentBank, setPaymentBank] = useState(
    task.payment?.bank || '001 - Banco do Brasil S.A.'
  );
  const [paymentAgency, setPaymentAgency] = useState(
    task.payment?.agency || ''
  );
  const [paymentAccount, setPaymentAccount] = useState(
    task.payment?.account || ''
  );
  const [paymentPixKey, setPaymentPixKey] = useState(
    task.payment?.pixKey || ''
  );
  const [paymentDueDate, setPaymentDueDate] = useState(
    task.payment?.dueDate || new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [paymentType, setPaymentType] = useState<PaymentMethod>(
    task.payment?.paymentType || 'Boleto'
  );
  const [paymentBarcode, setPaymentBarcode] = useState(
    task.payment?.barcode || ''
  );
  const [paymentNotes, setPaymentNotes] = useState(
    task.payment?.notes || ''
  );

  const handleAssigneeChange = (userName: string) => {
    setCurrentAssignee(userName);
    const selected = users.find((u) => u.name === userName);
    if (selected) {
      setDepartment(selected.department);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!taskName.trim() || !processNumber.trim()) {
      setError('Preencha o nome da tarefa e o número do processo. Os dados cadastrais são opcionais.');
      return;
    }

    // Um processo antigo pode ter loteamento importado fora do catálogo:
    // preservá-lo não bloqueia a edição dos demais campos; alterações precisam
    // selecionar um loteamento padronizado ou previamente cadastrado.
    if (loteamentoKey(loteamento) !== loteamentoKey(task.loteamento || '') && !isConfiguredLoteamento(loteamento)) {
      setError('Loteamento fora da lista. Escolha uma opção ou cadastre um novo nome em Configurações gerais → Cadastro e opções.');
      return;
    }

    const changedFields: string[] = [];
    if (taskName !== task.taskName) changedFields.push(`Nome: "${task.taskName}" → "${taskName}"`);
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
      const newDeadlineIso = new Date(Date.now() + SLA_MS).toISOString();
      stageStartedAt = nowIso;
      stageDeadlineAt = newDeadlineIso;

      const prevStarted = new Date(task.currentStageStartedAt).getTime();
      const elapsedMs = Math.max(0, Date.now() - prevStarted);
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
      paidPrincipalAmount: principal,
      contractInterestAmount: interest,
      monetaryCorrectionAmount: correction,
      additionAmount: addition,
      discountAmount: discount,
      assignmentOfRightsAmount: cession,
      totalPaidAmount: distratoTotals.totalPaidAmount,
      retentionPercentage: retentionPct,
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
        inspectionCost: category !== 'Distrato Bilateral' ? inspectionCost : 0,
        inspectionPhotoDate: category !== 'Distrato Bilateral' ? photoDate : '',
        inspectionStatus: inspectionValidation.status,
        daysSincePhoto: category !== 'Distrato Bilateral' ? inspectionValidation.daysSincePhoto : 0,
        inspectionNotes: category !== 'Distrato Bilateral' ? inspectionNotes : '',
        hasConstruction,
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
        iptuProportionalMonths: iptuAdminCalc.proportionalMonths,
        calculationDate,
        additionalRevenues, iptuStartDate, iptuRevenueItems: allowedCostItems(iptuRevenueItems,category), costRevenueItems: allowedCostItems(costRevenueItems,category),
        iptuPendingAmount: iptuAdminCalc.totalPendingAmount,
        provisionedRefundAmount: finalSummary.provisioned,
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

    if(finalSummary.provisioned<0){setError('Os abatimentos excedem a base do distrato. Revise o Provisionado antes de salvar.');return;}

    const updatedTask: ProcessTask = {
      ...task,
      paymentAllocations,
      ...legacyProvisionedPayment(paymentAllocations),
      customFields: {...task.customFields,...customValues},
      clientBlocks: selectedClientBlocks,
      customFieldLabels: {...snapshotFieldLabels(),...task.customFieldLabels},
      taskName: taskName.trim(),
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
      sublote: sublote.trim(),
      companySpe: companySpe.trim(),
      currentAssignee,
      department,
      priority,
      openedAt: openedAt ? new Date(openedAt).toISOString() : task.openedAt,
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

    onSaveTask(updatedTask);
    onClose();
  };

  return (
    <div className="flowtask-form-overlay fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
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
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs Navigation */}
        <div className="border-b border-slate-200 bg-slate-50 px-4 flex space-x-1 overflow-x-auto shrink-0">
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
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 py-2.5 px-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-indigo-600 text-indigo-700 bg-white shadow-2xs'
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
          <ConfiguredDataLists/>
          <label className="block text-xs font-semibold text-slate-700">Departamento<input list={catalogListId("department")} aria-label="Departamento" value={department} onChange={e=>setDepartment(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2 text-sm"/></label>
          <ConfiguredProcessFields category={category} values={customValues} onChange={setCustomValues}/>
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
              {/* Seletor das 3 Categorias */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Categoria do Processo (3 Tipos Obrigatórios) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { id: 'Distrato Unilateral', label: 'Distrato Unilateral', color: 'bg-amber-500' },
                      { id: 'Distrato Bilateral', label: 'Distrato Bilateral', color: 'bg-emerald-600' },
                      { id: 'Acordo Jurídico', label: 'Acordo Jurídico', color: 'bg-blue-600' },
                    ] as const
                  ).map((cat) => (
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
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Nome da Tarefa *
                  </label>
                  <input list={catalogListId("taskName")}
                    type="text"
                    value={taskName}
                    onChange={(e) => setTaskName(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Identificador do Processo *
                  </label>
                  <input list={catalogListId("processNumber")}
                    type="text"
                    value={processNumber}
                    onChange={(e) => setProcessNumber(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 font-mono font-bold text-indigo-700 border border-slate-300 rounded-lg"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Etapa Atual
                  </label>
                  <select
                    value={currentStageId}
                    onChange={(e) => setCurrentStageId(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  >
                    {stages.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name} (#{st.order})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Prioridade
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="normal">Normal</option>
                    <option value="alta">Alta</option>
                    <option value="urgente">Urgente</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Responsável Atual
                  </label>
                  <select
                    value={currentAssignee}
                    onChange={(e) => handleAssigneeChange(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.name}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Descrição
                </label>
                <textarea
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
                  <input list={catalogListId("clientId")}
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
                  <input list={catalogListId("clientName")}
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    CPF do Titular
                  </label>
                  <input list={catalogListId("clientDoc")}
                    type="text"
                    value={clientDoc}
                    onChange={(e) => setClientDoc(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Identificador *
                  </label>
                  <input list={catalogListId("processNumber")}
                    type="text"
                    value={processNumber}
                    onChange={(e) => setProcessNumber(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-indigo-700"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Obra / Empreendimento
                  </label>
                  <input list={catalogListId("enterprise")}
                    type="text"
                    value={enterprise}
                    onChange={(e) => setEnterprise(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Loteamento
                  </label>
                  <LoteamentoSelect
                    value={loteamento}
                    onChange={setLoteamento}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-medium"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Quadra</label>
                    <input list={catalogListId("quadra")}
                      type="text"
                      value={quadra}
                      onChange={(e) => setQuadra(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Lote</label>
                    <input list={catalogListId("lote")}
                      type="text"
                      value={lote}
                      onChange={(e) => setLote(e.target.value)}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Sublote / Etapa</label>
                    <input list={catalogListId("sublote")}
                      type="text"
                      value={sublote}
                      onChange={(e) => setSublote(e.target.value)}
                      placeholder="Ex: A5, L6"
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold uppercase text-purple-700"
                    />
                  </div>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    SPE / Incorporadora Responsável
                  </label>
                  <input list={catalogListId("companySpe")}
                    type="text"
                    value={companySpe}
                    onChange={(e) => setCompanySpe(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg"
                  />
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
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={principal}
                    onChange={(e) => setPrincipal(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Juros (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={interest}
                    onChange={(e) => setInterest(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Correção (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={correction}
                    onChange={(e) => setCorrection(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Acréscimo (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={addition}
                    onChange={(e) => setAddition(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Desconto (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 mb-1">Cessão (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={cession}
                    onChange={(e) => setCession(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Slider de Retenção */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    Retenção de X% do Valor Pago:
                  </span>
                  <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    {retentionPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={retentionPct}
                  onChange={(e) => setRetentionPct(parseFloat(e.target.value) || 0)}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                />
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
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={agreementAmount}
                        onChange={(e) => setAgreementAmount(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Valor Retido de IPTU (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={iptuWithheldAmount}
                        onChange={(e) => setIptuWithheldAmount(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Período do IPTU Retido
                      </label>
                      <input list={catalogListId("iptuPeriod")}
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
                      <input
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
                      <input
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
                        <input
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
                          <input
                            type="number"
                            step="0.01"
                            value={lawyerFeesAmount}
                            onChange={(e) => setLawyerFeesAmount(parseFloat(e.target.value) || 0)}
                            className="w-full p-1.5 border border-slate-300 rounded bg-white font-bold"
                          />
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] block">Parcelas Advogado:</span>
                          <input
                            type="number"
                            min="1"
                            value={lawyerInstallmentsCount}
                            onChange={(e) => setLawyerInstallmentsCount(parseInt(e.target.value) || 1)}
                            className="w-full p-1.5 border border-slate-300 rounded bg-white font-bold"
                          />
                        </div>
                        <div>
                          <span className="text-slate-500 text-[10px] block">1º Vencimento:</span>
                          <input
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
                  {category !== 'Distrato Bilateral' && (inspectionValidation.isExpired ? (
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
                      <input
                        type="date"
                        value={photoDate}
                        onChange={(e) => setPhotoDate(e.target.value)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                      />
                    </div>)}
                    {category !== 'Distrato Bilateral' && (<div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Custo da Vistoria (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={inspectionCost}
                        onChange={(e) => setInspectionCost(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                      />
                    </div>)}
                    <div className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50">
                      <div className="flex-1 text-xs">
                        <span className="font-bold text-slate-800 block">Possui Construção?</span>
                      </div>
                      <select
                        value={hasConstruction ? 'sim' : 'nao'}
                        onChange={(e) => setHasConstruction(e.target.value === 'sim')}
                        className="text-xs p-1 rounded border border-slate-300 bg-white"
                      >
                        <option value="nao">Não</option>
                        <option value="sim">Sim</option>
                      </select>
                    </div>
                  </div>

              <label className="block text-xs font-semibold text-slate-700">Custas de Cartório (R$)
                <input aria-label="Custas de Cartório" type="number" min="0" step="0.01" value={cartorioCosts} onChange={e => setCartorioCosts(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded border border-slate-300 p-2 text-sm" />
              </label>
              <IptuPeriodFields divisor={iptuDivisor} onDivisor={setIptuDivisor} category={category} startDate={iptuStartDate} items={iptuRevenueItems} onStartDate={setIptuStartDate} onItems={setIptuRevenueItems} date={calculationDate} annualBase={iptuBase} rate={iptuRate} onDate={setCalculationDate} onBase={setIptuBase} onRate={setIptuRate} />
              <AdditionalRevenueFields title="Demais custas (exceto IPTU e custas de cartório)" costsOnly category={category} base={cartorioCosts} items={costRevenueItems} onChange={setCostRevenueItems} />
        <AdditionalRevenueFields items={additionalRevenues} onChange={setAdditionalRevenues} /><p className="rounded bg-blue-50 p-3 text-sm font-bold">Total geral das receitas e custas: {formatBRL(iptuAdminCalc.totalPendingAmount + cartorioCosts + iptuCosts + 0 + additionalRevenueTotal(allowedCostItems(costRevenueItems,category)) + additionalRevenueTotal(additionalRevenues))}</p>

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
                <input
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
                    <input
                      type="number"
                      step="0.01"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(parseFloat(e.target.value) || 0)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Forma</label>
                    <select
                      value={paymentType}
                      onChange={(e) => setPaymentType(e.target.value as PaymentMethod)}
                      className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg"
                    >
                      <option value="Boleto">Boleto</option>
                      <option value="PIX">PIX</option>
                      <option value="TED">TED</option>
                      <option value="DOC">DOC</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Vencimento</label>
                    <input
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

            <div className="flex items-center gap-3 ml-auto">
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
            <div className="bg-white rounded-xl p-5 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-4">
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
      </div>
    </div>
  );
};


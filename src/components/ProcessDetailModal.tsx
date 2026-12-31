import {LiveSla} from './LiveSla';
import {ProcessCategoryEmblem} from './ProcessCategoryEmblem';
import {atFinancialProgramming} from '../utils/exportStagePolicy';
import {exportCompletenessPendings,isExportCompletenessPending} from '../utils/exportCompletenessPendings';
import {exportPendingEditorSpec} from '../utils/exportPendingFields';
import {ExportPendingInformationEditor} from './ExportPendingInformationEditor';
import {visibleProcessPendings} from '../utils/visibleProcessPendings';
import {PendingInformationEditor,pendingInformationField,pendingInformationValue,patchPendingConference} from './PendingInformationEditor';
import {ProcessSimulationFinancialEditor} from './ProcessSimulationFinancialEditor';
import type {SimulationNewItem} from '../utils/simulationValueSources';
import {saveStageOfficialComment} from '../utils/saveStageOfficialComment';
import {auditProcessDuplicateComments,duplicateCommentCandidates,safeDuplicateComment} from '../utils/commentDuplicateAudit';
import {FinalizationCommentSuggestion} from './FinalizationCommentSuggestion';
import {officialCommentDestination} from '../utils/judicialReviewChecklist';
import {formatRemittanceDelivery,validRecordedDelivery} from '../utils/processRemittance';
import {stageReviewMode,paymentSchedulingRequirements,PAYMENT_SCHEDULING_PENDING_PREFIX} from '../utils/postApprovalRequirements';
import {createPhysicalDocument,documentMediumLabel,processArchiveMediumLabel} from '../utils/documentMedium';
import type {DocumentMedium} from '../types';
import {isTaskCanceled as isArchiveTaskCanceled} from '../utils/sla';
import {paymentAllocationsFromEntries} from '../utils/adminPaymentSynchronization';
import {PostApprovalReview} from './PostApprovalReview';
import {unilateralFinancialRequirements,missingUnilateralFinancialRequirements,FINANCIAL_PENDING_PREFIX,isFormalFinalStage} from '../utils/unilateralFinancialFinalization';
import {JudicialPaymentCategoryComment} from './JudicialPaymentCategoryComment';
import {JUDICIAL_PAYMENT_CATEGORY_ID,JUDICIAL_PAYMENT_CATEGORY,ensureJudicialPaymentCategoryPending,CAPYS_ID,isStatus52,assertArchiveRequirements,afterApproval,ensurePostApprovalPendings,missingArchiveRequirements,explicitlyInArchive} from '../utils/postApprovalRequirements';
import {approvalTimeComments} from '../utils/approvalTimeComment';
import {buildApprovalDecision} from '../utils/processApprovalDecision';
import {effectiveApprovalTime,validateEffectiveApprovalTime} from '../utils/approvalEffectiveTime';
import {stageResidence,formatStageResidence} from '../utils/stageResidence';
import {ProcessPaymentEntries} from './ProcessPaymentEntries';
import {ConfirmedMaintenancePanel} from './ConfirmedMaintenancePanel';
import {savedReviewForwardingOffer} from '../utils/reviewForwardingStage';
import {taskNameWithSale,standardTaskName} from '../utils/processIdentity';
import {effectiveRetentionPercent,contractualRetentionAmount,retentionEquivalentPercent} from '../utils/retentionBreakdown';
import {ProcessCompletionButton} from './ProcessCompletionButton';
import {ConferenceWorkClock} from './ConferenceWorkClock';
import { forecastProcessCompletion } from '../utils/processCompletionForecast';
import {ANALYSIS_START_COMMENT_ID} from '../utils/conferenceWorkClock';
import {isPaymentSchedulingStage} from '../utils/paymentStageHandoff';
import {savedPaymentContext} from '../utils/stageRecordedContext';
import {useAutomaticTaskName} from './ProcessIdentityEditor';
import {ProcessIdentityEditor} from './ProcessIdentityEditor';
import {ProcessIdentityMarquee} from './ProcessIdentityMarquee';
import {ProcessHeaderResizeHandle,clampIdentityWidth} from './ProcessHeaderResizeHandle';
import {ProcessFolderPathEditor} from './ProcessFolderPathEditor';
import {PROCESS_FOLDER_PATH_PENDING_ID,missingProcessFolderPath,synchronizeFolderPathPending} from '../utils/processFolderPathPending';
import {
 APPROVAL_FORWARDING_PENDING_ID,
 approvalIsoToLocalDateTime,
 approvalLocalDateTimeToIso,
 isAwaitingApprovalForwarding,
 missingApprovalForwardingDateTime,
 synchronizeApprovalForwardingPending,
} from '../utils/approvalForwardingPending';
import {SearchableSelect} from './SearchableSelect';
import {useProcessTechnicalScope} from './TechnicalLogsPanel';
import {usePersonDirectory} from './PersonDirectoryContext';
import {directoryPersonLabel,resolveDirectoryPerson} from '../utils/processAssigneeRouting';
import {uploadProcessAttachment} from '../services/driveAttachments';
import {formatBoletoIptuFilename,normalizeAttachmentFilename} from '../utils/attachmentFilename';
import {CollaborativeProcessScope} from './CollaborativeProcessScope';
import {WindowGlobe} from './holograms/WindowGlobe';
import {InstallmentMaintenanceView} from './InstallmentMaintenanceView';
import { NewBadge, useNewFeatures } from './NewBadge';

import React, { useState } from 'react';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {PROCESS_TOOL_LABELS,PROCESS_TAB_LABELS,normalizeProcessToolbar,readProcessToolbar,saveProcessToolbar,moveToolbarItem,splitToolbar} from '../utils/processToolbarOrder';
import {
  X,
  Clock,
  User,
  Building,
  CheckCircle2,
  FileText,
  MessageSquare,
  ListTodo,
  Paperclip,
  CheckSquare,
  CreditCard,
  History,
  ShieldCheck,
  ChevronRight,
  ChevronDown,
  ArrowRightLeft,
  Send,
  Upload,
  CornerDownRight,
  Download,
  Plus,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  AtSign,
  AlertCircle,
  Pencil,
  Trash2,
  AlertTriangle,
  Gavel,
  Calculator,
  Camera,
  AlertOctagon,
  Archive,
  FileDown,
  Printer,
  Copy,
  Check,
  Info,
  MoreHorizontal,
  Maximize2,
  Minus,
  Palette,
  Settings2,
} from 'lucide-react';
import {
  ProcessTask,
  Priority,
  Stage,
  User as UserType,
  CommentItem,
  PendingItem,
  DocumentItem,
  PendingStatus,
  ApprovalDecision,
  DistratoScreenData,
  SettlementAgreementData,
  AdministrativeCancellationData,
  NotificationItem,
} from '../types';
import {
  calculateProcessSLA,
  isStageAfterApproval,
  isTaskSlaExempt,
  formatDateTime,
  formatDuration,
  formatCurrency,
  processSlaDeadline,
} from '../utils/sla';
import { DistratoScreenTab } from './DistratoScreenTab';
import { AcordoJuridicoTab } from './AcordoJuridicoTab';
import {SavedFlowTaxComposition} from './FlowTaxCostComposition';
import { CancelamentoAdminTab } from './CancelamentoAdminTab';
import {adminDraftSourceVersion} from '../utils/adminDraftSourceVersion';
import {synchronizeMaintenanceToAdmin} from '../utils/maintenanceAdminSynchronization';
import { formatBRL } from '../utils/processCalculations';
import {addWorkingMs,calculateWorkingMsBetween} from '../utils/slaWorkSchedule';
import { exportProcessFullPDF, exportArchiveRemittancePDF } from '../utils/processPdfExport';
import {INDIVIDUAL_REPORT_SECTIONS,normalizeIndividualReportSections,type IndividualReportSection} from '../utils/individualReportSections';
import {downloadProcessDiagnosticLog,downloadProcessTechnicalLog,type ProcessDiagnosticContext} from '../utils/processDiagnosticLog';
import {ProcessCommentTimeline} from './ProcessCommentTimeline';
import {appendStageTransitionComment} from '../utils/stageTransitionComment';
import {distratoIptuSync,synchronizeDistratoToAdministrative} from '../utils/canonicalDistratoAllocation';
import {collectFormCharges,exportAdministrativeCostsFormPDF} from '../utils/administrativeCostsFormPdf';
import { ProcessOverviewTab } from './ProcessOverviewTab';
import {resolveProcessPriority} from '../utils/processPriority';
import {ProcessPriorityProgress} from './ProcessPriorityProgress';
import { ProcessClientTab } from './ProcessClientTab';
import { ProcessCustomFields } from './ProcessCustomFields';
import {INSPECTION_PHOTO_DOCUMENT_ID,inspectionPhotoReviewSatisfied} from '../utils/reviewInspectionEvidence';
import {TaxControlDebtDetails} from './TaxControlDebtDetails';
import {TAX_CONTROL_DEBT_PENDING_ID,taxDebtRegistrationSignature,taxDebtPendingApplies} from '../utils/taxControlDebtPending';
import {pendingsWithSavedReview,synchronizeReviewPendings,resolveReviewPendingInConference} from '../utils/reviewPendings';
import {isAdministrativeCancellationComplete,isAdministrativeReviewComplete} from '../utils/administrativeTabCompletion';
import {canDeleteProcessComment,deleteProcessComment} from '../utils/deleteProcessComment';
import {canEditProcessComment,editProcessComment} from '../utils/editProcessComment';
import {COMMISSION_SALE_CANCELLATION_OBSERVATION,shouldShowCommissionObservationInStage} from '../utils/commissionSaleCancellationObservation';

const PRIORITY_BADGES: Record<ProcessTask['priority'], {label: string; classes: string}> = {
  urgente: {label: 'Urgente', classes: 'border-rose-400 bg-rose-100 text-rose-950'},
  alta: {label: 'Alta', classes: 'border-orange-300 bg-orange-50 text-orange-950'},
  normal: {label: 'Normal', classes: 'border-amber-300 bg-amber-50 text-amber-950'},
  baixa: {label: 'Baixa', classes: 'border-emerald-300 bg-emerald-50 text-emerald-950'},
};

interface ProcessDetailModalProps {
  /** Aba de origem solicitada pelo gerador de comentários. */
  initialTab?: 'cliente'|'distrato'|'acordo'|'admin'|'revisao'|'pagamento'|'maintenance'|'aprovacao';
  task: ProcessTask;
  completionHistory?: readonly ProcessTask[];
  stages: Stage[];
  users: UserType[];
  currentUser: UserType;
  now: Date;
  onClose: () => void;
  onOpenAppearance?:()=>void;
  onAppearanceTabChange?:(value:{taskId:string;tab:string})=>void;
  onMinimize?:()=>void;
  onOpenStageChange: (task: ProcessTask) => void;
  onForwardSavedReview?: (task: ProcessTask, stageId: string) => Promise<boolean>;
  onOpenTransfer: (task: ProcessTask) => void;
  onUpdateTask: (updatedTask: ProcessTask) => boolean | void;
  onSaveExportPendingValue?:(expected:ProcessTask,pendingId:string,value:string)=>Promise<boolean>;
  onSavePendingSourceValue?:(taskId:string,sourceId:string,amount:number,expectedAmount:number)=>boolean;
  onAddPendingSourceItem?:(taskId:string,item:SimulationNewItem)=>boolean;
  onSavePaymentEntriesConfirmed?: (updatedTask: ProcessTask) => Promise<boolean>;
  onSaveAdminTaskConfirmed?: (updatedTask: ProcessTask) => Promise<boolean>;
  onSaveSaleModality?: (task:ProcessTask,value:NonNullable<ProcessTask['saleModality']>)=>Promise<boolean>;
  diagnosticSyncState?:ProcessDiagnosticContext['syncState'];
  onRecordAnalysisStart?:(task:ProcessTask,startedAt:string)=>Promise<void>;
  onSaveApprovalForwardingConfirmed?: (updatedTask: ProcessTask) => Promise<boolean>;
  onSaveEffectiveApprovalTime?: (expected:ProcessTask,approvedAt:string|undefined,approve?:(latest:ProcessTask,at:string)=>ProcessTask)=>Promise<boolean>;
  canEditAdmin?: boolean;
  canPauseSla?: boolean;
  canDecideApproval?: boolean;
  clockCoveredByModal?: boolean;
  onProcessNotification?: (notification: NotificationItem) => void;
  onOpenEdit?: (task: ProcessTask) => void;
  onDuplicate?: (task:ProcessTask)=>void;
  inlineRegistrationEditor?: React.ReactNode;
  onDeleteTask?: (taskId: string) => void;
}

export const ProcessDetailModal: React.FC<ProcessDetailModalProps> = ({
  task,
  completionHistory,
  initialTab,
  stages,
  users,
  currentUser,
  now,
  onClose,
  onOpenAppearance,
  onAppearanceTabChange,
  onMinimize,
  onOpenStageChange,
  onForwardSavedReview,
  onProcessNotification,
  onOpenTransfer,
  onUpdateTask,
  onSaveExportPendingValue,
  onSavePendingSourceValue,
  onAddPendingSourceItem,
  onSavePaymentEntriesConfirmed,
  onSaveAdminTaskConfirmed,
  onSaveSaleModality,
  onSaveApprovalForwardingConfirmed,
  onSaveEffectiveApprovalTime,
  onRecordAnalysisStart,
  diagnosticSyncState,
  canEditAdmin = false,
  canPauseSla = false,
  canDecideApproval = false,
  clockCoveredByModal = false,
  onOpenEdit,
  onDuplicate,
  inlineRegistrationEditor,
  onDeleteTask,
}) => {
  const newFeatures = useNewFeatures();
  const personState=usePersonDirectory();
  const personDirectory=personState?.directory??[];
  const currentResponsible=resolveDirectoryPerson(personDirectory,task.currentAssigneeId||task.currentAssignee);
  const draftScope=`process-detail:${task.id}`;
  const hasMaintenanceTab = task.category !== 'Distrato Unilateral';
  const [storedTab, setActiveTab] = useSessionDraftState<
    | 'maintenance'
    | 'resumo'
    | 'cliente'
    | 'distrato'
    | 'acordo'
    | 'admin'
    | 'revisao'
    | 'comentario-padrao'
    | 'etapas'
    | 'comentarios'
    | 'pendencias'
    | 'documentos'
    | 'aprovacao'
    | 'pagamento'
    | 'historico'
  >(currentUser.id,draftScope,'activeTab','resumo');
  // Keep older per-user session tabs usable after the layout consolidation.
  // No task data or user drafts are rewritten by this display-only mapping.
  const activeTab = storedTab === 'maintenance' && !hasMaintenanceTab ? 'admin' : storedTab;
  const visibleTab=activeTab==='cliente'?'resumo':activeTab==='historico'?'etapas':
    activeTab==='comentario-padrao'?'comentarios':activeTab;
  useProcessTechnicalScope(visibleTab);
  React.useLayoutEffect(()=>{onAppearanceTabChange?.({taskId:task.id,tab:visibleTab});},[task.id,visibleTab,onAppearanceTabChange]);
  // A navegação deve responder imediatamente e reposicionar o conteúdo,
  // mesmo após o usuário ter rolado até o fim de outra janela.
  const processTabsRef=React.useRef<HTMLDivElement>(null);
  const processScrollRef=React.useRef<HTMLDivElement>(null);
  const [identityCopyStatus,setIdentityCopyStatus]=React.useState('');
  useAutomaticTaskName(task);
  const taskIdentity=standardTaskName(task)||taskNameWithSale(task);
  React.useEffect(()=>setIdentityCopyStatus(''),[task.id]);
  const copyFloatingIdentity=async()=>{
    try{
      await navigator.clipboard.writeText(taskIdentity);
      setIdentityCopyStatus('Identificação da tarefa copiada.');
    }catch{
      setIdentityCopyStatus('Não foi possível copiar automaticamente. Selecione o texto para copiar.');
    }
  };
  React.useEffect(()=>{
    const tabs=processTabsRef.current;
    const selected=tabs?.querySelector<HTMLButtonElement>('button[aria-selected="true"]');
    if(!tabs||!selected||tabs.scrollWidth<=tabs.clientWidth)return;
    const viewport=tabs.getBoundingClientRect();
    const button=selected.getBoundingClientRect();
    if(button.left<viewport.left)tabs.scrollLeft+=button.left-viewport.left;
    else if(button.right>viewport.right)tabs.scrollLeft+=button.right-viewport.right;
  },[task.id,visibleTab]);
  const selectProcessTab=(next:typeof activeTab)=>{
    setActiveTab(next);
    processScrollRef.current?.scrollTo({top:0,behavior:'auto'});
  };
  const handleProcessTabKeyDown=(event:React.KeyboardEvent<HTMLDivElement>)=>{
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return;
    const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"]'));
    if(!buttons.length)return;
    const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
    const target=event.key==='Home'?0:event.key==='End'?buttons.length-1:
      (index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
    event.preventDefault();
    buttons[target]?.focus();
    buttons[target]?.click();
  };
  React.useEffect(()=>{
    if(initialTab)setActiveTab(initialTab);
  },[task.id,initialTab]);
  React.useEffect(()=>{if(inlineRegistrationEditor)setActiveTab('cliente');},[Boolean(inlineRegistrationEditor),task.id]);

  const [fusionPopup,setFusionPopup]=useState<'info'|'actions'|'identity'|'layout'|null>(null);
  const fusionRef=React.useRef<HTMLDivElement>(null);
  const [adminSaveToolbarTarget,setAdminSaveToolbarTarget]=useState<HTMLDivElement|null>(null);
  const [fusionImmersive,setFusionImmersive]=useSessionDraftState(currentUser.id,draftScope,'fusionImmersive',false);
  const [fusionScrolled,setFusionScrolled]=useState(false);
  const [headerIdentityWidth,setHeaderIdentityWidth]=useSessionDraftState<number|null>(currentUser.id,'process-header-layout','identityWidth',null);
  const adjustedIdentityWidth=typeof headerIdentityWidth==='number'?clampIdentityWidth(headerIdentityWidth):null;
  React.useEffect(()=>{
    const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!fusionRef.current?.contains(event.target))setFusionPopup(null);};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setFusionPopup(null);};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[]);
  React.useEffect(()=>{setFusionPopup(null);setFusionScrolled(false);},[task.id]);
  const toggleFusion=(next:'info'|'actions'|'identity'|'layout')=>setFusionPopup(old=>old===next?null:next);
  const [toolbarPreference,setToolbarPreference]=useState(()=>({uid:currentUser.id,order:readProcessToolbar(currentUser.id)}));
  const toolbarOrder=toolbarPreference.uid===currentUser.id?toolbarPreference.order:readProcessToolbar(currentUser.id);
  const [toolbarNotice,setToolbarNotice]=useState('');
  const changeToolbarOrder=(order:typeof toolbarOrder)=>{
    setToolbarPreference({uid:currentUser.id,order});
    setToolbarNotice(saveProcessToolbar(currentUser.id,order)?'Ordem salva neste navegador.':'Ordem aplicada; armazenamento local indisponível.');
  };
  const [commentText, setCommentText] = useSessionDraftState(currentUser.id,draftScope,'commentText','');
  const [commentMention, setCommentMention] = useSessionDraftState(currentUser.id,draftScope,'commentMention','');
  const [createAsPending, setCreateAsPending] = useSessionDraftState(currentUser.id,draftScope,'createAsPending',false);
  const [replyingToCommentId, setReplyingToCommentId] = useSessionDraftState<string | null>(currentUser.id,draftScope,'replyingToCommentId',null);
  const [replyText, setReplyText] = useSessionDraftState(currentUser.id,draftScope,'replyText','');
  const [commentDeletionError,setCommentDeletionError]=useState('');
  const [editingComment,setEditingComment]=useState<{commentId:string;replyId?:string;original:string;draft:string}|null>(null);
  const [commentEditError,setCommentEditError]=useState('');
  const startCommentEdit=(commentId:string,original:string,replyId?:string)=>{
    setCommentEditError('');
    setEditingComment({commentId,replyId,original,draft:original});
  };
  const cancelCommentEdit=()=>{setEditingComment(null);setCommentEditError('');};

  const [expandedPendingEditor,setExpandedPendingEditor]=useState<string>('');
  const [showAddPendingModal, setShowAddPendingModal] = useSessionDraftState(currentUser.id,draftScope,'showAddPendingModal',false);
  const [newPendingDesc, setNewPendingDesc] = useSessionDraftState(currentUser.id,draftScope,'newPendingDesc','');
  const [newPendingAssignee, setNewPendingAssignee] = useSessionDraftState(currentUser.id,draftScope,'newPendingAssignee',currentUser.id);
  const [newPendingDeadline, setNewPendingDeadline] = useSessionDraftState(currentUser.id,draftScope,'newPendingDeadline',
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [newPendingNotes, setNewPendingNotes] = useSessionDraftState(currentUser.id,draftScope,'newPendingNotes','');

  const [showAddDocModal, setShowAddDocModal] = useSessionDraftState(currentUser.id,draftScope,'showAddDocModal',false);
  const [newDocName, setNewDocName] = useSessionDraftState(currentUser.id,draftScope,'newDocName','');
  const [archiveMediumSaving,setArchiveMediumSaving]=useState(false);
  const [archiveMediumError,setArchiveMediumError]=useState('');
  const [newDocMedium,setNewDocMedium]=useState<DocumentMedium>('digital');
  const [documentNameModel,setDocumentNameModel]=useState<'original'|'boleto-iptu'>('original');
  const [iptuYearFirst,setIptuYearFirst]=useState('');
  const [iptuYearLast,setIptuYearLast]=useState('');
  const [iptuQuadra,setIptuQuadra]=useState(task.quadra||'');
  const [iptuLote,setIptuLote]=useState(task.lote||'');
  const [iptuObra,setIptuObra]=useState(task.enterprise||'');
  const [iptuDueDate,setIptuDueDate]=useState('');
  const [selectedDriveFile,setSelectedDriveFile]=useState<File|null>(null);
  const [driveUploading,setDriveUploading]=useState(false);
  const [driveError,setDriveError]=useState('');
  const getBoletoIptuFilename=()=>formatBoletoIptuFilename({
    anoInicial:iptuYearFirst,anoFinal:iptuYearLast,
    quadra:iptuQuadra,lote:iptuLote,obra:iptuObra,vencimento:iptuDueDate
  },selectedDriveFile?.name||'arquivo.pdf');
  const boletoIptuPreview=(()=>{
    if(!selectedDriveFile)return '';
    try{return getBoletoIptuFilename();}catch{return '';}
  })();
  const [newDocNotes, setNewDocNotes] = useSessionDraftState(currentUser.id,draftScope,'newDocNotes','');
  const [selectedDocForVersion, setSelectedDocForVersion] = useState<DocumentItem | null>(null);
  const [versionFile,setVersionFile]=useState<File|null>(null);
  const [versionUploadError,setVersionUploadError]=useState('');
  const [versionUploading,setVersionUploading]=useState(false);
  const [versionNotes, setVersionNotes] = useSessionDraftState(currentUser.id,draftScope,'versionNotes','');

  const [approvalDecision, setApprovalDecision] = useSessionDraftState<ApprovalDecision>(currentUser.id,draftScope,'approvalDecision','aprovado');
  const [approvalJustification, setApprovalJustification] = useSessionDraftState(currentUser.id,draftScope,'approvalJustification','');
  const [approvalError, setApprovalError] = useState('');
  const [approvalForwardingInput,setApprovalForwardingInput]=useState(
   ()=>approvalIsoToLocalDateTime(task.approvalForwardedAt));
  const [approvalForwardingError,setApprovalForwardingError]=useState('');
  const [approvalForwardingSaveState,setApprovalForwardingSaveState]=useState<'idle'|'saving'|'saved'|'removed'>('idle');
  React.useEffect(()=>{
   setApprovalForwardingInput(approvalIsoToLocalDateTime(task.approvalForwardedAt));
   setApprovalForwardingError('');
  },[task.id,task.approvalForwardedAt]);
  const effectiveApproval=effectiveApprovalTime(task,stages,now);
  const [effectiveApprovalInput,setEffectiveApprovalInput]=useState(()=>approvalIsoToLocalDateTime(task.approvalEffectiveRegistration?.approvedAt||effectiveApproval?.at));
  const [effectiveApprovalBusy,setEffectiveApprovalBusy]=useState(false);
  const [effectiveApprovalMessage,setEffectiveApprovalMessage]=useState('');
  React.useEffect(()=>{setEffectiveApprovalInput(approvalIsoToLocalDateTime(task.approvalEffectiveRegistration?.approvedAt||effectiveApproval?.at));},[task.id,task.approvalEffectiveRegistration?.approvedAt,effectiveApproval?.at]);
  React.useEffect(()=>{setEffectiveApprovalMessage('');},[task.id]);

  const [paymentReceiptName, setPaymentReceiptName] = useSessionDraftState(currentUser.id,draftScope,'paymentReceiptName','');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const currentStage = stages.find((s) => s.id === task.currentStageId);
  const postApprovalReview=afterApproval(task,stages);
  const reviewMode=stageReviewMode(task,stages);
  const finalReview=reviewMode==='final';
  const reviewTask=reviewMode==='payment'||reviewMode==='settlement'||reviewMode==='final'?ensurePostApprovalPendings(task,new Date().toISOString()):postApprovalReview&&reviewMode!=='inactive'?ensureJudicialPaymentCategoryPending(task,new Date().toISOString()):task;
  const reviewLabel=finalReview?'Revisão final':reviewMode==='payment'?'Revisão de pagamento':reviewMode==='settlement'?'Revisão de liquidação':reviewMode==='approval'?'Revisão de aprovação':reviewMode==='correction'?'Revisão de correção':'Revisão';
  const operationalPendings=visibleProcessPendings(task,stages);
  const visiblePendings=[...operationalPendings,...exportCompletenessPendings(task,stages)];
  const awaitingApproval=isAwaitingApprovalForwarding(task,stages);
  const missingForwardingDate=missingApprovalForwardingDateTime(task,stages);
  const approvalNextStage=stages.find(s=>s.order>(currentStage?.order||0))||
    stages.find(s=>s.id==='stage-7')||stages.find(s=>s.id==='stage-8');
  const approvalRequiresPaymentDetails=approvalDecision==='aprovado'&&isPaymentSchedulingStage(approvalNextStage);
  const postApprovalStage = isStageAfterApproval(task.currentStageId, stages);
  const isSlaActive = !isTaskSlaExempt(task, stages);
  const sla = calculateProcessSLA(task, stages, now);
  const forecast = forecastProcessCompletion(task, completionHistory, now, ANALYSIS_START_COMMENT_ID, stages);
  const formatForecastDate = (date: number) => formatDateTime(new Date(date).toISOString());
  const showCommissionSaleCancellationObservation = shouldShowCommissionObservationInStage(task, stages);
  const adminTabPending = !isAdministrativeCancellationComplete(task,stages,now);
  const reviewTabPending = reviewMode==='pre'?!isAdministrativeReviewComplete(task):reviewMode==='inactive'?false:visiblePendings.some(p=>p.id.startsWith('post-approval:')||p.id.startsWith('review-pending:')||p.id===PROCESS_FOLDER_PATH_PENDING_ID||p.id===APPROVAL_FORWARDING_PENDING_ID);

  // A Central de Notificações é a única superfície de avisos do processo.
  // O identificador estável evita repetição e preserva a marcação de leitura.
  React.useEffect(()=>{
    if(!showCommissionSaleCancellationObservation||!onProcessNotification)return;
    onProcessNotification({
      id:'process-commission-observation-'+task.id+'-'+task.currentStageId,
      taskId:task.id,
      processNumber:task.processNumber,
      type:'pending',
      title:'Observação após aprovação',
      message:COMMISSION_SALE_CANCELLATION_OBSERVATION+
        ' Esta é uma orientação para conferência manual. O FLOWTASK não altera automaticamente o cadastro da venda.',
      createdAt:new Date().toISOString(),
      read:false,
      severity:'warning',
    });
  },[onProcessNotification,task.id,task.processNumber,task.currentStageId,
    showCommissionSaleCancellationObservation]);

  const toggleSlaPause = () => {
    if (!isSlaActive||!canPauseSla) return;
    const stamp=new Date().toISOString();
    if(!task.slaPause?.pausedAt){
      const reason=window.prompt('Motivo obrigatório para pausar o SLA desta etapa:')?.trim();
      if(!reason)return;
      onUpdateTask({...task,slaPause:{pausedAt:stamp,totalPausedMs:task.slaPause?.totalPausedMs||0,reason},auditLogs:[{id:'aud-sla-pause-'+Date.now(),taskId:task.id,processNumber:task.processNumber,timestamp:stamp,user:currentUser.name,action:'SLA pausado',details:reason},...task.auditLogs]});
    }else{
      const duration=calculateWorkingMsBetween(task.slaPause.pausedAt,stamp);
      const total=(task.slaPause.totalPausedMs||0)+duration;
      onUpdateTask({...task,slaPause:{totalPausedMs:total},currentStageDeadlineAt:addWorkingMs((awaitingApproval&&task.approvalForwardedAt)||task.currentStageStartedAt||task.processCalculationDate||task.openedAt,48*3600000+total).toISOString(),auditLogs:[{id:'aud-sla-resume-'+Date.now(),taskId:task.id,processNumber:task.processNumber,timestamp:stamp,user:currentUser.name,action:'SLA retomado',details:'Tempo pausado: '+Math.ceil(duration/60000)+' minuto(s)'},...task.auditLogs]});
    }
  };
  const recordAudit = (action: string, previousValue?: string, newValue?: string, details?: string) => {
    return {
      id: `aud-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      taskId: task.id,
      processNumber: task.processNumber,
      timestamp: new Date().toISOString(),
      user: currentUser.name,
      action,
      previousValue,
      newValue,
      details,
    };
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    const mentionsList: string[] = [];
    const mentioned=commentMention?resolveDirectoryPerson(personDirectory,commentMention):undefined;
    if(commentMention&&!mentioned){window.alert('Selecione uma pessoa ativa no diretório.');return;}
    if(mentioned)mentionsList.push(mentioned.name);

    const newComment: CommentItem = {
      id: `comm-${Date.now()}`,
      authorName: currentUser.name,
      authorId: currentUser.id,
      authorRole: currentUser.role,
      content: commentText.trim(),
      createdAt: new Date().toISOString(),
      isResolved: false,
      mentions: mentionsList.length > 0 ? mentionsList : undefined,
      ...(mentioned?{mentionIds:[mentioned.id]}:{}),
    };

    if(!createAsPending&&task.comments.some(existing=>safeDuplicateComment(task,existing,newComment))){
      setCommentDeletionError('Comentário equivalente já registrado nesta sequência. A duplicidade foi evitada.');setCommentText('');setCommentMention('');return;
    }
    let updatedPendings = [...task.pendings];
    if (createAsPending) {
      updatedPendings.push({
        id: `pend-${Date.now()}`,
        description: `[Gerado por comentário] ${commentText.trim()}`,
        assignee: mentioned?.name || currentResponsible?.name || task.currentAssignee,
        ...((mentioned?.id||currentResponsible?.id)?{assigneeId:mentioned?.id||currentResponsible?.id}:{}),
        createdAt: new Date().toISOString(),
        deadline: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        status: 'pendente',
        stageId: task.currentStageId,
        stageName: currentStage?.name,
      });
    }

    const updatedTask: ProcessTask = {
      ...task,
      comments: [newComment, ...task.comments],
      pendings: updatedPendings,
      auditLogs: [
        recordAudit('Comentário Adicionado', undefined, commentText.substring(0, 60)),
        ...task.auditLogs,
      ],
    };

    onUpdateTask(updatedTask);
    setCommentText('');
    setCommentMention('');
    setCreateAsPending(false);
  };

  const handleAddReply = (parentId: string) => {
    if (!replyText.trim()) return;

    const replyItem: CommentItem = {
      id: `rep-${Date.now()}`,
      authorName: currentUser.name,
      authorId: currentUser.id,
      authorRole: currentUser.role,
      content: replyText.trim(),
      createdAt: new Date().toISOString(),
      isResolved: false,
      parentId,
    };

    const updatedComments = task.comments.map((c) => {
      if (c.id === parentId) {
        return {
          ...c,
          replies: [...(c.replies || []), replyItem],
        };
      }
      return c;
    });

    const updatedTask: ProcessTask = {
      ...task,
      comments: updatedComments,
      auditLogs: [
        recordAudit('Resposta a Comentário', undefined, replyText.substring(0, 60)),
        ...task.auditLogs,
      ],
    };

    onUpdateTask(updatedTask);
    setReplyingToCommentId(null);
    setReplyText('');
  };

  const handleEditComment=()=>{
    if(!editingComment)return;
    try{
      const updated=editProcessComment(
        task,editingComment.commentId,currentUser,editingComment.original,
        editingComment.draft,editingComment.replyId
      );
      if(updated!==task && onUpdateTask(updated)===false){
        setCommentEditError('Não foi possível salvar. Confira sua permissão e a sincronização.');
        return;
      }
      cancelCommentEdit();
    }catch(error){
      setCommentEditError(error instanceof Error?error.message:'Falha ao editar comentário.');
    }
  };
  const renderCommentEditor=(commentId:string,replyId?:string)=>{
    if(!editingComment||editingComment.commentId!==commentId||editingComment.replyId!==replyId)return null;
    return <div className="mt-2 space-y-2" data-collab-field={replyId?'comments.reply.edit':'comments.comment.edit'}>
      <textarea aria-label={replyId?'Editar texto da resposta':'Editar texto do comentário'}
        maxLength={4000} rows={4} value={editingComment.draft}
        onChange={event=>setEditingComment(previous=>previous?{...previous,draft:event.target.value}:previous)}
        className="w-full rounded-lg border border-indigo-300 bg-white p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"/>
      {commentEditError&&<p role="alert" className="text-xs font-semibold text-rose-700">{commentEditError}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleEditComment} disabled={!editingComment.draft.trim()||editingComment.draft.trim()===editingComment.original}
          className="rounded-md bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40">Salvar alteração</button>
        <button type="button" onClick={cancelCommentEdit}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700">Cancelar</button>
      </div>
    </div>;
  };

  const handleDeleteComment=(commentId:string,replyId?:string)=>{
    const parent=task.comments.find(comment=>comment.id===commentId);
    if(!parent || !canDeleteProcessComment(parent,currentUser,replyId)){
      setCommentDeletionError('Você não possui permissão para excluir este comentário ou resposta.');
      return;
    }
    const count=replyId?0:(parent.replies?.length||0);
    const message=replyId
      ?'Excluir esta resposta? Esta ação não pode ser desfeita.'
      :count>0
        ?'Excluir este comentário e suas '+count+' resposta(s)? Esta ação não pode ser desfeita.'
        :'Excluir este comentário? Esta ação não pode ser desfeita.';
    if(!window.confirm(message))return;
    try{
      const updated=deleteProcessComment(task,commentId,currentUser,replyId);
      if(onUpdateTask(updated)===false){
        setCommentDeletionError('Não foi possível excluir o comentário. Confira suas permissões.');
        return;
      }
      setCommentDeletionError('');
      if(replyingToCommentId===commentId && !replyId){setReplyingToCommentId(null);setReplyText('');}
    }catch(error){
      setCommentDeletionError(error instanceof Error?error.message:'Erro ao excluir comentário.');
    }
  };

  const handleToggleCommentResolved = (commentId: string) => {
    const updatedComments = task.comments.map((c) => {
      if (c.id === commentId) {
        const nextState = !c.isResolved;
        return {
          ...c,
          isResolved: nextState,
          resolvedAt: nextState ? new Date().toISOString() : undefined,
          resolvedBy: nextState ? currentUser.name : undefined,
        };
      }
      return c;
    });

    const updatedTask: ProcessTask = {
      ...task,
      comments: updatedComments,
    };
    onUpdateTask(updatedTask);
  };

  const handleCreatePending = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPendingDesc.trim()) return;
    const responsible=resolveDirectoryPerson(personDirectory,newPendingAssignee);
    if(!responsible){window.alert('Selecione um responsável ativo no diretório.');return;}

    const newPending: PendingItem = {
      id: `pend-${Date.now()}`,
      description: newPendingDesc.trim(),
      assignee: responsible.name,
      assigneeId: responsible.id,
      createdAt: new Date().toISOString(),
      deadline: new Date(newPendingDeadline).toISOString(),
      status: 'pendente',
      notes: newPendingNotes.trim() || undefined,
      stageId: task.currentStageId,
      stageName: currentStage?.name,
    };

    const updatedTask: ProcessTask = {
      ...task,
      pendings: [...pendingsWithSavedReview(task), newPending],
      auditLogs: [
        recordAudit('Pendência Criada', undefined, newPendingDesc.trim()),
        ...task.auditLogs,
      ],
    };

    onUpdateTask(updatedTask);
    setShowAddPendingModal(false);
    setNewPendingDesc('');
    setNewPendingNotes('');
  };

  const savePendingInformation=async(pendingId:string,value:string,expected:string):Promise<boolean>=>{
    if(!canEditAdmin||isExportCompletenessPending(pendingId)||!value.trim()||value.length>3000)return false;
    const pending=visiblePendings.find(p=>p.id===pendingId);
    if(!pending||pendingInformationValue(task,pending)!==expected)return false;
    const isReview=pendingId.startsWith('review-pending:');
    if(isReview&&postApprovalReview)return false;
    const conference=task.adminCancellationData?.conferenceData;
    if(isReview&&!conference)return false;
    const nextConference=isReview&&conference?patchPendingConference(conference,pending,value):conference;
    const existing=task.pendings||[];
    const notePatch=pendingInformationField(pending)==='notes'?{notes:value}:{};
    const nextPending={...pending,...notePatch};
    const updated:ProcessTask={
     ...task,
     ...(isReview&&nextConference&&task.adminCancellationData?{adminCancellationData:{...task.adminCancellationData,conferenceData:nextConference}}:{}),
     pendings:existing.some(p=>p.id===pendingId)?existing.map(p=>p.id===pendingId?{...p,...notePatch}:p):[...existing,nextPending],
     auditLogs:[recordAudit('Informação da pendência atualizada',expected,value,'Pendência: '+pendingId+'; status preservado.'),...(task.auditLogs||[])],
    };
    if(isReview&&nextConference!==conference)return Boolean(await onSaveAdminTaskConfirmed?.(updated));
    // General updates acknowledge local acceptance; cloud synchronization is tracked separately.
    return onUpdateTask(updated)===true;
  };
  const handleUpdatePendingStatus = (pendingId: string, status: PendingStatus) => {
    if(!canEditAdmin||isExportCompletenessPending(pendingId))return;
    if(postApprovalReview&&pendingId.startsWith('review-pending:')){window.alert('O checklist anterior está preservado. Utilize a revisão da etapa atual.');return;}
    if(pendingId===APPROVAL_FORWARDING_PENDING_ID){
     selectProcessTab('aprovacao');
     return; // Só uma data/hora válida conclui esta pendência, não o botão Concluir.
    }
    if(pendingId===PROCESS_FOLDER_PATH_PENDING_ID&&status==='concluida'&&missingProcessFolderPath(task)){
      setActiveTab('documentos');
      return;
    }
    const pending=pendingsWithSavedReview(reviewTask,stages).find(item=>item.id===pendingId);
    if(pending?.status==='cancelada'&&status==='concluida')return;
    if(!pending){window.alert('Pendência não encontrada. Atualize o processo.');return;}
    let confirmationNote:string|undefined;
    let debtSignature:string|undefined;
    if(status==='concluida'&&pendingId===TAX_CONTROL_DEBT_PENDING_ID){
      if(!taxDebtPendingApplies(task,stages))return;
      debtSignature=taxDebtRegistrationSignature(task);
      const evidence=window.prompt('Confirme que os débitos informados foram lançados no Controle de Tributos. Informe a referência do lançamento ou da conferência:');
      if(!evidence?.trim()||!debtSignature)return;
      confirmationNote='Lançamento no Controle de Tributos confirmado. Referência: '+evidence.trim().slice(0,1000);
    }
    if(pendingId.startsWith(PAYMENT_SCHEDULING_PENDING_PREFIX)){setActiveTab('pagamento');return;}
    if(pendingId.startsWith(FINANCIAL_PENDING_PREFIX)){
      const requirement=unilateralFinancialRequirements(reviewTask).find(r=>r.id===pendingId);
      if(!requirement||status!=='concluida'||!requirement.review){setActiveTab(requirement?.blockingReview?'admin':'pagamento');return;}
      const evidence=window.prompt('Registre a situação dos débitos, destinação do saldo disponível e referência da evidência ou comprovante. Não declare quitação sem comprovação.');
      if(!evidence?.trim())return;
      confirmationNote='Conferência financeira '+requirement.fingerprint+' | '+evidence.trim();
    }
    if(status==='concluida'&&pendingId===JUDICIAL_PAYMENT_CATEGORY_ID){
      if(task.category!=='Acordo Jurídico'||!postApprovalReview)return;
      const evidence=window.prompt('Confirme a categoria '+JUDICIAL_PAYMENT_CATEGORY+' no processo de pagamento já lançado e a inserção de um novo comentário oficial. Informe o número do processo de pagamento ou referência da conferência:');
      if(!evidence?.trim())return;
      confirmationNote='Categoria '+JUDICIAL_PAYMENT_CATEGORY+' conferida; novo comentário oficial registrado. Referência: '+evidence.trim();
    }
    if(status==='concluida'&&pendingId===CAPYS_ID){if(task.category==='Acordo Jurídico'){const evidence=window.prompt('Confirme que o comentário de cancelamento foi registrado na venda, na categoria Cancelamento. Informe a referência ou identificação do registro:');if(!evidence?.trim())return;confirmationNote='Comentário na venda — categoria Cancelamento: '+evidence.trim();}else{const destination=officialCommentDestination(task.category);const recipient=window.prompt(`Confirme o comentário efetivamente inserido no ${destination} e informe o nome do destinatário responsável:`);if(!recipient?.trim())return;confirmationNote=`Destinatário ${destination}: `+recipient.trim();}}
    if(status==='concluida'&&isStatus52(pending)&&!window.confirm('Confirma a inclusão efetiva do Status de Cobrança — Cód. 52 — SPE CANCELADA UNILATERAL?'))return;
    const conference=task.adminCancellationData?.conferenceData;
    let nextConference=conference;
    if(status==='concluida'&&pendingId.startsWith('review-pending:')){
      if(!conference){window.alert('Revisão não encontrada. Atualize o processo.');return;}
      try{nextConference=resolveReviewPendingInConference(conference,pendingId);}
      catch(error){window.alert(error instanceof Error?error.message:'Falha ao identificar a pendência da revisão.');return;}
    }
    const updatedPendings = pendingsWithSavedReview(reviewTask).map(p=>p.id===pendingId
      ?{...p,status,completedAt:status==='concluida'?new Date().toISOString():undefined,...(confirmationNote?{notes:confirmationNote}:{}),...(debtSignature?{taxDebtRegistrationSignature:debtSignature}:{})}
      :p);
    const updatedTask: ProcessTask = {
      ...task,
      ...(nextConference!==conference&&nextConference?{
        adminCancellationData:{...task.adminCancellationData!,conferenceData:nextConference}
      }:{}),
      pendings:updatedPendings,
      auditLogs:[
        recordAudit('Atualização de Pendência',pending.status,status,
          pendingId.startsWith('review-pending:')
            ?'Conclusão sincronizada também com a Revisão; sem alteração de documentos ou comprovantes.':debtSignature?confirmationNote+' | Débitos: '+debtSignature:undefined),
        ...task.auditLogs,
      ],
    };
    onUpdateTask(updatedTask);
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if(driveUploading||!canEditAdmin)return;
    setDriveError('');
    if(newDocMedium==='fisico'){
      setDriveUploading(true);
      try{
        const newDoc=createPhysicalDocument({id:crypto.randomUUID(),name:newDocName,notes:newDocNotes,actor:currentUser.name,stageName:currentStage?.name||'Geral',at:new Date().toISOString()});
        const saved=await onUpdateTask({...task,documents:[...task.documents,newDoc],auditLogs:[recordAudit('Registro de documento físico',undefined,newDoc.name),...task.auditLogs]});
        if(saved===false)throw Error('Registro não confirmado.');
        setShowAddDocModal(false);setNewDocName('');setNewDocNotes('');setSelectedDriveFile(null);
      }catch(error){setDriveError(error instanceof Error?error.message:'Falha ao registrar documento físico.');}
      finally{setDriveUploading(false);}
      return;
    }
    if(!selectedDriveFile){setDriveError('Selecione o arquivo digital.');return;}
    let filename:string;
    try{
      filename=documentNameModel==='boleto-iptu'
        ? getBoletoIptuFilename()
        : normalizeAttachmentFilename(newDocName,selectedDriveFile.name);
    }catch(error){
      setDriveError(error instanceof Error?error.message:'Nome do documento inválido.');
      return;
    }
    setDriveUploading(true);
    try{
      const result=await uploadProcessAttachment(selectedDriveFile,task.processNumber,filename);
      const now=new Date().toISOString();
      const newDoc: DocumentItem & {driveFileId:string;driveUrl:string}={
        id:'drive-'+result.id,name:filename,medium:'digital',
        fileType:selectedDriveFile.type==='application/pdf'?'pdf':'outro',
        size:(selectedDriveFile.size/1048576).toFixed(2)+' MB',
        uploadedAt:now,uploadedBy:currentUser.name,stageName:currentStage?.name||'Geral',
        version:1,notes:newDocNotes.trim()||undefined,
        versionHistory:[{version:1,uploadedAt:now,uploadedBy:currentUser.name,stageName:currentStage?.name||'Geral',notes:newDocNotes.trim()||'Arquivo enviado ao Google Drive',size:(selectedDriveFile.size/1048576).toFixed(2)+' MB',url:result.url}],
        driveFileId:result.id,driveUrl:result.url
      };
      const saved=await onUpdateTask({...task,documents:[...task.documents,newDoc],auditLogs:[recordAudit('Documento enviado ao Google Drive',undefined,newDoc.name),...task.auditLogs]});
      if(saved===false)throw Error('Arquivo enviado, mas o cadastro não foi confirmado.');
      setShowAddDocModal(false);setNewDocName('');setNewDocNotes('');setSelectedDriveFile(null);setDocumentNameModel('original');
    }catch(e){setDriveError(e instanceof Error?e.message:'Falha ao enviar ao Google Drive.');}
    finally{setDriveUploading(false);}
  };

  const handleAddDocumentVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!selectedDocForVersion||!versionFile||versionUploading||!canEditAdmin)return;
    const doc=selectedDocForVersion;
    const version=doc.version+1;
    setVersionUploading(true);
    setVersionUploadError('');
    try{
      const result=await uploadProcessAttachment(versionFile,task.processNumber);
      const uploadedAt=new Date().toISOString();
      const size=(versionFile.size/1048576).toFixed(2)+' MB';
      const stageName=currentStage?.name||'Geral';
      const notes=versionNotes.trim();
      const previousUrl='driveUrl' in doc&&typeof doc.driveUrl==='string'?doc.driveUrl:doc.url;
      const history=doc.versionHistory.map(record=>record.version===doc.version&&!record.url&&previousUrl
        ?{...record,url:previousUrl}:record);
      const record={version,uploadedAt,uploadedBy:currentUser.name,stageName,notes,size,url:result.url};
      const updated={...doc,...record,fileType:versionFile.type==='application/pdf'?'pdf':'outro',
        driveFileId:result.id,driveUrl:result.url,versionHistory:[record,...history]};
      const saved=onUpdateTask({...task,documents:task.documents.map(item=>item.id===doc.id?updated:item),
        auditLogs:[recordAudit('Nova Versão de Documento',`v${doc.version}`,`v${version} para ${doc.name}`),...task.auditLogs]});
      if(saved===false)throw Error('Arquivo enviado, mas o processo não confirmou a atualização.');
      setSelectedDocForVersion(null);
      setVersionFile(null);
      setVersionNotes('');
    }catch(error){
      setVersionUploadError(error instanceof Error?error.message:'Falha ao enviar a versão ao Google Drive.');
    }finally{
      setVersionUploading(false);
    }
  };

  const saveApprovalForwardingDateTime=async(remove=false)=>{
    if(approvalForwardingSaveState==='saving'||effectiveApprovalBusy)return;
    setApprovalForwardingError('');
    setApprovalForwardingSaveState('idle');
    if(!canEditAdmin){setApprovalForwardingError('Sem permissão para editar o processo.');return;}
    const iso=remove?undefined:approvalLocalDateTimeToIso(approvalForwardingInput.trim())||undefined;
    if(!remove&&!iso){setApprovalForwardingError('Informe a data e a hora válidas do encaminhamento.');return;}
    if(iso&&Date.parse(iso)>Date.now()+60_000){
      setApprovalForwardingError('A data e a hora de encaminhamento não podem estar no futuro.');
      return;
    }
    if(iso&&task.approvalEffectiveRegistration&&Date.parse(iso)>Date.parse(task.approvalEffectiveRegistration.approvedAt)){setApprovalForwardingError('O envio não pode ser posterior à aprovação efetiva registrada.');return;}
    if(!onSaveApprovalForwardingConfirmed){
      setApprovalForwardingError('Não foi possível confirmar a conexão para salvar.');
      return;
    }
    if(remove&&(!task.approvalForwardedAt||!window.confirm('Apagar a data e hora do envio para aprovação?')))return;
    const stamp=new Date().toISOString();
    const updated=synchronizeApprovalForwardingPending({
      ...task,approvalForwardedAt:iso,approvalForwardedBy:remove?undefined:currentUser.name,
    },stages,stamp,task);
    setApprovalForwardingSaveState('saving');
    try{
      const confirmed=await onSaveApprovalForwardingConfirmed({...updated,
        comments:approvalTimeComments(updated,currentUser,'forward',task.approvalForwardedAt,iso,stamp,'comment-approval-forward-'+crypto.randomUUID()),auditLogs:[
        recordAudit(remove?'Data e hora de encaminhamento removidas':
          task.approvalForwardedAt?'Data e hora de encaminhamento editadas':'Registro de Encaminhamento para Aprovação',
          task.approvalForwardedAt||'Não informado',iso||'Não informado','Alteração na aba Aprovação'),
        ...(task.auditLogs||[]),
      ]});
      if(confirmed){
        setApprovalForwardingSaveState(remove?'removed':'saved');
      }else{
        setApprovalForwardingSaveState('idle');
        setApprovalForwardingError('O Firestore não confirmou o salvamento. Confira o registro antes de continuar.');
      }
    }catch(error){
      setApprovalForwardingSaveState('idle');
      setApprovalForwardingError('Falha ao salvar no Firestore: '+(error instanceof Error?error.message:String(error)));
    }
  };

  const saveEffectiveApproval=async(remove=false)=>{
    if(!canDecideApproval||!onSaveEffectiveApprovalTime||effectiveApprovalBusy)return;
    if(!remove&&missingApprovalForwardingDateTime(task,stages)){setEffectiveApprovalMessage('Salve primeiro a data e hora do encaminhamento para aprovação.');return;}
    const iso=remove?undefined:approvalLocalDateTimeToIso(effectiveApprovalInput.trim())||undefined;
    const error=remove?'':!iso?'Informe data e hora válidas da aprovação.':validateEffectiveApprovalTime(task,iso,new Date());
    if(error){setEffectiveApprovalMessage(error);return;}
    if(remove&&!window.confirm('Remover a data e hora informadas manualmente? O histórico de decisões permanece intacto.'))return;
    setEffectiveApprovalBusy(true);setEffectiveApprovalMessage('');
    try{
      if(!remove&&awaitingApproval&&!approvalNextStage)throw Error('Configure a etapa seguinte antes de aprovar.');
      const ok=await onSaveEffectiveApprovalTime(task,iso,(latest,at)=>
        buildApprovalDecision(latest,stages,currentUser,'aprovado','Aprovação registrada pela data e hora efetiva.',at));
      setEffectiveApprovalMessage(ok?(remove?'Registro manual removido.':awaitingApproval?'Processo aprovado e data e hora confirmadas.':'Data e hora da aprovação salvas no Firestore.'):'O Firestore não confirmou a gravação.');
    }catch(error){setEffectiveApprovalMessage(error instanceof Error?error.message:String(error));}
    finally{setEffectiveApprovalBusy(false);}
  };

  const saveExportPending=async(p:PendingItem,value:string):Promise<boolean>=>{
    if(!canEditAdmin||!exportCompletenessPendings(task,stages).some(item=>item.id===p.id))return false;
    const spec=exportPendingEditorSpec(p.id,task);
    if(spec?.kind==='approval'){
     if(!canDecideApproval||!onSaveEffectiveApprovalTime)throw Error('Sem permissão para registrar a aprovação.');
     if(missingApprovalForwardingDateTime(task,stages))throw Error('Informe primeiro o encaminhamento para aprovação.');
     const iso=approvalLocalDateTimeToIso(value);
     const error=iso?validateEffectiveApprovalTime(task,iso,new Date()):'Informe data e hora válidas.';
     if(error||!iso)throw Error(error);
     if(awaitingApproval&&!approvalNextStage)throw Error('Configure a etapa seguinte antes de aprovar.');
     if(awaitingApproval&&!window.confirm('Registrar a aprovação efetiva e avançar o processo?'))return false;
     return onSaveEffectiveApprovalTime(task,iso,awaitingApproval?(latest,at)=>buildApprovalDecision(latest,stages,currentUser,'aprovado','Aprovação registrada pela pendência de exportação.',at):undefined);
    }
    if(spec?.kind==='forward'){
     const iso=approvalLocalDateTimeToIso(value);
     if(!iso||Date.parse(iso)>Date.now()||task.approvalEffectiveRegistration&&Date.parse(iso)>Date.parse(task.approvalEffectiveRegistration.approvedAt))throw Error('Informe data e hora válidas, anteriores à aprovação e sem horário futuro.');
     if(!onSaveApprovalForwardingConfirmed)return false;
     const stamp=new Date().toISOString();
     const updated=synchronizeApprovalForwardingPending({...task,approvalForwardedAt:iso,approvalForwardedBy:currentUser.name},stages,stamp,task);
     return onSaveApprovalForwardingConfirmed({...updated,comments:approvalTimeComments(updated,currentUser,'forward',task.approvalForwardedAt,iso,stamp,'comment-approval-forward-'+crypto.randomUUID()),auditLogs:[recordAudit('Encaminhamento informado na pendência',task.approvalForwardedAt,iso),...(task.auditLogs||[])]});
    }
    return Boolean(await onSaveExportPendingValue?.(task,p.id,value));
  };

  const handleSubmitApproval = (e: React.FormEvent) => {
    e.preventDefault();
    setApprovalError('');
    if(!canDecideApproval){setApprovalError('Sem permissão para decidir a aprovação.');return;}
    if(approvalForwardingSaveState==='saving'||effectiveApprovalBusy)return;
    if(missingApprovalForwardingDateTime(task,stages)){
     setApprovalError('Pendência obrigatória: registre e salve a data e hora do encaminhamento para aprovação nesta aba antes de decidir.');
     return;
    }

    if (approvalDecision !== 'aprovado' && !approvalJustification.trim()) {
      setApprovalError('A justificativa é obrigatória para Reprovação ou Solicitação de Correção.');
      return;
    }
    onUpdateTask(buildApprovalDecision(task,stages,currentUser,approvalDecision,approvalJustification));
    setApprovalJustification('');
  };

  const handleConfirmPayment = () => {
    if (!task.payment) return;

    const receiptName = paymentReceiptName.trim() || 'Comprovante_Bancario_Liquidacao.pdf';
    const nowIso = new Date().toISOString();

    const paidStage = stages.find((s) => s.name.toLowerCase().includes('pagamento realizado') || s.id === 'stage-10');
    const targetStageId = paidStage?.id || 'stage-10';
    const targetStageName = paidStage?.name || 'Pagamento Realizado';
    const timerDeadlineAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

    const prevTimerElapsed = Date.now() - new Date(task.currentStageStartedAt).getTime();
    const prevTimerOverdue = prevTimerElapsed > 48 * 3600 * 1000;

    const updatedTimers = task.timers.map((t) => {
      if (t.status === 'em_andamento') {
        return {
          ...t,
          status: prevTimerOverdue ? ('concluido_com_atraso' as const) : ('concluido_no_prazo' as const),
          endedAt: nowIso,
          endedBy: currentUser.name,
          elapsedMs: prevTimerElapsed,
          reason: 'Comprovante anexado e pagamento liquidado.',
        };
      }
      return t;
    });

    updatedTimers.push({
      id: `timer-${Date.now()}`,
      stageId: targetStageId,
      stageName: targetStageName,
      startedAt: nowIso,
      deadlineAt: timerDeadlineAt,
      status: 'em_andamento',
      elapsedMs: 0,
      previousStageName: currentStage?.name,
    });

    const updatedDoc: DocumentItem = {
      id: `doc-${Date.now()}`,
      name: receiptName,
      fileType: 'pdf',
      size: '520 KB',
      uploadedAt: nowIso,
      uploadedBy: currentUser.name,
      stageName: 'Pagamento Realizado',
      version: 1,
      notes: 'Comprovante de pagamento bancário autenticado',
      versionHistory: [
        {
          version: 1,
          uploadedAt: nowIso,
          uploadedBy: currentUser.name,
          stageName: 'Pagamento Realizado',
          size: '520 KB',
        },
      ],
    };

    const updatedTask: ProcessTask = {
      ...task,
      currentStageId: targetStageId,
      currentStageStartedAt: nowIso,
      currentStageDeadlineAt: timerDeadlineAt,
      payment: {
        ...task.payment,
        status: 'pago',
        paidAt: nowIso,
        receiptAttachment: {
          name: receiptName,
          uploadedAt: nowIso,
          size: '520 KB',
        },
      },
      documents: [...task.documents, updatedDoc],
      timers: updatedTimers,
      history: [
        {
          id: `hist-${Date.now()}`,
          timestamp: nowIso,
          user: currentUser.name,
          previousStageName: currentStage?.name || '',
          newStageName: targetStageName,
          reason: 'Comprovante de pagamento anexado com sucesso.',
          previousTimerDurationMs: prevTimerElapsed,
          completedOnTime: !prevTimerOverdue,
          newDeadline: timerDeadlineAt,
        },
        ...task.history,
      ],
      auditLogs: [
        recordAudit('Pagamento Liquidado', currentStage?.name, targetStageName, `Comprovante: ${receiptName}`),
        ...task.auditLogs,
      ],
    };

    onUpdateTask(updatedTask);
  };

  const handleUpdateDistrato = async (distratoData: DistratoScreenData) => {
    const updatedTask: ProcessTask = {
      ...synchronizeDistratoToAdministrative(task,distratoData),
      auditLogs: [
        recordAudit(
          'Tela de Distrato Atualizada',
          undefined,
          distratoData.bilateralRetention?`Total pago: ${distratoData.totalPaidAmount}, Valor do contrato: ${distratoData.bilateralRetention.contractAmount}, Retenção contratual: R$ ${contractualRetentionAmount(distratoData,distratoData.calculatedRetentionAmount)} (${retentionEquivalentPercent(distratoData.bilateralRetention.base==='paid'?distratoData.totalPaidAmount:distratoData.bilateralRetention.contractAmount,contractualRetentionAmount(distratoData,distratoData.calculatedRetentionAmount))?.toLocaleString('pt-BR',{maximumFractionDigits:6})??'Sem base'}% ${distratoData.bilateralRetention.base==='paid'?'do valor pago':'do contrato'}), Fruição: R$ ${distratoData.bilateralRetention.fruitionAmount}, Total retido: R$ ${distratoData.calculatedRetentionAmount}`:
          `Total pago: ${distratoData.totalPaidAmount}, Retenção total: ${effectiveRetentionPercent(distratoData)?.toLocaleString('pt-BR',{maximumFractionDigits:6})??'Sem base'}% · R$ ${distratoData.calculatedRetentionAmount} (${distratoData.retentionMode==='fixed'?'valor fixo; adicionais não somados':(distratoData.retentionEntries?.length||0)+' adicionais'})`
        ),
        ...task.auditLogs,
      ],
    };
    return onSaveAdminTaskConfirmed ? onSaveAdminTaskConfirmed(saveStageOfficialComment(updatedTask,currentStage,currentUser,new Date().toISOString())) : false;
  };

  const handleUpdateAddendum = async (addendumData: DistratoScreenData) => {
    if(task.category!=='Acordo Jurídico'||!canEditAdmin||!onSaveAdminTaskConfirmed)return false;
    if(JSON.stringify(task.addendumData)===JSON.stringify(addendumData))return true;
    return onSaveAdminTaskConfirmed({...task,addendumData,auditLogs:[
      recordAudit('Tela de Aditivo Atualizada',undefined,`Total pago: ${addendumData.totalPaidAmount}; Retenção: ${addendumData.calculatedRetentionAmount}; Saldo: ${addendumData.totalToReceive}`),
      ...task.auditLogs,
    ]});
  };

  const handleUpdateAgreement = (
    agreementData: SettlementAgreementData,
    updatedTaskPartial?: Partial<ProcessTask>
  ) => {
    const updatedTask: ProcessTask = {
      ...task,
      ...updatedTaskPartial,
      agreementData,
      auditLogs: [
        recordAudit(
          'Acordo Jurídico Atualizado',
          undefined,
          `Valor: ${agreementData.agreementAmount}, Parcelas: ${agreementData.installmentsCount}`
        ),
        ...task.auditLogs,
      ],
    };
    onUpdateTask(updatedTask);
  };

  const [reviewForwarding,setReviewForwarding]=React.useState(false);
  const [reviewForwardError,setReviewForwardError]=React.useState('');
  const [reviewOffer,setReviewOffer]=React.useState<string>();
  const reviewDecision=savedReviewForwardingOffer(task,stages);
  const reviewDestination=reviewDecision.destination;
  const reviewForCorrection=reviewDecision.kind==='correction';
  const [reviewSaveFeedback,setReviewSaveFeedback]=React.useState<{taskId:string;state:'saving'|'saved'|'error';message?:string}>();
  const handleUpdateAdminCancellation = async (
    adminCancellationData: AdministrativeCancellationData,
    updatedTaskPartial?: Partial<ProcessTask>,
    savedFromReview = false,
    reviewComment?:string
  ) => {
    if(savedFromReview&&reviewSaveFeedback?.taskId===task.id&&reviewSaveFeedback.state==='saving')return false;
    const photoReview=adminCancellationData.conferenceData?.documents?.find(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID);
    const confirmPhoto=savedFromReview&&task.category!=='Distrato Bilateral'&&photoReview&&inspectionPhotoReviewSatisfied(task,photoReview);
    const updatedTask: ProcessTask = {
      ...task,
      ...updatedTaskPartial,
      ...(confirmPhoto?{customFields:{...task.customFields,...updatedTaskPartial?.customFields,'Foto da vistoria no sistema':'Sim'}}:{}),
      ...(savedFromReview&&reviewComment?{comments:[{
        id:'review-saved-'+crypto.randomUUID(),authorName:currentUser.name,authorId:currentUser.id,authorRole:currentUser.role,
        content:reviewComment,createdAt:new Date().toISOString(),isResolved:false,
      },...task.comments]}:{}),
      // Salvar Cancelamento ADM não pode substituir a revisão já confirmada:
      // conferir regras/documentos só pelo botão Salvar Revisão.
      adminCancellationData:savedFromReview?adminCancellationData:{
        ...adminCancellationData,
        conferenceData:task.adminCancellationData?.conferenceData,
      },
      // Somente o salvamento confirmado da aba Revisão pode criar, concluir ou
      // dispensar pendências do checklist. Salvar ADM não gera pendências.
      ...(savedFromReview&&adminCancellationData.conferenceData
        ?{pendings:synchronizeReviewPendings({...task,adminCancellationData},adminCancellationData.conferenceData)}
        :{}),
      auditLogs: [
        recordAudit(
          savedFromReview?'Revisão salva':'Dados Administrativos Atualizados',
          undefined,
          `Data da foto: ${adminCancellationData.inspectionPhotoDate}`
        ),
        ...task.auditLogs,
      ],
    };
    // Salvar ADM reconcilia o saldo líquido conhecido sem alterar a revisão,
    // os lançamentos originais ou os metadados dos pagamentos.
    const reconciledTask=!savedFromReview&&updatedTask.category!=='Acordo Jurídico'&&updatedTask.distratoData
      ?synchronizeDistratoToAdministrative(updatedTask,updatedTask.distratoData):updatedTask;
    if(!savedFromReview)return onSaveAdminTaskConfirmed ? onSaveAdminTaskConfirmed(saveStageOfficialComment(reconciledTask,currentStage,currentUser,new Date().toISOString())) : false;
    setReviewOffer(undefined);
    setReviewForwardError('');
    setReviewSaveFeedback({taskId:task.id,state:'saving'});
    try{
      const confirmed=await onSaveAdminTaskConfirmed?.(reconciledTask);
      setReviewSaveFeedback({taskId:task.id,state:confirmed?'saved':'error'});
      if(confirmed&&onForwardSavedReview)setReviewOffer(task.id);
      return confirmed===true;
    }catch(error){
      setReviewSaveFeedback({taskId:task.id,state:'error',message:error instanceof Error?error.message:undefined});
      throw error;
    }
  };

  const handleInsertStandardComment = (commentContent: string) => {
    const newComment: CommentItem = {
      id: `comm-std-${Date.now()}`,
      authorName: currentUser.name,
      authorId: currentUser.id,
      authorRole: currentUser.role,
      content: commentContent,
      createdAt: new Date().toISOString(),
      isResolved: false,
    };
    const updatedTask: ProcessTask = {
      ...task,
      comments: [newComment, ...task.comments],
      auditLogs: [
        recordAudit('Comentário Oficial Inserido', undefined, commentContent.substring(0, 60)),
        ...task.auditLogs,
      ],
    };
    onUpdateTask(updatedTask);
  };

  const handleSaveCustomComment=(updatedTask:ProcessTask):boolean=>{
    if(!canEditAdmin)return false;
    // Persistir apenas o texto revisado e a trilha de auditoria; não lançar
    // valores temporários das abas financeiras que ainda não foram salvos.
    return onUpdateTask({
      ...task,
      editedProcessComments:updatedTask.editedProcessComments,
      auditLogs:updatedTask.auditLogs
    })!==false;
  };

  // Funções de Exportação PDF e Arquivamento
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveDestination, setArchiveDestination] = useSessionDraftState<
    'Arquivo Geral' | 'Depto Financeiro' | 'Arquivo & Financeiro'
  >(currentUser.id,draftScope,'archiveDestination',task.archiveDestination || 'Arquivo & Financeiro');
  const [archiveNotes, setArchiveNotes] = useSessionDraftState(currentUser.id,draftScope,'archiveNotes',task.archiveNotes || '');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfExportError,setPdfExportError]=useState('');

  const reportSelectionDialog=React.useRef<HTMLDialogElement>(null);
  const [reportSections,setReportSections]=useState<IndividualReportSection[]>(()=>normalizeIndividualReportSections());
  const handleExportFullPDF = () => {
    setReportSections(normalizeIndividualReportSections());
    setPdfExportError('');
    reportSelectionDialog.current?.showModal();
  };
  const confirmIndividualReport=()=>{
    if(!reportSections.length)return;
    try {
      setIsExportingPdf(true);
      setPdfExportError('');
      exportProcessFullPDF(task, stages, reportSections);
      reportSelectionDialog.current?.close();
      setTimeout(() => setIsExportingPdf(false), 800);
    } catch (e) {
      console.error(e);
      setPdfExportError('Não foi possível gerar o relatório. Confira os dados do processo e tente novamente.');
      setIsExportingPdf(false);
    }
  };

  const handleToggleArchive = (shouldArchive: boolean) => {
    if(shouldArchive){try{if(isArchiveTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(currentStage?.name.trim()||''))throw Error('Processo cancelado não pode ser arquivado.');assertArchiveRequirements(task);}catch(error){window.alert(error instanceof Error?error.message:String(error));return;}}
    const nowIso=new Date().toISOString();
    // Registrar uma única sugestão automática quando o processo entra no
    // arquivo pela ação do detalhe, sem duplicar ao editar arquivados.
    const comments=shouldArchive&&!task.isArchived
      ?appendStageTransitionComment(task,'archive-'+task.id+'-'+nowIso,
       'Arquivo',{id:currentUser.id,name:currentUser.name,role:currentUser.role},nowIso)
      :task.comments;
    const updatedTask: ProcessTask = {
      ...task,
      comments,
      isArchived: shouldArchive,
      archivedAt: shouldArchive ? nowIso : undefined,
      archiveEffectiveDate:shouldArchive?task.archiveEffectiveDate:undefined,
      archivedBy: shouldArchive ? currentUser.name : undefined,
      archiveDestination: shouldArchive ? archiveDestination : undefined,
      archiveNotes: shouldArchive ? archiveNotes : undefined,
      auditLogs: [
        recordAudit(
          shouldArchive ? 'Processo Arquivado' : 'Processo Desarquivado',
          task.isArchived ? 'Arquivado' : 'Ativo',
          shouldArchive ? `Destino: ${archiveDestination}` : 'Ativo',
          archiveNotes
        ),
        ...task.auditLogs,
      ],
    };
    onUpdateTask(updatedTask);
    setShowArchiveModal(false);
  };

  const handleDownloadRemittanceGuide = () => {
    exportArchiveRemittancePDF([task], task.processNumber);
  };

  const priorityResult = resolveProcessPriority(task,stages,now);
  const priorityBadge = PRIORITY_BADGES[priorityResult.level];
  const handlePriorityOverrideChange = (choice:string)=>{
    if(!canEditAdmin)return;
    const priorityOverride:Priority|undefined=choice==='automatic'?undefined:choice as Priority;
    if(priorityOverride===task.priorityOverride)return;
    const updated={...task,priorityOverride};
    const effective=resolveProcessPriority(updated,stages,now);
    onUpdateTask({...updated,priority:effective.level,
      auditLogs:[recordAudit('Prioridade do Processo',task.priorityOverride||'Automática',
        priorityOverride||'Automática',effective.reason),...task.auditLogs]});
  };

  const toolbarButtons:Record<string,React.ReactNode>={
    identity:<button type="button" title="Editar nome e número" aria-label="Editar nome e número" aria-expanded={fusionPopup==='identity'} onClick={()=>toggleFusion('identity')}><Pencil/></button>,
    export:<button type="button" title="Exportar relatório individual — selecionar informações" aria-label="Exportar relatório individual — selecionar informações" disabled={isExportingPdf} onClick={handleExportFullPDF}><FileDown/></button>,
    archive:<button type="button" title="Gerenciar arquivamento" aria-label="Gerenciar arquivamento" onClick={()=>setShowArchiveModal(true)}><Archive/></button>,
    info:<button type="button" title="Informações do processo" aria-label="Informações do processo" aria-expanded={fusionPopup==='info'} onClick={()=>toggleFusion('info')}><Info/></button>,
    actions:<button type="button" title="Funções auxiliares" aria-label="Funções auxiliares" aria-expanded={fusionPopup==='actions'} onClick={()=>toggleFusion('actions')}><MoreHorizontal/></button>,
    appearance:onOpenAppearance?<button type="button" title="Aparência e transparência" aria-label="Paleta de aparência e transparência" onClick={onOpenAppearance}><Palette/></button>:null,
    layout:<button type="button" title="Organizar botões e abas" aria-label="Organizar botões e abas" aria-expanded={fusionPopup==='layout'} onClick={()=>toggleFusion('layout')}><Settings2/></button>,
    immersion:<button type="button" title="Modo de imersão" aria-label="Modo de imersão" aria-pressed={fusionImmersive} onClick={()=>{setFusionImmersive(v=>!v);setFusionScrolled(false);}}><Maximize2/></button>,
    minimize:onMinimize?<button type="button" title="Minimizar processo" aria-label="Minimizar processo" onClick={onMinimize}><Minus/></button>:null,
    close:<button type="button" title="Fechar processo" aria-label="Fechar processo" onClick={onClose}><X/></button>,
  };
  const [leftTools,rightTools]=splitToolbar(toolbarOrder.tools.filter(id=>toolbarButtons[id]!=null));
  const toolbarTitle=fusionPopup==='layout'?'Organizar botões e abas':fusionPopup==='info'?'Informações do processo':fusionPopup==='identity'?'Editar identificação':'Funções auxiliares';
  const renderToolbarOrder=(group:'tools'|'tabs',labels:Readonly<Record<string,string>>)=><ol className="space-y-1">{toolbarOrder[group].map((id,index)=><li key={id} className="flex items-center gap-2 rounded border border-slate-600 px-2 py-1 text-xs"><span className="min-w-0 flex-1">{labels[id]}</span>{group==='tools'&&<span className="text-[10px] text-slate-300">{toolbarButtons[id]==null?'Indisponível':leftTools.includes(id)?'Esquerda':'Direita'}</span>}<button type="button" aria-label={'Mover '+labels[id]+' para cima'} disabled={index===0} onClick={()=>changeToolbarOrder({...toolbarOrder,[group]:moveToolbarItem(toolbarOrder[group],id,-1)})} className="rounded border px-2 py-1 disabled:opacity-30">↑</button><button type="button" aria-label={'Mover '+labels[id]+' para baixo'} disabled={index===toolbarOrder[group].length-1} onClick={()=>changeToolbarOrder({...toolbarOrder,[group]:moveToolbarItem(toolbarOrder[group],id,1)})} className="rounded border px-2 py-1 disabled:opacity-30">↓</button></li>)}</ol>;

  return (
    <div className="flowtask-process ft-process-fullscreen fixed inset-0 z-20 flex bg-[#f5f7fb]">

      {/* O fundo do App permanece montado; nenhum segundo player é criado aqui. */}
      <div className="ft-process-layout ft-globe-shell relative z-10 flex h-full min-w-0 w-full flex-col">
        <CollaborativeProcessScope user={currentUser} processId={task.id}>
        <div className="ft-process-fixed-header ft-fusion-header">
          <div className={`ft-process-topbar${fusionImmersive&&fusionScrolled?' ft-fusion-topbar-hidden':''}`} style={adjustedIdentityWidth===null?undefined:{'--ft-identity-preferred-width':adjustedIdentityWidth+'%'} as React.CSSProperties}>
      <aside aria-label="Identificação da tarefa"
        className="ft-floating-process-identity  flex min-w-0 items-center gap-2 rounded-lg border border-slate-500 bg-slate-950/90 px-2 py-1 text-xs text-white shadow-lg focus-within:ring-2 focus-within:ring-sky-400">
        <div className="ft-process-identity-lines min-w-0 flex-1"><ProcessIdentityMarquee identity={taskIdentity}/><div className="ft-process-identity-meta"><span>{task.processNumber}</span><span aria-hidden="true"> · </span><span className="ft-fusion-category">{task.category}</span><span aria-hidden="true"> · </span><span title="Responsável pelo processo">{task.currentAssignee || 'Responsável não informado'}</span></div></div>
        <button type="button" aria-label="Copiar identificação completa da tarefa" title="Copiar identificação completa da tarefa"
          onClick={()=>void copyFloatingIdentity()} className="shrink-0 rounded p-1 hover:bg-transparent focus-visible:outline focus-visible:outline-sky-400">
          <Copy aria-hidden="true" className="h-4 w-4"/>
        </button>
        <span role="status" className="sr-only">{identityCopyStatus}</span>
      </aside>
        <ProcessHeaderResizeHandle width={adjustedIdentityWidth} onChange={setHeaderIdentityWidth}/>
        {/* O painel vive fora das condições de aba: o MESMO controle
            de 48 horas está visível em toda a consulta do processo. */}
        <section className="ft-process-global-sla min-w-0"
          aria-label="Controle de SLA disponível em todas as abas do processo">
          <div className="ft-stage-sla-panel ft-process-sla-inline rounded-xl border"><div className="ft-process-sla-summary"><div className="ft-process-priority-inline"><ProcessPriorityProgress result={priorityResult} now={now}/></div><div className="ft-process-sla-compact"><div className="ft-fusion-stage-cluster"><button type="button" className="ft-fusion-stage-action" onClick={event=>{event.preventDefault();event.stopPropagation();onOpenStageChange(task);}} title="Mudar ou avançar a etapa"><ChevronRight className="h-4 w-4"/>Avançar etapa</button><span title="Etapa atual" className={`ft-fusion-stage-status ${currentStage?.badgeBg || 'bg-slate-200 text-slate-800'}`}>{currentStage?.name || 'Indefinida'}</span><div className="ft-sla-metric ft-sla-priority" data-testid="process-sla-priority">
              
              <div className="relative inline-flex max-w-full items-center rounded-md focus-within:ring-2 focus-within:ring-indigo-400 focus-within:ring-offset-1">
                <span aria-hidden="true" className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold uppercase ${priorityBadge.classes} ${!canEditAdmin?'opacity-60':''}`}>
                  {priorityBadge.label}
                  {canEditAdmin && <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
                </span>
                <select
                  id={`process-sla-priority-${task.id}`}
                  data-testid="process-priority-select"
                  aria-label={`Prioridade do processo: ${priorityBadge.label} (${priorityResult.overridden?'manual':'automática'}). Alterar classificação`}
                  value={task.priorityOverride||'automatic'}
                  onChange={event=>handlePriorityOverrideChange(event.target.value)}
                  disabled={!canEditAdmin}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                >
                  <option value="automatic">Automática ({PRIORITY_BADGES[priorityResult.automaticLevel].label})</option>
                  <option value="urgente">Urgente</option>
                  <option value="alta">Alta</option>
                  <option value="normal">Normal</option>
                  <option value="baixa">Baixa</option>
                </select>
              </div>
            </div></div>
            
</div></div></div>
        </section>

          </div>
        <div className="ft-acc-toolbar-row" data-has-save={activeTab==='admin'&&canEditAdmin}>
        <div ref={fusionRef} className="ft-fusion-bar">
          <div className="ft-fusion-tools" aria-label="Controles à esquerda"><ProcessCategoryEmblem category={task.category} size="detail"/>{leftTools.map(id=><React.Fragment key={id}>{toolbarButtons[id]}</React.Fragment>)}</div>
        <div ref={processTabsRef} role="tablist" aria-label="Abas do processo" onKeyDown={handleProcessTabKeyDown} className="ft-process-tabs flex flex-wrap justify-center shrink-0 items-center rounded-xl border border-slate-400/70 px-1 py-1">
          {[
            ...(hasMaintenanceTab ? [{ id: 'maintenance', label: 'Manutenção de parcelas', icon: Calculator }] : []),
            { id: 'resumo', label: 'Resumo e dados do cliente', icon: FileText },
            { id: 'distrato', label: 'Distrato', icon: Calculator, isHighlight: true },
            ...(task.category === 'Acordo Jurídico' || task.agreementData
              ? [{ id: 'acordo', label: 'Acordo judicial', icon: Gavel }]
              : []),
            ...(task.category === 'Distrato Unilateral' ||
            task.category === 'Distrato Bilateral' ||
            task.category === 'Acordo Jurídico' ||
            task.adminCancellationData
              ? [
                  {
                    id: 'admin',
                    label: 'Cancelamento administrativo',
                    icon: Camera,
                    hasAlert: adminTabPending,
                    alertTitle: 'Cancelamento administrativo pendente de conclusão',
                  },
                ]
              : []),
            {id:'revisao',label:'Revisão do processo',icon:ShieldCheck,hasAlert:reviewTabPending,alertTitle:'Revisão pendente de conclusão'},
            { id: 'etapas', label: 'Etapas, timers e histórico', icon: Clock },
            {
              id: 'comentarios',
              label: 'Comentários', count: task.comments.length,
              icon: MessageSquare,
            },
            {
              id: 'pendencias',
              label: 'Pendências', count: visiblePendings.filter(p=>p.status!=='concluida').length,
              icon: ListTodo,
            },
            {
              id: 'documentos',
              label: 'Documentos', count: task.documents.length,
              icon: Paperclip,
              hasAlert: missingProcessFolderPath(task),
              alertTitle: 'Caminho da pasta do processo pendente',
            },
            {
              id: 'aprovacao',
              label: 'Aprovação do processo',
              icon: CheckSquare,
            },
            {
              id: 'pagamento',
              label: 'Controle de pagamento',
              icon: CreditCard,
            },
          ].sort((a,b)=>toolbarOrder.tabs.indexOf(a.id)-toolbarOrder.tabs.indexOf(b.id)).map((tab: any) => {
            const Icon = tab.icon;
            const isActive = visibleTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                title={tab.id==='revisao'?`${tab.label} · ${reviewLabel}`:tab.label}
                aria-label={tab.label+(tab.count?` (${tab.count})`:'')}
                id={'flowtask-process-tab-'+tab.id}
                aria-controls="flowtask-process-active-panel"
                tabIndex={isActive?0:-1}
                onClick={() => { if (tab.id === 'admin') newFeatures?.dismiss('admin-layout-v1'); selectProcessTab(tab.id as typeof activeTab); }}
                className={`ft-navigation-tab inline-flex shrink-0 items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  isActive
                    ? 'border-blue-600 text-blue-700 bg-transparent'
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span className="ft-process-tab-label whitespace-nowrap">{tab.label}</span>{tab.count>0&&<span className="ft-process-tab-count" aria-hidden="true">{tab.count}</span>}{tab.id === 'admin' && <NewBadge inline feature="admin-layout-v1" label="Novo painel de cancelamento administrativo" />}
                {tab.hasAlert && (
                  <span role="img" aria-label={tab.alertTitle} title={tab.alertTitle}
                    className="ft-pending-review-light inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-red-500 animate-pulse" />
                )}
              </button>
            );
          })}
        </div>
          <div className="ft-fusion-tools ft-fusion-aux" aria-label="Controles à direita">{rightTools.map(id=><React.Fragment key={id}>{toolbarButtons[id]}</React.Fragment>)}</div>
          {fusionPopup&&<section className="ft-fusion-popover" aria-label={toolbarTitle}>
            <div className="ft-fusion-popover-title"><strong>{toolbarTitle}</strong><button type="button" aria-label="Fechar painel" onClick={()=>setFusionPopup(null)}><X className="h-4 w-4"/></button></div>
            {fusionPopup==='layout'&&<div className="space-y-3 text-xs"><p>Altere a ordem com as setas. Os controles visíveis são divididos igualmente nos dois lados (diferença máxima de um botão). As abas centrais mantêm a ordem escolhida.</p><details open><summary className="cursor-pointer font-bold mb-2">Botões laterais</summary>{renderToolbarOrder('tools',PROCESS_TOOL_LABELS)}</details><details><summary className="cursor-pointer font-bold mb-2">Abas centrais</summary>{renderToolbarOrder('tabs',PROCESS_TAB_LABELS)}</details><button type="button" className="rounded border px-3 py-2 font-semibold" onClick={()=>changeToolbarOrder(normalizeProcessToolbar(null))}>Restaurar ordem padrão</button>{toolbarNotice&&<p role="status">{toolbarNotice}</p>}</div>}
            {fusionPopup==='identity'&&<ProcessIdentityEditor task={task}/>}
            {fusionPopup==='info'&&<><dl className="ft-fusion-info">
              <dt>Responsável</dt><dd>{currentResponsible?.name||task.currentAssignee||'Não informado'}</dd><dt>Cargo</dt><dd>{currentResponsible?.jobTitle||'Não informado'}</dd><dt>Departamento</dt><dd>{currentResponsible?.department||task.department||'Não informado'}</dd>
              <dt>Prazo do processo</dt><dd>{task.expectedEndAt?formatDateTime(task.expectedEndAt):'Não informado'}</dd><dt>Status do SLA</dt><dd><span aria-label="STATUS DO SLA" className={`inline-flex rounded border px-2 py-0.5 text-[11px] font-bold ${sla.badgeClass}`}>{sla.statusLabel}</span></dd><dt>Prazo do SLA (48h por etapa)</dt><dd>{postApprovalStage ? 'Não aplicável após aprovação' : missingForwardingDate ? 'Aguardando data de encaminhamento' : !isSlaActive ? 'Não aplicável nesta etapa' : task.slaPause?.pausedAt ? 'Ajustado ao retomar' : formatDateTime(processSlaDeadline(task,stages))}</dd>
              <dt>{sla.isOverdue&&isSlaActive&&!task.slaPause?.pausedAt?'Tempo de atraso':'Tempo restante do SLA'}</dt><dd>{!isSlaActive?'Não aplicável nesta etapa':task.slaPause?.pausedAt?'SLA pausado':<span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                    sla.isOverdue ? 'bg-rose-600 text-white' :
                    sla.remainingMs < 4 * 3600 * 1000 ? 'bg-orange-500 text-white' :
                    sla.remainingMs < 12 * 3600 * 1000 ? 'border border-amber-300 bg-amber-100 text-amber-900' :
                    'border border-indigo-200 bg-indigo-100 text-indigo-900'
                  }`} title={sla.isOverdue?'Tempo de atraso':'Tempo restante'}>
                    <LiveSla task={task} stages={stages}>{sla.formattedRemaining.replace(/^Atrasado: -/,'-')}</LiveSla>
                  </span>}</dd>
              <dt>Início da etapa</dt><dd>{task.currentStageStartedAt?formatDateTime(task.currentStageStartedAt):'Não informado'}</dd>
              <dt>Tempo nesta etapa</dt><dd className="font-mono tabular-nums">{task.currentStageStartedAt&&Number.isFinite(new Date(task.currentStageStartedAt).getTime())?formatDuration(Math.max(0,now.getTime()-new Date(task.currentStageStartedAt).getTime())):'Não informado'}</dd>
            </dl>        <details className="ft-fusion-forecast rounded-lg border border-slate-600 p-2 text-xs">
          <summary className="cursor-pointer">
            <strong>Previsão de conclusão</strong>
            <span className="ml-2">
              {forecast.status === 'forecast' ? (forecast.preliminary ? 'Estimativa preliminar: ' : '') + formatForecastDate(forecast.medianAt) :
                forecast.status === 'completed' ? 'Concluído em ' + formatForecastDate(forecast.at) :
                forecast.status === 'archived' ? 'Processo arquivado' :
                forecast.status === 'missing-stage' ? 'Data de abertura indisponível' :
                forecast.status === 'unavailable' ? 'Histórico indisponível' :
                'Histórico comparável insuficiente'}
            </span>
          </summary>
          {forecast.status === 'forecast' && (
            <div className="space-y-2 pt-2 text-xs">
              <dl className="flex flex-wrap gap-x-6 gap-y-2">
                <div><dt>Cenário rápido (P25)</dt><dd className="font-semibold">{formatForecastDate(forecast.optimisticAt)}</dd></div>
                <div><dt>Estimativa central (P50)</dt><dd className="font-semibold">{formatForecastDate(forecast.medianAt)}</dd></div>
                <div><dt>Cenário conservador (P80)</dt><dd className="font-semibold">{formatForecastDate(forecast.conservativeAt)}</dd></div>
              </dl>
              <p>Base de cálculo: {forecast.count} processos concluídos do mesmo tipo. Critérios: {forecast.criteria.toLowerCase()}.</p>
              {forecast.preliminary && <p className="font-semibold text-amber-200">Confiança limitada: amostra pequena ou comparação apenas pela categoria. Referência: pelo menos {forecast.minimum} casos comparáveis por etapa.</p>}
              <p>Entrada em {formatForecastDate(forecast.openedAt)}{forecast.stageAge!==undefined && ' · '+formatDuration(forecast.stageAge)+' nesta etapa'}
                {forecast.milestone && ' · ' + forecast.milestone}{forecast.pending && ' · Pendência aberta'}</p>
              <p>Os cenários usam o tempo corrido restante observado no histórico, incluindo as esperas registradas.</p>
            </div>
          )}
          {forecast.status === 'insufficient' && (
            <p className="pt-2 text-xs">{forecast.completedCount} processo(s) concluído(s) da mesma categoria com datas válidas, mas nenhum caso comparável à idade atual. Sem base real para estimar uma data; o prazo do SLA permanece disponível.</p>
          )}
        </details></>}
            {fusionPopup==='actions'&&<div className="space-y-2"><ProcessCompletionButton task={task} stages={stages}/>          <div className="ft-fusion-relocated-actions mt-2 pt-2 border-t flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {onDuplicate&&<button type="button" className="rounded-lg border border-indigo-400 px-3 py-1.5 text-xs font-bold" onClick={()=>{setFusionPopup(null);onDuplicate(task);}}>Duplicar processo (modalidade oposta)</button>}
              <button
                onClick={() => {setFusionPopup(null);onOpenTransfer(task);}}
                className="ft-stage-sla-transfer flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border shadow-2xs transition cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Transferir Responsável
              </button>
              <button type="button" onClick={()=>{try{downloadProcessDiagnosticLog(task,stages,{activeTab:visibleTab,syncState:diagnosticSyncState});setPdfExportError('');}catch(error){setPdfExportError('Falha ao gerar log de diagnóstico: '+(error instanceof Error?error.message:String(error)));}}}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500 bg-emerald-950 px-3 py-1.5 text-xs font-bold text-emerald-50 hover:bg-emerald-900"
                title="Baixar todos os dados do processo, cálculos, fontes e diferenças para conferência. Contém dados pessoais.">
                <FileDown className="h-3.5 w-3.5"/> Baixar log de diagnóstico
              </button>
              <details className="relative rounded-lg border border-indigo-400 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-white">
                <summary className="cursor-pointer select-none" title="Exporta por aba e confere os valores com as configurações ativas do sistema">
                  Logs técnicos para editor
                </summary>
                <div className="mt-2 flex min-w-[230px] flex-col gap-2 rounded-lg border border-slate-600 bg-slate-950 p-2">
                  <button type="button" onClick={()=>{try{downloadProcessTechnicalLog(task,stages,visibleTab,{activeTab:visibleTab,syncState:diagnosticSyncState});setPdfExportError('');}catch{setPdfExportError('Não foi possível exportar o diagnóstico técnico desta aba.');}}}
                    className="rounded-md border border-indigo-300 px-3 py-2 text-left text-xs font-bold text-indigo-100 hover:bg-indigo-900">
                    Baixar log da aba atual
                  </button>
                  <button type="button" onClick={()=>{try{downloadProcessTechnicalLog(task,stages,undefined,{activeTab:visibleTab,syncState:diagnosticSyncState});setPdfExportError('');}catch{setPdfExportError('Não foi possível exportar o diagnóstico técnico de todas as abas.');}}}
                    className="rounded-md border border-emerald-300 px-3 py-2 text-left text-xs font-bold text-emerald-100 hover:bg-emerald-900">
                    Baixar log de todas as abas
                  </button>
                  <p className="text-[11px] font-normal leading-4 text-slate-300">
                    Inclui configurações, fórmulas, fontes e validações por aba. Omite nomes, documentos pessoais e textos privados. Não corrige dados automaticamente.
                  </p>
                </div>
              </details>
              {isSlaActive && canPauseSla && <button type="button" onClick={toggleSlaPause} className="rounded-lg border border-sky-400 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-900/30">{task.slaPause?.pausedAt?'Retomar SLA':'Pausar SLA'}</button>}
              {onDeleteTask && (
                <button
                  onClick={() => {setFusionPopup(null);setShowDeleteModal(true);}}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                  title="Excluir este processo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Excluir
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {['stage-5', 'stage-6'].includes(task.currentStageId) && (
                <button
                  onClick={() => {setFusionPopup(null);setActiveTab('aprovacao');}}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-xs transition cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  Avaliar Aprovação
                </button>
              )}
              {['stage-8', 'stage-9'].includes(task.currentStageId) && (
                <button
                  onClick={() => {setFusionPopup(null);setActiveTab('pagamento');}}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Painel de Pagamento
                </button>
              )}
            </div>
          </div></div>}
          </section>}
        </div>
         {activeTab==='admin'&&canEditAdmin&&<div className="ft-acc-save-slot" ref={setAdminSaveToolbarTarget}/>}
         </div>
         
        </div>
        <div ref={processScrollRef} onScroll={event=>{if(!fusionImmersive)return;const top=event.currentTarget.scrollTop;if(top>120)setFusionScrolled(true);else if(top<20)setFusionScrolled(false);}} className="ft-process-window-shell relative flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-y-auto">


        {task.remittances?.length?<details className="mx-4 mt-3 rounded-lg border border-purple-200 bg-purple-50 p-3 text-xs"><summary className="cursor-pointer font-bold text-purple-950">Demandas encaminhadas ({task.remittances.length})</summary><ul className="mt-2 space-y-2">{task.remittances.map(row=><li key={row.id} className="rounded border bg-white p-2"><strong>{row.destination}</strong> · {validRecordedDelivery(row)&&row.effectiveSentAt?'Entrega: '+formatRemittanceDelivery(row.effectiveSentAt)+' · registrado em '+formatDateTime(row.sentAt):'Entrega sem confirmação de data e hora · registrado em '+formatDateTime(row.sentAt)} · {row.sentBy}<p className="mt-1 whitespace-pre-wrap">{row.notes||'Sem observações adicionais.'}</p></li>)}</ul></details>:null}
        {pdfExportError&&<p role="alert" className="mx-4 mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{pdfExportError}</p>}
        <dialog ref={reportSelectionDialog} aria-label="Selecionar informações do relatório individual"
         className="ft-individual-report-dialog" style={{position:'fixed',inset:0,margin:'auto',width:'min(760px,94vw)',maxHeight:'88dvh',overflow:'auto',background:'#142238',color:'#f8fafc',border:'1px solid #64748b',borderRadius:16,padding:20}}>
         <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
           <h2 className="text-base font-bold">Personalizar relatório individual</h2>
           <button type="button" aria-label="Fechar seleção" onClick={()=>reportSelectionDialog.current?.close()}><X size={18}/></button>
          </div>
          <p className="text-xs">Selecione as informações que devem constar no PDF. As seções são independentes; fichas e resumos podem reunir informações de outras seções. Cabeçalho e rodapé institucionais permanecem.</p>
          <div className="flex flex-wrap items-center gap-2">
           <button type="button" onClick={()=>setReportSections(normalizeIndividualReportSections())} className="rounded border px-3 py-1.5 text-xs font-bold">Selecionar tudo</button>
           <button type="button" onClick={()=>setReportSections([])} className="rounded border px-3 py-1.5 text-xs font-bold">Desmarcar tudo</button>
           <span className="text-xs" aria-live="polite">{reportSections.length} de {INDIVIDUAL_REPORT_SECTIONS.length} seções selecionadas</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
           {INDIVIDUAL_REPORT_SECTIONS.map(section=><label key={section.id} className="flex items-start gap-2 rounded-lg border p-2 cursor-pointer">
            <input type="checkbox" checked={reportSections.includes(section.id)} onChange={event=>setReportSections(previous=>event.target.checked?[...previous,section.id]:previous.filter(id=>id!==section.id))} className="mt-1"/>
            <span className="min-w-0"><strong className="block text-xs">{section.label}</strong><span className="text-[11px]">{section.detail}</span></span>
           </label>)}
          </div>
          <p className="text-xs">Seções sem dados ou não aplicáveis à modalidade continuam sujeitas às regras do relatório original.</p>
          {pdfExportError&&<p role="alert" className="text-xs">{pdfExportError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
           <button type="button" onClick={()=>reportSelectionDialog.current?.close()} className="rounded border px-3 py-2 text-xs font-bold">Cancelar</button>
           <button type="button" disabled={isExportingPdf||!reportSections.length} onClick={confirmIndividualReport} className="rounded bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Gerar PDF {reportSections.length===INDIVIDUAL_REPORT_SECTIONS.length?'completo':'personalizado'}</button>
          </div>
         </div>
        </dialog>
        



        <ConferenceWorkClock key={task.id+':'+task.currentStageId+':'+(task.currentStageStartedAt||'')}
          processId={task.id} stageId={task.currentStageId}
          stageStartedAt={task.currentStageStartedAt} stage={currentStage}
          userId={currentUser.id} activeTab={visibleTab} coveredByModal={clockCoveredByModal}
          workAllowed={canEditAdmin}
          onWorkStarted={onRecordAnalysisStart&&!task.comments?.some(comment=>comment.id===ANALYSIS_START_COMMENT_ID)&&
            !task.deletedCommentIds?.includes(ANALYSIS_START_COMMENT_ID)?startedAt=>onRecordAnalysisStart(task,startedAt):undefined}/>




        <div id="flowtask-process-active-panel" role="tabpanel" aria-labelledby={"flowtask-process-tab-"+visibleTab} tabIndex={0} data-command-tab={visibleTab==='distrato'?undefined:visibleTab} className="ft-process-unified-surface min-w-0 shrink-0 scroll-mt-3 p-4 sm:px-6 sm:py-4 bg-transparent">
          {visibleTab === 'resumo' && (
            <div className="ft-command-client-sheet ft-summary-command-center" aria-label="Resumo e dados do cliente">
              <ProcessOverviewTab task={task} userId={currentUser.id} stages={stages} now={now} sla={sla} isSlaActive={isSlaActive}
                activePendings={visiblePendings}
                reviewPending={reviewMode==='inactive'?undefined:reviewTabPending}
                adminPending={task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral'||task.adminCancellationData?adminTabPending:undefined}
                onNavigate={destination=>selectProcessTab(destination)}
                onExportFullPDF={handleExportFullPDF}
                onExportCosts={task.category==='Distrato Unilateral'&&collectFormCharges(task).length>0
                  ?()=>{try{setPdfExportError('');exportAdministrativeCostsFormPDF(task,currentUser.name);}catch(error){console.error(error);setPdfExportError('Não foi possível gerar o formulário de baixa de custas.');}}
                  :undefined}
                isExportingPdf={isExportingPdf}
                editAction={inlineRegistrationEditor?<span role="status" className="rounded border border-amber-400 px-2 py-1.5 text-xs font-bold text-amber-200">Modo de edição</span>:onOpenEdit&&<button type="button" onClick={()=>onOpenEdit(task)}
                  aria-label="Editar todas as informações do resumo" title="Editar cadastro e corrigir Obra/SPE"
                  className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-500 px-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300">
                  <Pencil className="h-3.5 w-3.5"/> Editar cadastro
                </button>}>
                <section aria-label="Dados cadastrais complementares e auditoria" className="ft-summary-cadastral rounded-lg border border-slate-500/40 bg-slate-900/85 p-3 text-slate-100">
                  <h3 className="ft-summary-section-title">Dados cadastrais complementares e auditoria</h3>
                  <div className="ft-summary-cadastral-body mt-2 p-2">
                    {inlineRegistrationEditor||<>
                    <ProcessClientTab task={task} showCustomFields={false} onSaveSaleModality={canEditAdmin?onSaveSaleModality:undefined}/>
                    {task.customFields&&Object.keys(task.customFields).length>0&&<div className="ft-summary-specific mt-3 border-t border-slate-500/40 pt-3">
                      <ProcessCustomFields fields={task.customFields} labels={task.customFieldLabels} processType={task.processType} hideSummaryFields/>
                    </div>}
                    </>}
                  </div>
                </section>
              </ProcessOverviewTab>
            </div>
          )}

          {activeTab === 'maintenance' && <InstallmentMaintenanceView key={task.id} tasks={[task]} initialProcessId={task.id} onSave={(id,data)=>{
             if(!canEditAdmin)return false;
             const updated=synchronizeMaintenanceToAdmin(task,data);
             return onUpdateTask({...updated,auditLogs:[
              recordAudit(data.groupsOnly?'Grupos de manutenção alterados':'Manutenção de parcelas salva e sincronizada',data.groupsOnly?JSON.stringify(task.installmentMaintenanceGroups||[]):undefined,
               data.groupsOnly?JSON.stringify(data.groups||[]):updated.adminCancellationData?.maintenanceFinancialAllocation
                ?'IPTU, custas e restituição planejados no Cancelamento ADM; divergências de origem permanecem auditáveis'
                :'Simulação salva; sem identificação de duas parcelas fixadas de IPTU/custas'),
              ...task.auditLogs,
             ]});
            }}/>} 

          {(activeTab==='admin'||(activeTab==='revisao'&&reviewMode==='pre'))&&(task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral')&&(()=>{
            const sync=distratoIptuSync(task,task.distratoData);
            return sync.difference>0?<div role="alert" className="rounded-lg border border-amber-500 p-3 text-sm font-semibold text-amber-600">Divergência de IPTU: calculado com taxa administrativa {formatBRL(sync.calculated!)} · informado no distrato {formatBRL(sync.amount)} · diferença {formatBRL(sync.difference)}. Confira os dois valores.</div>:null;
          })()}
          {activeTab === 'distrato' && (
            <div className="space-y-8">
              <section aria-label="Tela de Distrato">
                <DistratoScreenTab
                  key={`distrato:${task.id}:${adminDraftSourceVersion(undefined,task.distratoData)}`}
                  task={task}
                  onUpdateDistrato={handleUpdateDistrato}
                  canEdit={true}
                />
              </section>
              {task.category==='Acordo Jurídico'&&<section aria-label="Tela de Aditivo" className="border-t border-slate-500/40 pt-6">
                <DistratoScreenTab screen="aditivo"
                  key={`aditivo:${task.id}:${adminDraftSourceVersion(undefined,task.addendumData)}`}
                  task={task} onUpdateDistrato={handleUpdateAddendum} canEdit={canEditAdmin}/>
              </section>}
            </div>
          )}

          {activeTab === 'acordo' && (
            <AcordoJuridicoTab
              key={`acordo:${task.id}:${adminDraftSourceVersion(undefined,undefined,task.agreementData)}`}
              task={task}
              onUpdateAgreement={handleUpdateAgreement}
              onInsertCommentIntoTask={handleInsertStandardComment}
              commentEditorUser={canEditAdmin?currentUser:undefined}
              onSaveCustomComment={canEditAdmin?handleSaveCustomComment:undefined}
              canEdit={canEditAdmin}
            />
          )}

          {activeTab === 'admin' && (
            <div className="space-y-4" aria-label="Lançamento financeiro único do cancelamento administrativo">
              <p className="rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-3 text-xs font-semibold text-indigo-950">
                {task.category==='Acordo Jurídico'?'Registre os dados administrativos, IPTU, vistoria e custas nesta aba. Valores, honorários e parcelamento do acordo permanecem na aba Acordo Judicial; o demonstrativo administrativo é complementar e não altera o acordo.':'Os lançamentos de IPTU, vistoria, cartório, demais custas e abatimentos são feitos somente aqui, na aba Cancelamento ADM. Os totais são calculados automaticamente; não os lance novamente em outra tela.'}
                {' '}Clique nos valores calculados para abrir a aba ou seção de origem.
              </p>
              {task.flowTaxComposition&&<SavedFlowTaxComposition composition={task.flowTaxComposition}/>}
              <CancelamentoAdminTab stages={stages}
                saveToolbarTarget={adminSaveToolbarTarget}
                key={`admin:${task.id}:${task.processCalculationDate||''}:${adminDraftSourceVersion(task.adminCancellationData,task.distratoData,task.agreementData)}:${JSON.stringify(paymentAllocationsFromEntries(task))}`}
                task={task} userId={currentUser.id} now={now}
                onUpdateAdminCancellation={handleUpdateAdminCancellation}
                canEdit={canEditAdmin}
                onInsertCommentIntoTask={handleInsertStandardComment}
                commentEditorUser={canEditAdmin?currentUser:undefined}
                onSaveCustomComment={canEditAdmin?handleSaveCustomComment:undefined}
                onNavigateToSource={tab=>setActiveTab(tab)}
                />
            </div>
          )}

          {activeTab === 'revisao' && reviewMode!=='pre' && <PostApprovalReview key={task.id+':'+task.currentStageId+':'+reviewMode} task={reviewTask} stageName={currentStage?.name||'Etapa não identificada'} final={finalReview} mode={reviewMode} paymentDataRequired={atFinancialProgramming(task,stages)} activePendings={operationalPendings} canEdit={canEditAdmin} onConfirm={id=>handleUpdatePendingStatus(id,'concluida')} onNavigate={tab=>setActiveTab(tab)}/>}
          {activeTab === 'revisao' && reviewMode==='pre' && (
            <section aria-label="Revisão obrigatória do processo" className="space-y-4">
              {reviewSaveFeedback?.taskId===task.id&&(
                <p role={reviewSaveFeedback.state==='error'?'alert':'status'} className="rounded-lg border border-slate-300 bg-white p-3 text-sm font-semibold text-slate-900">
                  {reviewSaveFeedback.state==='saved'?'Revisão salva. O resumo foi registrado em Comentários.':
                   reviewSaveFeedback.state==='saving'?'Confirmando a revisão no Firestore…':
                   reviewSaveFeedback.message||'A revisão ainda não foi confirmada. Confira a sincronização.'}
                </p>
              )}
              {reviewOffer===task.id&&!reviewDestination&&onForwardSavedReview&&<p role="alert" className="rounded-lg border border-amber-400 p-3 text-sm">Não foi possível identificar unicamente a etapa {reviewForCorrection?'Aguardando Correção':'Aguardando Aprovação'} no catálogo. Confira as etapas configuradas.</p>}
              {reviewOffer===task.id&&reviewDestination&&reviewDestination.id!==task.currentStageId&&onForwardSavedReview&&(
                <div className="rounded-lg border border-indigo-300 bg-white p-3 text-sm text-slate-900">
                  <p className="font-semibold">{reviewForCorrection?'Deseja encaminhar o processo para correção?':'Deseja encaminhar o processo para aprovação?'}</p>
                  {reviewForCorrection&&<details className="mt-2"><summary className="cursor-pointer font-semibold">{reviewDecision.pendings.length} pendência(s) identificada(s)</summary><ul className="mt-1 list-disc pl-5">{reviewDecision.pendings.map(p=><li key={p.id}>{p.description}</li>)}</ul></details>}
                  <p className="mt-1">Etapa de destino: {reviewDestination.name}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="rounded-lg bg-indigo-700 px-3 py-2 font-semibold text-white" disabled={reviewForwarding} onClick={async()=>{
                      setReviewForwarding(true);
                      setReviewForwardError('');
                      try{
                        if(await onForwardSavedReview(task,reviewDestination.id))setReviewOffer(undefined);
                        else setReviewForwardError('O encaminhamento ainda não foi confirmado.');
                      }catch(error){
                        setReviewForwardError(error instanceof Error?error.message:'Falha ao encaminhar o processo.');
                      }finally{setReviewForwarding(false);}
                    }}>{reviewForwarding?'Encaminhando…':reviewForCorrection?'Encaminhar para correção':'Encaminhar para aprovação'}</button>
                    <button type="button" className="rounded-lg border px-3 py-2" disabled={reviewForwarding} onClick={()=>setReviewOffer(undefined)}>Agora não</button>
                  </div>
                  {reviewForwardError&&<p role="alert" className="mt-2 text-sm font-semibold text-rose-700">{reviewForwardError}</p>}
                </div>
              )}
              <CancelamentoAdminTab
                mode="review"
                stages={stages}
                key={`review:${task.id}:${JSON.stringify(task.adminCancellationData?.conferenceData)}`}
                task={task} userId={currentUser.id} now={now}
                onUpdateAdminCancellation={handleUpdateAdminCancellation}
                canEdit={canEditAdmin}
                onInsertCommentIntoTask={handleInsertStandardComment}
                commentEditorUser={canEditAdmin?currentUser:undefined}
                onSaveCustomComment={canEditAdmin?handleSaveCustomComment:undefined}
              />
            </section>
          )}

          {visibleTab === 'etapas' && (
            <div className="space-y-6">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
                  Fluxo Geral de Etapas
                </h3>
                <p className="mb-3 text-[11px] text-slate-500">Tempo de permanência em horas corridas, somando as passagens registradas. Não corresponde ao SLA de horas úteis.</p>
                <div className="ft-command-stage-map">
                  {stages.map((stage) => {
                    const isCurrent = stage.id === task.currentStageId;
                    const residence = stageResidence(task,stage.id,stages,now);
                    const isPassed = !isCurrent && residence.hasCompletedPassage;
                    return (
                      <div
                        key={stage.id}
                        data-stage-state={isCurrent?'current':isPassed?'passed':'waiting'}
                        className={`ft-command-stage p-2.5 rounded-lg border text-xs transition ${
                          isCurrent
                            ? 'bg-indigo-50/90 border-indigo-400 font-bold text-indigo-900 shadow-2xs ring-1 ring-indigo-400'
                            : isPassed
                            ? 'bg-slate-50 border-slate-200 text-slate-500'
                            : 'bg-white border-slate-100 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono">#{stage.order}</span>
                          {isCurrent && (
                            <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-indigo-600 text-white font-bold">
                              Atual
                            </span>
                          )}
                          {isPassed && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          )}
                        </div>
                        <div className="mt-1 font-semibold truncate">{stage.name}</div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-current/10 pt-1.5" data-testid={`stage-residence-${stage.id}`}>
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true"/>
                          <span className="font-mono font-semibold tabular-nums" aria-label={`Tempo de permanência: ${formatStageResidence(residence)}`}>{formatStageResidence(residence)}</span>
                          {residence.running&&<span className="text-[10px]">· Em andamento</span>}
                          {residence.partial&&residence.ms!==null&&<span className="text-[10px]" title="Existem passagens sem datas válidas; somente o tempo confirmado foi somado.">· Parcial</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  Histórico Permanente de Timers de 48 Horas
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                        <th className="py-2.5 px-3">Etapa</th>
                        <th className="py-2.5 px-3">Início</th>
                        <th className="py-2.5 px-3">Prazo (48h)</th>
                        <th className="py-2.5 px-3">Encerramento</th>
                        <th className="py-2.5 px-3">Tempo Utilizado</th>
                        <th className="py-2.5 px-3 text-center">Status do Prazo</th>
                        <th className="py-2.5 px-3">Responsável</th>
                        <th className="py-2.5 px-3">Motivo / Observação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {task.timers.map((timer, index) => {
                        const isCurrentActiveTimer = timer.status === 'em_andamento';
                        return (
                          <tr
                            key={timer.id || index}
                            className={`hover:bg-slate-50/80 transition ${
                              isCurrentActiveTimer ? 'bg-indigo-50/40 font-semibold' : ''
                            }`}
                          >
                            <td className="py-3 px-3">
                              <span className="font-bold text-slate-900">{timer.stageName}</span>
                              {isCurrentActiveTimer && (
                                <span className="ml-2 text-[10px] font-bold bg-indigo-600 text-white px-1.5 py-0.5 rounded">
                                  Ativo
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                              {formatDateTime(timer.startedAt)}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                              {formatDateTime(timer.deadlineAt)}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                              {timer.endedAt ? formatDateTime(timer.endedAt) : '-'}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-indigo-700">
                              {timer.status==='concluido_sem_afericao'?'Não aferido':isCurrentActiveTimer
                                ? formatDuration(Date.now() - new Date(timer.startedAt).getTime())
                                : formatDuration(timer.elapsedMs)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              {isCurrentActiveTimer ? (
                                <span className={`inline-block px-2 py-0.5 rounded text-[10px] border ${sla.badgeClass}`}>
                                  {sla.statusLabel}
                                </span>
                              ) : timer.status === 'concluido_sem_afericao' ? (<span className="text-xs text-slate-600">Encerrado sem aferição histórica</span>) : timer.status === 'concluido_com_atraso' ? (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                  Concluído com Atraso
                                </span>
                              ) : (
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  No Prazo
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-slate-700">
                              {timer.endedBy || task.currentAssignee}
                            </td>
                            <td className="py-3 px-3 text-slate-600 italic text-[11px] max-w-[200px] truncate" title={timer.reason}>
                              {timer.reason || '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {visibleTab === 'comentarios' && (
            <div className="space-y-4">
              <ProcessCommentTimeline task={task} now={now} syncState={diagnosticSyncState}/>
              <form onSubmit={handleAddComment} className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-indigo-600" />
                  Adicionar Comentário ou Apontamento
                </span>

                <textarea data-collab-field="comments.new.text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Escreva seu comentário, parecer ou instrução técnica..."
                  rows={3}
                  className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1 text-xs">
                      <AtSign className="w-3.5 h-3.5 text-slate-400" />
                      <SearchableSelect data-collab-field="comments.new.mention"
                        value={resolveDirectoryPerson(personDirectory,commentMention)?.id||commentMention}
                        disabled={!personState?.ready}
                        onChange={(e) => setCommentMention(e.target.value)}
                        className="py-1 px-2 text-[11px] bg-slate-100 border border-slate-200 rounded-md text-slate-700"
                      >
                        <option value="">Mencionar usuário (@)</option>
                        {personDirectory.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>@{directoryPersonLabel(p)}</option>)}
                      </SearchableSelect>
                    </div>

                    <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                      <input data-collab-field="comments.new.pending"
                        type="checkbox"
                        checked={createAsPending}
                        onChange={(e) => setCreateAsPending(e.target.checked)}
                        className="rounded text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Criar também como Pendência</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={!commentText.trim()}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg shadow-2xs transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Publicar Comentário
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {commentDeletionError&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{commentDeletionError}</p>}
                {task.comments.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-400">
                    Nenhum comentário registrado ainda neste processo.
                  </div>
                ) : (
                  [...task.comments].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).map((comment) => (
                    <div
                      key={comment.id}
                      className={`ft-command-feed-entry p-4 rounded-xl border bg-white transition space-y-2.5 ${
                        comment.isResolved
                          ? 'border-emerald-200 bg-emerald-50/10'
                          : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                            {comment.authorName.charAt(0)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">{comment.authorName}</span>
                              <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                                {comment.authorRole}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {formatDateTime(comment.createdAt)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <details className="text-xs"><summary className="cursor-pointer font-semibold">Auditoria</summary><div className="mt-2 max-h-48 overflow-auto space-y-2 rounded border p-2"><p>Auditoria de todo o processo. Remove automaticamente repetições seguras e preserva diferenças de conteúdo.</p>{duplicateCommentCandidates(task,comment).length?duplicateCommentCandidates(task,comment).map(({comment:other,score,exact})=><p key={other.id}>{formatDateTime(other.createdAt)} · {exact?'Texto idêntico':Math.round(score*100)+'% de semelhança'} · {safeDuplicateComment(task,comment,other)?'Duplicidade segura elegível':'Preservado para conferência'}</p>):<p>Nenhuma repetição encontrada.</p>}<button type="button" className="rounded border px-2 py-1" onClick={()=>{try{const result=auditProcessDuplicateComments(task,currentUser);if(!result.removed){setCommentDeletionError('Nenhuma duplicidade segura para remoção automática.');return;}if(onUpdateTask(result.task)===false){setCommentDeletionError('Não foi possível salvar a auditoria.');return;}setCommentDeletionError('Auditoria solicitada: '+result.removed+' duplicidade(s) removida(s), original preservado.');}catch(e){setCommentDeletionError(e instanceof Error?e.message:'Falha na auditoria.');}}}>Auditar todos os comentários e limpar duplicidades</button></div></details>
                          {canEditProcessComment(comment,currentUser)&&<button type="button"
                            aria-label={'Editar comentário de '+comment.authorName}
                            onClick={()=>startCommentEdit(comment.id,comment.content)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50">
                            <Pencil className="h-3.5 w-3.5"/> Editar
                          </button>}
                          {canDeleteProcessComment(comment,currentUser)&&<button type="button"
                            aria-label={'Excluir comentário de '+comment.authorName}
                            onClick={()=>handleDeleteComment(comment.id)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500">
                            <Trash2 className="h-3.5 w-3.5"/> Excluir
                          </button>}
                        <button
                          onClick={() => handleToggleCommentResolved(comment.id)}
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded transition cursor-pointer ${
                            comment.isResolved
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {comment.isResolved ? '✓ Resolvido' : 'Marcar como Resolvido'}
                        </button>
                        </div>
                      </div>

                      {editingComment?.commentId===comment.id&&!editingComment.replyId
                        ?<div className="pl-9">{renderCommentEditor(comment.id)}</div>
                        :<p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line pl-9">
                          {comment.content}
                          {comment.editedAt&&<span className="ml-2 text-[10px] text-slate-500">(editado em {formatDateTime(comment.editedAt)})</span>}
                        </p>}

                      {comment.replies && comment.replies.length > 0 && (
                        <div className="pl-9 pt-2 space-y-2 border-t border-slate-100">
                          {comment.replies.map((reply) => (
                            <div key={reply.id} className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/80">
                              <div className="flex items-center justify-between text-[11px] mb-1">
                                <span className="font-bold text-slate-900">{reply.authorName}</span>
                                <div className="flex items-center gap-2">
                                  <span className="text-slate-400 font-mono text-[10px]">
                                    {formatDateTime(reply.createdAt)}
                                  </span>
                                  {canEditProcessComment(comment,currentUser,reply.id)&&<button type="button"
                                    aria-label={'Editar resposta de '+reply.authorName}
                                    onClick={()=>startCommentEdit(comment.id,reply.content,reply.id)}
                                    className="inline-flex items-center gap-1 rounded px-2 py-1 font-semibold text-indigo-700 hover:bg-indigo-100">
                                    <Pencil className="h-3 w-3"/> Editar
                                  </button>}
                                  {canDeleteProcessComment(comment,currentUser,reply.id)&&<button type="button"
                                    aria-label={'Excluir resposta de '+reply.authorName}
                                    onClick={()=>handleDeleteComment(comment.id,reply.id)}
                                    className="inline-flex items-center gap-1 rounded px-2 py-1 font-semibold text-rose-700 hover:bg-rose-100">
                                    <Trash2 className="h-3 w-3"/> Excluir
                                  </button>}
                                </div>
                              </div>
                              {editingComment?.commentId===comment.id&&editingComment.replyId===reply.id
                                ?renderCommentEditor(comment.id,reply.id)
                                :<p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                                  {reply.content}
                                  {reply.editedAt&&<span className="ml-2 text-[10px] text-slate-500">(editado em {formatDateTime(reply.editedAt)})</span>}
                                </p>}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="pl-9 pt-1">
                        {replyingToCommentId === comment.id ? (
                          <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Escreva uma resposta..."
                              className="w-full text-xs p-2 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setReplyingToCommentId(null)}
                                className="px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                onClick={() => handleAddReply(comment.id)}
                                className="px-3 py-1 text-xs font-bold bg-indigo-600 text-white rounded-md cursor-pointer"
                              >
                                Responder
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => setReplyingToCommentId(comment.id)}
                            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                          >
                            <CornerDownRight className="w-3 h-3" />
                            Responder
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'pendencias' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <ListTodo className="w-4 h-4 text-indigo-600" />
                    Lista de Pendências do Processo
                  </h3>
                </div>

                <button
                  onClick={() => setShowAddPendingModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nova Pendência
                </button>
              </div>

              {showAddPendingModal && (
                <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-md space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800">Cadastrar Nova Pendência</span>
                    <button
                      onClick={() => setShowAddPendingModal(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <form onSubmit={handleCreatePending} className="space-y-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Descrição da Pendência *
                      </label>
                      <input data-collab-field="pending.new.description"
                        type="text"
                        value={newPendingDesc}
                        onChange={(e) => setNewPendingDesc(e.target.value)}
                        placeholder="Ex: Obter Certidão Negativa de Débitos..."
                        className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Responsável
                        </label>
                        <SearchableSelect data-collab-field="pending.new.assignee"
                          value={resolveDirectoryPerson(personDirectory,newPendingAssignee)?.id||newPendingAssignee}
                          disabled={!personState?.ready}
                          onChange={(e) => setNewPendingAssignee(e.target.value)}
                          className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          <option value="">Selecione um responsável</option>{personDirectory.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{directoryPersonLabel(p)}</option>)}
                        </SearchableSelect>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          Prazo Limite
                        </label>
                        <input data-collab-field="pending.new.deadline"
                          type="date"
                          value={newPendingDeadline}
                          onChange={(e) => setNewPendingDeadline(e.target.value)}
                          className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setShowAddPendingModal(false)}
                        className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                      >
                        Salvar Pendência
                      </button>
                    </div>
                  </form>
                </div>
              )}

              <div className="space-y-2.5">
                {visiblePendings.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-400">
                    Nenhuma pendência cadastrada neste processo.
                  </div>
                ) : (
                  [...visiblePendings].sort((a,b)=>Number(a.status==='concluida')-Number(b.status==='concluida')).map((p) => (
                    <div
                      key={p.id}
                      className={`ft-command-pending-row p-3.5 rounded-xl border bg-white shadow-2xs flex flex-col ${(isExportCompletenessPending(p.id)||expandedPendingEditor===task.id+':'+p.id)?'items-stretch':'sm:flex-row items-start sm:items-center'} justify-between gap-3 ${
                        p.status === 'concluida' ? 'border-emerald-200 bg-emerald-50/20 opacity-80' : 'border-slate-200'
                      }`}
                    >
                      <div className="space-y-1 min-w-0 flex-1 w-full">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              p.status === 'concluida'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'em_andamento'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status}
                          </span>
                          <span className={`text-xs font-bold text-slate-900 ${p.status === 'concluida' ? 'line-through text-slate-500' : ''}`}>
                            {p.description}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span><strong>Responsável:</strong> {resolveDirectoryPerson(personDirectory,p.assigneeId||p.assignee)?.name||p.assignee}</span>
                          {isExportCompletenessPending(p.id)?<span>Completude da exportação · sem prazo operacional</span>:<span><strong>Prazo:</strong> {formatDateTime(p.deadline)}</span>}
                        </div>
                        {isExportCompletenessPending(p.id)&&<p className="text-xs">{p.notes}</p>}
                        {p.id===TAX_CONTROL_DEBT_PENDING_ID&&<TaxControlDebtDetails task={task}/>}
                        {p.id===CAPYS_ID&&p.status!=='concluida'&&<FinalizationCommentSuggestion task={task}/>}
                         {p.id===JUDICIAL_PAYMENT_CATEGORY_ID&&p.status!=='concluida'&&<JudicialPaymentCategoryComment task={task}/>}
                        {canEditAdmin&&p.status!=='concluida'&&(isExportCompletenessPending(p.id)||expandedPendingEditor===task.id+':'+p.id)&&<div className="mt-2 space-y-3">
                          {isExportCompletenessPending(p.id)?(()=>{const spec=exportPendingEditorSpec(p.id,task);if(!spec)return null;switch(spec.kind){
                            case 'financial':return <ProcessSimulationFinancialEditor task={task} canEdit={canEditAdmin} onSaveSourceValue={onSavePendingSourceValue} onAddSourceItem={onAddPendingSourceItem} onNavigateToSource={(_,tab)=>selectProcessTab(tab)}/>;
                            case 'payment':return <ProcessPaymentEntries key={task.id+':export-payment'} task={task} actor={currentUser.name} onSave={onSavePaymentEntriesConfirmed?entries=>onSavePaymentEntriesConfirmed({...task,paymentEntries:entries,auditLogs:[recordAudit('Cadastro de pagamento alterado pela pendência de exportação',JSON.stringify(task.paymentEntries||[]),JSON.stringify(entries)),...task.auditLogs]}):undefined}/>;
                            case 'key':return <p className="text-xs">Preencha as pendências de Obra e VENDA. A CHAVE será gerada automaticamente.</p>;
                            case 'stage':return <button type="button" onClick={()=>onOpenStageChange(task)} className="rounded border p-2 text-xs">Selecionar etapa real</button>;
                            case 'category':case 'identity':return <button type="button" onClick={()=>onOpenEdit?.(task)} className="rounded border p-2 text-xs">Abrir cadastro de origem</button>;
                            default:return <ExportPendingInformationEditor key={task.id+':'+p.id} task={task} pending={p} onSave={value=>saveExportPending(p,value)}/>;
                          }})():p.id===APPROVAL_FORWARDING_PENDING_ID?<section className="rounded border p-3 space-y-2">
                            <label className="block text-xs font-bold">Data e hora do encaminhamento<input type="datetime-local" value={approvalForwardingInput} onChange={e=>{setApprovalForwardingInput(e.target.value);setApprovalForwardingError('');setApprovalForwardingSaveState('idle');}} disabled={approvalForwardingSaveState==='saving'} className="mt-1 block w-full rounded border p-2"/></label>
                            <button type="button" disabled={approvalForwardingSaveState==='saving'||!approvalForwardingInput} onClick={()=>void saveApprovalForwardingDateTime()} className="rounded bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{approvalForwardingSaveState==='saving'?'Salvando...':'Salvar data e hora'}</button>
                            {approvalForwardingError&&<p role="alert" className="text-xs">{approvalForwardingError}</p>}
                          </section>:p.id===PROCESS_FOLDER_PATH_PENDING_ID?<ProcessFolderPathEditor task={task} onUpdateTask={onUpdateTask}/>:p.id===TAX_CONTROL_DEBT_PENDING_ID?<CancelamentoAdminTab key={task.id+':pending-tax:'+adminDraftSourceVersion(task.adminCancellationData,task.distratoData,task.agreementData)} stages={stages} task={task} userId={currentUser.id} now={now} onUpdateAdminCancellation={handleUpdateAdminCancellation} canEdit={canEditAdmin} onInsertCommentIntoTask={handleInsertStandardComment} onNavigateToSource={tab=>setActiveTab(tab)}/>:p.id.startsWith(PAYMENT_SCHEDULING_PENDING_PREFIX)||p.id.startsWith(FINANCIAL_PENDING_PREFIX)?<>
                            <ProcessPaymentEntries key={task.id+':pending-payment'} task={task} actor={currentUser.name} onSave={onSavePaymentEntriesConfirmed?entries=>onSavePaymentEntriesConfirmed({...task,paymentEntries:entries,auditLogs:[recordAudit('Cadastro de pagamento alterado pela pendência',JSON.stringify(task.paymentEntries||[]),JSON.stringify(entries)),...task.auditLogs]}):undefined}/>
                            {task.category==='Acordo Jurídico'&&<AcordoJuridicoTab key={task.id+':pending-agreement:'+adminDraftSourceVersion(undefined,undefined,task.agreementData)} task={task} onUpdateAgreement={handleUpdateAgreement} onInsertCommentIntoTask={handleInsertStandardComment} canEdit={canEditAdmin}/>}
                            {p.id.startsWith(FINANCIAL_PENDING_PREFIX)&&task.category!=='Acordo Jurídico'&&<ProcessSimulationFinancialEditor task={task} canEdit={canEditAdmin} onSaveSourceValue={onSavePendingSourceValue} onAddSourceItem={onAddPendingSourceItem} onNavigateToSource={(_,tab)=>selectProcessTab(tab)}/>}
                          </>:<>
                            <PendingInformationEditor key={task.id+':'+p.id} task={task} pending={p} onSave={(value,expected)=>savePendingInformation(p.id,value,expected)}/>
                            {p.id.startsWith('review-pending:')&&<div className="flex flex-wrap gap-2">
                              {reviewMode==='pre'?<div className="w-full"><CancelamentoAdminTab mode="review" stages={stages} key={task.id+':pending-review:'+JSON.stringify(task.adminCancellationData?.conferenceData)} task={task} userId={currentUser.id} now={now} onUpdateAdminCancellation={handleUpdateAdminCancellation} canEdit={canEditAdmin} onInsertCommentIntoTask={handleInsertStandardComment}/></div>:<button type="button" className="rounded border px-3 py-2 text-xs font-bold" onClick={()=>selectProcessTab('revisao')}>Abrir conferência de origem</button>}
                              {p.id==='review-pending:rule:conf-3'&&<div className="w-full"><CancelamentoAdminTab stages={stages} key={task.id+':pending-inspection:'+adminDraftSourceVersion(task.adminCancellationData,task.distratoData,task.agreementData)} task={task} userId={currentUser.id} now={now} onUpdateAdminCancellation={handleUpdateAdminCancellation} canEdit={canEditAdmin} onInsertCommentIntoTask={handleInsertStandardComment}/></div>}
                              {p.id==='review-pending:rule:conf-6'&&task.category!=='Acordo Jurídico'&&<ProcessSimulationFinancialEditor task={task} canEdit={canEditAdmin} onSaveSourceValue={onSavePendingSourceValue} onAddSourceItem={onAddPendingSourceItem} onNavigateToSource={(_,tab)=>selectProcessTab(tab)}/>}
                            </div>}
                          </>}
                        </div>}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-center">
                        {canEditAdmin&&!isExportCompletenessPending(p.id)&&p.status!=='concluida'&&<button type="button" aria-expanded={expandedPendingEditor===task.id+':'+p.id} onClick={()=>setExpandedPendingEditor(old=>old===task.id+':'+p.id?'':task.id+':'+p.id)} className="rounded-lg border px-2.5 py-1 text-xs font-bold">{expandedPendingEditor===task.id+':'+p.id?'Recolher edição':'Preencher / editar'}</button>}
                        {!isExportCompletenessPending(p.id)&&p.status !== 'concluida' && (
                          p.id===APPROVAL_FORWARDING_PENDING_ID ? (
                             <button type="button" onClick={()=>selectProcessTab('aprovacao')}
                              className="rounded-lg bg-purple-700 px-2.5 py-1 text-xs font-bold text-white hover:bg-purple-800">
                              Informar data e hora
                             </button>
                           ) : p.id.startsWith(PAYMENT_SCHEDULING_PENDING_PREFIX) ? (
                            <button type="button" onClick={()=>setActiveTab('pagamento')} className="rounded-lg bg-indigo-700 px-2.5 py-1 text-xs font-bold text-white">Informar pagamento</button>
                           ) : p.id===PROCESS_FOLDER_PATH_PENDING_ID ? (
                            <button type="button" onClick={() => setActiveTab('documentos')}
                              className="px-2.5 py-1 text-xs font-bold bg-cyan-700 hover:bg-cyan-800 text-white rounded-lg shadow-2xs transition cursor-pointer">
                              Inserir caminho
                            </button>
                          ) : (
                            <button
                              onClick={() => handleUpdatePendingStatus(p.id, 'concluida')}
                              className="px-2.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs transition cursor-pointer"
                            >
                              {p.id===TAX_CONTROL_DEBT_PENDING_ID?'Confirmar lançamento':'Concluir'}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'documentos' && (
            <div className="space-y-4">
              <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <label htmlFor={'archive-medium-'+task.id} className="block text-xs font-bold uppercase">Formato do arquivo do processo</label>
                <select id={'archive-medium-'+task.id} value={task.archiveMedium||''} disabled={!canEditAdmin||archiveMediumSaving||!onSaveAdminTaskConfirmed} onChange={async e=>{const value=e.target.value as DocumentMedium;if(value!=='fisico'&&value!=='digital')return;setArchiveMediumSaving(true);setArchiveMediumError('');try{const confirmed=await onSaveAdminTaskConfirmed?.(synchronizeFolderPathPending({...task,archiveMedium:value,auditLogs:[recordAudit('Formato do arquivo do processo',processArchiveMediumLabel(task),documentMediumLabel(value)),...(task.auditLogs||[])]}));if(!confirmed)throw Error('Formato não confirmado na base compartilhada.');}catch(error){setArchiveMediumError(error instanceof Error?error.message:String(error));}finally{setArchiveMediumSaving(false);}}} className="w-full max-w-xs rounded-lg border p-2 text-sm"><option value="" disabled>Selecione o formato</option><option value="fisico">Físico</option><option value="digital">Digital</option></select>
                <p className="text-xs">Formato do dossiê inteiro. Esta informação é usada nos relatórios de remessa ao Arquivo e Financeiro, independentemente dos anexos.</p>
                {archiveMediumSaving&&<p role="status" className="text-xs">Confirmando na base compartilhada…</p>}{archiveMediumError&&<p role="alert" className="text-xs text-red-600">{archiveMediumError}</p>}
              </section>
              <ProcessFolderPathEditor task={task} onUpdateTask={onUpdateTask}/>
              <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-indigo-600" />
                    Explorador de documentos e versões
                  </h3>
                </div>

                <button
                  disabled={!canEditAdmin} onClick={() => setShowAddDocModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-2xs cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Adicionar Documento
                </button>
              </div>

              {showAddDocModal && (
                <form onSubmit={handleAddDocument} className="bg-white p-4 rounded-xl border border-indigo-200 shadow-md space-y-3"><label className="block text-xs font-semibold">Formato do documento<select value={newDocMedium} disabled={driveUploading} onChange={e=>{setNewDocMedium(e.target.value as DocumentMedium);setSelectedDriveFile(null);setDocumentNameModel('original');setDriveError('');}} className="mt-1 block w-full rounded border p-2"><option value="digital">Digital</option><option value="fisico">Físico</option></select></label>{newDocMedium==='digital'&&<label className="block text-xs font-semibold">Selecionar arquivo real (PDF, JPG, PNG, DOCX ou XLSX; até 20 MB)<input type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" required className="mt-2 block w-full text-xs" onChange={e=>{setSelectedDriveFile(e.target.files?.[0]||null);setDriveError('');setNewDocName(e.target.files?.[0]?.name||'');setDocumentNameModel('original');}} /></label>}{driveError&&<p role="alert" className="rounded bg-rose-50 p-2 text-xs text-rose-800">{driveError}</p>}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800">{newDocMedium==='fisico'?'Registrar documento físico':'Anexar novo arquivo'}</span>
                    <button
                      type="button"
                      onClick={() => setShowAddDocModal(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {newDocMedium==='digital'&&<div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-600">
                      Modelo de renomeação
                    </label>
                    <select
                      aria-label="Modelo de renomeação do documento"
                      value={documentNameModel}
                      onChange={event=>{setDocumentNameModel(event.target.value as 'original'|'boleto-iptu');setDriveError('');}}
                      className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900"
                    >
                      <option value="original">Nome original / personalizado</option>
                      <option value="boleto-iptu">BOLETO IPTU XXXX A XXXX QD XX LT XX (OBRA) VENC. XX-XX-XXXX</option>
                    </select>
                    {documentNameModel==='boleto-iptu'&&(
                      <div className="grid grid-cols-1 gap-2 rounded-lg border border-indigo-100 bg-indigo-50 p-3 sm:grid-cols-2">
                        <label className="text-[11px] font-semibold text-slate-700">Ano inicial
                          <input aria-label="Ano inicial IPTU" type="text" inputMode="numeric" maxLength={4} value={iptuYearFirst} onChange={e=>setIptuYearFirst(e.target.value)} placeholder="2026" required className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs text-slate-900"/>
                        </label>
                        <label className="text-[11px] font-semibold text-slate-700">Ano final
                          <input aria-label="Ano final IPTU" type="text" inputMode="numeric" maxLength={4} value={iptuYearLast} onChange={e=>setIptuYearLast(e.target.value)} placeholder="2027" required className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs text-slate-900"/>
                        </label>
                        <label className="text-[11px] font-semibold text-slate-700">Quadra
                          <input aria-label="Quadra IPTU" type="text" value={iptuQuadra} onChange={e=>setIptuQuadra(e.target.value)} required className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs text-slate-900"/>
                        </label>
                        <label className="text-[11px] font-semibold text-slate-700">Lote
                          <input aria-label="Lote IPTU" type="text" value={iptuLote} onChange={e=>setIptuLote(e.target.value)} required className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs text-slate-900"/>
                        </label>
                        <label className="text-[11px] font-semibold text-slate-700">Obra
                          <input aria-label="Obra IPTU" type="text" value={iptuObra} onChange={e=>setIptuObra(e.target.value)} required className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs text-slate-900"/>
                        </label>
                        <label className="text-[11px] font-semibold text-slate-700">Vencimento
                          <input aria-label="Vencimento IPTU" type="date" value={iptuDueDate} onChange={e=>setIptuDueDate(e.target.value)} required className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-xs text-slate-900"/>
                        </label>
                      </div>
                    )}
                  </div>}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Nome do Documento *
                    </label>
                    <input
                      type="text"
                      value={documentNameModel==='boleto-iptu'?boletoIptuPreview:newDocName}
                      onChange={(e) => setNewDocName(e.target.value)} readOnly={documentNameModel==='boleto-iptu'}
                      placeholder={documentNameModel==='boleto-iptu'?'Preencha todos os dados do boleto IPTU':'Ex: Certidao_Atualizada.pdf'}
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
                      required
                    />
                  </div>
                  <label className="block text-xs font-semibold">Observações<input value={newDocNotes} onChange={e=>setNewDocNotes(e.target.value)} className="mt-1 block w-full rounded border p-2" placeholder="Localização física ou informações adicionais"/></label>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowAddDocModal(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={driveUploading}
                      className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                    >
                      {driveUploading?'Salvando…':newDocMedium==='fisico'?'Registrar documento físico':'Enviar Documento'}
                    </button>
                  </div>
                </form>
              )}

              {selectedDocForVersion && (
                <form onSubmit={handleAddDocumentVersion} className="bg-white p-4 rounded-xl border border-indigo-300 shadow-md space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800">
                      Subir Nova Versão para "{selectedDocForVersion.name}" (v{selectedDocForVersion.version + 1})
                    </span>
                    <button
                      type="button"
                      disabled={versionUploading} onClick={() => setSelectedDocForVersion(null)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <label className="block text-xs font-semibold">Arquivo da nova versão no Drive vinculado ao Calendário
                    <input type="file" required accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" disabled={versionUploading}
                      onChange={event=>setVersionFile(event.target.files?.[0]??null)} className="mt-1 block w-full"/>
                  </label>
                  {versionUploadError&&<p role="alert" className="text-xs text-rose-700">{versionUploadError}</p>}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Justificativa da Nova Versão *
                    </label>
                    <input
                      type="text"
                      value={versionNotes}
                      onChange={(e) => setVersionNotes(e.target.value)}
                      placeholder="Ex: Correção de minuta..."
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
                      required
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={versionUploading} onClick={() => setSelectedDocForVersion(null)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={versionUploading||!versionFile}
                      className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                    >
                      {versionUploading?'Enviando…':`Salvar versão v${selectedDocForVersion.version + 1}`}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {task.documents.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-400">
                    Nenhum documento anexado ainda.
                  </div>
                ) : (
                  task.documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="ft-command-document-row p-4 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3"
                    >
                      {('driveUrl' in doc)&&typeof doc.driveUrl==='string'&&<a href={doc.driveUrl} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-semibold text-indigo-700 underline">Abrir arquivo no Google Drive</a>}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900">{doc.name}</span>
                              <span className="text-[10px] font-mono font-bold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full border border-indigo-200">
                                v{doc.version}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                              <span>Por: <strong>{doc.uploadedBy}</strong></span>
                              <span>•</span>
                              <span>Etapa: {doc.stageName}</span>
                              <span>•</span>
                              <span>{formatDateTime(doc.uploadedAt)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <label className="text-xs font-semibold">Formato<select aria-label={'Formato de '+doc.name} value={doc.medium||''} disabled={!canEditAdmin||driveUploading||versionUploading} onChange={async e=>{const medium=e.target.value as DocumentMedium;if(medium!=='fisico'&&medium!=='digital')return;try{const saved=await onUpdateTask({...task,documents:task.documents.map(d=>d.id===doc.id?{...d,medium}:d),auditLogs:[recordAudit('Classificação do documento: '+doc.name,documentMediumLabel(doc.medium),documentMediumLabel(medium)),...task.auditLogs]});if(saved===false)throw Error('Classificação não confirmada.');}catch(error){window.alert(error instanceof Error?error.message:'Falha ao salvar classificação.');}}} className="ml-1 rounded border p-1.5"><option value="" disabled>Não informado</option><option value="fisico">Físico</option><option value="digital">Digital</option></select></label>
                          <button
                            disabled={!canEditAdmin||versionUploading} onClick={() => {setVersionFile(null);setVersionUploadError('');setSelectedDocForVersion(doc);}}
                            className="px-2.5 py-1 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200 transition cursor-pointer"
                          >
                            + Nova Versão
                          </button>
                        </div>
                      </div>
                      {doc.versionHistory.some(record=>record.version<doc.version&&record.url)&&
                        <ul className="flex flex-wrap gap-3 text-xs" aria-label="Arquivos das versões anteriores">
                          {doc.versionHistory.filter(record=>record.version<doc.version&&record.url).map(record=>
                            <li key={record.version}><a href={record.url} target="_blank" rel="noopener noreferrer" className="underline">
                              Abrir versão {record.version}
                            </a></li>)}
                        </ul>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'aprovacao' && (
            <div className="space-y-6">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-purple-600" />
                    Dossiê para aprovação
                  </h3>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-800">
                    Etapa Atual: {currentStage?.name}
                  </span>
                </div>

                {(awaitingApproval||task.approvalForwardedAt||approvalForwardingSaveState==='removed')&&<section data-testid="approval-forwarding-date-time" className={`rounded-xl border p-4 ${missingForwardingDate?'border-amber-400 bg-amber-50':'border-emerald-300 bg-emerald-50'}`}>
                 <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                   <h4 className="text-sm font-bold text-slate-950">Data e hora do encaminhamento para aprovação</h4>
                   {missingForwardingDate&&<p role="alert" className="mt-1 text-xs font-bold text-amber-900">Pendência obrigatória: informe quando o processo foi encaminhado para aprovação.</p>}
                   {!missingForwardingDate&&task.approvalForwardedAt&&<p role="status" className="mt-1 text-xs font-bold text-emerald-800">Registro salvo — pendência concluída.</p>}
                  </div>
                  <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${missingForwardingDate?'bg-amber-200 text-amber-950':'bg-emerald-200 text-emerald-950'}`}>
                   {missingForwardingDate?'Pendente':task.approvalForwardedAt?'Registrado':'Sem registro'}
                  </span>
                 </div>
                 <div className="mt-3 flex flex-wrap items-end gap-3">
                  <label htmlFor={`approval-forwarding-at-${task.id}`} className="min-w-[225px] flex-1 text-xs font-bold text-slate-800">
                   Data e hora do envio
                   <input id={`approval-forwarding-at-${task.id}`} data-testid="approval-forwarding-datetime-input"
                    type="datetime-local" value={approvalForwardingInput}
                    onChange={event=>{setApprovalForwardingInput(event.target.value);setApprovalForwardingError('');setApprovalForwardingSaveState('idle');}}
                    disabled={!canEditAdmin||approvalForwardingSaveState==='saving'}
                    className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 disabled:opacity-60"/>
                  </label>
                  <button type="button" onClick={()=>void saveApprovalForwardingDateTime()} disabled={!canEditAdmin||!approvalForwardingInput.trim()||approvalForwardingSaveState==='saving'}
                   className="rounded-lg bg-purple-700 px-4 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
                   {approvalForwardingSaveState==='saving'?'Salvando...':task.approvalForwardedAt?'Salvar edição':'Salvar data e hora'}
                  </button>
                  {canEditAdmin&&task.approvalForwardedAt&&<button type="button" onClick={()=>void saveApprovalForwardingDateTime(true)}
                   disabled={approvalForwardingSaveState==='saving'} className="rounded-lg border border-rose-300 px-4 py-2 text-xs font-bold text-rose-800 disabled:opacity-50">
                   Apagar data e hora
                  </button>}
                 </div>
                 {approvalForwardingSaveState==='removed'&&<p role="status" className="mt-2 text-xs font-bold text-emerald-800">
                  Data e hora apagadas.{awaitingApproval?' A pendência de encaminhamento foi reaberta.':''}
                 </p>}
                 {approvalForwardingSaveState==='saving'&&<p role="status" className="mt-2 text-xs font-bold text-slate-700">Aguardando confirmação do Firestore...</p>}
                 {approvalForwardingSaveState==='saved'&&!approvalForwardingError&&<p role="status" data-testid="approval-forwarding-save-confirmed" className="mt-2 text-xs font-bold text-emerald-800">Data e hora salvas com sucesso no Firestore.{awaitingApproval?' A pendência foi retirada do resumo de aprovação.':''}</p>}
                 {approvalForwardingError&&<p role="alert" className="mt-2 text-xs font-bold text-rose-700">{approvalForwardingError}</p>}
                </section>}

                {missingForwardingDate?<p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900">A data e hora da aprovação serão liberadas depois de salvar o encaminhamento.</p>:<section data-testid="approval-effective-date-time" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 space-y-3">
                  <h4 className="text-sm font-bold text-slate-950">Data e hora da aprovação efetiva</h4>
                  <p className="text-xs text-slate-700">Ao salvar a data e hora de um processo aguardando aprovação, o FLOWTASK registra a decisão e avança para a próxima etapa.</p>
                  {effectiveApproval&&<p className="text-xs font-semibold text-emerald-900">Registrado: {formatDateTime(effectiveApproval.at)} · {effectiveApproval.source}</p>}
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="min-w-[225px] flex-1 text-xs font-bold text-slate-800">Data e hora da aprovação
                      <input type="datetime-local" aria-label="Data e hora da aprovação efetiva" value={effectiveApprovalInput} disabled={!canDecideApproval||effectiveApprovalBusy||approvalForwardingSaveState==='saving'} onChange={e=>{setEffectiveApprovalInput(e.target.value);setEffectiveApprovalMessage('');}} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"/>
                    </label>
                    <button type="button" disabled={!canDecideApproval||!onSaveEffectiveApprovalTime||!effectiveApprovalInput||effectiveApprovalBusy||approvalForwardingSaveState==='saving'} onClick={()=>void saveEffectiveApproval()} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{effectiveApprovalBusy?'Salvando...':awaitingApproval?'Salvar e aprovar':'Salvar data e hora da aprovação'}</button>
                    {canDecideApproval&&task.approvalEffectiveRegistration&&<button type="button" disabled={effectiveApprovalBusy} onClick={()=>void saveEffectiveApproval(true)} className="rounded-lg border border-rose-300 px-4 py-2 text-xs font-bold text-rose-800">Remover registro manual</button>}
                  </div>
                  {effectiveApprovalMessage&&<p role="status" className="text-xs font-semibold text-slate-900">{effectiveApprovalMessage}</p>}
                </section>}

                {approvalDecision==='aprovado' && (
                  <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                    Ao aprovar: {COMMISSION_SALE_CANCELLATION_OBSERVATION}
                  </p>
                )}
                <form onSubmit={handleSubmitApproval} className="pt-4 border-t border-slate-200 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-2">
                      Decisão Administrativa:
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label
                        className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition ${
                          approvalDecision === 'aprovado'
                            ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-300 font-bold text-emerald-900'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="decision"
                          value="aprovado"
                          checked={approvalDecision === 'aprovado'}
                          onChange={() => setApprovalDecision('aprovado')}
                          className="sr-only"
                        />
                        <ThumbsUp className="w-4 h-4 text-emerald-600" />
                        <div>
                          <div className="text-xs font-bold">Aprovar Processo</div>
                          <div className="text-[10px] text-slate-500">Avança etapa</div>
                        </div>
                      </label>

                      <label
                        className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition ${
                          approvalDecision === 'correcao_solicitada'
                            ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300 font-bold text-amber-900'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="decision"
                          value="correcao_solicitada"
                          checked={approvalDecision === 'correcao_solicitada'}
                          onChange={() => setApprovalDecision('correcao_solicitada')}
                          className="sr-only"
                        />
                        <RotateCcw className="w-4 h-4 text-amber-600" />
                        <div>
                          <div className="text-xs font-bold">Solicitar Correção</div>
                          <div className="text-[10px] text-slate-500">Retorna etapa</div>
                        </div>
                      </label>

                      <label
                        className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition ${
                          approvalDecision === 'reprovado'
                            ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-300 font-bold text-rose-900'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="decision"
                          value="reprovado"
                          checked={approvalDecision === 'reprovado'}
                          onChange={() => setApprovalDecision('reprovado')}
                          className="sr-only"
                        />
                        <ThumbsDown className="w-4 h-4 text-rose-600" />
                        <div>
                          <div className="text-xs font-bold">Reprovar Demanda</div>
                          <div className="text-[10px] text-slate-500">Cancela processo</div>
                        </div>
                      </label>
                    </div>
                  </div>

                  {approvalRequiresPaymentDetails&&<pre className="whitespace-pre-wrap text-xs">{savedPaymentContext(task)}</pre>}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Justificativa Técnica {approvalDecision !== 'aprovado' && <span className="text-rose-600">* (Obrigatória)</span>}
                    </label>
                    <textarea data-collab-field="approval.justification"
                      value={approvalJustification}
                      onChange={(e) => setApprovalJustification(e.target.value)}
                      placeholder="Descreva o parecer..."
                      rows={3}
                      className="w-full text-xs p-3 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    {approvalError && (
                      <p className="text-xs font-bold text-rose-600 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {approvalError}
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={!canDecideApproval}
                      className="px-5 py-2.5 text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white rounded-lg shadow-md transition active:scale-95 cursor-pointer"
                    >
                      Confirmar Decisão & Registrar SLA
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {hasMaintenanceTab&&(visibleTab === 'resumo'||activeTab === 'pagamento')&&<ConfirmedMaintenancePanel key={task.id} task={task} onEdit={()=>setActiveTab('maintenance')} actor={currentUser.name} onSave={activeTab==='pagamento'&&canEditAdmin?records=>onUpdateTask({...task,maintenancePayments:records,auditLogs:[recordAudit('Registro de pagamento de parcela alterado',JSON.stringify(task.maintenancePayments||[]),JSON.stringify(records)),...task.auditLogs]}):undefined}/>}
          {activeTab === 'pagamento' && (
            <div className="space-y-6">
              <ProcessPaymentEntries key={task.id} task={task} actor={currentUser.name}
                onSave={canEditAdmin&&onSavePaymentEntriesConfirmed?entries=>onSavePaymentEntriesConfirmed({...task,paymentEntries:entries,auditLogs:[recordAudit('Cadastro de pagamento alterado',JSON.stringify(task.paymentEntries||[]),JSON.stringify(entries)),...task.auditLogs]}):undefined}/>
              {task.payment ? (
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-sky-600" />
                      Dados financeiros para liquidação
                    </h3>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                        task.payment.status === 'pago'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {task.payment.status === 'pago' ? '✓ Pagamento Realizado' : 'Aguardando Pagamento'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    <div className="bg-sky-50/60 p-3 rounded-xl border border-sky-200/80">
                      <span className="text-sky-800 font-bold uppercase text-[10px]">Valor a Pagar:</span>
                      <div className="text-xl font-black text-sky-950 mt-1">
                        {formatCurrency(task.payment.amount)}
                      </div>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <span className="text-slate-500 uppercase text-[10px] font-bold">Beneficiário:</span>
                      <div className="text-xs font-bold text-slate-900 mt-1">{task.payment.beneficiary}</div>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <span className="text-slate-500 uppercase text-[10px] font-bold">Tipo & Vencimento:</span>
                      <div className="text-xs font-bold text-slate-900 mt-1">
                        {task.payment.paymentType} • Vence em: {task.payment.dueDate}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Comprovante de Pagamento
                    </h4>

                    {task.payment.receiptAttachment ? (
                      <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <div className="text-xs font-bold text-emerald-950">
                            {task.payment.receiptAttachment.name}
                          </div>
                        </div>
                        <span className="text-xs font-bold text-emerald-700">Comprovante Autenticado</span>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-4 rounded-xl border border-dashed border-slate-300 space-y-3">
                        <div className="flex flex-col sm:flex-row items-center gap-3">
                          <input
                            type="text"
                            value={paymentReceiptName}
                            onChange={(e) => setPaymentReceiptName(e.target.value)}
                            placeholder="Nome do comprovante (ex: TED_Bradesco.pdf)"
                            className="w-full sm:flex-1 text-xs p-2 bg-white border border-slate-300 rounded-lg"
                          />
                          <button
                            onClick={handleConfirmPayment}
                            className="w-full sm:w-auto px-4 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white rounded-lg shadow-2xs transition active:scale-95 cursor-pointer"
                          >
                            Anexar e Mudar para "Pagamento Realizado"
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {visibleTab === 'etapas' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-300 bg-white p-4 shadow-sm">
                <h3 className="mb-3 text-sm font-bold text-slate-900">Comentários gerados e salvos</h3>
                {(task.comments||[]).filter(comment=>comment.content.startsWith('[COMENTÁRIO GERADO — ')).length===0
                  ? <p className="text-xs text-slate-600">Nenhum comentário gerado foi salvo neste processo.</p>
                  : <div className="space-y-3">{(task.comments||[]).filter(comment=>comment.content.startsWith('[COMENTÁRIO GERADO — ')).map(comment=>
                      <article key={comment.id} className="rounded-lg border border-slate-300 bg-slate-50 p-3">
                        <p className="mb-2 text-xs font-bold text-slate-900">{comment.authorName} · {formatDateTime(comment.createdAt)}</p>
                        <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-5 text-slate-800">{comment.content}</pre>
                      </article>
                    )}</div>}
              </section>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-4 h-4 text-indigo-600" />
                  Linha do Tempo de Movimentações (Não Editável)
                </h3>

                <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 pt-2">
                  {task.history.map((entry) => (
                    <div key={entry.id} className="relative group">
                      <div className="absolute -left-6 top-0 w-4 h-4 rounded-full bg-indigo-600 border-2 border-white shadow-2xs" />
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-1">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
                          <span className="font-bold text-slate-900">
                            {entry.user}: <span className="text-slate-500">{entry.previousStageName}</span> →{' '}
                            <span className="text-indigo-700 font-bold">{entry.newStageName}</span>
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {formatDateTime(entry.timestamp)}
                          </span>
                        </div>
                        {entry.reason && (
                          <p className="text-xs text-slate-600 italic">
                            Motivo: "{entry.reason}"
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
        </CollaborativeProcessScope>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="ft-globe-shell bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-3">
             <WindowGlobe/>
             <span className="text-xs font-bold text-rose-700">Confirmação de exclusão</span>
            </div>
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Excluir Processo</h3>
                <p className="text-xs text-slate-500">Confirmação de exclusão permanente</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Tem certeza que deseja excluir o processo{' '}
              <strong className="font-mono text-indigo-700 font-bold">{task.processNumber}</strong>{' '}
              ("{task.taskName}")? Esta ação é definitiva e removerá todos os dados do processo.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteTask) {
                    onDeleteTask(task.id);
                  }
                  setShowDeleteModal(false);
                  onClose();
                }}
                className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-md cursor-pointer"
              >
                Sim, Excluir Processo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE ARQUIVAMENTO E EMISSÃO DE RELATÓRIO PARA ARQUIVO & FINANCEIRO */}
      {showArchiveModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="ft-globe-shell bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <WindowGlobe/>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Archive className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Controle de Arquivamento & Remessa
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Processo: <strong className="text-slate-800">{task.processNumber}</strong> ({task.clientName})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowArchiveModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {task.isArchived ? (
              <div className="p-3.5 bg-purple-50 rounded-xl border border-purple-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-purple-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-purple-600" />
                    Processo Arquivado
                  </span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-purple-200 text-purple-900">
                    {task.archiveDestination || 'Arquivo & Financeiro'}
                  </span>
                </div>
                <p className="text-slate-600 text-[11px]">
                  Arquivado em <strong>{task.archiveEffectiveDate?task.archiveEffectiveDate.split('-').reverse().join('/'):task.archivedAt ? formatDateTime(task.archivedAt) : 'Sim'}</strong> por{' '}
                  <strong>{task.archivedBy || 'Usuário'}</strong>.
                </p>
                {task.archiveNotes && (
                  <p className="text-slate-600 italic text-[11px] bg-white p-2 rounded border border-purple-100">
                    "{task.archiveNotes}"
                  </p>
                )}
              </div>
            ) : (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900">
                Ao marcar a opção de arquivado, você poderá gerar e baixar a <strong>Guia Oficial de Remessa</strong> para envio tanto ao <strong>Arquivo Geral</strong> quanto ao <strong>Departamento Financeiro</strong>.
              </div>
            )}

            <div className="space-y-3">
              <div>
                {!task.isArchived&&<p className="text-xs text-slate-600">A entrega deve ser confirmada na aba Arquivo → Pendentes de envio, com data e hora reais.</p>}
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Destino da Remessa / Arquivamento
                </label>
                <SearchableSelect
                  value={archiveDestination}
                  onChange={(e) => setArchiveDestination(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-medium"
                >
                  <option value="Arquivo & Financeiro">
                    Arquivo Geral & Depto Financeiro (Ambos)
                  </option>
                  <option value="Arquivo Geral">Apenas Arquivo Geral (Custódia)</option>
                  <option value="Depto Financeiro">Apenas Depto Financeiro (Liquidação)</option>
                </SearchableSelect>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Observações / Protocolo de Envio
                </label>
                <textarea
                  rows={2}
                  value={archiveNotes}
                  onChange={(e) => setArchiveNotes(e.target.value)}
                  placeholder="Ex: Distrato assinado e homologado, comprovante de liquidação anexado e conferido."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg resize-none"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDownloadRemittanceGuide}
                className="w-full sm:w-auto px-3 py-2 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                title="Baixar guia oficial de remessa para Arquivo e Financeiro em PDF"
              >
                <FileDown className="w-3.5 h-3.5" />
                Baixar Guia de Remessa (PDF)
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                {task.isArchived ? (
                  <button
                    type="button"
                    onClick={() => handleToggleArchive(false)}
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                  >
                    Desarquivar
                  </button>
                ) : (
                  <button
                    type="button"
                     onClick={() => handleToggleArchive(true)}
                    className="px-4 py-2 rounded-lg text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    Marcar como Arquivado
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowArchiveModal(false)}
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


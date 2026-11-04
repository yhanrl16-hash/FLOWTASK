import {ProcessCompletionButton} from './ProcessCompletionButton';
import {PaymentStageFields} from './PaymentStageFields';
import {needsPaymentStageDetails,validatePaymentStageDetails,paymentStageAuditDetails} from '../utils/paymentStageHandoff';
import type {PaymentStageDetails} from '../utils/paymentStageHandoff';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import {ProcessIdentityEditor} from './ProcessIdentityEditor';
import {SearchableSelect} from './SearchableSelect';
import {WorkflowParticipantAssignments} from './WorkflowParticipantAssignments';
import {ProcessCustomFields} from './ProcessCustomFields';
import {formatCpfCnpj} from '../utils/cpfCnpj';
import {uploadProcessAttachment} from '../services/driveAttachments';
import {formatBoletoIptuFilename,normalizeAttachmentFilename} from '../utils/attachmentFilename';
import {CollaborativeProcessScope} from './CollaborativeProcessScope';
import {InstallmentMaintenanceView} from './InstallmentMaintenanceView';
import { NewBadge, useNewFeatures } from './NewBadge';
import { AdministrativeCancellationOverview } from './AdministrativeCancellationOverview';
import React, { useState } from 'react';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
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
  Sparkles,
  Copy,
  Check,
} from 'lucide-react';
import {
  ProcessTask,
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
} from '../types';
import {
  calculateProcessSLA,
  isStageAfterApproval,
  isTaskSlaExempt,
  formatDateTime,
  formatDuration,
  formatCurrency,
  isTaskClosed,
} from '../utils/sla';
import { DistratoScreenTab } from './DistratoScreenTab';
import { AcordoJuridicoTab } from './AcordoJuridicoTab';
import { CancelamentoAdminTab } from './CancelamentoAdminTab';
import { validateInspectionPhotoDate, formatBRL } from '../utils/processCalculations';
import { exportProcessFullPDF, exportArchiveRemittancePDF } from '../utils/processPdfExport';
import {collectFormCharges,exportAdministrativeCostsFormPDF} from '../utils/administrativeCostsFormPdf';
import { ProcessStandardCommentCard } from './ProcessStandardCommentCard';
import {canDeleteProcessComment,deleteProcessComment} from '../utils/deleteProcessComment';
import {COMMISSION_SALE_CANCELLATION_OBSERVATION,COMMISSION_SALE_CANCELLATION_PREFIX,hasCommissionSaleCancellationObservation,hasCurrentProcessApproval} from '../utils/commissionSaleCancellationObservation';

interface ProcessDetailModalProps {
  task: ProcessTask;
  stages: Stage[];
  users: UserType[];
  currentUser: UserType;
  now: Date;
  onClose: () => void;
  onOpenStageChange: (task: ProcessTask) => void;
  onOpenTransfer: (task: ProcessTask) => void;
  onUpdateTask: (updatedTask: ProcessTask) => boolean | void;
  onOpenEdit?: (task: ProcessTask) => void;
  onDeleteTask?: (taskId: string) => void;
}

export const ProcessDetailModal: React.FC<ProcessDetailModalProps> = ({
  task,
  stages,
  users,
  currentUser,
  now,
  onClose,
  onOpenStageChange,
  onOpenTransfer,
  onUpdateTask,
  onOpenEdit,
  onDeleteTask,
}) => {
  const newFeatures = useNewFeatures();
  const draftScope=`process-detail:${task.id}`;
  const [activeTab, setActiveTab] = useSessionDraftState<
    | 'maintenance'
    | 'resumo'
    | 'cliente'
    | 'distrato'
    | 'acordo'
    | 'admin'
    | 'comentario-padrao'
    | 'etapas'
    | 'comentarios'
    | 'pendencias'
    | 'documentos'
    | 'aprovacao'
    | 'pagamento'
    | 'historico'
  >(currentUser.id,draftScope,'activeTab',task.category === 'Acordo Jurídico' ? 'acordo' : 'admin');

  const [isProcessHeaderExpanded, setIsProcessHeaderExpanded] = useSessionDraftState(currentUser.id,draftScope,'isProcessHeaderExpanded',false);
  const [commentText, setCommentText] = useSessionDraftState(currentUser.id,draftScope,'commentText','');
  const [commentMention, setCommentMention] = useSessionDraftState(currentUser.id,draftScope,'commentMention','');
  const [createAsPending, setCreateAsPending] = useSessionDraftState(currentUser.id,draftScope,'createAsPending',false);
  const [replyingToCommentId, setReplyingToCommentId] = useSessionDraftState<string | null>(currentUser.id,draftScope,'replyingToCommentId',null);
  const [replyText, setReplyText] = useSessionDraftState(currentUser.id,draftScope,'replyText','');
  const [commentDeletionError,setCommentDeletionError]=useState('');

  const [showAddPendingModal, setShowAddPendingModal] = useSessionDraftState(currentUser.id,draftScope,'showAddPendingModal',false);
  const [newPendingDesc, setNewPendingDesc] = useSessionDraftState(currentUser.id,draftScope,'newPendingDesc','');
  const [newPendingAssignee, setNewPendingAssignee] = useSessionDraftState(currentUser.id,draftScope,'newPendingAssignee',currentUser.name);
  const [newPendingDeadline, setNewPendingDeadline] = useSessionDraftState(currentUser.id,draftScope,'newPendingDeadline',
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0]
  );
  const [newPendingNotes, setNewPendingNotes] = useSessionDraftState(currentUser.id,draftScope,'newPendingNotes','');

  const [showAddDocModal, setShowAddDocModal] = useSessionDraftState(currentUser.id,draftScope,'showAddDocModal',false);
  const [newDocName, setNewDocName] = useSessionDraftState(currentUser.id,draftScope,'newDocName','');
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
  const [versionNotes, setVersionNotes] = useSessionDraftState(currentUser.id,draftScope,'versionNotes','');

  const [approvalDecision, setApprovalDecision] = useSessionDraftState<ApprovalDecision>(currentUser.id,draftScope,'approvalDecision','aprovado');
  const [approvalJustification, setApprovalJustification] = useSessionDraftState(currentUser.id,draftScope,'approvalJustification','');
  const [approvalError, setApprovalError] = useState('');
  const [approvalPaymentDetails,setApprovalPaymentDetails]=useSessionDraftState<PaymentStageDetails>(
    currentUser.id,draftScope,'approvalPaymentDetails',
    {paymentDate:task.paymentDate||'',paymentProcessNumber:task.paymentProcessNumber||''}
  );

  const [paymentReceiptName, setPaymentReceiptName] = useSessionDraftState(currentUser.id,draftScope,'paymentReceiptName','');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const currentStage = stages.find((s) => s.id === task.currentStageId);
  const approvalNextStage=stages.find(s=>s.order>(currentStage?.order||0))||
    stages.find(s=>s.id==='stage-7')||stages.find(s=>s.id==='stage-8');
  const approvalRequiresPaymentDetails=approvalDecision==='aprovado'&&
    needsPaymentStageDetails(task.currentStageId,approvalNextStage);
  const isCompletedStage = isTaskClosed(task.currentStageId, stages);
  const postApprovalStage = isStageAfterApproval(task.currentStageId, stages);
  const isSlaActive = !isTaskSlaExempt(task, stages);
  const sla = calculateProcessSLA(task, stages, now);
  const showCommissionSaleCancellationObservation = hasCurrentProcessApproval(task, stages);

  const toggleSlaPause = () => {
    if (!isSlaActive) return;
    const stamp=new Date().toISOString();
    if(!task.slaPause?.pausedAt){
      const reason=window.prompt('Motivo obrigatório para pausar o SLA desta etapa:')?.trim();
      if(!reason)return;
      onUpdateTask({...task,slaPause:{pausedAt:stamp,totalPausedMs:task.slaPause?.totalPausedMs||0,reason},auditLogs:[{id:'aud-sla-pause-'+Date.now(),taskId:task.id,processNumber:task.processNumber,timestamp:stamp,user:currentUser.name,action:'SLA pausado',details:reason},...task.auditLogs]});
    }else{
      const duration=Math.max(0,Date.now()-new Date(task.slaPause.pausedAt).getTime());
      const total=(task.slaPause.totalPausedMs||0)+duration;
      onUpdateTask({...task,slaPause:{totalPausedMs:total},currentStageDeadlineAt:new Date(new Date(task.currentStageStartedAt).getTime()+48*3600000+total).toISOString(),auditLogs:[{id:'aud-sla-resume-'+Date.now(),taskId:task.id,processNumber:task.processNumber,timestamp:stamp,user:currentUser.name,action:'SLA retomado',details:'Tempo pausado: '+Math.ceil(duration/60000)+' minuto(s)'},...task.auditLogs]});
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
    if (commentMention) mentionsList.push(commentMention);

    const newComment: CommentItem = {
      id: `comm-${Date.now()}`,
      authorName: currentUser.name,
      authorId: currentUser.id,
      authorRole: currentUser.role,
      content: commentText.trim(),
      createdAt: new Date().toISOString(),
      isResolved: false,
      mentions: mentionsList.length > 0 ? mentionsList : undefined,
    };

    let updatedPendings = [...task.pendings];
    if (createAsPending) {
      updatedPendings.push({
        id: `pend-${Date.now()}`,
        description: `[Gerado por comentário] ${commentText.trim()}`,
        assignee: commentMention || task.currentAssignee,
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

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    const mentionsList: string[] = [];
    if (commentMention) mentionsList.push(commentMention);

    const newComment: CommentItem = {
      id: `comm-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      content: commentText.trim(),
      createdAt: new Date().toISOString(),
      isResolved: false,
      mentions: mentionsList.length > 0 ? mentionsList : undefined,
    };

    let updatedPendings = [...task.pendings];
    if (createAsPending) {
      updatedPendings.push({
        id: `pend-${Date.now()}`,
        description: `[Gerado por comentário] ${commentText.trim()}`,
        assignee: commentMention || task.currentAssignee,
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
      authorId: currentUser.id,
      authorName: currentUser.name,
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

    const newPending: PendingItem = {
      id: `pend-${Date.now()}`,
      description: newPendingDesc.trim(),
      assignee: newPendingAssignee,
      createdAt: new Date().toISOString(),
      deadline: new Date(newPendingDeadline).toISOString(),
      status: 'pendente',
      notes: newPendingNotes.trim() || undefined,
      stageId: task.currentStageId,
      stageName: currentStage?.name,
    };

    const updatedTask: ProcessTask = {
      ...task,
      pendings: [...task.pendings, newPending],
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

  const handleUpdatePendingStatus = (pendingId: string, status: PendingStatus) => {
    const updatedPendings = task.pendings.map((p) => {
      if (p.id === pendingId) {
        return {
          ...p,
          status,
          completedAt: status === 'concluida' ? new Date().toISOString() : undefined,
        };
      }
      return p;
    });

    const updatedTask: ProcessTask = {
      ...task,
      pendings: updatedPendings,
      auditLogs: [
        recordAudit('Atualização de Pendência', undefined, `Status alterado para ${status}`),
        ...task.auditLogs,
      ],
    };
    onUpdateTask(updatedTask);
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!selectedDriveFile || driveUploading)return;
    setDriveError('');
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
        id:'drive-'+result.id,name:filename,
        fileType:selectedDriveFile.type==='application/pdf'?'pdf':'outro',
        size:(selectedDriveFile.size/1048576).toFixed(2)+' MB',
        uploadedAt:now,uploadedBy:currentUser.name,stageName:currentStage?.name||'Geral',
        version:1,notes:newDocNotes.trim()||undefined,
        versionHistory:[{version:1,uploadedAt:now,uploadedBy:currentUser.name,stageName:currentStage?.name||'Geral',notes:newDocNotes.trim()||'Arquivo enviado ao Google Drive',size:(selectedDriveFile.size/1048576).toFixed(2)+' MB'}],
        driveFileId:result.id,driveUrl:result.url
      };
      onUpdateTask({...task,documents:[...task.documents,newDoc],auditLogs:[recordAudit('Documento enviado ao Google Drive',undefined,newDoc.name),...task.auditLogs]});
      setShowAddDocModal(false);setNewDocName('');setNewDocNotes('');setSelectedDriveFile(null);setDocumentNameModel('original');
    }catch(e){setDriveError(e instanceof Error?e.message:'Falha ao enviar ao Google Drive.');}
    finally{setDriveUploading(false);}
  };

  const handleAddDocumentVersion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocForVersion) return;

    const nextVersionNumber = selectedDocForVersion.version + 1;
    const newVersionRecord = {
      version: nextVersionNumber,
      uploadedAt: new Date().toISOString(),
      uploadedBy: currentUser.name,
      stageName: currentStage?.name || 'Geral',
      notes: versionNotes.trim() || `Revisão versão ${nextVersionNumber}`,
      size: '1.5 MB',
    };

    const updatedDocs = task.documents.map((d) => {
      if (d.id === selectedDocForVersion.id) {
        return {
          ...d,
          version: nextVersionNumber,
          uploadedAt: new Date().toISOString(),
          uploadedBy: currentUser.name,
          stageName: currentStage?.name || 'Geral',
          notes: versionNotes.trim() || d.notes,
          versionHistory: [newVersionRecord, ...d.versionHistory],
        };
      }
      return d;
    });

    const updatedTask: ProcessTask = {
      ...task,
      documents: updatedDocs,
      auditLogs: [
        recordAudit(
          'Nova Versão de Documento',
          `v${selectedDocForVersion.version}`,
          `v${nextVersionNumber} para ${selectedDocForVersion.name}`
        ),
        ...task.auditLogs,
      ],
    };

    onUpdateTask(updatedTask);
    setSelectedDocForVersion(null);
    setVersionNotes('');
  };

  const handleSubmitApproval = (e: React.FormEvent) => {
    e.preventDefault();
    setApprovalError('');

    if (approvalDecision !== 'aprovado' && !approvalJustification.trim()) {
      setApprovalError('A justificativa é obrigatória para Reprovação ou Solicitação de Correção.');
      return;
    }
    if(approvalRequiresPaymentDetails){
      const error=validatePaymentStageDetails(approvalPaymentDetails);
      if(error){setApprovalError(error);return;}
    }
    const paymentNote=approvalRequiresPaymentDetails?paymentStageAuditDetails(approvalPaymentDetails):'';

    const newApprovalAction = {
      id: `appr-${Date.now()}`,
      deciderName: currentUser.name,
      decision: approvalDecision,
      justification: approvalJustification.trim() || 'Aprovação padrão sem ressalvas.',
      decidedAt: new Date().toISOString(),
      stageName: currentStage?.name || 'Aprovação',
    };

    let targetStageId = task.currentStageId;
    let targetStageName = currentStage?.name || '';

    if (approvalDecision === 'aprovado') {
      const nextStage=approvalNextStage;
      if (nextStage) {
        targetStageId = nextStage.id;
        targetStageName = nextStage.name;
      }
    } else if (approvalDecision === 'correcao_solicitada') {
      const corrStage = stages.find((s) => s.name.toLowerCase().includes('correção')) || stages.find((s) => s.id === 'stage-3');
      if (corrStage) {
        targetStageId = corrStage.id;
        targetStageName = corrStage.name;
      }
    } else if (approvalDecision === 'reprovado') {
      const cancelStage = stages.find((s) => s.isCanceled || s.name.toLowerCase().includes('cancelado')) || stages.find((s) => s.id === 'stage-12');
      if (cancelStage) {
        targetStageId = cancelStage.id;
        targetStageName = cancelStage.name;
      }
    }

    const timerStartedAt = new Date().toISOString();
    const timerDeadlineAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

    const prevTimerElapsed = Date.now() - new Date(task.currentStageStartedAt).getTime();
    const prevTimerOverdue = prevTimerElapsed > 48 * 3600 * 1000;

    const updatedTimers = task.timers.map((t) => {
      if (t.status === 'em_andamento') {
        return {
          ...t,
          status: prevTimerOverdue ? ('concluido_com_atraso' as const) : ('concluido_no_prazo' as const),
          endedAt: timerStartedAt,
          endedBy: currentUser.name,
          elapsedMs: prevTimerElapsed,
          reason: `Decisão de Aprovação: ${approvalDecision.toUpperCase()}`,
        };
      }
      return t;
    });

    updatedTimers.push({
      id: `timer-${Date.now()}`,
      stageId: targetStageId,
      stageName: targetStageName,
      startedAt: timerStartedAt,
      deadlineAt: timerDeadlineAt,
      status: 'em_andamento',
      elapsedMs: 0,
      previousStageName: currentStage?.name,
    });

    // A aprovação registra uma observação permanente. Não cancela a venda automaticamente.
    const shouldRegisterCommissionObservation =
      approvalDecision === 'aprovado' && !hasCommissionSaleCancellationObservation(task.comments);
    const commissionObservationComment:CommentItem = {
      id:`comm-commission-cancel-${Date.now()}`,
      authorName:currentUser.name,
      authorRole:currentUser.role,
      content:`${COMMISSION_SALE_CANCELLATION_PREFIX} ${COMMISSION_SALE_CANCELLATION_OBSERVATION}`,
      createdAt:timerStartedAt,
      isResolved:false,
    };

    const updatedTask: ProcessTask = {
      ...task,
      ...(approvalRequiresPaymentDetails?{
        paymentDate:approvalPaymentDetails.paymentDate.trim(),
        paymentProcessNumber:approvalPaymentDetails.paymentProcessNumber.trim(),
      }:{}),
      currentStageId: targetStageId,
      currentStageStartedAt: timerStartedAt,
      currentStageDeadlineAt: timerDeadlineAt,
      approvals: [newApprovalAction, ...task.approvals],
      comments: shouldRegisterCommissionObservation ? [commissionObservationComment,...(task.comments||[])] : task.comments,
      timers: updatedTimers,
      history: [
        {
          id: `hist-${Date.now()}`,
          timestamp: timerStartedAt,
          user: currentUser.name,
          previousStageName: currentStage?.name || '',
          newStageName: targetStageName,
          reason: `Decisão de Aprovação: ${approvalDecision.toUpperCase()} - ${approvalJustification}${paymentNote?' | '+paymentNote:''}`, 
          previousTimerDurationMs: prevTimerElapsed,
          completedOnTime: !prevTimerOverdue,
          newDeadline: timerDeadlineAt,
        },
        ...task.history,
      ],
      auditLogs: [
        recordAudit(
          `Decisão de Aprovação: ${approvalDecision.toUpperCase()}`,
          currentStage?.name,
          targetStageName,
          [approvalJustification.trim(),paymentNote].filter(Boolean).join(' | ')
        ),
        ...task.auditLogs,
      ],
    };

    onUpdateTask(updatedTask);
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

  const handleUpdateDistrato = (distratoData: DistratoScreenData) => {
    const updatedTask: ProcessTask = {
      ...task,
      distratoData,
      auditLogs: [
        recordAudit(
          'Tela de Distrato Atualizada',
          undefined,
          `Total pago: ${distratoData.totalPaidAmount}, Retenção: ${distratoData.retentionPercentage}%`
        ),
        ...task.auditLogs,
      ],
    };
    onUpdateTask(updatedTask);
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

  const handleUpdateAdminCancellation = (
    adminCancellationData: AdministrativeCancellationData,
    updatedTaskPartial?: Partial<ProcessTask>
  ) => {
    const updatedTask: ProcessTask = {
      ...task,
      ...updatedTaskPartial,
      adminCancellationData,
      auditLogs: [
        recordAudit(
          'Dados Administrativos Atualizados',
          undefined,
          `Data da foto: ${adminCancellationData.inspectionPhotoDate}`
        ),
        ...task.auditLogs,
      ],
    };
    onUpdateTask(updatedTask);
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

  // Funções de Exportação PDF e Arquivamento
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [archiveDestination, setArchiveDestination] = useSessionDraftState<
    'Arquivo Geral' | 'Depto Financeiro' | 'Arquivo & Financeiro'
  >(currentUser.id,draftScope,'archiveDestination',task.archiveDestination || 'Arquivo & Financeiro');
  const [archiveNotes, setArchiveNotes] = useSessionDraftState(currentUser.id,draftScope,'archiveNotes',task.archiveNotes || '');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfExportError,setPdfExportError]=useState('');

  const handleExportFullPDF = () => {
    try {
      setIsExportingPdf(true);
      setPdfExportError('');
      exportProcessFullPDF(task, stages);
      setTimeout(() => setIsExportingPdf(false), 800);
    } catch (e) {
      console.error(e);
      setPdfExportError('Não foi possível gerar o relatório. Confira os dados do processo e tente novamente.');
      setIsExportingPdf(false);
    }
  };

  const handleToggleArchive = (shouldArchive: boolean) => {
    const updatedTask: ProcessTask = {
      ...task,
      isArchived: shouldArchive,
      archivedAt: shouldArchive ? new Date().toISOString() : undefined,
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

  return (
    <div className="flowtask-process fixed bottom-0 left-16 right-0 top-16 z-20 flex bg-[#f5f7fb] lg:left-56">
      <div className="flex h-full min-w-0 w-full flex-col overflow-y-auto bg-[#f5f7fb]">
        <CollaborativeProcessScope user={currentUser} processId={task.id}>
        <header className="shrink-0 px-4 pt-3 sm:px-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <h1 className="min-w-0 max-w-[65vw] whitespace-normal break-words font-extrabold text-[#0c2447] sm:max-w-md lg:max-w-2xl" title={task.taskName} aria-label={`Nome da tarefa: ${task.taskName || 'Não informado'}`}>{task.taskName?.trim() || 'Tarefa sem nome'}</h1>
              <span className="shrink-0 font-mono text-xs font-semibold text-indigo-700">{task.processNumber}</span>
              <span className="hidden text-xs text-slate-500 sm:inline">• {currentStage?.name || 'Etapa não informada'}</span>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" aria-expanded={isProcessHeaderExpanded} aria-controls="flowtask-process-header-details" onClick={() => setIsProcessHeaderExpanded(v => !v)} className="rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50">{isProcessHeaderExpanded ? 'Recolher informações' : 'Mostrar informações'} {isProcessHeaderExpanded ? '▴' : '▾'}</button>
              <button type="button" onClick={onClose} aria-label="Fechar detalhes do processo" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
            </div>
          </div>
          {isProcessHeaderExpanded && <div id="flowtask-process-header-details" className="space-y-2 pb-2">
            <ProcessIdentityEditor task={task}/>
            <ProcessCompletionButton task={task} stages={stages}/>
          <div className="mb-3 flex items-center gap-2 text-xs text-slate-500"><button onClick={onClose} className="hover:text-blue-700">Processos</button><ChevronRight className="h-3 w-3" /><span className="font-semibold">Detalhes do processo</span></div>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h2 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-[#0c2447]">{task.category === 'Acordo Jurídico' ? 'Acordo Jurídico' : 'Cancelamento Administrativo'}</h2><div className="mt-2 flex flex-wrap items-center gap-3"><strong className="text-sm text-[#17365e]">{task.processNumber}</strong><span className="rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">{task.category}</span><span className="rounded-lg bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">{currentStage?.name || 'Etapa não informada'}</span></div></div>
            <div className="flex flex-wrap items-center gap-6 text-xs"><div className="flex items-center gap-2"><User className="h-6 w-6 text-[#17365e]" /><div><span className="text-slate-500">Responsável</span><p className="font-bold text-slate-900">{task.currentAssignee || 'Não informado'}</p><span className="text-slate-500">{task.department}</span></div></div><div className="flex items-center gap-2"><Clock className="h-6 w-6 text-[#17365e]" /><div><span className="text-slate-500">Prazo do processo</span><p className="font-bold text-slate-900">{task.expectedEndAt ? formatDateTime(task.expectedEndAt) : 'Não informado'}</p></div></div><div className="rounded-xl border border-slate-200 bg-white px-4 py-3"><span className="text-slate-500">Situação atual</span><p className="flex items-center gap-2 font-bold text-slate-900"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true"/>{currentStage?.name || 'Não informada'}</p></div><button onClick={handleExportFullPDF} disabled={isExportingPdf} aria-label="Exportar relatório completo" className="rounded-lg p-2 text-blue-700 hover:bg-blue-50"><FileDown className="h-5 w-5" /></button><button onClick={() => setShowArchiveModal(true)} aria-label="Gerenciar arquivamento" className="rounded-lg p-2 text-slate-500 hover:bg-slate-200"><Archive className="h-5 w-5" /></button><button onClick={onClose} aria-label="Fechar detalhes do processo" className="rounded-lg p-2 text-slate-500 hover:bg-slate-200"><X className="h-5 w-5" /></button></div>
          </div>
          </div>}
        </header>

        {showCommissionSaleCancellationObservation && (
          <aside role="note" aria-label="Observação após aprovação" className="mx-4 mt-3 rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 text-amber-950 sm:mx-6">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-amber-950">Observação após aprovação</p>
                <p className="mt-1 text-sm font-bold text-amber-950">{COMMISSION_SALE_CANCELLATION_OBSERVATION}</p>
                <p className="mt-1 text-xs text-amber-900">Esta é uma orientação para conferência manual. O FLOWTASK não altera automaticamente o cadastro da venda.</p>
              </div>
            </div>
          </aside>
        )}
        {task.remittances?.length?<details className="mx-4 mt-3 rounded-lg border border-purple-200 bg-purple-50 p-3 text-xs"><summary className="cursor-pointer font-bold text-purple-950">Demandas encaminhadas ({task.remittances.length})</summary><ul className="mt-2 space-y-2">{task.remittances.map(row=><li key={row.id} className="rounded border bg-white p-2"><strong>{row.destination}</strong> · {formatDateTime(row.sentAt)} · {row.sentBy}<p className="mt-1 whitespace-pre-wrap">{row.notes||'Sem observações adicionais.'}</p></li>)}</ul></details>:null}
        {pdfExportError&&<p role="alert" className="mx-4 mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{pdfExportError}</p>}
        <details className="ft-stage-sla-panel mx-4 mt-4 shrink-0 overflow-hidden rounded-xl border sm:mx-6"><summary className="cursor-pointer px-4 py-2 text-xs font-semibold">Etapa, SLA e ações do processo</summary>
        <div className="ft-stage-sla-content border-b p-4 sm:p-5 shrink-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 items-center">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                ETAPA ATUAL
              </div>
              <div className="mt-1">
                <span
                  className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold border ${
                    currentStage?.badgeBg || 'bg-slate-200 text-slate-800'
                  }`}
                >
                  {currentStage?.name || 'Indefinida'}
                </span>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                RESPONSÁVEL
              </div>
              <div className="mt-1 text-xs font-bold text-slate-900 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-indigo-600" />
                <span className="truncate">{task.currentAssignee}</span>
              </div>
              <div className="text-[10px] text-slate-500 truncate">{task.department}</div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                INÍCIO DA ETAPA
              </div>
              <div className="mt-1 text-xs font-mono font-semibold text-slate-800">
                {formatDateTime(task.currentStageStartedAt)}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {postApprovalStage ? 'PRAZO DO SLA' : 'PRAZO FINAL (48H)'}
              </div>
              <div className="mt-1 text-xs font-mono font-semibold text-slate-800">
                {postApprovalStage ? 'Não aplicável após aprovação' : task.slaPause?.pausedAt ? 'Pausado — prazo ajustado ao retomar' : formatDateTime(task.currentStageDeadlineAt)}
              </div>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-indigo-600" />
                {postApprovalStage ? 'TEMPO NESTA ETAPA' : 'TEMPO RESTANTE'}
              </div>
              <div className="mt-1">
                {postApprovalStage ? (
                  <span className="rounded-md border border-sky-400 bg-sky-950 px-2 py-1 font-mono text-sm font-bold text-sky-100">{formatDuration(Math.max(0,now.getTime()-new Date(task.currentStageStartedAt).getTime()))}</span>
                ) : !isSlaActive ? (
                  <span className="text-xs font-bold text-slate-600">{isCompletedStage?'Etapa concluída':'SLA encerrado'}</span>
                ) : (
                  <span
                    className={`font-mono text-sm sm:text-base font-black px-2 py-0.5 rounded-md inline-block ${
                      task.slaPause?.pausedAt
                        ? 'bg-sky-700 text-white border border-sky-400'
                        : sla.isOverdue
                        ? 'bg-rose-600 text-white animate-pulse shadow-xs'
                        : sla.remainingMs < 4 * 3600 * 1000
                        ? 'bg-orange-500 text-white'
                        : sla.remainingMs < 12 * 3600 * 1000
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-indigo-100 text-indigo-900 border border-indigo-200'
                    }`}
                  >
                    {sla.formattedRemaining}
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                STATUS DO SLA
              </div>
              <div className="mt-1">
                <span className={`inline-block px-2 py-0.5 rounded text-[11px] border font-bold ${sla.badgeClass}`}>
                  {sla.statusLabel}
                </span>
                {sla.isOverdue && isSlaActive && (
                  <div className="text-[10px] text-rose-700 font-bold mt-0.5">
                    Atraso: {sla.formattedDelay}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="ft-stage-sla-actions mt-4 pt-3 border-t flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => onOpenStageChange(task)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition active:scale-95 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                {isSlaActive ? 'Mudar / Avançar Etapa (Timer 48h)' : 'Mudar / Avançar Etapa'}
              </button>
              <button
                onClick={() => onOpenTransfer(task)}
                className="ft-stage-sla-transfer flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border shadow-2xs transition cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                Transferir Responsável
              </button>
              {onOpenEdit && (
                <button
                  onClick={() => onOpenEdit(task)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-2xs transition active:scale-95 cursor-pointer"
                  title="Editar dados e informações do processo"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar Informações
                </button>
              )}
              {isSlaActive && <button type="button" onClick={toggleSlaPause} className="rounded-lg border border-sky-400 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-900/30">{task.slaPause?.pausedAt?'Retomar SLA':'Pausar SLA'}</button>}
              {onDeleteTask && (
                <button
                  onClick={() => setShowDeleteModal(true)}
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
                  onClick={() => setActiveTab('aprovacao')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-xs transition cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  Avaliar Aprovação
                </button>
              )}
              {['stage-8', 'stage-9'].includes(task.currentStageId) && (
                <button
                  onClick={() => setActiveTab('pagamento')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Painel de Pagamento
                </button>
              )}
            </div>
          </div>
        </div>

        </details>

        <div className="sticky top-0 z-30 mx-4 flex shrink-0 space-x-1 overflow-x-auto border-b border-slate-200 bg-[#f5f7fb]/95 shadow-sm backdrop-blur-lg sm:mx-6">
          {[
            { id: 'maintenance', label: 'Manutenção de parcelas', icon: Calculator },
            { id: 'resumo', label: 'Resumo', icon: FileText },
            { id: 'cliente', label: 'Dados do cliente', icon: User },
            { id: 'distrato', label: 'Distrato', icon: Calculator, isHighlight: true },
            ...(task.category === 'Acordo Jurídico' || task.agreementData
              ? [{ id: 'acordo', label: 'Acordo Jurídico', icon: Gavel }]
              : []),
            ...(task.category === 'Distrato Unilateral' ||
            task.category === 'Distrato Bilateral' ||
            task.adminCancellationData
              ? [
                  {
                    id: 'admin',
                    label: 'Cancelamento ADM',
                    icon: Camera,
                    hasAlert: task.category !== 'Distrato Bilateral' && task.adminCancellationData?.inspectionStatus === 'vencida',
                  },
                ]
              : []),
            {
              id: 'comentario-padrao',
              label: 'Comentário Oficial',
              icon: Sparkles,
              isHighlight: true,
            },
            { id: 'etapas', label: 'Etapas & Timers', icon: Clock },
            {
              id: 'comentarios',
              label: `Comentários (${task.comments.length})`,
              icon: MessageSquare,
            },
            {
              id: 'pendencias',
              label: `Pendências (${task.pendings.filter((p) => p.status !== 'concluida').length})`,
              icon: ListTodo,
            },
            {
              id: 'documentos',
              label: `Documentos (${task.documents.length})`,
              icon: Paperclip,
            },
            {
              id: 'aprovacao',
              label: 'Aprovação',
              icon: CheckSquare,
            },
            {
              id: 'pagamento',
              label: 'Pagamento',
              icon: CreditCard,
            },
            {
              id: 'historico',
              label: 'Histórico',
              icon: History,
            },
          ].sort((a, b) => { const order = ['resumo', 'cliente', 'distrato', 'admin', 'documentos', 'historico']; return (order.includes(a.id) ? order.indexOf(a.id) : 99) - (order.includes(b.id) ? order.indexOf(b.id) : 99); }).map((tab: any) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => { if (tab.id === 'admin') newFeatures?.dismiss('admin-layout-v1'); setActiveTab(tab.id as any); }}
                className={`flex items-center gap-1.5 py-3 px-3 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-blue-600 text-blue-700 bg-transparent'
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span>{tab.label}</span>{tab.id === 'admin' && <NewBadge inline feature="admin-layout-v1" label="Novo painel de cancelamento administrativo" />}
                {tab.hasAlert && (
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" title="Atenção: Vistoria Vencida!" />
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0 p-4 sm:px-6 sm:py-4 bg-transparent">
          {(activeTab === 'resumo' || activeTab === 'cliente') && (
            <div className="space-y-6">
              <WorkflowParticipantAssignments task={task}/>
              {/* PAINEL OBRIGATÓRIO DE REVISÃO DO PROCESSO */}
              <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-xl p-4 sm:p-5 text-white border border-slate-800 shadow-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">
                      Dados Obrigatórios para Revisão do Processo
                    </span>
                    <h3 className="text-base font-bold text-white flex items-center gap-2 mt-0.5">
                      <span>{task.processNumber}</span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                        {task.category || 'Distrato'}
                      </span>
                    </h3>
                  </div>

                  {/* Atalhos Rápidos para as Abas Especializadas */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => setActiveTab('distrato')}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      Tela de Distrato
                    </button>
                    {(task.category === 'Acordo Jurídico' || task.agreementData) && (
                      <button
                        onClick={() => setActiveTab('acordo')}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Gavel className="w-3.5 h-3.5" />
                        Acordo Jurídico
                      </button>
                    )}
                    {(task.category === 'Distrato Unilateral' ||
                      task.category === 'Distrato Bilateral' ||
                      task.adminCancellationData) && (
                      <button
                        onClick={() => setActiveTab('admin')}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Vistoria & Cartório
                      </button>
                    )}
                    <button
                      onClick={() => setActiveTab('comentario-padrao')}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5"
                      title="Visualizar e copiar comentários padronizados deste processo"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Comentário Oficial
                    </button>
                    {task.category === 'Distrato Unilateral' && collectFormCharges(task).length > 0 && (
                      <button type="button" onClick={() => {
                        try { setPdfExportError('');exportAdministrativeCostsFormPDF(task,currentUser.name); }
                        catch (error) {console.error(error);setPdfExportError('Não foi possível gerar o formulário de baixa de custas.');}
                      }} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 hover:bg-teal-800 text-white shadow-xs transition flex items-center gap-1.5" title="Gerar o formulário de baixa de custas, excluindo IPTU em aberto">
                        <FileDown className="w-3.5 h-3.5" />
                        Formulário Baixa de Custas
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExportFullPDF}
                      disabled={isExportingPdf}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition cursor-pointer flex items-center gap-1.5"
                      title="Baixar Relatório Oficial Completo deste Processo em PDF"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      {isExportingPdf ? 'Gerando...' : 'Baixar Relatório PDF'}
                    </button>
                  </div>
                </div>

                {/* Grid com os 6 campos obrigatórios de revisão */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">ID do Cliente</span>
                    <strong className="text-white text-xs font-mono">{task.clientId || 'CLI-0000'}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Nome do Titular</span>
                    <strong className="text-white text-xs truncate block" title={task.clientName}>{task.clientName}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">CPF / CNPJ do Titular</span>
                    <strong className="text-white text-xs font-mono">{formatCpfCnpj(task.clientDoc)}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Identificador</span>
                    <strong className="text-indigo-300 text-xs font-mono">{task.processNumber}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Obra / Empreendimento</span>
                    <strong className="text-white text-xs truncate block" title={task.enterprise}>{task.enterprise}</strong>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700/60">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Loteamento</span>
                    <strong className="text-emerald-300 text-xs truncate block" title={task.loteamento || `${task.enterprise} - ${task.quadra}/${task.lote}`}>
                      {task.loteamento || task.enterprise} ({task.quadra}/{task.lote})
                    </strong>
                  </div>
                </div>

                {/* Alerta de Validação da Vistoria se Cancelamento Administrativo */}
                {task.adminCancellationData && inspectionDeadlineApplies(task,stages) && (
                  <div className="mt-3 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
                    {(() => {
                      const v = validateInspectionPhotoDate(task.adminCancellationData.inspectionPhotoDate, now);
                      return v.isExpired ? (
                        <div className="flex items-center gap-2 text-rose-300 bg-rose-500/20 px-3 py-1.5 rounded-md border border-rose-500/30 w-full justify-between">
                          <span className="flex items-center gap-1.5 font-bold">
                            <AlertOctagon className="w-4 h-4 text-rose-400" />
                            ALERTA CRÍTICO: VISTORIA VENCIDA ({v.daysSincePhoto} dias desde a foto). Exige nova vistoria in loco!
                          </span>
                          <button
                            onClick={() => setActiveTab('admin')}
                            className="underline text-[11px] font-bold text-white hover:text-rose-200 cursor-pointer"
                          >
                            Ver Laudo de Vistoria
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-emerald-300 bg-emerald-500/20 px-3 py-1.5 rounded-md border border-emerald-500/30 w-full justify-between">
                          <span className="flex items-center gap-1.5 font-medium">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            Vistoria Válida ({v.daysSincePhoto} dias desde a foto, restam {v.daysRemaining} dias).
                          </span>
                          <button
                            onClick={() => setActiveTab('admin')}
                            className="underline text-[11px] font-bold text-white hover:text-emerald-200 cursor-pointer"
                          >
                            Ver Detalhes
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {onOpenEdit && (
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-amber-500 text-white rounded-lg shadow-xs">
                      <Pencil className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-amber-950">
                        Edição Completa do Processo
                      </div>
                      <div className="text-[11px] text-amber-800">
                        Atualize nome da tarefa, dados do imóvel, cliente, responsável, prazos e dados de pagamento.
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => onOpenEdit(task)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition active:scale-95 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar Todas as Informações
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="w-4 h-4 text-indigo-600" />
                    Dados do Empreendimento & Unidade
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500">Empreendimento:</span>
                      <div className="font-bold text-slate-900 mt-0.5">{task.enterprise}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">SPE / Incorporadora:</span>
                      <div className="font-bold text-slate-900 mt-0.5">{task.companySpe}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">Quadra:</span>
                      <div className="font-bold text-indigo-700 text-sm mt-0.5">{task.quadra}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">Lote:</span>
                      <div className="font-bold text-indigo-700 text-sm mt-0.5">{task.lote}</div>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <User className="w-4 h-4 text-indigo-600" />
                    Cliente / Titular do Processo
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="col-span-2">
                      <span className="text-slate-500">Nome Completo:</span>
                      <div className="font-bold text-slate-900 text-sm mt-0.5">{task.clientName}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">CPF / CNPJ:</span>
                      <div className="font-mono font-bold text-slate-800 mt-0.5">{formatCpfCnpj(task.clientDoc)}</div>
                    </div>
                    <div>
                      <span className="text-slate-500">Prioridade da Demanda:</span>
                      <div className="mt-0.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            task.priority === 'urgente'
                              ? 'bg-rose-100 text-rose-800'
                              : task.priority === 'alta'
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                  Prazos Gerais & Alocação
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500">Data de Abertura:</span>
                    <div className="font-mono font-bold text-slate-900 mt-0.5">{formatDateTime(task.openedAt)}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Previsão de Conclusão:</span>
                    <div className="font-mono font-bold text-slate-900 mt-0.5">{formatDateTime(task.expectedEndAt)}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Responsável Atual:</span>
                    <div className="font-bold text-indigo-700 mt-0.5">{task.currentAssignee}</div>
                    <div className="text-[10px] text-slate-400">{task.department}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Responsável Anterior:</span>
                    <div className="font-medium text-slate-600 mt-0.5">{task.previousAssignee || 'Nenhum'}</div>
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Descrição & Instruções da Tarefa
                </h3>
                <p className="text-xs text-slate-800 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
                  {task.description || 'Sem descrição informada.'}
                </p>
                {task.notes && (
                  <div>
                    <span className="text-xs font-semibold text-slate-600">Observações Adicionais:</span>
                    <p className="text-xs text-slate-700 mt-1 italic bg-amber-50/60 p-2.5 rounded-lg border border-amber-200/60">
                      {task.notes}
                    </p>
                  </div>
                )}
              </div>

              <ProcessCustomFields fields={task.customFields} labels={task.customFieldLabels} processType={task.processType}/>

              {/* Card de Comentário Oficial do Processo no Resumo */}
              <div className="pt-2">
                <ProcessStandardCommentCard
                  task={task}
                  currentUser={currentUser}
                  onInsertCommentIntoTask={handleInsertStandardComment}
                  onSaveCustomComment={onUpdateTask}
                />
              </div>
            </div>
          )}

          {activeTab === 'maintenance' && <InstallmentMaintenanceView key={task.id} tasks={[task]} initialProcessId={task.id} onSave={(id,data)=>onUpdateTask({...task,installmentMaintenance:data})}/>}

          {activeTab === 'distrato' && (
            <DistratoScreenTab
              task={task}
              onUpdateDistrato={handleUpdateDistrato}
              canEdit={true}
            />
          )}

          {activeTab === 'acordo' && (
            <AcordoJuridicoTab
              task={task}
              onUpdateAgreement={handleUpdateAgreement}
              onInsertCommentIntoTask={handleInsertStandardComment}
              canEdit={true}
            />
          )}

          {activeTab === 'admin' && (
            <div className="space-y-5">
              <AdministrativeCancellationOverview key={`${task.id}:${JSON.stringify(task.adminCancellationData)}:${task.distratoData?.totalToReceive}`} task={task} userId={currentUser.id} onSave={handleUpdateAdminCancellation} onExport={(data,updatedTaskPartial) => exportProcessFullPDF({ ...task, ...updatedTaskPartial, adminCancellationData: data }, stages)} />
              <details className="rounded-xl border border-slate-200 bg-white"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-600">Conferência detalhada e cálculos administrativos</summary><div className="p-4"><CancelamentoAdminTab stages={stages} key={`${task.id}:${JSON.stringify(task.adminCancellationData)}`} task={task} userId={currentUser.id} now={now} onUpdateAdminCancellation={handleUpdateAdminCancellation} onInsertCommentIntoTask={handleInsertStandardComment} canEdit={true} /></div></details>
            </div>
          )}

          {activeTab === 'comentario-padrao' && (
            <div className="space-y-4">
              <ProcessStandardCommentCard
                task={task}
                currentUser={currentUser}
                onInsertCommentIntoTask={handleInsertStandardComment}
                onSaveCustomComment={onUpdateTask}
              />
            </div>
          )}

          {activeTab === 'etapas' && (
            <div className="space-y-6">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
                  Fluxo Geral de Etapas
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {stages.map((stage) => {
                    const isCurrent = stage.id === task.currentStageId;
                    const isPassed = stage.order < (currentStage?.order || 1);
                    return (
                      <div
                        key={stage.id}
                        className={`p-2.5 rounded-lg border text-xs transition ${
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

          {activeTab === 'comentarios' && (
            <div className="space-y-4">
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
                        value={commentMention}
                        onChange={(e) => setCommentMention(e.target.value)}
                        className="py-1 px-2 text-[11px] bg-slate-100 border border-slate-200 rounded-md text-slate-700"
                      >
                        <option value="">Mencionar usuário (@)</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.name}>
                            @{u.name}
                          </option>
                        ))}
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
                  task.comments.map((comment) => (
                    <div
                      key={comment.id}
                      className={`p-4 rounded-xl border bg-white transition space-y-2.5 ${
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

                      <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line pl-9">
                        {comment.content}
                      </p>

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
                                  {canDeleteProcessComment(comment,currentUser,reply.id)&&<button type="button"
                                    aria-label={'Excluir resposta de '+reply.authorName}
                                    onClick={()=>handleDeleteComment(comment.id,reply.id)}
                                    className="inline-flex items-center gap-1 rounded px-2 py-1 font-semibold text-rose-700 hover:bg-rose-100">
                                    <Trash2 className="h-3 w-3"/> Excluir
                                  </button>}
                                </div>
                              </div>
                              <p className="text-xs text-slate-700 leading-relaxed">{reply.content}</p>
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
                          value={newPendingAssignee}
                          onChange={(e) => setNewPendingAssignee(e.target.value)}
                          className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          {users.map((u) => (
                            <option key={u.id} value={u.name}>
                              {u.name} ({u.department})
                            </option>
                          ))}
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
                {task.pendings.length === 0 ? (
                  <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-400">
                    Nenhuma pendência cadastrada neste processo.
                  </div>
                ) : (
                  task.pendings.map((p) => (
                    <div
                      key={p.id}
                      className={`p-3.5 rounded-xl border bg-white shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                        p.status === 'concluida' ? 'border-emerald-200 bg-emerald-50/20 opacity-80' : 'border-slate-200'
                      }`}
                    >
                      <div className="space-y-1">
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
                          <span><strong>Responsável:</strong> {p.assignee}</span>
                          <span><strong>Prazo:</strong> {formatDateTime(p.deadline)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        {p.status !== 'concluida' && (
                          <button
                            onClick={() => handleUpdatePendingStatus(p.id, 'concluida')}
                            className="px-2.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs transition cursor-pointer"
                          >
                            Concluir
                          </button>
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
              <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Paperclip className="w-4 h-4 text-indigo-600" />
                    Controle de Documentos & Versionamento
                  </h3>
                </div>

                <button
                  onClick={() => setShowAddDocModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 shadow-2xs cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Anexar Novo Documento
                </button>
              </div>

              {showAddDocModal && (
                <form onSubmit={handleAddDocument} className="bg-white p-4 rounded-xl border border-indigo-200 shadow-md space-y-3"><label className="block text-xs font-semibold">Selecionar arquivo real (PDF, JPG, PNG, DOCX ou XLSX; até 20 MB)<input type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" required className="mt-2 block w-full text-xs" onChange={e=>{setSelectedDriveFile(e.target.files?.[0]||null);setDriveError('');setNewDocName(e.target.files?.[0]?.name||'');setDocumentNameModel('original');}} /></label>{driveError&&<p role="alert" className="rounded bg-rose-50 p-2 text-xs text-rose-800">{driveError}</p>}
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800">Anexar Novo Arquivo</span>
                    <button
                      type="button"
                      onClick={() => setShowAddDocModal(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2">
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
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Nome do Arquivo *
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
                      className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                    >
                      Enviar Documento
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
                      onClick={() => setSelectedDocForVersion(null)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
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
                      onClick={() => setSelectedDocForVersion(null)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                    >
                      Salvar Versão v{selectedDocForVersion.version + 1}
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
                      className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs space-y-3"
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
                          <button
                            onClick={() => setSelectedDocForVersion(doc)}
                            className="px-2.5 py-1 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200 transition cursor-pointer"
                          >
                            + Nova Versão
                          </button>
                        </div>
                      </div>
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
                    Painel de Análise e Decisão do Aprovador
                  </h3>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-800">
                    Etapa Atual: {currentStage?.name}
                  </span>
                </div>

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

                  {approvalRequiresPaymentDetails&&<PaymentStageFields value={approvalPaymentDetails} onChange={setApprovalPaymentDetails}/>}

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
                      className="px-5 py-2.5 text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white rounded-lg shadow-md transition active:scale-95 cursor-pointer"
                    >
                      Confirmar Decisão & Registrar SLA
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'pagamento' && (
            <div className="space-y-6">
              {task.payment ? (
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-sky-600" />
                      Dados Financeiros para Liquidação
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
              ) : (
                <div className="bg-white p-8 rounded-xl border border-slate-200 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    Este processo não possui registro financeiro de pagamento.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'historico' && (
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
        </CollaborativeProcessScope>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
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
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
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
                  Arquivado em <strong>{task.archivedAt ? formatDateTime(task.archivedAt) : 'Sim'}</strong> por{' '}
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


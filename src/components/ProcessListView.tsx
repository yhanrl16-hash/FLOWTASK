import {ProcessTableRows} from './ProcessTableRows';
import {ProcessCategoryEmblem} from './ProcessCategoryEmblem';
import {AllProcessesImportPreview} from './AllProcessesImportPreview';
import {isAllProcessesImportHeaders,type SpreadsheetRowPlan} from '../utils/allProcessesImport';
import {decodeCsvBytes,readAdministrativeCsv} from '../utils/administrativeCsv';
import {readProcessXlsx} from '../utils/processXlsx';
import type {SpreadsheetImportResult} from '../services/allProcessesImport';
import {useArchiveSignerDefaults} from '../hooks/useArchiveSignerDefaults';
import {financeDispatchExpectation,type FinanceDispatchExpectation} from '../utils/financeDispatchActions';
import {getArchiveNavigationBuckets} from '../utils/archiveNavigation';
import {auth} from '../services/googleAuth';
import {recordTechnicalFailure,recordTechnicalEvent} from '../utils/technicalLogs';
import {processSearchScore} from '../utils/processSearch';
import {matchesDashboardSla,matchesDashboardStage} from '../utils/dashboardMetrics';
import {standardTaskName,taskNameWithSale,taskNameLoteamento,taskNameUsesLegacyCompany} from '../utils/processIdentity';
import {findDuplicateReviewPairs} from '../utils/processDuplicateReview';
import {CompanyWorkAuditPanel} from './CompanyWorkAuditPanel';
import {generateApprovalProcessesSummary} from '../utils/approvalProcessSummary';
import {hasApprovalForwardingDateTime,isAwaitingApprovalForwarding} from '../utils/approvalForwardingPending';
import {filterArchiveSummaryProcesses,generateArchiveProcessesSummary} from '../utils/archiveProcessSummary';
import {orderProcesses,PROCESS_ORDER_OPTIONS,OVERDUE_ORDER_OPTIONS,type ProcessOrder} from '../utils/processOrder';
import {inspectionDeadlineApplies} from '../utils/processCompletion';
import {isOpenPriorityProcess,resolveProcessPriority} from '../utils/processPriority';
import {SearchableSelect} from './SearchableSelect';
import {BatchRemittancePanel} from './BatchRemittancePanel';
import type {ForwardProcesses} from './BatchRemittancePanel';
import {selectedVisibleProcesses} from '../utils/processRemittance';
import {activeProcessRemittance} from '../utils/myPendingTasks';
import {archiveDispatchExpectation,type ArchiveDispatchExpectation} from '../utils/archiveDispatchReversal';
import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Filter,
  Layers,
  Kanban,
  Table as TableIcon,
  ChevronRight,
  ArrowRightLeft,
  Eye,
  RotateCcw,
  Pencil,
  Plus,
  FileSpreadsheet,
  Trash2,
  AlertTriangle,
  Gavel,
  Camera,
  AlertOctagon,
  CheckCircle2,
  Building,
  FileDown,
  FileUp,
  Settings2,
} from 'lucide-react';
import { ProcessTask, Stage, User, ProcessCategory } from '../types';
import { isTaskSlaExempt, isStageAfterApproval, calculateProcessSLA, processSlaDeadline, formatDuration, formatShortDateTime, formatShortTimer, isTaskClosed } from '../utils/sla';
import { validateInspectionPhotoDate, formatBRL } from '../utils/processCalculations';
import {getAdministrativeRefund} from '../utils/refundDeductions';
import {administrativeChargeSummary} from '../utils/administrativeCharges';
import { exportProcessFullPDF } from '../utils/processPdfExport';
import {exportArchiveReportPdf,exportPendingArchiveGuidePdf,type ArchiveReportScope,type ArchiveReportSigner,type ArchiveReportSignatures,type ArchiveReportSelection} from '../utils/archiveReport';
import type {AssigneeDirectoryEntry} from '../utils/processAssigneeRouting';
import {buildAllProcessesSpreadsheet, buildIndividualProcessSheets, normalizeAdminExportHeaders} from '../utils/processSpreadsheet';
import {buildProcessXlsx} from '../utils/processXlsx';
import {downloadExport as downloadProcessWorkbook} from '../utils/exportDownload';
import {EXPORT_HEADER_ORDER_KEY} from '../utils/dailySpreadsheetExport';
import {loadExportHeaderOrder} from '../hooks/useDailySpreadsheetExport';

const APPROVAL_WHATSAPP_KEY = 'flowtask_approval_whatsapp_number_v1';
function loadApprovalWhatsAppNumber() {
  try {
    const number=localStorage.getItem(APPROVAL_WHATSAPP_KEY)||'';
    return /^[1-9]\d{9,14}$/.test(number)?number:'';
  }
  catch { return ''; }
}

const TABLE_COLS=[{"id":"process","label":"Processo","width":200},{"id":"task","label":"Tarefa","width":370},{"id":"client","label":"Cliente","width":280},{"id":"enterprise","label":"Unidade / Empreendimento","width":320},{"id":"stage","label":"Etapa","width":220},{"id":"assignee","label":"Responsável","width":230},{"id":"start","label":"Início Etapa","width":170},{"id":"deadline","label":"Prazo SLA","width":170},{"id":"timer","label":"Timer 48h","width":160},{"id":"status","label":"Status","width":180},{"id":"priority","label":"Prioridade","width":150},{"id":"actions","label":"Ações","width":125}] as const;
type TableColId=(typeof TABLE_COLS)[number]['id'];
const TABLE_WIDTH_KEY='flowtask_process_list_col_widths_v1';
const defaultTableWidths=()=>Object.fromEntries(TABLE_COLS.map(c=>[c.id,c.width])) as Record<TableColId,number>;
const clampWidth=(n:number)=>Math.max(100,Math.min(900,Math.round(n)));
const loadWidths=():Record<TableColId,number>=>{
 const values=defaultTableWidths();
 try{
  const stored=JSON.parse(localStorage.getItem(TABLE_WIDTH_KEY)||'{}') as Record<string,unknown>;
  for(const c of TABLE_COLS)if(typeof stored[c.id]==='number'&&Number.isFinite(stored[c.id]))values[c.id]=clampWidth(stored[c.id] as number);
 }catch{/* use defaults */}
 return values;
};

interface ProcessListViewProps {
  processHub?:boolean;
  hubUserName?:string;
  onCorrectCompanyWork?: React.ComponentProps<typeof CompanyWorkAuditPanel>['onCorrect'];
  onPopulateExportKeys?:()=>Promise<number>;
  onRestoreNamesAll?:(expected:{id:string;name:string;processNumber:string;proposedName?:string}[])=>Promise<number>;
  onForwardProcesses?:ForwardProcesses;
  archiveOnlyRemittance?:boolean;
  /** Resumo lateral da Central de Arquivo; somente a subguia pendente usa menus abaixo dele. */
  archivePreview?:React.ReactNode;
  onBulkStageAdvance?:(ids:string[],stageId:string,reason:string)=>Promise<{id:string;number:string;ok:boolean;message:string}[]>;
  onBulkApprovalDecision?:(items:ProcessTask[],localDateTime:string)=>Promise<{id:string;number:string;ok:boolean;message:string}[]>;
  onBulkApprovalForwarding?:(ids:string[],localDateTime:string)=>Promise<{id:string;number:string;ok:boolean;message:string}[]>;
  initialSelectedIds?:string[];
  onForwardingConfirmed?:(ids:string[])=>void;
  tasks: ProcessTask[];
  stages: Stage[];
  users: User[];
  now: Date;
  onOpenTask: (task: ProcessTask) => void;
  onOpenApprovalPending?: (task: ProcessTask) => void;
  onOpenStageChange: (task: ProcessTask) => void;
  onOpenTransfer: (task: ProcessTask) => void;
  onOpenEdit?: (task: ProcessTask) => void;
  onDeleteTask?: (taskId: string) => void;
  onDeleteDuplicateTask?: (taskId:string, retainedId:string)=>Promise<void>;
  onOpenNewTask?: () => void;
  onOpenGoogleSheets?: () => void;
  onRestoreMockTasks?: () => void;
  title?: string;
  defaultFilter?: { key: string; value: string };
  /** Permite gerar relatório consolidado, exclusivamente na aba Arquivo. */
  enableArchiveReport?: boolean;
  archiveReportSigner?:ArchiveReportSigner;
  archiveSignerUserId?:string;
  onReverseArchiveDispatch?:(expected:ArchiveDispatchExpectation[])=>Promise<void>;
  onCopyToFinance?:(expected:FinanceDispatchExpectation[])=>Promise<void>;
  archiveReportSignatures?:(tasks:ProcessTask[],selection?:ArchiveReportSelection)=>Promise<ArchiveReportSignatures>|ArchiveReportSignatures;
  archiveReportDirectory?:AssigneeDirectoryEntry[];
  archiveDirectoryReady?:boolean;
  archiveDirectoryRefreshing?:boolean;
  archiveDirectoryError?:string;
  onRefreshArchiveDirectory?:()=>Promise<void>;
  enableOverdueOrder?: boolean;
  /** Resumo textual de todos os processos da aba Aguardando Aprovação. */
  enableApprovalSummary?: boolean;
  /** Resumo textual de processos encaminhados ou arquivados na aba Arquivo. */
  enableArchiveSummary?: boolean;
  /** Ativado somente em Todos os Processos. */
  enableDuplicateReview?: boolean;
  /** Exportação do snapshot autorizado integral; exclusiva de Todos os Processos. */
  enableProcessSpreadsheet?: boolean;
  processSpreadsheetReady?: boolean;
  dailySpreadsheetExportPanel?:React.ReactNode;
  spreadsheetImportActor?: User;
  onImportAllProcesses?:(source:string,rows:SpreadsheetRowPlan[],reason:string)=>Promise<SpreadsheetImportResult>;
  onExportGuardianBackup?:(ids:readonly string[])=>Promise<{count:number;fileId:string}|undefined>;
  guardianExportReady?:boolean;
  guardianExportBusy?:boolean;
}

/** Mantém os formulários montados ao recolher, preservando os dados digitados. */
function ArchiveActionMenu({compact,title,count,children}:{compact:boolean;title:string;count?:number;children:React.ReactNode}){
 if(!compact)return <>{children}</>;
 return <details className="ft-archive-action-menu min-w-0 rounded-xl border border-slate-400/40">
  <summary className="cursor-pointer px-3 py-2 text-sm font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-400">
   <span className="ml-1 inline-flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-2 gap-y-1 align-middle">{title}{count!==undefined&&<span className="text-[11px] font-normal tabular-nums opacity-80">({count} selecionado(s))</span>}</span>
  </summary>
  <div className="min-w-0 px-2 pb-2">{children}</div>
 </details>;
}

export const ProcessListView: React.FC<ProcessListViewProps> = ({
  tasks,
  onForwardProcesses,
  archiveOnlyRemittance=false,
  archivePreview,
  onBulkStageAdvance,
  onBulkApprovalForwarding,
  onBulkApprovalDecision,
  initialSelectedIds,
  onForwardingConfirmed,
  onPopulateExportKeys,
  onRestoreNamesAll,
  onCorrectCompanyWork,
  stages,
  users,
  now,
  onOpenTask,
  onOpenStageChange,
  onOpenTransfer,
  onOpenEdit,
  onDeleteTask,
  onDeleteDuplicateTask,
  onOpenNewTask,
  onOpenGoogleSheets,
  onRestoreMockTasks,
  title = 'Todos os Processos e Tarefas',
  defaultFilter,
  enableArchiveReport=false,
  archiveReportSigner,
  archiveSignerUserId='',
  onReverseArchiveDispatch,
  onCopyToFinance,
  archiveReportSignatures,
  archiveReportDirectory=[],
  archiveDirectoryReady=true,
  archiveDirectoryRefreshing=false,
  archiveDirectoryError='',
  onRefreshArchiveDirectory,
  enableOverdueOrder=false,
  enableApprovalSummary=false,
  enableArchiveSummary=false,
  enableDuplicateReview=false,
  enableProcessSpreadsheet=false,
  processSpreadsheetReady=false,
  dailySpreadsheetExportPanel,
  spreadsheetImportActor,onImportAllProcesses,
  onExportGuardianBackup,guardianExportReady=false,guardianExportBusy=false,
  processHub=false,hubUserName="",
}) => {
  const [spreadsheetStatus,setSpreadsheetStatus]=useState('');
  const [importSource,setImportSource]=useState<string|null>(null);
  const [importReading,setImportReading]=useState(false);
  const [importError,setImportError]=useState('');
  const canImportSpreadsheet=enableProcessSpreadsheet&&spreadsheetImportActor?.role==='Administrador'&&Boolean(onImportAllProcesses);
  const readSpreadsheetUpload=async(event:React.ChangeEvent<HTMLInputElement>)=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value='';
    if(!file||!canImportSpreadsheet||!processSpreadsheetReady||importReading||importSource)return;
    setImportReading(true);setImportError('');
    try{
      const xlsx=/\.xlsx$/i.test(file.name);
      if(!xlsx&&!/\.csv$/i.test(file.name))throw Error('Selecione uma planilha XLSX ou CSV exportada em Todos os Processos.');
      if(file.size>(xlsx?20:5)*1024*1024)throw Error('Arquivo acima do limite de importação ('+(xlsx?'20':'5')+' MB).');
      const bytes=await file.arrayBuffer();
      const rows=xlsx?await readProcessXlsx(bytes):readAdministrativeCsv(decodeCsvBytes(bytes),'auto');
      if(rows.length<2||!isAllProcessesImportHeaders(rows[0]||[]))throw Error('Use os cabeçalhos da exportação de Todos os Processos, incluindo Nº DO PROCESSO, e pelo menos um registro.');
      const source=xlsx?rows.map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(';')).join('\r\n'):decodeCsvBytes(bytes);
      setImportSource(source);
    }catch(error){setImportError(error instanceof Error?error.message:String(error));}
    finally{setImportReading(false);}
  };
  const [exportHeaderOrder,setExportHeaderOrder]=useState(loadExportHeaderOrder);
  const [keyFillBusy,setKeyFillBusy]=useState(false);
  const [keyFillStatus,setKeyFillStatus]=useState('');
  const updateExportHeaderOrder=(order:typeof exportHeaderOrder)=>{
    setExportHeaderOrder(order);
    try { localStorage.setItem(EXPORT_HEADER_ORDER_KEY,JSON.stringify(order)); }
    catch { /* A ordem continua disponível nesta sessão. */ }
  };
  const moveExportHeader=(index:number,offset:number)=>{
    const destination=index+offset;
    if(destination<0||destination>=exportHeaderOrder.length)return;
    const next=[...exportHeaderOrder];
    [next[index],next[destination]]=[next[destination],next[index]];
    updateExportHeaderOrder(next);
  };
  const exportSpreadsheet=async(withGuardian=false)=>{
    if(!enableProcessSpreadsheet||!processSpreadsheetReady||!tasks.length)return;
    if(withGuardian&&(!onExportGuardianBackup||!guardianExportReady||guardianExportBusy))return;
    if(!window.confirm('Exportar todos os processos cadastrados, inclusive arquivados, independentemente dos filtros? O arquivo contém dados pessoais. Mantenha-o protegido e compartilhe somente com pessoas autorizadas.'+(withGuardian?' Também será gravado um JSON integral na pasta de contingência privada do Google Drive. Confirme que essa conta e pasta são autorizadas pela empresa.':'')))return;
    try{
      const result=buildAllProcessesSpreadsheet(tasks,stages,now,exportHeaderOrder);
      const workbook=buildProcessXlsx(result.headers,result.rows,buildIndividualProcessSheets(tasks,stages,now,exportHeaderOrder));
      downloadProcessWorkbook(new Blob([workbook.slice().buffer as ArrayBuffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'FLOWTASK_Todos_os_Processos_'+now.toISOString().slice(0,10)+'.xlsx');
      setSpreadsheetStatus(result.count+' processo(s) exportado(s). Se o download não iniciar, use o link na Central de Notificações. O Excel mantém os identificadores como texto, sem listas de validação nas células.');
    }catch(error){setSpreadsheetStatus('Não foi possível gerar a planilha: '+(error instanceof Error?error.message:String(error)));return;}
    if(withGuardian&&onExportGuardianBackup){
      setSpreadsheetStatus('Planilha gerada. Gravando backup integral de contingência no Drive…');
      try{const saved=await onExportGuardianBackup(tasks.map(t=>t.id));if(!saved)throw Error('A gravação não foi confirmada. Confira a autorização e se há outro backup em andamento.');setSpreadsheetStatus('Planilha gerada e '+saved.count+' processo(s) confirmados no JSON privado do Google Drive.');}
      catch(error){setSpreadsheetStatus('Planilha gerada; backup no Drive não confirmado: '+(error instanceof Error?error.message:String(error)));}
    }
  };
  const [identityBusy,setIdentityBusy]=useState(false),[identityMessage,setIdentityMessage]=useState('');
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [namePreviewOpen,setNamePreviewOpen]=useState(false);
  const [selectedIds,setSelectedIds]=useState<string[]>(()=>initialSelectedIds||[]);
  const [bulkStageId,setBulkStageId]=useState('');
  const [bulkReason,setBulkReason]=useState('');
  const [bulkBusy,setBulkBusy]=useState(false);
  const [bulkResult,setBulkResult]=useState('');
  const [bulkApprovalDate,setBulkApprovalDate]=useState('');
  const [bulkApprovalBusy,setBulkApprovalBusy]=useState(false);
  const [bulkApprovalResult,setBulkApprovalResult]=useState('');
  const [archiveReportStatus,setArchiveReportStatus]=useState('');
  const [archiveReportBusy,setArchiveReportBusy]=useState(false);
  const {selection:archiveSignerSelection,update:updateArchiveSigner,storageError:archiveSignerStorageError}=useArchiveSignerDefaults(archiveSignerUserId,'archive');
  const [archiveReverseBusy,setArchiveReverseBusy]=useState(false);
  const [archiveSignatureName,setArchiveSignatureName]=useState<string|undefined>(undefined);
  const [approvalWhatsAppSettingsOpen,setApprovalWhatsAppSettingsOpen]=useState(false);
  const [approvalWhatsAppNumber,setApprovalWhatsAppNumber]=useState(loadApprovalWhatsAppNumber);
  const [approvalWhatsAppDraft,setApprovalWhatsAppDraft]=useState(approvalWhatsAppNumber);
  const [approvalWhatsAppStatus,setApprovalWhatsAppStatus]=useState('');
  const saveApprovalWhatsAppNumber=()=>{
    const draft=approvalWhatsAppDraft.trim();
    const digits=draft.replace(/\D/g,'');
    const localNumber=!draft.startsWith('+')&&(digits.length===10||digits.length===11);
    const number=localNumber?'55'+digits:digits;
    if(draft&&(!/^\+?[\d()\s-]+$/.test(draft)||!/^[1-9]\d{9,14}$/.test(number))){
      setApprovalWhatsAppStatus('Informe o número com código do país e DDD.');
      return;
    }
    setApprovalWhatsAppNumber(number);
    setApprovalWhatsAppDraft(number?'+'+number:'');
    try {
      localStorage.setItem(APPROVAL_WHATSAPP_KEY,number);
      setApprovalWhatsAppStatus(number?'Número salvo neste navegador.':'Número removido.');
    } catch {
      setApprovalWhatsAppStatus('A configuração vale somente para esta sessão.');
    }
  };

  const [approvalSummaryOpen,setApprovalSummaryOpen]=useState(false);
  const [duplicateReviewOpen,setDuplicateReviewOpen]=useState(false);
  const [approvalSummaryText,setApprovalSummaryText]=useState('');
  const [approvalSummaryScope,setApprovalSummaryScope]=useState<'all'|'selected'|null>(null);
  const [approvalCopyStatus,setApprovalCopyStatus]=useState('');
  const [remittanceFilter,setRemittanceFilter]=useState('');
  const toggleSelected=(id:string)=>setSelectedIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const [processOrder,setProcessOrder]=useState<ProcessOrder>(enableOverdueOrder?'delay_desc':'original');
  const [viewMode, setViewMode] = useState<'table' | 'kanban' | 'matrix' | 'timeline'>('table');
  const [widths,setWidths]=useState<Record<TableColId,number>>(loadWidths);
  const [showWidths,setShowWidths]=useState(false);
  const dragCleanup=useRef<(()=>void)|null>(null);
  useEffect(()=>()=>dragCleanup.current?.(),[]);
  useEffect(()=>{try{localStorage.setItem(TABLE_WIDTH_KEY,JSON.stringify(widths));}catch{/* storage blocked */}},[widths]);
  const resize=(id:TableColId,n:number)=>setWidths(old=>({...old,[id]:clampWidth(n)}));
  const beginResize=(event:React.PointerEvent<HTMLSpanElement>,id:TableColId)=>{
    if(event.button!==0)return;
    event.preventDefault();event.stopPropagation();dragCleanup.current?.();
    const x=event.clientX,startWidth=widths[id];
    const move=(e:PointerEvent)=>resize(id,startWidth+e.clientX-x);
    const stop=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',stop);window.removeEventListener('pointercancel',stop);document.body.style.cursor='';document.body.style.userSelect='';dragCleanup.current=null;};
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',stop);window.addEventListener('pointercancel',stop);document.body.style.cursor='col-resize';document.body.style.userSelect='none';dragCleanup.current=stop;
  };
  const canSelect=Boolean(onCopyToFinance||onForwardProcesses||onBulkStageAdvance||enableArchiveReport||enableApprovalSummary||enableArchiveSummary||onBulkApprovalDecision||archiveOnlyRemittance);
  const totalTableWidth=TABLE_COLS.reduce((n,c)=>n+widths[c.id],canSelect?48:0);
  const renderHead=(c:(typeof TABLE_COLS)[number])=><th key={c.id} className="relative px-3 py-3" scope="col" title={c.label}>
   <span className="block truncate pr-2">{c.label}</span>
   <span role="separator" aria-label={`Ajustar largura: ${c.label}`} aria-orientation="vertical" aria-valuenow={widths[c.id]} aria-valuemin={100} aria-valuemax={900} tabIndex={0} onPointerDown={e=>beginResize(e,c.id)} onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();resize(c.id,widths[c.id]+(e.key==='ArrowRight'?20:-20));}}} className="absolute right-0 top-0 z-10 h-full w-2 cursor-col-resize touch-none hover:bg-sky-400/40 focus-visible:bg-sky-400/40" />
  </th>;

  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<ProcessTask | null>(null);
  const [duplicateDeletion,setDuplicateDeletion]=useState<{retainedId:string;retainedNumber:string}|null>(null);
  const [deleteTyped,setDeleteTyped]=useState('');
  const [deleteError,setDeleteError]=useState('');
  const [deleteBusy,setDeleteBusy]=useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>(
    defaultFilter?.key === 'category' ? defaultFilter.value : ''
  );
  const [filterStage, setFilterStage] = useState<string>(
    defaultFilter?.key === 'stage' ? defaultFilter.value : ''
  );
  const [filterAssignee, setFilterAssignee] = useState<string>(
    defaultFilter?.key === 'assignee' ? defaultFilter.value : ''
  );
  const [filterDepartment, setFilterDepartment] = useState<string>('');
  const [filterPriority, setFilterPriority] = useState<string>('');
  const [filterSLA, setFilterSLA] = useState<string>(
    defaultFilter?.key === 'sla' ? defaultFilter.value : ''
  );
  const [filterEnterprise, setFilterEnterprise] = useState<string>('');
  const [filterQuadra, setFilterQuadra] = useState<string>('');
  const [filterLote, setFilterLote] = useState<string>('');
  const [filterSpe, setFilterSpe] = useState<string>('');

  useEffect(() => {
    if (defaultFilter) {
      if (defaultFilter.key === 'stage') {
        setFilterStage(defaultFilter.value);
        setFilterSLA('');
        setFilterAssignee('');
        setFilterCategory('');
      } else if (defaultFilter.key === 'sla') {
        setFilterSLA(defaultFilter.value);
        setFilterStage('');
        setFilterAssignee('');
        setFilterCategory('');
      } else if (defaultFilter.key === 'assignee') {
        setFilterAssignee(defaultFilter.value);
        setFilterStage('');
        setFilterSLA('');
        setFilterCategory('');
      } else if (defaultFilter.key === 'category') {
        setFilterCategory(defaultFilter.value);
        setFilterStage('');
        setFilterSLA('');
        setFilterAssignee('');
      }
    }
  }, [defaultFilter]);

  const operationalTasks=React.useMemo(()=>{
    if(!processHub)return tasks;
    const sentIds=new Set(getArchiveNavigationBuckets(tasks,stages).sent.map(task=>task.id));
    return tasks.filter(task=>!sentIds.has(task.id));
  },[processHub,tasks,stages]);
  const {enterprises,departments,spes}=React.useMemo(()=>({
    enterprises:Array.from(new Set(operationalTasks.map(t=>t.enterprise))).filter(Boolean),
    departments:Array.from(new Set(operationalTasks.map(t=>t.department))).filter(Boolean),
    spes:Array.from(new Set(operationalTasks.map(t=>t.companySpe))).filter(Boolean)
  }),[operationalTasks]);

  const resetFilters = () => {
    setSearchQuery('');
    setFilterCategory('');
    setFilterStage('');
    setFilterAssignee('');
    setFilterDepartment('');
    setFilterPriority('');
    setFilterSLA('');
    setFilterEnterprise('');
    setFilterQuadra('');
    setFilterLote('');
    setFilterSpe('');
  };

  const hasActiveFilters = Boolean(
    searchQuery ||
    filterCategory ||
    filterStage ||
    filterAssignee ||
    filterDepartment ||
    filterPriority ||
    filterSLA ||
    filterEnterprise ||
    filterQuadra ||
    filterLote ||
    filterSpe
  );

  const [hubScope,setHubScope]=useState('all');
  const [hubSideOpen,setHubSideOpen]=useState(true);
  const [hubPeek,setHubPeek]=useState<string|null>(null);
  const hubSideRef=useRef<HTMLElement>(null);
  const hubWorkspaceRef=useRef<HTMLDivElement>(null);
  const [hubHeight,setHubHeight]=useState<number>();
  const [hubActionsOpen,setHubActionsOpen]=useState(false);
  const hubActionsRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(!hubActionsOpen)return;const outside=(e:PointerEvent)=>{if(e.target instanceof Node&&!hubActionsRef.current?.contains(e.target))setHubActionsOpen(false);};const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setHubActionsOpen(false);};document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};},[hubActionsOpen]);
  useEffect(()=>{
    if(!processHub)return;
    const side=hubSideRef.current, workspace=hubWorkspaceRef.current;
    if(!side||!workspace)return;
    const measure=()=>{setHubHeight(Math.max(320,Math.ceil(side.getBoundingClientRect().height)));};
    const observer=new ResizeObserver(measure);observer.observe(side);observer.observe(workspace);
    window.addEventListener('resize',measure);measure();
    return()=>{observer.disconnect();window.removeEventListener('resize',measure);};
  },[processHub,hubSideOpen,stages.length]);
  const tableBody=React.useRef<HTMLTableSectionElement>(null);
  const hubMatches=React.useCallback((task:ProcessTask,scope:string)=>{
    if(scope==='all')return true;
    if(scope==='mine')return task.currentAssignee===hubUserName;
    if(scope==='conference')return matchesDashboardStage(task,stages,'__conferencia',now);
    if(scope==='urgent')return isOpenPriorityProcess(task,stages)&&String(resolveProcessPriority(task,stages,now).level).toLowerCase()==='urgente';
    if(scope==='risk')return matchesDashboardSla(task,stages,now,'proximo_do_vencimento')||matchesDashboardSla(task,stages,now,'vencendo');
    if(scope==='overdue')return matchesDashboardSla(task,stages,now,'prazo_vencido');
    if(scope==='active')return !isTaskClosed(task.currentStageId,stages);
    return task.currentStageId===scope;
  },[stages,hubUserName,now]);
  const hubViews=React.useMemo(()=>[['all','Todos os processos'],['mine','Meus processos'],['active','Em andamento'],['conference','Em conferência'],['urgent','Urgentes'],['risk','SLA em risco'],['overdue','Atrasados']],[]);
  const counts=React.useMemo(()=>{
    const scopes=new Map<string,number>(),byStage=new Map<string,number>();
    if(processHub)for(const task of operationalTasks){
      byStage.set(task.currentStageId,(byStage.get(task.currentStageId)??0)+1);
      for(const [key] of hubViews)if(hubMatches(task,key))scopes.set(key,(scopes.get(key)??0)+1);
    }
    return {scopes,byStage};
  },[processHub,operationalTasks,hubViews,hubMatches]);
  const filteredTasks = React.useMemo(()=>orderProcesses(operationalTasks.filter((task) => {
    if(processHub&&!hubMatches(task,hubScope))return false;
    if(remittanceFilter&&!task.remittances?.some(row=>row.destination===remittanceFilter||row.destination==='Arquivo & Financeiro'))return false;
    if(searchQuery.trim()&&!processSearchScore(task,searchQuery))return false;

    if (filterCategory && task.category !== filterCategory) return false;
    if (filterStage && !matchesDashboardStage(task,stages,filterStage,now)) return false;
    if (filterAssignee && task.currentAssignee.toLowerCase() !== filterAssignee.toLowerCase()) return false;
    if (filterDepartment && task.department.toLowerCase() !== filterDepartment.toLowerCase()) return false;
    if (filterPriority && (!isOpenPriorityProcess(task,stages)||resolveProcessPriority(task,stages,now).level !== filterPriority)) return false;
    if (filterEnterprise && task.enterprise !== filterEnterprise) return false;
    if (filterQuadra && !task.quadra.toLowerCase().includes(filterQuadra.toLowerCase())) return false;
    if (filterLote && !task.lote.toLowerCase().includes(filterLote.toLowerCase())) return false;
    if (filterSpe && task.companySpe !== filterSpe) return false;

    if (filterSLA && !matchesDashboardSla(task,stages,now,filterSLA)) return false;

    return true;
  }),processOrder,stages,now),[operationalTasks,processHub,hubMatches,hubScope,remittanceFilter,searchQuery,
    filterCategory,filterStage,filterAssignee,filterDepartment,filterPriority,filterEnterprise,
    filterQuadra,filterLote,filterSpe,filterSLA,processOrder,stages,now]);

  const getPriorityBadge = (task: ProcessTask) => {
    if(!isOpenPriorityProcess(task,stages))return <span
      title="Processo encerrado, cancelado ou arquivado: não participa da priorização operacional."
      className="inline-flex items-center rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">Sem prioridade ativa</span>;
    const result=resolveProcessPriority(task,stages,now);
    const priority=result.level;
    const explanation=`${result.overridden?'Prioridade manual':'Prioridade automática'}: ${result.reason}`;
    switch (priority) {
      case 'urgente':
        return <span title={explanation} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">🔴 Urgente</span>;
      case 'alta':
        return <span title={explanation} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-orange-100 text-orange-800 border border-orange-300">🟠 Alta</span>;
      case 'normal':
        return <span title={explanation} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">🟡 Normal</span>;
      default:
        return <span title={explanation} className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">🟢 Baixa</span>;
    }
  };

  // A auditoria só é calculada após a solicitação do usuário e consulta a lista completa.
  const duplicateReview=React.useMemo(()=>duplicateReviewOpen&&enableDuplicateReview?findDuplicateReviewPairs(tasks,stages):[],[duplicateReviewOpen,enableDuplicateReview,tasks,stages]);
  const [restoreOnlyCompanyNames,setRestoreOnlyCompanyNames]=React.useState(true);
  const restorePreview=React.useMemo(()=>settingsOpen&&onRestoreNamesAll?tasks.map(task=>({
    task,name:standardTaskName(task).trim()
  })).filter(row=>row.name&&row.name!==row.task.taskName&&(!restoreOnlyCompanyNames||(taskNameLoteamento(row.task)&&taskNameUsesLegacyCompany(row.task)))):[],[settingsOpen,Boolean(onRestoreNamesAll),tasks,restoreOnlyCompanyNames]);
  const visibleSelection=React.useMemo(()=>selectedVisibleProcesses(filteredTasks,selectedIds),[filteredTasks,selectedIds]);
  // O Arquivo unifica processos finalizados para navegação, mas o resumo de
  // encaminhamentos não deve atribuir remessa a processos apenas concluídos.
  // A gravação confirmada do timestamp retira o processo do resumo em todos os
  // escopos (todos, filtrados e selecionados), sem retirá-lo da aba Aprovação.
  // Não aguardar o carregamento completo de stages para reconhecer um registro salvo.
  const approvalSummaryEligible=(task:ProcessTask)=>!hasApprovalForwardingDateTime(task)&&
    (stages.length===0||isAwaitingApprovalForwarding(task,stages));
  const summaryAll=enableArchiveSummary?filterArchiveSummaryProcesses(tasks,stages):enableApprovalSummary?tasks.filter(approvalSummaryEligible):tasks;
  const summaryVisible=enableArchiveSummary?filterArchiveSummaryProcesses(filteredTasks,stages):enableApprovalSummary?filteredTasks.filter(approvalSummaryEligible):filteredTasks;
  const summarySelected=enableArchiveSummary?filterArchiveSummaryProcesses(visibleSelection,stages):enableApprovalSummary?visibleSelection.filter(approvalSummaryEligible):visibleSelection;
  const bulkApprovalSelected=onBulkApprovalDecision?visibleSelection.filter(task=>hasApprovalForwardingDateTime(task)&&Date.parse(task.approvalForwardedAt!)<=now.getTime()&&!task.approvalEffectiveRegistration):summarySelected;
  const generateTextSummary=(rows:ProcessTask[])=>enableArchiveSummary
    ?generateArchiveProcessesSummary(rows,stages):generateApprovalProcessesSummary(rows,stages,now);
  const openApprovalWhatsApp=()=>{
    if(!approvalWhatsAppNumber){
      setApprovalWhatsAppSettingsOpen(true);
      setApprovalWhatsAppStatus('Cadastre o número de destino.');
      return;
    }
    const message=(approvalSummaryOpen?approvalSummaryText:generateTextSummary(summarySelected.length?summarySelected:summaryAll)).trim();
    if(!message)return;
    window.open(`https://wa.me/${approvalWhatsAppNumber}?text=${encodeURIComponent(message)}`,'_blank','noopener,noreferrer');
  };
  // Atualiza uma prévia que ficou aberta quando o processo teve sua pendência
  // concluída em outra janela/sessão. Não altera a lista principal de Aprovação.
  const approvalSummaryMembers=JSON.stringify(summaryAll.map(task=>task.id));
  const approvalSelectedMembers=JSON.stringify(summarySelected.map(task=>task.id));
  useEffect(()=>{
    if(!enableApprovalSummary||!approvalSummaryOpen||!approvalSummaryScope)return;
    setApprovalSummaryText(generateTextSummary(approvalSummaryScope==='all'?summaryAll:summarySelected));
  },[enableApprovalSummary,approvalSummaryMembers,approvalSelectedMembers,approvalSummaryOpen,approvalSummaryScope]);

  const reportSignatures=async(candidates:ProcessTask[]):Promise<ArchiveReportSignatures>=>archiveReportSignatures?.(candidates,archiveSignerSelection)??{sender:archiveReportSigner?{...archiveReportSigner,name:archiveSignatureName??archiveReportSigner.name}:undefined};
  const renderArchiveSignerSelection=()=> <div className="flex w-full flex-wrap items-end gap-2" aria-label="Responsáveis pelas assinaturas do relatório">{(['senderId','receiverId'] as const).map(key=><label key={key} className={archiveOnlyRemittance?"w-full min-w-0 text-xs font-semibold":"min-w-0 flex-1 text-xs font-semibold"}>{key==='senderId'?'Responsável pela entrega':'Responsável pelo recebimento'}<SearchableSelect aria-label={key==='senderId'?'Responsável pela entrega do relatório':'Responsável pelo recebimento do relatório'} value={archiveSignerSelection[key]||''} disabled={archiveReportBusy||archiveDirectoryRefreshing||!archiveDirectoryReady} onChange={e=>{updateArchiveSigner(key,e.target.value);setArchiveReportStatus('');}} className="mt-1 w-full rounded border p-2 text-xs"><option value="">{key==='senderId'?'Automático: configuração ou emissor':'Automático: configuração do Arquivo'}</option>{archiveReportDirectory.filter(person=>person.active).map(person=><option key={person.id} value={person.id}>{person.name} — {person.jobTitle?.trim()||(archiveDirectoryReady?'Cargo não informado no cadastro':'Cargo aguardando atualização')}{person.id.startsWith('participant:')?' (cadastro operacional)':''}</option>)}{archiveSignerSelection[key]&&!archiveReportDirectory.some(person=>person.active&&person.id===archiveSignerSelection[key])&&<option value={archiveSignerSelection[key]} disabled>Cadastro indisponível; selecione novamente</option>}</SearchableSelect></label>)}<p className="w-full text-xs text-slate-500">Nome e cargo consultados no cadastro oficial ao emitir. A seleção permanece como padrão neste navegador até ser alterada. Não exige login do recebedor nem confirma entrega.</p>{archiveSignerStorageError&&<p role="alert" className="w-full text-xs text-rose-600">Não foi possível salvar o padrão neste navegador.</p>}{onRefreshArchiveDirectory&&<button type="button" disabled={archiveDirectoryRefreshing||archiveReportBusy} onClick={()=>void onRefreshArchiveDirectory()} className="rounded border px-2 py-1 text-xs disabled:opacity-50">{archiveDirectoryRefreshing?'Atualizando cadastros…':'Atualizar cadastros'}</button>}{archiveDirectoryError?<p role="alert" className="w-full text-xs text-rose-600">Não foi possível confirmar os cadastros: {archiveDirectoryError}</p>:!archiveDirectoryReady&&<p role="status" className="w-full text-xs">Aguardando confirmação do diretório no servidor.</p>}</div>;
  const signatureDescription=(signatures:ArchiveReportSignatures)=>' | Entrega: '+(signatures.sender?signatures.sender.name+' — '+(signatures.sender.jobTitle?.trim()||'cargo não cadastrado'):'não designada')+' | Recebimento: '+(signatures.receiver?signatures.receiver.name+' — '+(signatures.receiver.jobTitle?.trim()||'cargo não cadastrado'):'não designado');
  const generatePendingArchiveGuide=async(scope:ArchiveReportScope)=>{
    if(archiveReportBusy)return;
    const candidates=scope==='selected'?visibleSelection:filteredTasks;
    if(!candidates.length){setArchiveReportStatus('Nenhum processo pendente disponível para o relatório.');return;}
    try{
      setArchiveReportBusy(true);setArchiveReportStatus('Consultando os responsáveis no servidor…');
      const signatures=await reportSignatures(candidates);
      if(signatures.warning||!signatures.receiver?.jobTitle?.trim())recordTechnicalEvent(auth.currentUser?.uid||'','archive/pending','signature-directory','warning','VALIDATION');
      exportPendingArchiveGuidePdf(candidates,stages,scope,signatures.sender,signatures.receiver);
      setArchiveReportStatus('Relatório de pendentes gerado. Os processos permanecem pendentes até a confirmação da entrega.'+signatureDescription(signatures)+(signatures.warning?' '+signatures.warning:''));
    }catch(error){recordTechnicalFailure(auth.currentUser?.uid||'','archive/pending','pdf-export',error);setArchiveReportStatus('Não foi possível confirmar os dados e emitir o relatório: '+(error instanceof Error?error.message:String(error)));}finally{setArchiveReportBusy(false);}
  };
  const generateArchiveReport=async(scope:ArchiveReportScope)=>{
    if(archiveReportBusy)return;
    const candidates=scope==='selected'?visibleSelection:filteredTasks;
    if(!candidates.length){setArchiveReportStatus('Nenhum processo disponível para o relatório.');return;}
    try {
      setArchiveReportBusy(true);setArchiveReportStatus('Consultando os responsáveis no servidor…');
      const signatures=await reportSignatures(candidates);
      if(signatures.warning||!signatures.receiver?.jobTitle?.trim())recordTechnicalEvent(auth.currentUser?.uid||'','archive/sent','signature-directory','warning','VALIDATION');
      exportArchiveReportPdf(candidates,stages,scope,signatures.sender,signatures.receiver);
      setArchiveReportStatus('Relatório do Arquivo gerado com '+candidates.length+' processo(s).'+signatureDescription(signatures)+(signatures.warning?' '+signatures.warning:''));
    } catch(error){
      recordTechnicalFailure(auth.currentUser?.uid||'','archive/sent','pdf-export',error);
      setArchiveReportStatus('Não foi possível confirmar os dados e emitir o relatório do Arquivo: '+(error instanceof Error?error.message:String(error)));
    }finally{setArchiveReportBusy(false);}
  };
  const visibleIdsKey=React.useMemo(()=>JSON.stringify(filteredTasks.map(t=>t.id)),[filteredTasks]);
  useEffect(()=>{const visible=new Set<string>(JSON.parse(visibleIdsKey));setSelectedIds(old=>old.every(id=>visible.has(id))?old:old.filter(id=>visible.has(id)));},[visibleIdsKey]);
  const archiveCompact=archiveOnlyRemittance&&archivePreview!==undefined;
  const viewModeControls=(<div role="group" aria-label="Modo de visualização dos processos" className="ft-view-mode-tabs bg-slate-100 p-0.5 rounded-lg flex items-center border border-slate-200">
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`ft-navigation-tab flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                viewMode === 'table' ? 'bg-indigo-700 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              Tabela
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'kanban'}
              onClick={() => setViewMode('kanban')}
              className={`ft-navigation-tab flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition cursor-pointer ${
                viewMode === 'kanban' ? 'bg-indigo-700 text-white shadow-md' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban
            </button>
            {processHub&&([["matrix","Matriz"],["timeline","Cronologia"]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={viewMode===id} className="ft-navigation-tab px-3 py-1.5 text-xs rounded-md" onClick={()=>setViewMode(id)}>{label}</button>)}
          </div>);
  const filterPanel=(<div className={processHub?"ft-hub-filter-panel bg-white rounded-xl border border-slate-200":"bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3"}>
        <div className={processHub?"ft-hub-filter-row":"contents"}><label className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
          {!processHub&&"Ordenar por"}
          <SearchableSelect aria-label="Ordenar processos" value={processOrder} onChange={e=>setProcessOrder(e.target.value as ProcessOrder)} className={archiveCompact?"w-full rounded-lg border border-slate-200 bg-white p-2 text-xs font-normal text-slate-900":"w-full sm:w-60 rounded-lg border border-slate-200 bg-white p-2 text-sm font-normal text-slate-900"}>
            {(enableOverdueOrder ? [...OVERDUE_ORDER_OPTIONS, ...PROCESS_ORDER_OPTIONS] : PROCESS_ORDER_OPTIONS).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </SearchableSelect>
        </label>
        {processHub?<select aria-label="Categoria" className="ft-hub-category-select rounded-lg border p-2 text-xs" value={filterCategory} onChange={e=>setFilterCategory(e.target.value)}><option value="">Categorias ({operationalTasks.length})</option>{['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'].map(category=><option key={category} value={category}>{category} ({operationalTasks.filter(t=>t.category===category).length})</option>)}</select>:<>        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-b border-slate-100 pb-3">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1">
            Categoria:
          </span>
          <button
            type="button"
            onClick={() => setFilterCategory('')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              !filterCategory
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todas ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterCategory('Distrato Unilateral')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              filterCategory === 'Distrato Unilateral'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Distrato Unilateral ({tasks.filter((t) => t.category === 'Distrato Unilateral').length})
          </button>
          <button
            type="button"
            onClick={() => setFilterCategory('Distrato Bilateral')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              filterCategory === 'Distrato Bilateral'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            Distrato Bilateral ({tasks.filter((t) => t.category === 'Distrato Bilateral').length})
          </button>
          <button
            type="button"
            onClick={() => setFilterCategory('Acordo Jurídico')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
              filterCategory === 'Acordo Jurídico'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100'
            }`}
          >
            <Gavel className="w-3.5 h-3.5" />
            Acordo Jurídico ({tasks.filter((t) => t.category === 'Acordo Jurídico').length})
          </button>
        </div>

</>}
        <div className={processHub?"contents":archiveCompact?"grid grid-cols-1 gap-2":"grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"}>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar processo, cliente, CPF..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <SearchableSelect
              value={filterStage}
              onChange={(e) => setFilterStage(e.target.value)}
              className="w-full py-2 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Todas as Etapas</option><option value="__conferencia">Em conferência (etapas reconhecidas)</option><option value="__pagamento_andamento">Pagamento em andamento (etapas reconhecidas)</option><option value="__cancelados">Cancelados (todas as etapas)</option><option value="__vistoria_vencida">Vistoria vencida</option><option value="__vistoria_pendente">Vistoria ausente ou inválida</option><option value="__sem_etapa">Etapa não localizada</option>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.order}. {s.name}
                </option>
              ))}
            </SearchableSelect>
          </div>

          <div>
            <SearchableSelect
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="w-full py-2 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Todos os Responsáveis</option>
              {users.map((u) => (
                <option key={u.id} value={u.name}>
                  {u.name} ({u.department})
                </option>
              ))}
            </SearchableSelect>
          </div>

          <div>
            <SearchableSelect
              value={filterSLA}
              onChange={(e) => setFilterSLA(e.target.value)}
              className="w-full py-2 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
            >
              <option value="">Status SLA (Todos)</option><option value="pausado">SLA pausado</option><option value="sem_sla">Sem SLA aferível</option>
              <option value="dentro_do_prazo">🟢 No Prazo (≥12h)</option>
              <option value="proximo_do_vencimento">🟡 Próximo do Vencimento (4–12h)</option>
              <option value="vencendo">🟠 Vencendo (&lt; 4h)</option>
              <option value="prazo_vencido">🔴 PRAZO VENCIDO (Total)</option>
              <option value="vencidos_24h">⛔ Vencidos há 24h ou mais</option>
              <option value="vencidos_48h">🔥 Vencidos há 48h ou mais</option>
            </SearchableSelect>
          </div>
        </div>

        <div className={processHub?"ft-hub-filter-actions":"flex items-center justify-between pt-1"}>
          <button
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5" />
            {processHub?(showAdvancedFilters?'Ocultar':'Mais filtros'):(showAdvancedFilters ? 'Ocultar Filtros Adicionais' : 'Mais Filtros (Empreendimento, Quadra, Lote, SPE, Prioridade)')}
          </button>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="text-xs font-semibold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {processHub?"Limpar":"Limpar Todos os Filtros"}
            </button>
          )}
        </div>

        </div>{showAdvancedFilters && (
          <div className={archiveCompact?"pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2":"pt-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"}>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Empreendimento</label>
              <SearchableSelect
                value={filterEnterprise}
                onChange={(e) => setFilterEnterprise(e.target.value)}
                className="w-full py-1.5 px-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              >
                <option value="">Todos</option>
                {enterprises.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Quadra</label>
              <input
                type="text"
                value={filterQuadra}
                onChange={(e) => setFilterQuadra(e.target.value)}
                placeholder="Ex: Qd 14"
                className="w-full py-1.5 px-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Lote</label>
              <input
                type="text"
                value={filterLote}
                onChange={(e) => setFilterLote(e.target.value)}
                placeholder="Ex: Lt 08"
                className="w-full py-1.5 px-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Prioridade</label>
              <SearchableSelect
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className="w-full py-1.5 px-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              >
                <option value="">Todas</option>
                <option value="baixa">Baixa</option>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </SearchableSelect>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Departamento</label>
              <SearchableSelect
                value={filterDepartment}
                onChange={(e) => setFilterDepartment(e.target.value)}
                className="w-full py-1.5 px-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              >
                <option value="">Todos</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </SearchableSelect>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">SPE / Construtora</label>
              <SearchableSelect
                value={filterSpe}
                onChange={(e) => setFilterSpe(e.target.value)}
                className="w-full py-1.5 px-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              >
                <option value="">Todas</option>
                {spes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SearchableSelect>
            </div>
          </div>
        )}
      </div>);
  const archiveActions=(<div className={archiveOnlyRemittance?"ft-archive-stacked-menus flex min-w-0 flex-col gap-2":"contents"}>{onBulkStageAdvance&&<ArchiveActionMenu compact={archiveOnlyRemittance} title="Avançar etapa em lote" count={visibleSelection.length}><section className="rounded-xl border border-blue-200 bg-white p-4 space-y-3" aria-label="Avançar etapas de processos selecionados">
        {!archiveOnlyRemittance&&<div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold text-blue-950">Avançar etapa em lote</h2><span className="text-xs font-semibold text-slate-600">{visibleSelection.length} processo(s) selecionado(s)</span></div>}
        <div className={archiveCompact?"flex flex-col gap-2":"flex flex-wrap items-end gap-3"}>
          <label className="min-w-0 flex-1 text-xs font-semibold text-slate-700">Etapa de destino<select value={bulkStageId} onChange={e=>setBulkStageId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Selecione a etapa</option>{[...stages].sort((a,b)=>a.order-b.order).map(st=><option value={st.id} key={st.id}>{st.name}</option>)}</select></label>
          <label className={archiveCompact?"min-w-0 text-xs font-semibold text-slate-700":"min-w-44 flex-[2] text-xs font-semibold text-slate-700"}>Motivo obrigatório<input maxLength={500} value={bulkReason} onChange={e=>setBulkReason(e.target.value)} placeholder="Motivo da movimentação" className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"/></label>
          <button type="button" disabled={bulkBusy||visibleSelection.length===0||!bulkStageId||!bulkReason.trim()} onClick={async()=>{if(!onBulkStageAdvance)return;if(!window.confirm('Alterar a etapa de '+visibleSelection.length+' processo(s) para '+stages.find(st=>st.id===bulkStageId)?.name+'? Administradores podem avançar para Finalizados com pendências mediante o motivo informado; elas permanecerão abertas. O Arquivo continua bloqueado.'))return;setBulkBusy(true);setBulkResult('');try{const result=await onBulkStageAdvance(visibleSelection.map(t=>t.id),bulkStageId,bulkReason.trim());const success=result.filter(x=>x.ok);const failed=result.filter(x=>!x.ok);setSelectedIds(old=>old.filter(id=>!success.some(x=>x.id===id)));setBulkResult(success.filter(x=>x.message!=='Já estava nesta etapa').length+' processo(s) alterado(s). '+success.filter(x=>x.message==='Já estava nesta etapa').length+' já na etapa. '+failed.length+' falha(s).'+(failed.length?' '+failed.map(x=>x.number+': '+x.message).join(' | '):''));}catch(error){setBulkResult(error instanceof Error?error.message:String(error));}finally{setBulkBusy(false);}}} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{bulkBusy?'Atualizando...':'Avançar selecionados'}</button>
        </div>
        {bulkResult&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-xs text-blue-900">{bulkResult}</p>}
        <p className="text-xs text-slate-500">Selecione os processos na tabela ou no quadro. O histórico e o timer de cada processo são atualizados individualmente. Processos concluídos são bloqueados.</p>
      </section></ArchiveActionMenu>}
      {onForwardProcesses&&<><ArchiveActionMenu compact={archiveOnlyRemittance} title={archiveOnlyRemittance?'Encaminhar / dar baixa de processos':'Encaminhar processos para o Arquivo'} count={visibleSelection.length}><BatchRemittancePanel archiveOnly={archiveOnlyRemittance} compactHeading={archiveOnlyRemittance} tasks={visibleSelection} onForward={onForwardProcesses} onClear={ids=>setSelectedIds(old=>ids?old.filter(id=>!ids.includes(id)):[])}/></ArchiveActionMenu><label className="block text-xs">Demandas encaminhadas<SearchableSelect aria-label="Filtrar demandas por destino" value={remittanceFilter} onChange={e=>setRemittanceFilter(e.target.value)} className="ml-2 rounded border p-2"><option value="">Todos os processos</option><option>Arquivo Geral</option><option>Depto Financeiro</option></SearchableSelect></label></>}</div>);
  const pendingReportControls=(<section className="flex flex-wrap items-center gap-2" aria-label="Relatório de processos pendentes de envio">
            {archiveReportSignatures?renderArchiveSignerSelection():archiveReportSigner&&<label className="text-xs">Nome para assinatura<input maxLength={120} value={archiveSignatureName??archiveReportSigner.name} onChange={e=>setArchiveSignatureName(e.target.value)} className="ml-2 rounded border p-2"/></label>}
            <button type="button" disabled={archiveReportBusy||!filteredTasks.length} onClick={()=>generatePendingArchiveGuide('filtered')} title="Emitir PDF dos processos pendentes visíveis, sem confirmar entrega" className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"><FileDown className="h-4 w-4"/> Gerar relatório de pendentes (PDF)</button>
            <button type="button" disabled={archiveReportBusy||!visibleSelection.length} onClick={()=>generatePendingArchiveGuide('selected')} title="Emitir PDF apenas dos processos pendentes selecionados, sem confirmar entrega" className="inline-flex items-center gap-2 rounded-lg border border-indigo-400 px-3.5 py-2 text-xs font-bold disabled:opacity-50"><FileDown className="h-4 w-4"/> Relatório dos selecionados ({visibleSelection.length})</button>
          </section>);
  const archivePendingReport=(<ArchiveActionMenu compact={true} title="Protocolos, responsáveis e visualização" count={visibleSelection.length}>{pendingReportControls}<div className="mt-2 flex flex-wrap items-center gap-2">{viewModeControls}</div></ArchiveActionMenu>);
  return (
    <div className={archiveCompact?"ft-archive-workspace grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]":"contents"}>
    <div className={processHub?"ft-process-hub space-y-2 pb-12":archiveCompact?"min-w-0 space-y-2 pb-12":"space-y-4 pb-12"}>
      {processHub&&<div className="ft-hub-metrics">{hubViews.filter(([id])=>id!=='all'&&id!=='mine').map(([id,label])=><button key={id} type="button" aria-pressed={hubScope===id} onClick={()=>setHubScope(old=>old===id?'all':id)}><span>{label}</span><strong>{counts.scopes.get(id)??0}</strong></button>)}</div>}
      {(enableApprovalSummary||enableArchiveSummary)&&<section className="rounded-xl border border-cyan-400 bg-slate-900 p-4 text-white space-y-3" aria-label={enableArchiveSummary?'Resumo textual de processos encaminhados para o arquivo':'Resumo textual de processos aguardando aprovação'}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">{enableArchiveSummary?'Resumo dos Processos Encaminhados para o Arquivo':'Resumo dos Processos Aguardando Aprovação'}</h2>
            <p className="text-xs text-slate-200">{summarySelected.length} processo(s) selecionado(s) para o resumo. Marque os processos na tabela ou no Kanban; a seleção respeita os filtros atuais.{enableArchiveSummary?' Somente remessas efetivas ao Arquivo ou arquivamentos registrados são incluídos; etapa, finalização ou cancelamento isolados não comprovam envio.':''}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {enableApprovalSummary&&<>
              <button type="button" onClick={openApprovalWhatsApp}
                disabled={approvalSummaryOpen?!approvalSummaryText.trim():!summaryAll.length}
                className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Abrir resumo no WhatsApp</button>
              <button type="button" aria-expanded={approvalWhatsAppSettingsOpen} aria-controls="ft-approval-whatsapp-settings"
                onClick={()=>setApprovalWhatsAppSettingsOpen(value=>!value)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-400 px-3 py-2 text-xs font-bold text-white">
                <Settings2 className="h-4 w-4" aria-hidden="true"/> Configurações da aba
              </button>
            </>}
            <button type="button" disabled={!summaryVisible.length} onClick={()=>setSelectedIds(old=>Array.from(new Set([...old,...summaryVisible.map(task=>task.id)])))}
              className="rounded-lg border border-cyan-200 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50">Selecionar todos visíveis</button>
            <button type="button" disabled={!selectedIds.length} onClick={()=>setSelectedIds([])}
              className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50">Limpar seleção</button>
            <button type="button" disabled={!summaryAll.length} onClick={()=>{
              setApprovalSummaryScope('all');setApprovalSummaryText(generateTextSummary(summaryAll));
              setApprovalSummaryOpen(true);setApprovalCopyStatus('');
            }} className="rounded-lg border border-cyan-200 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50">Gerar resumo de todos</button>
            <button type="button" disabled={!summarySelected.length} onClick={()=>{
              setApprovalSummaryScope('selected');setApprovalSummaryText(generateTextSummary(summarySelected));
              setApprovalSummaryOpen(true);setApprovalCopyStatus('');
            }} className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-50">Gerar resumo dos selecionados</button>
          </div>
        </div>
        {enableApprovalSummary&&approvalWhatsAppSettingsOpen&&<div id="ft-approval-whatsapp-settings" className="space-y-2 rounded-lg border border-slate-400 p-3">
          <label htmlFor="ft-approval-whatsapp-number" className="block text-xs font-bold">Número de destino no WhatsApp</label>
          <div className="flex flex-wrap gap-2">
            <input id="ft-approval-whatsapp-number" type="tel" autoComplete="off" value={approvalWhatsAppDraft}
              placeholder="+55 DDD número" onChange={event=>setApprovalWhatsAppDraft(event.target.value)}
              className="rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm text-slate-950"/>
            <button type="button" onClick={saveApprovalWhatsAppNumber}
              className="rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950">Salvar número</button>
          </div>
          {approvalWhatsAppStatus&&<p role="status" className="text-xs">{approvalWhatsAppStatus}</p>}
        </div>}
        {approvalSummaryOpen&&<div className="space-y-2">
          <label htmlFor={enableArchiveSummary?'ft-archive-summary-text':'ft-approval-summary-text'} className="block text-xs font-semibold text-white">Texto dos processos ainda sem data e hora de encaminhamento — edite antes de copiar, se necessário. A edição não altera os processos.</label>
          <textarea id={enableArchiveSummary?'ft-archive-summary-text':'ft-approval-summary-text'} aria-label={enableArchiveSummary?'Resumo textual de processos encaminhados para o arquivo':'Resumo textual dos processos sem data e hora de encaminhamento para aprovação'} value={approvalSummaryText} onChange={e=>setApprovalSummaryText(e.target.value)}
            rows={Math.min(22,Math.max(8,approvalSummaryText.split('\n').length+1))} className="w-full rounded-lg border border-cyan-200 bg-white p-3 font-mono text-xs leading-relaxed text-slate-950" spellCheck={false}/>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={!approvalSummaryText} onClick={async()=>{
              try {await navigator.clipboard.writeText(approvalSummaryText);setApprovalCopyStatus('Resumo copiado.');}
              catch {setApprovalCopyStatus('Não foi possível copiar automaticamente. Selecione o texto para copiar.');}
            }} className="rounded-lg bg-cyan-400 px-3 py-2 text-xs font-bold text-slate-950 disabled:opacity-50">Copiar resumo completo</button>
            <button type="button" onClick={()=>{setApprovalSummaryOpen(false);setApprovalSummaryScope(null);setApprovalCopyStatus('');}} className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-bold text-white">Fechar</button>
          </div>
          {approvalCopyStatus&&<p role="status" className="text-xs text-cyan-100">{approvalCopyStatus}</p>}
          <p className="text-xs text-slate-200">O CAMINHO é exibido somente quando existe um campo de pasta preenchido no próprio processo. Ausência aparece como NÃO CADASTRADO.</p>
        </div>}
      </section>}
      {(onBulkApprovalDecision||(enableApprovalSummary&&onBulkApprovalForwarding))&&<section className="rounded-xl border border-cyan-400 bg-slate-900 p-4 text-white space-y-2" aria-label={onBulkApprovalDecision?"Aprovar processos em lote":"Registrar envio para aprovação em lote"}>
        <h2 className="text-base font-bold text-white">{onBulkApprovalDecision?'2. Data e hora da aprovação efetiva em lote':'1. Data e hora de encaminhamento para aprovação em lote'}</h2>
        <p className="text-xs text-slate-200">{onBulkApprovalDecision?'Encaminhamento já registrado. Informe agora a data e hora em que a aprovação ocorreu.':'Registre primeiro o encaminhamento. A aprovação será liberada após a confirmação do envio.'} Selecione os processos na tabela ou no Kanban. A mesma data e hora será aplicada aos {bulkApprovalSelected.length} selecionados elegíveis. Registros anteriores não serão substituídos.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-xs font-semibold text-white">{onBulkApprovalDecision?'Data e hora efetivas da aprovação':'Data e hora do encaminhamento'}<input type="datetime-local" aria-label={onBulkApprovalDecision?"Data e hora efetivas da aprovação em lote":"Data e hora do envio para aprovação em lote"} value={bulkApprovalDate} disabled={bulkApprovalBusy} onChange={e=>setBulkApprovalDate(e.target.value)} className="mt-1 block rounded-lg border border-slate-400 bg-white p-2 text-slate-900"/></label>
          <button type="button" disabled={bulkApprovalBusy||!bulkApprovalSelected.length||!bulkApprovalDate} onClick={async()=>{
            if(!window.confirm((onBulkApprovalDecision?'Aprovar ':'Registrar envio para aprovação de ')+bulkApprovalSelected.length+' processo(s) com a data e hora informadas?'))return;
            setBulkApprovalBusy(true);setBulkApprovalResult('');
            try{
              const result=onBulkApprovalDecision?await onBulkApprovalDecision(bulkApprovalSelected,bulkApprovalDate):
                await onBulkApprovalForwarding!(bulkApprovalSelected.map(t=>t.id),bulkApprovalDate);
              const success=result.filter(x=>x.ok),failed=result.filter(x=>!x.ok);
              setSelectedIds(old=>old.filter(id=>!success.some(x=>x.id===id)));
              setBulkApprovalDate('');
              setBulkApprovalResult(success.length+' registro(s) confirmado(s). '+failed.length+' falha(s).'+(failed.length?' '+failed.map(x=>x.number+': '+x.message).join(' | '):''));
              if(!onBulkApprovalDecision&&success.length&&!failed.length)onForwardingConfirmed?.(success.map(x=>x.id));
            }catch(error){setBulkApprovalResult(error instanceof Error?error.message:String(error));}
            finally{setBulkApprovalBusy(false);}
          }} className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">{bulkApprovalBusy?'Salvando...':onBulkApprovalDecision?'Aprovar selecionados':'Salvar encaminhamento'}</button>
        </div>
        {bulkApprovalResult&&<p role="status" className="text-xs text-white">{bulkApprovalResult}</p>}
      </section>}
      {!processHub&&<>      {enableDuplicateReview&&<CompanyWorkAuditPanel tasks={tasks} onOpenTask={onOpenTask} onCorrect={onCorrectCompanyWork}/>}
      {enableDuplicateReview&&<section aria-label="Revisão de possíveis processos duplicados" className="space-y-3 rounded-xl border border-amber-300 bg-white p-4 text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-base font-bold text-slate-950">Revisão de possíveis duplicidades</h2>
           <p className="text-xs text-slate-700">Conferir todos os processos, independentemente dos filtros. Exclusão individual disponível com confirmação e preservação do histórico.</p></div>
          <button type="button" onClick={()=>setDuplicateReviewOpen(value=>!value)}
           className="rounded-lg border border-amber-500 bg-amber-100 px-4 py-2 text-sm font-bold text-amber-950">
           {duplicateReviewOpen?'Ocultar revisão':'Revisar duplicidades'}
          </button>
        </div>
        {duplicateReviewOpen&&<div className="space-y-2">
          <p role="status" className="text-sm font-semibold text-slate-800">
           {duplicateReview.length?duplicateReview.length+' par(es) para conferência.':'Nenhuma coincidência identificada pelos critérios disponíveis.'}
          </p>
          {duplicateReview.length>0&&<p className="text-xs text-amber-900">O índice de semelhança cadastral não é probabilidade estatística. A indicação de qual processo preservar é independente: prioriza movimentações reais de etapas, SLA, comentários, documentos, pendências e aprovações, sem contar a criação automática como progresso. Nenhum processo é excluído, substituído ou mesclado automaticamente.</p>}
          <div className="max-h-96 space-y-2 overflow-auto">
           {duplicateReview.map((pair,index)=><article key={pair.first.id+'::'+pair.second.id+'::'+index}
             className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
             <div className="flex flex-wrap items-center justify-between gap-2">
               <p className="font-extrabold text-amber-950">Semelhança: {pair.score}/100 · {pair.confidence} · {pair.matchedFields} dado(s) coincidentes</p>
               <span className={`rounded-md border px-2 py-1 text-xs font-bold ${pair.requiresBlock?'border-rose-300 bg-rose-100 text-rose-900':'border-amber-400 bg-amber-50 text-amber-950'}`}>
                 {pair.requiresBlock?'Identidade forte — revisar duplicidade':'Possível duplicidade — conferir'}
               </span>
             </div>
             <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200" role="meter"
               aria-label="Índice de semelhança" aria-valuenow={pair.score} aria-valuemin={0} aria-valuemax={100}>
               <div className="h-full rounded-full bg-amber-600" style={{width:`${pair.score}%`}}/>
             </div>
             <p className="mt-2 text-xs font-semibold text-amber-950">Coincidências: {pair.reasons.join(' · ')}</p>
             {pair.differences.length>0&&<p className="mt-1 text-xs font-semibold text-rose-900">Divergências a conferir: {pair.differences.join(' · ')}</p>}
             <section className={`mt-3 rounded-lg border p-3 ${pair.preservation.status==='priorizar'?'border-emerald-400 bg-emerald-50':'border-amber-300 bg-white'}`}
               aria-label="Prioridade de preservação dos processos">
               <p className={`text-xs font-extrabold ${pair.preservation.status==='priorizar'?'text-emerald-950':'text-amber-950'}`}>
                {pair.preservation.status==='priorizar'?'Priorizar preservação do processo com mais movimentações':'Preservação exige análise manual'}
               </p>
               <p className="mt-1 text-xs text-slate-900">{pair.preservation.rationale}</p>
               <p className="mt-1 text-[11px] font-semibold text-slate-800">A recomendação não remove, arquiva, substitui nem transfere histórico entre processos.</p>
             </section>
             {[pair.first,pair.second].map((task,position)=>{
               const movement=position===0?pair.preservation.first:pair.preservation.second;
               const preferred=pair.preservation.recommendedId===task.id;
               return <div key={task.id} className={`mt-2 space-y-1 rounded-md border p-2 ${preferred?'border-emerald-400 bg-emerald-50':'border-amber-100 bg-white'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                 <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-950">{task.processNumber} — {task.clientName||'Titular não informado'} — {task.enterprise||task.loteamento||'Obra não informada'} — QD {task.quadra||'—'} / LT {task.lote||'—'}</p>
                  {preferred&&<p className="mt-1 text-xs font-extrabold text-emerald-900">Prioridade de preservação — histórico operacional mais consistente</p>}
                 </div>
                 <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={()=>onOpenTask(task)} className="rounded border border-blue-300 bg-white px-3 py-1 text-xs font-bold text-blue-900">Abrir processo</button>
                  {preferred?<span className="rounded border border-emerald-300 bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-900">Preservar</span>:
                   onDeleteDuplicateTask&&<button type="button"
                    aria-label={'Excluir duplicado '+task.processNumber}
                    onClick={()=>{
                     const retained=position===0?pair.second:pair.first;
                     setDuplicateDeletion({retainedId:retained.id,retainedNumber:retained.processNumber});
                     setDeleteTyped('');setDeleteError('');setTaskToDelete(task);
                    }}
                    className="rounded border border-rose-400 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800 hover:bg-rose-100">
                    Excluir duplicado
                   </button>}
                 </div>
                </div>
                <p className="text-xs font-semibold text-slate-800">Histórico de movimentações: {movement.score} pontos operacionais · {movement.categories} tipo(s) de evidência</p>
                <p className="text-xs text-slate-800">{movement.reasons.length?movement.reasons.join(' · '):'Somente registros iniciais ou nenhuma movimentação comprovada'}</p>
               </div>;
             })}
           </article>)}
          </div>
        </div>}
      </section>}
      {!archiveCompact&&archiveActions}
</>}
      <div className={archiveCompact?"min-w-0 rounded-xl border border-slate-200 bg-white p-3":"flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs"}>
        <div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            {title}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Exibindo {filteredTasks.length} de {operationalTasks.length} processo(s) cadastrado(s)
          </p>
        </div>

        <div className={archiveCompact?"hidden":"flex flex-wrap items-center gap-2 self-end sm:self-auto"}>
          {enableProcessSpreadsheet&&<div className="flex flex-wrap items-center gap-2" aria-label="Exportação e importação de todos os processos">
          <button type="button" disabled={!processSpreadsheetReady||tasks.length===0} onClick={()=>void exportSpreadsheet()}
            title={processSpreadsheetReady?"Exportar todos os processos, inclusive arquivados, em Excel (.xlsx)":"Aguarde a confirmação dos processos e etapas pelo servidor"}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed">
            <FileSpreadsheet className="h-4 w-4"/> Exportar planilha de todos ({tasks.length})
          </button>
          {canImportSpreadsheet&&<label className={'inline-flex items-center gap-2 rounded-lg border border-indigo-400 bg-white px-3.5 py-2 text-xs font-bold text-indigo-950 '+(!processSpreadsheetReady||importReading||importSource?'opacity-50 cursor-not-allowed':'cursor-pointer hover:bg-indigo-50')}>
            <FileUp className="h-4 w-4"/> {importReading?'Lendo planilha…':'Importar planilha'}
            <input type="file" aria-label="Importar planilha de todos os processos" accept=".xlsx,.csv" disabled={!processSpreadsheetReady||importReading||Boolean(importSource)} onChange={event=>void readSpreadsheetUpload(event)} className="sr-only"/>
          </label>}
          </div>}
          {processHub?<div ref={hubActionsRef} className="ft-hub-more"><button type="button" className="ft-hub-more-trigger" aria-label="Mais opções de processos" aria-expanded={hubActionsOpen} onClick={()=>setHubActionsOpen(v=>!v)}>•••</button>{hubActionsOpen&&<div className="ft-hub-more-panel">
          {enableProcessSpreadsheet&&onExportGuardianBackup&&<button type="button" disabled={!processSpreadsheetReady||!tasks.length||!guardianExportReady||guardianExportBusy} onClick={()=>void exportSpreadsheet(true)} title={guardianExportReady?'Gerar planilha de todos e JSON integral de contingência no Drive':'Vincule a pasta Guardian em Configurações → Importação de dados'} className="inline-flex items-center gap-2 rounded-lg border border-emerald-500 px-3.5 py-2 text-xs font-bold disabled:opacity-50"><FileSpreadsheet className="h-4 w-4"/> Exportar todos + backup no Drive</button>}
          {(processHub||enableDuplicateReview||enableProcessSpreadsheet)&&<button type="button" aria-label="Configurações dos processos" title="Configurações dos processos"
            aria-expanded={settingsOpen} aria-controls="process-list-settings-panel"
            onClick={()=>{setSettingsOpen(value=>!value);setHubActionsOpen(false);}}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-950 hover:bg-indigo-100">
            <Settings2 className="h-4 w-4"/>
          </button>}

          {enableArchiveReport&&<section className="flex flex-wrap items-center gap-2" aria-label="Relatório dos processos do Arquivo">
            {archiveReportSignatures?renderArchiveSignerSelection():archiveReportSigner&&<label className="text-xs">Nome para assinatura<input maxLength={120} value={archiveSignatureName??archiveReportSigner.name} onChange={e=>setArchiveSignatureName(e.target.value)} className="ml-2 rounded border p-2"/></label>}
            <button type="button" disabled={archiveReportBusy||filteredTasks.length===0}
              onClick={()=>generateArchiveReport('filtered')}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              title="Gerar PDF com todos os processos visíveis após os filtros">
              <FileDown className="h-4 w-4"/> Gerar relatório do Arquivo (PDF)
            </button>
            <button type="button" disabled={archiveReportBusy||visibleSelection.length===0}
              onClick={()=>generateArchiveReport('selected')}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-400 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              title="Gerar PDF somente com os processos selecionados">
              <FileDown className="h-4 w-4"/> Relatório dos selecionados ({visibleSelection.length})
            </button>
          </section>}
</div>}</div>:<>
          {enableProcessSpreadsheet&&onExportGuardianBackup&&<button type="button" disabled={!processSpreadsheetReady||!tasks.length||!guardianExportReady||guardianExportBusy} onClick={()=>void exportSpreadsheet(true)} title={guardianExportReady?'Gerar planilha de todos e JSON integral de contingência no Drive':'Vincule a pasta Guardian em Configurações → Importação de dados'} className="inline-flex items-center gap-2 rounded-lg border border-emerald-500 px-3.5 py-2 text-xs font-bold disabled:opacity-50"><FileSpreadsheet className="h-4 w-4"/> Exportar todos + backup no Drive</button>}
          {(processHub||enableDuplicateReview||enableProcessSpreadsheet)&&<button type="button" aria-label="Configurações dos processos" title="Configurações dos processos"
            aria-expanded={settingsOpen} aria-controls="process-list-settings-panel"
            onClick={()=>setSettingsOpen(value=>!value)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-950 hover:bg-indigo-100">
            <Settings2 className="h-4 w-4"/>
          </button>}

          {enableArchiveReport&&<section className="flex flex-wrap items-center gap-2" aria-label="Relatório dos processos do Arquivo">
            {archiveReportSignatures?renderArchiveSignerSelection():archiveReportSigner&&<label className="text-xs">Nome para assinatura<input maxLength={120} value={archiveSignatureName??archiveReportSigner.name} onChange={e=>setArchiveSignatureName(e.target.value)} className="ml-2 rounded border p-2"/></label>}
            <button type="button" disabled={archiveReportBusy||filteredTasks.length===0}
              onClick={()=>generateArchiveReport('filtered')}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              title="Gerar PDF com todos os processos visíveis após os filtros">
              <FileDown className="h-4 w-4"/> Gerar relatório do Arquivo (PDF)
            </button>
            <button type="button" disabled={archiveReportBusy||visibleSelection.length===0}
              onClick={()=>generateArchiveReport('selected')}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-400 bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-400 disabled:cursor-not-allowed disabled:opacity-50"
              title="Gerar PDF somente com os processos selecionados">
              <FileDown className="h-4 w-4"/> Relatório dos selecionados ({visibleSelection.length})
            </button>
          </section>}
</>}
          {!archiveCompact&&<>{archiveOnlyRemittance&&pendingReportControls}{viewModeControls}</>}
        </div>
      </div>

      {canImportSpreadsheet&&importError&&<p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">{importError}</p>}
      {canImportSpreadsheet&&importSource&&spreadsheetImportActor&&onImportAllProcesses&&<AllProcessesImportPreview key={importSource} source={importSource} tasks={tasks} stages={stages} actor={spreadsheetImportActor} onImport={onImportAllProcesses} onCancel={()=>setImportSource(null)}/>}
      {enableProcessSpreadsheet&&(!processHub||settingsOpen||spreadsheetStatus)&&<div className="text-xs text-slate-500" aria-live="polite">Excel (.xlsx) · Todos os processos, inclusive arquivados, sem aplicar filtros · Datas e horas de Brasília (Tocantins). {!processSpreadsheetReady&&"Aguardando confirmação da base compartilhada."}{spreadsheetStatus&&<p role="status" className="mt-1 font-semibold text-slate-700">{spreadsheetStatus}</p>}</div>}
      {(processHub||enableDuplicateReview||enableProcessSpreadsheet)&&(settingsOpen||processHub)&&<section hidden={!settingsOpen} className="rounded-xl border border-indigo-300 bg-white p-4 text-slate-950 ft-hub-settings" aria-label={processHub?`Configurações da lista: ${title}`:"Configurações da aba Todos os Processos"}>
        {settingsOpen&&<div><h2 className="text-sm font-bold">Configurações dos processos</h2>
          <p className="text-xs text-slate-700">Organização da lista e padronização dos nomes sem alterar o número dos processos.</p></div>}
        <div id="process-list-settings-panel" className="mt-4 space-y-4 border-t border-slate-200 pt-4">
          {processHub&&<><details className="ft-hub-settings-group"><summary>Operações em lote ({visibleSelection.length} selecionados)</summary>      {onBulkStageAdvance&&<section className="rounded-xl border border-blue-200 bg-white p-4 space-y-3" aria-label="Avançar etapas de processos selecionados">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold text-blue-950">Avançar etapa em lote</h2><span className="text-xs font-semibold text-slate-600">{visibleSelection.length} processo(s) selecionado(s)</span></div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-44 flex-1 text-xs font-semibold text-slate-700">Etapa de destino<select value={bulkStageId} onChange={e=>setBulkStageId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Selecione a etapa</option>{[...stages].sort((a,b)=>a.order-b.order).map(st=><option value={st.id} key={st.id}>{st.name}</option>)}</select></label>
          <label className="min-w-44 flex-[2] text-xs font-semibold text-slate-700">Motivo obrigatório<input maxLength={500} value={bulkReason} onChange={e=>setBulkReason(e.target.value)} placeholder="Motivo da movimentação" className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"/></label>
          <button type="button" disabled={bulkBusy||visibleSelection.length===0||!bulkStageId||!bulkReason.trim()} onClick={async()=>{if(!onBulkStageAdvance)return;if(!window.confirm('Alterar a etapa de '+visibleSelection.length+' processo(s) para '+stages.find(st=>st.id===bulkStageId)?.name+'? Administradores podem avançar para Finalizados com pendências mediante o motivo informado; elas permanecerão abertas. O Arquivo continua bloqueado.'))return;setBulkBusy(true);setBulkResult('');try{const result=await onBulkStageAdvance(visibleSelection.map(t=>t.id),bulkStageId,bulkReason.trim());const success=result.filter(x=>x.ok);const failed=result.filter(x=>!x.ok);setSelectedIds(old=>old.filter(id=>!success.some(x=>x.id===id)));setBulkResult(success.filter(x=>x.message!=='Já estava nesta etapa').length+' processo(s) alterado(s). '+success.filter(x=>x.message==='Já estava nesta etapa').length+' já na etapa. '+failed.length+' falha(s).'+(failed.length?' '+failed.map(x=>x.number+': '+x.message).join(' | '):''));}catch(error){setBulkResult(error instanceof Error?error.message:String(error));}finally{setBulkBusy(false);}}} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{bulkBusy?'Atualizando...':'Avançar selecionados'}</button>
        </div>
        {bulkResult&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-xs text-blue-900">{bulkResult}</p>}
        <p className="text-xs text-slate-500">Selecione os processos na tabela ou no quadro. O histórico e o timer de cada processo são atualizados individualmente. Processos concluídos são bloqueados.</p>
      </section>}
      {onForwardProcesses&&<><BatchRemittancePanel archiveOnly={archiveOnlyRemittance} tasks={visibleSelection} onForward={onForwardProcesses} onClear={ids=>setSelectedIds(old=>ids?old.filter(id=>!ids.includes(id)):[])}/><label className="block text-xs">Demandas encaminhadas<SearchableSelect aria-label="Filtrar demandas por destino" value={remittanceFilter} onChange={e=>setRemittanceFilter(e.target.value)} className="ml-2 rounded border p-2"><option value="">Todos os processos</option><option>Arquivo Geral</option><option>Depto Financeiro</option></SearchableSelect></label></>}
</details><details hidden={!enableDuplicateReview} data-hub-audit className="ft-hub-settings-group"><summary>Auditoria cadastral e duplicidades</summary>      {enableDuplicateReview&&<CompanyWorkAuditPanel tasks={tasks} onOpenTask={onOpenTask} onCorrect={onCorrectCompanyWork}/>}
      {enableDuplicateReview&&<section aria-label="Revisão de possíveis processos duplicados" className="space-y-3 rounded-xl border border-amber-300 bg-white p-4 text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-base font-bold text-slate-950">Revisão de possíveis duplicidades</h2>
           <p className="text-xs text-slate-700">Conferir todos os processos, independentemente dos filtros. Exclusão individual disponível com confirmação e preservação do histórico.</p></div>
          <button type="button" onClick={()=>setDuplicateReviewOpen(value=>!value)}
           className="rounded-lg border border-amber-500 bg-amber-100 px-4 py-2 text-sm font-bold text-amber-950">
           {duplicateReviewOpen?'Ocultar revisão':'Revisar duplicidades'}
          </button>
        </div>
        {duplicateReviewOpen&&<div className="space-y-2">
          <p role="status" className="text-sm font-semibold text-slate-800">
           {duplicateReview.length?duplicateReview.length+' par(es) para conferência.':'Nenhuma coincidência identificada pelos critérios disponíveis.'}
          </p>
          {duplicateReview.length>0&&<p className="text-xs text-amber-900">O índice de semelhança cadastral não é probabilidade estatística. A indicação de qual processo preservar é independente: prioriza movimentações reais de etapas, SLA, comentários, documentos, pendências e aprovações, sem contar a criação automática como progresso. Nenhum processo é excluído, substituído ou mesclado automaticamente.</p>}
          <div className="max-h-96 space-y-2 overflow-auto">
           {duplicateReview.map((pair,index)=><article key={pair.first.id+'::'+pair.second.id+'::'+index}
             className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
             <div className="flex flex-wrap items-center justify-between gap-2">
               <p className="font-extrabold text-amber-950">Semelhança: {pair.score}/100 · {pair.confidence} · {pair.matchedFields} dado(s) coincidentes</p>
               <span className={`rounded-md border px-2 py-1 text-xs font-bold ${pair.requiresBlock?'border-rose-300 bg-rose-100 text-rose-900':'border-amber-400 bg-amber-50 text-amber-950'}`}>
                 {pair.requiresBlock?'Identidade forte — revisar duplicidade':'Possível duplicidade — conferir'}
               </span>
             </div>
             <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200" role="meter"
               aria-label="Índice de semelhança" aria-valuenow={pair.score} aria-valuemin={0} aria-valuemax={100}>
               <div className="h-full rounded-full bg-amber-600" style={{width:`${pair.score}%`}}/>
             </div>
             <p className="mt-2 text-xs font-semibold text-amber-950">Coincidências: {pair.reasons.join(' · ')}</p>
             {pair.differences.length>0&&<p className="mt-1 text-xs font-semibold text-rose-900">Divergências a conferir: {pair.differences.join(' · ')}</p>}
             <section className={`mt-3 rounded-lg border p-3 ${pair.preservation.status==='priorizar'?'border-emerald-400 bg-emerald-50':'border-amber-300 bg-white'}`}
               aria-label="Prioridade de preservação dos processos">
               <p className={`text-xs font-extrabold ${pair.preservation.status==='priorizar'?'text-emerald-950':'text-amber-950'}`}>
                {pair.preservation.status==='priorizar'?'Priorizar preservação do processo com mais movimentações':'Preservação exige análise manual'}
               </p>
               <p className="mt-1 text-xs text-slate-900">{pair.preservation.rationale}</p>
               <p className="mt-1 text-[11px] font-semibold text-slate-800">A recomendação não remove, arquiva, substitui nem transfere histórico entre processos.</p>
             </section>
             {[pair.first,pair.second].map((task,position)=>{
               const movement=position===0?pair.preservation.first:pair.preservation.second;
               const preferred=pair.preservation.recommendedId===task.id;
               return <div key={task.id} className={`mt-2 space-y-1 rounded-md border p-2 ${preferred?'border-emerald-400 bg-emerald-50':'border-amber-100 bg-white'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                 <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-950">{task.processNumber} — {task.clientName||'Titular não informado'} — {task.enterprise||task.loteamento||'Obra não informada'} — QD {task.quadra||'—'} / LT {task.lote||'—'}</p>
                  {preferred&&<p className="mt-1 text-xs font-extrabold text-emerald-900">Prioridade de preservação — histórico operacional mais consistente</p>}
                 </div>
                 <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={()=>onOpenTask(task)} className="rounded border border-blue-300 bg-white px-3 py-1 text-xs font-bold text-blue-900">Abrir processo</button>
                  {preferred?<span className="rounded border border-emerald-300 bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-900">Preservar</span>:
                   onDeleteDuplicateTask&&<button type="button"
                    aria-label={'Excluir duplicado '+task.processNumber}
                    onClick={()=>{
                     const retained=position===0?pair.second:pair.first;
                     setDuplicateDeletion({retainedId:retained.id,retainedNumber:retained.processNumber});
                     setDeleteTyped('');setDeleteError('');setTaskToDelete(task);
                    }}
                    className="rounded border border-rose-400 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-800 hover:bg-rose-100">
                    Excluir duplicado
                   </button>}
                 </div>
                </div>
                <p className="text-xs font-semibold text-slate-800">Histórico de movimentações: {movement.score} pontos operacionais · {movement.categories} tipo(s) de evidência</p>
                <p className="text-xs text-slate-800">{movement.reasons.length?movement.reasons.join(' · '):'Somente registros iniciais ou nenhuma movimentação comprovada'}</p>
               </div>;
             })}
           </article>)}
          </div>
        </div>}
      </section>}
</details><details className="ft-hub-settings-group"><summary>Configuração das colunas</summary>      {viewMode==='table'&&<div className="flex flex-wrap items-center justify-between gap-2">
       <p className="text-xs text-slate-500">Arraste a divisória do cabeçalho para ajustar a largura. Role horizontalmente para ver todas as colunas.</p>
       <button type="button" aria-expanded={showWidths} onClick={()=>setShowWidths(v=>!v)} className="rounded-lg border border-slate-500 bg-slate-800 px-3 py-2 text-xs font-semibold text-white">Largura das colunas</button>
       {showWidths&&<div className="grid w-full grid-cols-2 gap-3 rounded-xl border border-slate-600 bg-slate-800 p-3 sm:grid-cols-3 lg:grid-cols-4">
         {TABLE_COLS.map(c=><label key={c.id} className="flex flex-col gap-1 text-xs text-white"><span className="truncate">{c.label}</span><input type="number" aria-label={`Largura em pixels: ${c.label}`} min={100} max={900} step={10} value={widths[c.id]} onChange={e=>resize(c.id,Number(e.target.value)||100)} className="w-full rounded border border-slate-500 bg-slate-900 px-2 py-1.5 text-white" /></label>)}
         <button type="button" onClick={()=>setWidths(defaultTableWidths())} className="rounded border border-slate-400 bg-slate-700 px-3 py-2 text-xs font-semibold text-white">Restaurar larguras</button>
       </div>}
      </div>}
</details></>}
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 text-xs font-bold">Ordenação da lista
              <SearchableSelect aria-label="Ordenação das configurações de processos" value={processOrder}
                onChange={e=>setProcessOrder(e.target.value as ProcessOrder)}
                className="block min-w-52 rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-950">
                {PROCESS_ORDER_OPTIONS.map(([value,label])=><option key={value} value={value}>{label}</option>)}
              </SearchableSelect>
            </label>
            <button type="button" onClick={()=>{setWidths(defaultTableWidths());setShowWidths(false);}}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900">Restaurar larguras das colunas</button>
            {enableDuplicateReview&&<button type="button" onClick={()=>{setDuplicateReviewOpen(true);if(processHub){const panel=document.querySelector<HTMLDetailsElement>('[data-hub-audit]');if(panel)panel.open=true;}}}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">Revisar duplicidades</button>}
          </div>
          {enableProcessSpreadsheet&&dailySpreadsheetExportPanel}
          {enableProcessSpreadsheet&&<details className="rounded-lg border border-slate-300 p-3">
            <summary className="cursor-pointer text-sm font-bold">Ordem dos cabeçalhos da exportação</summary>
            <div className="mt-3 space-y-2">
              <p className="text-xs">A ordem do CSV é salva neste navegador.</p>
              {onPopulateExportKeys&&<div className="space-y-2 rounded border p-2">
                <p className="text-xs">Completar CHAVE = Obra + Venda nos processos existentes que ainda não possuem chave. Registros sem obra ou venda não são modificados.</p>
                <button type="button" disabled={keyFillBusy||!processSpreadsheetReady} onClick={async()=>{if(!window.confirm('Gerar as chaves ausentes de toda a base confirmada, sem alterar chaves existentes?'))return;setKeyFillBusy(true);setKeyFillStatus('');try{const count=await onPopulateExportKeys();setKeyFillStatus(count+' chave(s) gerada(s) e confirmada(s).');}catch(error){setKeyFillStatus(error instanceof Error?error.message:String(error));}finally{setKeyFillBusy(false);}}} className="rounded border px-3 py-1.5 text-xs font-bold disabled:opacity-50">Gerar chaves ausentes em lote</button>
                {keyFillStatus&&<p role="status" className="text-xs">{keyFillStatus}</p>}
              </div>}
              <button type="button" onClick={()=>updateExportHeaderOrder(normalizeAdminExportHeaders())}
                className="rounded border px-3 py-1.5 text-xs font-bold">Restaurar ordem padrão</button>
              <ol className="max-h-72 space-y-1 overflow-y-auto">
                {exportHeaderOrder.map((header,index)=><li key={header} className="flex items-center justify-between gap-3 rounded border p-2 text-xs">
                  <span>{header}</span>
                  <span className="flex shrink-0 gap-2">
                    <button type="button" aria-label={`Subir ${header}`} disabled={index===0} onClick={()=>moveExportHeader(index,-1)}
                      className="rounded border px-2 py-1 disabled:opacity-40">↑</button>
                    <button type="button" aria-label={`Descer ${header}`} disabled={index===exportHeaderOrder.length-1} onClick={()=>moveExportHeader(index,1)}
                      className="rounded border px-2 py-1 disabled:opacity-40">↓</button>
                  </span>
                </li>)}
              </ol>
            </div>
          </details>}
          {onRestoreNamesAll&&<section aria-label="Restauração de nomes das tarefas" className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
            <h3 className="text-sm font-bold text-indigo-950">Corrigir nomes de tarefas em lote</h3>
            <p className="text-xs text-indigo-950">A prévia usa o loteamento cadastrado para substituir a empresa no nome da tarefa. O número do processo é preservado.</p>
            <button type="button" onClick={()=>setNamePreviewOpen(value=>!value)} disabled={identityBusy}
              className="rounded-lg border border-indigo-400 bg-white px-3 py-2 text-xs font-bold text-indigo-950">
              {namePreviewOpen?'Ocultar prévia':'Conferir nomes antes de restaurar'}
            </button>
            {namePreviewOpen&&<div className="space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-indigo-950">
                <input type="checkbox" checked={restoreOnlyCompanyNames} disabled={identityBusy} onChange={event=>setRestoreOnlyCompanyNames(event.target.checked)}/>
                Somente nomes com empresa ou código da obra e loteamento cadastrado
              </label>
              <p role="status" className="text-xs font-semibold text-indigo-950">
                {restorePreview.length} de {tasks.length} processo(s) na prévia. A conferência considera todos, mesmo fora dos filtros.
              </p>
              {restorePreview.length>0&&<div className="max-h-48 space-y-2 overflow-y-auto">
                {restorePreview.slice(0,12).map(({task,name})=><div key={task.id} className="rounded border border-indigo-200 bg-white p-2 text-xs text-slate-950">
                  <strong>{task.processNumber}</strong>
                  <p>Atual: {task.taskName||'Sem nome'}</p>
                  <p className="font-semibold">Novo: {name}</p>
                </div>)}
                {restorePreview.length>12&&<p className="text-xs font-semibold text-indigo-950">Mais {restorePreview.length-12} processo(s) serão considerados.</p>}
              </div>}
              <button type="button" disabled={identityBusy||!restorePreview.length}
                onClick={async()=>{
                  if(!onRestoreNamesAll||!restorePreview.length)return;
                  if(!window.confirm('Restaurar o padrão de nome em '+restorePreview.length+' processo(s)'+(restoreOnlyCompanyNames?'?':', incluindo nomes manuais?')+' A alteração do nome será registrada em auditoria.'))return;
                  setIdentityBusy(true);setIdentityMessage('');
                  try{
                    const count=await onRestoreNamesAll(restorePreview.map(({task,name})=>({id:task.id,name:task.taskName,processNumber:task.processNumber,proposedName:name})));
                    setIdentityMessage(count+' nome(s) restaurado(s), confirmados pelo Firestore.');
                    setNamePreviewOpen(false);
                  }catch(error){setIdentityMessage(error instanceof Error?error.message:String(error));}
                  finally{setIdentityBusy(false);}
                }}
                className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
                {identityBusy?'Restaurando nomes…':'Confirmar restauração dos nomes'}
              </button>
            </div>}
            {identityMessage&&<p role="status" className="rounded border border-indigo-300 bg-white p-2 text-xs font-semibold text-indigo-950">{identityMessage}</p>}
          </section>}
        </div>
      </section>}
      {onCopyToFinance&&<section aria-label="Copiar processos para o Financeiro" className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
        <button type="button" disabled={archiveReverseBusy||!visibleSelection.length||visibleSelection.length>50} className="rounded-lg border border-emerald-500 px-3 py-2 text-xs font-bold disabled:opacity-50" onClick={async()=>{
          if(!window.confirm('Adicionar uma cópia de '+visibleSelection.length+' processo(s) à fila de Pendentes de envio do Financeiro? O cadastro original será preservado.'))return;
          setArchiveReverseBusy(true);setArchiveReportStatus('');
          try{await onCopyToFinance(visibleSelection.map(financeDispatchExpectation));setSelectedIds([]);setArchiveReportStatus('Cópias vinculadas ao Financeiro.');}
          catch(error){setArchiveReportStatus(error instanceof Error?error.message:String(error));}
          finally{setArchiveReverseBusy(false);}
        }}>{archiveReverseBusy?'Processando…':'Criar cópia para o Financeiro ('+visibleSelection.length+')'}</button>
        <p className="text-xs">Exige pagamento positivo com número e data válidos. Não duplica o cadastro nem confirma entrega.</p>
      </section>}
      {onReverseArchiveDispatch&&<section aria-label="Retornar processos ao envio pendente" className="flex flex-wrap items-center gap-2 rounded-lg border p-3">
        <button type="button" disabled={archiveReverseBusy||!visibleSelection.length||visibleSelection.length>50} className="rounded-lg border border-amber-500 px-3 py-2 text-xs font-bold disabled:opacity-50" onClick={async()=>{
          if(!window.confirm('Retornar '+visibleSelection.length+' processo(s) para Pendentes de envio? O registro de entrega ao Arquivo e o comentário automático serão removidos. Esta ação não desfaz pagamentos.'))return;
          setArchiveReverseBusy(true);setArchiveReportStatus('');
          try{await onReverseArchiveDispatch(visibleSelection.map(archiveDispatchExpectation));setSelectedIds([]);}
          catch(error){setArchiveReportStatus(error instanceof Error?error.message:String(error));}
          finally{setArchiveReverseBusy(false);}
        }}>{archiveReverseBusy?'Retornando…':'Retornar para Pendentes de envio ('+visibleSelection.length+')'}</button>
        <p className="text-xs text-slate-500">Selecione até 50 processos. O envio ao Arquivo será cancelado, sem alterar os pagamentos.</p>
      </section>}
      {enableArchiveReport&&<p className="text-xs text-slate-600">O relatório respeita os filtros desta tela. Marque processos na tabela ou no Kanban para gerar um PDF somente com os selecionados. Os dados exibidos no relatório são obtidos dos registros atuais; o relatório não altera o status dos processos.</p>}
      {(enableArchiveReport||archiveOnlyRemittance)&&archiveReportStatus&&<p role="status" className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs font-semibold text-indigo-900">{archiveReportStatus}</p>}
      {!archiveCompact&&<details className="group relative min-w-0 open:z-30">
        <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-400/40 px-3 py-2 text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 [&::-webkit-details-marker]:hidden">
          <Filter className="h-4 w-4" aria-hidden="true"/> Filtros e ordenação
          {hasActiveFilters&&<span className="rounded-full bg-indigo-700 px-2 py-0.5 text-[10px] text-white">Ativos</span>}
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
        </summary>
        <div className="absolute left-0 top-full mt-1 w-full max-w-4xl max-h-[65vh] overflow-y-auto rounded-xl shadow-xl">
          {filterPanel}
        </div>
      </details>}

      {!processHub&&<>      {viewMode==='table'&&<div className="flex flex-wrap items-center justify-between gap-2">
       <p className="text-xs text-slate-500">Arraste a divisória do cabeçalho para ajustar a largura. Role horizontalmente para ver todas as colunas.</p>
       <button type="button" aria-expanded={showWidths} onClick={()=>setShowWidths(v=>!v)} className="rounded-lg border border-slate-500 bg-slate-800 px-3 py-2 text-xs font-semibold text-white">Largura das colunas</button>
       {showWidths&&<div className="grid w-full grid-cols-2 gap-3 rounded-xl border border-slate-600 bg-slate-800 p-3 sm:grid-cols-3 lg:grid-cols-4">
         {TABLE_COLS.map(c=><label key={c.id} className="flex flex-col gap-1 text-xs text-white"><span className="truncate">{c.label}</span><input type="number" aria-label={`Largura em pixels: ${c.label}`} min={100} max={900} step={10} value={widths[c.id]} onChange={e=>resize(c.id,Number(e.target.value)||100)} className="w-full rounded border border-slate-500 bg-slate-900 px-2 py-1.5 text-white" /></label>)}
         <button type="button" onClick={()=>setWidths(defaultTableWidths())} className="rounded border border-slate-400 bg-slate-700 px-3 py-2 text-xs font-semibold text-white">Restaurar larguras</button>
       </div>}
      </div>}
</>}
      <div ref={hubWorkspaceRef} className={processHub?'ft-hub-workspace':'contents'} style={processHub&&hubHeight?{'--ft-hub-height':hubHeight+'px'} as React.CSSProperties:undefined}>
      {processHub&&<aside ref={hubSideRef} className={'ft-hub-side'+(hubSideOpen?'':' ft-hub-side-closed')}><button type="button" onClick={()=>setHubSideOpen(v=>!v)} aria-expanded={hubSideOpen} title="Recolher visualizações">{hubSideOpen?'Visualizações ‹':'›'}</button>{hubSideOpen&&<>{hubViews.map(([id,label])=><button key={id} type="button" aria-pressed={hubScope===id} onClick={()=>setHubScope(id)}><span>{label}</span><small>{counts.scopes.get(id)??0}</small></button>)}<hr/>{stages.map(stage=><button key={stage.id} type="button" aria-pressed={hubScope===stage.id} onClick={()=>setHubScope(stage.id)}><span>{stage.name}</span><small>{counts.byStage.get(stage.id)??0}</small></button>)}</>}</aside>}
      <div className={processHub?'ft-hub-results':'contents'}>
      {processHub&&(viewMode==='matrix'||viewMode==='timeline') ? (
        <div className={viewMode==='matrix'?'ft-hub-matrix':'ft-hub-timeline'}>
          {(viewMode==='matrix'?['Baixa','Normal','Alta','Urgente','Sem prioridade ativa']:['SLA']).map(group=><section key={group}><h3>{group}</h3>{filteredTasks.filter(t=>viewMode==='timeline'||(isOpenPriorityProcess(t,stages)?String(resolveProcessPriority(t,stages,now).level).toLowerCase()===group.toLowerCase():group==='Sem prioridade ativa')).map(task=>{const sla=calculateProcessSLA(task,stages,now);return <div key={task.id} className="ft-hub-result"><button type="button" onClick={()=>onOpenTask(task)}>{task.taskName||task.processNumber}</button>{getPriorityBadge(task)}{viewMode==='timeline'&&<span>{isTaskSlaExempt(task,stages)?'Sem SLA':formatShortTimer(sla.remainingMs).text}</span>}<button type="button" title="Prévia" onClick={()=>setHubPeek(task.id)}><Eye className="h-4 w-4"/></button>{canSelect&&<input type="checkbox" aria-label={'Selecionar processo '+task.processNumber} checked={selectedIds.includes(task.id)} onChange={()=>toggleSelected(task.id)}/>}</div>})}</section>)}
        </div>
      ) : viewMode === 'table' ? (
        <div className="ft-table-glass-frame bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto" role="region" aria-label="Tabela de processos com rolagem horizontal" tabIndex={0}>
            <table aria-rowcount={filteredTasks.length+1} className="ft-process-table text-left text-xs border-collapse" style={{width:totalTableWidth,tableLayout:'fixed'}}>
              <colgroup>{canSelect&&<col style={{width:48}}/>}{TABLE_COLS.map(c=><col key={c.id} style={{width:widths[c.id]}}/>)}</colgroup>
              <thead>
                <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  {canSelect&&<th className="p-3"><input aria-label="Selecionar todos os processos visíveis" type="checkbox" checked={filteredTasks.length>0&&visibleSelection.length===filteredTasks.length} onChange={e=>setSelectedIds(e.target.checked?filteredTasks.map(t=>t.id):[])}/></th>}
                  {TABLE_COLS.map(renderHead)}
                </tr>
              </thead>
              <tbody ref={tableBody} className="divide-y divide-slate-100">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={canSelect?13:12} className="py-12 px-4 text-center">
                      {operationalTasks.length === 0 ? (
                        <div className="max-w-md mx-auto space-y-3">
                          <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                            <FileSpreadsheet className="w-6 h-6" />
                          </div>
                          <h4 className="text-sm font-bold text-slate-800">
                            Sua base está limpa (0 processos)
                          </h4>
                          <p className="text-xs text-slate-500">
                            Cadastre seu primeiro processo do zero ou vincule uma planilha do Google Sheets para sincronizar seus dados.
                          </p>
                          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                            {onOpenNewTask && (
                              <button
                                type="button"
                                onClick={onOpenNewTask}
                                className="px-3.5 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs transition cursor-pointer"
                              >
                                + Nova Tarefa
                              </button>
                            )}
                            {onOpenGoogleSheets && (
                              <button
                                type="button"
                                onClick={onOpenGoogleSheets}
                                className="px-3.5 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs transition cursor-pointer"
                              >
                                Importar CSV / backup
                              </button>
                            )}
                            {onRestoreMockTasks && (
                              <button
                                type="button"
                                onClick={onRestoreMockTasks}
                                className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition cursor-pointer"
                              >
                                Restaurar Demonstração
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500 text-xs">
                          Nenhum processo encontrado com os filtros aplicados.
                        </span>
                      )}
                    </td>
                  </tr>
                ) : (
                  <ProcessTableRows tasks={filteredTasks} columns={TABLE_COLS.length+(canSelect?1:0)} enabled={processHub} body={tableBody}>{(task,index) => {
                    const currentStage = stages.find((s) => s.id === task.currentStageId);
                    const isCompleted = isTaskSlaExempt(task, stages);
                    const sla = calculateProcessSLA(task, stages, now);
                    const postApprovalStage = isStageAfterApproval(task.currentStageId, stages);
                    const shortTimer = formatShortTimer(sla.remainingMs);

                    return (
                      <tr
                        key={task.id} data-process-row={task.id} aria-rowindex={index+2}
                        onClick={()=>{if(processHub)setHubPeek(task.id);}}
                        aria-selected={processHub?hubPeek===task.id:undefined}
                        className={`hover:bg-slate-50/90 transition group ${
                          sla.isOverdue && !isCompleted ? 'bg-rose-50/20' : ''
                        }`}
                      >
                        {canSelect&&<td className="p-3"><input aria-label={`Selecionar processo ${task.processNumber}`} type="checkbox" checked={selectedIds.includes(task.id)} onChange={()=>toggleSelected(task.id)}/></td>}<td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {if(processHub)setHubPeek(task.id);onOpenTask(task);}}
                              className="font-mono font-black text-indigo-600 hover:text-indigo-900 hover:underline cursor-pointer block"
                            >
                              {task.processNumber}
                            </button>{activeProcessRemittance(task)&&<span className="block text-[10px] text-purple-800">Enviado: {activeProcessRemittance(task)?.destination}</span>}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                exportProcessFullPDF(task, stages);
                              }}
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                              title="Exportar Relatório PDF deste Processo"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1 mt-0.5">
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                                task.category === 'Acordo Jurídico'
                                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                                  : task.category === 'Distrato Unilateral'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {task.category || 'Distrato'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3 px-3.5 max-w-[200px]">
                          <div className="flex items-center gap-2">
                            <ProcessCategoryEmblem category={task.category} size="list"/>
                            {processHub?<button type="button" className="font-bold text-left text-slate-900 whitespace-normal break-words" title="Selecionar para resumo financeiro" onClick={()=>setHubPeek(task.id)}>{taskNameWithSale(task)}</button>:<div className="font-bold text-slate-900 whitespace-normal break-words" title={taskNameWithSale(task)}>{taskNameWithSale(task)}</div>}
                          </div>
                          {/* Verificação e Alerta de Vistoria */}
                          {task.adminCancellationData && inspectionDeadlineApplies(task,stages) && (() => {
                            const v = validateInspectionPhotoDate(
                              task.adminCancellationData.inspectionPhotoDate,
                              now
                            );
                            if (v.isExpired) {
                              return (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-red-700 bg-red-100 border border-red-300 px-1.5 py-0.2 rounded mt-0.5 shadow-2xs">
                                  <AlertOctagon className="w-3 h-3 text-red-600" />
                                  Vistoria Vencida ({v.daysSincePhoto}d)
                                </span>
                              );
                            }
                            return (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded mt-0.5">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Vistoria OK ({v.daysRemaining}d)
                              </span>
                            );
                          })()}
                        </td>

                        <td className="py-3 px-3.5 max-w-[170px]">
                          <div className="font-medium text-slate-800 truncate" title={task.clientName}>
                            {task.clientName}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {task.clientDoc} • <strong className="text-slate-600">{task.clientId || 'CLI'}</strong>
                          </div>
                        </td>

                        <td className="py-3 px-3.5 max-w-[180px]">
                          <div className="font-semibold text-slate-700 truncate" title={task.enterprise}>
                            {task.enterprise}
                          </div>
                          <div className="text-[10px] text-indigo-700 font-medium truncate" title={task.loteamento}>
                            {task.loteamento || task.enterprise} ({task.quadra} • {task.lote})
                          </div>
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                              currentStage?.badgeBg || 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {currentStage?.name || 'Etapa Indefinida'}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="font-medium text-slate-900">{task.currentAssignee}</div>
                          <div className="text-[10px] text-slate-400">{task.department}</div>
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                          {formatShortDateTime(task.currentStageStartedAt)}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap font-mono text-[11px] text-slate-600">
                          {postApprovalStage?'Sem SLA':formatShortDateTime(processSlaDeadline(task,stages))}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap text-center">
                          {postApprovalStage ? (
                            <span className="font-mono text-[11px] text-sky-200 font-medium" title="Tempo nesta etapa sem SLA">{formatDuration(Math.max(0,now.getTime()-new Date(task.currentStageStartedAt).getTime()))}</span>
                          ) : isCompleted ? (
                            <span className="font-mono text-[11px] text-slate-400 font-medium">SLA encerrado</span>
                          ) : (
                            <span
                              className={`font-mono text-xs font-black px-2 py-0.5 rounded ${
                                sla.isOverdue
                                  ? 'bg-rose-100 text-rose-700 border border-rose-300 animate-pulse'
                                  : sla.remainingMs < 4 * 3600 * 1000
                                  ? 'bg-orange-100 text-orange-800 border border-orange-300'
                                  : sla.remainingMs < 12 * 3600 * 1000
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'text-indigo-700'
                              }`}
                            >
                              {shortTimer.text}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap text-center">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] border ${sla.badgeClass}`}>
                            {sla.statusLabel}
                          </span>
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap text-center">
                          {getPriorityBadge(task)}
                        </td>

                        <td className="py-3 px-3.5 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-1">
                            {onOpenEdit && (
                              <button
                                onClick={() => onOpenEdit(task)}
                                className="p-1.5 text-amber-600 hover:text-amber-900 hover:bg-amber-50 rounded-md transition cursor-pointer"
                                title="Editar Informações do Processo"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                exportProcessFullPDF(task, stages);
                              }}
                              className="p-1.5 text-rose-600 hover:text-rose-900 hover:bg-rose-50 rounded-md transition cursor-pointer"
                              title="Exportar Relatório PDF deste Processo"
                            >
                              <FileDown className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onOpenTask(task)}
                              className="p-1.5 text-indigo-600 hover:text-indigo-900 hover:bg-indigo-50 rounded-md transition cursor-pointer"
                              title="Ver Detalhes do Processo"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onOpenStageChange(task)}
                              className="p-1.5 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded-md transition cursor-pointer"
                              title="Avançar / Mudar Etapa"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => onOpenTransfer(task)}
                              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md transition cursor-pointer"
                              title="Transferir Responsável"
                            >
                              <ArrowRightLeft className="w-4 h-4" />
                            </button>
                            {onDeleteTask && (
                              <button
                                onClick={() => {setDuplicateDeletion(null);setDeleteTyped('');setDeleteError('');setTaskToDelete(task);}}
                                className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition cursor-pointer"
                                title="Excluir Processo"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }}</ProcessTableRows>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto pb-4">
          <div className="flex gap-4 min-w-[1200px]">
            {stages.map((stage) => {
              const stageTasks = filteredTasks.filter((t) => t.currentStageId === stage.id);
              return (
                <div
                  key={stage.id}
                  className="w-80 shrink-0 bg-slate-100/80 rounded-xl p-3 border border-slate-200 flex flex-col max-h-[750px]"
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200">
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: stage.color }}
                      />
                      <span className="text-xs font-bold text-slate-800 truncate" title={stage.name}>
                        {stage.name}
                      </span>
                    </div>
                    <span className="text-xs font-bold font-mono px-2 py-0.5 rounded-full bg-white text-slate-700 shadow-2xs">
                      {stageTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                    {stageTasks.length === 0 ? (
                      <div className="py-8 text-center text-xs text-slate-400 italic">
                        Nenhuma tarefa nesta etapa
                      </div>
                    ) : (
                      stageTasks.map((t) => {
                        const isCompleted = isTaskSlaExempt(t, stages);
                        const sla = calculateProcessSLA(t, stages, now);
                        const postApprovalStage = isStageAfterApproval(t.currentStageId, stages);
                        return (
                          <div
                            key={t.id}
                            onClick={() => onOpenTask(t)}
                            className="bg-white p-3 rounded-lg border border-slate-200 shadow-2xs hover:shadow-md hover:border-indigo-400 transition cursor-pointer space-y-2"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-xs font-black text-indigo-600">
                                  {canSelect&&<input aria-label={`Selecionar processo ${t.processNumber}`} type="checkbox" checked={selectedIds.includes(t.id)} onClick={e=>e.stopPropagation()} onChange={()=>toggleSelected(t.id)} className="mr-2"/>}{t.processNumber}
                                </span>
                                <span
                                  className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${
                                    t.category === 'Acordo Jurídico'
                                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                                      : t.category === 'Distrato Unilateral'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  }`}
                                >
                                  {t.category || 'Distrato'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                {getPriorityBadge(t)}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    exportProcessFullPDF(t, stages);
                                  }}
                                  className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition cursor-pointer"
                                  title="Exportar Relatório PDF deste Processo"
                                >
                                  <FileDown className="w-3.5 h-3.5" />
                                </button>
                                {onOpenEdit && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenEdit(t);
                                    }}
                                    className="p-1 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded transition cursor-pointer"
                                    title="Editar Informações"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div>
                              <h4 className="text-xs font-bold text-slate-900 whitespace-normal break-words">{taskNameWithSale(t)}</h4>
                              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                                {t.clientName} ({t.clientId || 'CLI'}) • {t.enterprise} ({t.quadra}/{t.lote})
                              </p>
                              {t.adminCancellationData && inspectionDeadlineApplies(t,stages) && (() => {
                                const v = validateInspectionPhotoDate(t.adminCancellationData.inspectionPhotoDate, now);
                                if (v.isExpired) {
                                  return (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-red-700 bg-red-100 border border-red-300 px-1.5 py-0.2 rounded mt-1">
                                      <AlertOctagon className="w-3 h-3 text-red-600" />
                                      Vistoria Vencida ({v.daysSincePhoto}d)
                                    </span>
                                  );
                                }
                                return null;
                              })()}
                            </div>

                            <div className="pt-1 flex items-center justify-between border-t border-slate-100 text-[11px]">
                              <span className="text-slate-500 font-medium truncate max-w-[120px]">
                                {t.currentAssignee}
                              </span>
                              <span
                                className={`font-mono text-[10px] font-bold px-1.5 py-0.5 rounded border ${sla.badgeClass}`}
                              >
                                {postApprovalStage ? `Tempo: ${formatDuration(Math.max(0,now.getTime()-new Date(t.currentStageStartedAt).getTime()))}` : sla.isOverdue ? `Atraso ${sla.formattedDelay}` : sla.formattedRemaining.split(' ')[0]}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      </div>
      {processHub&&(()=>{const task=filteredTasks.find(t=>t.id===hubPeek);const money=(value:number|undefined)=>typeof value==='number'&&Number.isFinite(value)?formatBRL(value):'Não informado';const d=task?.distratoData;const a=task?.adminCancellationData;const agreement=task?.agreementData;let refund:number|undefined;let iptu:number|undefined;let costs:number|undefined;let warning='';if(task){try{if(a){const fiscal=administrativeChargeSummary(a);iptu=fiscal.unverifiedLegacyIptu?undefined:fiscal.iptuAmount;costs=fiscal.costsAmount;if(fiscal.unverifiedLegacyIptu)warning='IPTU legado ainda não conferido.';}else{iptu=agreement?.iptuWithheldAmount??d?.outstandingIptuAmount;costs=d?.outstandingSaleCostsAmount;}if(a||agreement||d)refund=getAdministrativeRefund(task).finalAmount;}catch{warning='Dados financeiros precisam de conferência.';}}return <aside className="ft-hub-peek" aria-label="Resumo do processo">{task?<><div className="ft-hub-peek-heading"><strong>Resumo do processo</strong><button type="button" onClick={()=>setHubPeek(null)} aria-label="Fechar resumo">×</button></div><strong>{task.taskName}</strong><p>{task.processNumber} · {task.category}</p><p>{stages.find(s=>s.id===task.currentStageId)?.name}</p><p>{task.currentAssignee} · {task.department}</p>{getPriorityBadge(task)}<dl className="ft-hub-financial-summary"><dt>Valor total pago</dt><dd>{money(d?.totalPaidAmount)}</dd><dt>Valor do distrato / acordo</dt><dd>{money(agreement?.agreementAmount??d?.totalToReceive)}</dd><dt>Retenção calculada</dt><dd>{money(d?.calculatedRetentionAmount)}</dd><dt>IPTU</dt><dd>{money(iptu)}</dd><dt>Custas (cartório e demais)</dt><dd>{money(costs)}</dd><dt className="ft-hub-refund-label">Valor a receber / provisionado</dt><dd className="ft-hub-refund-value">{money(refund)}</dd></dl>{warning&&<p role="status">{warning}</p>}<p className="text-xs opacity-75">Valores do processo; consulte a situação dos pagamentos na ficha completa.</p><button type="button" onClick={()=>onOpenTask(task)}>Abrir processo completo</button></>:<p>Selecione uma linha para consultar o resumo financeiro. Clique no ID para abrir o processo.</p>}</aside>;})()}
      </div>
      {taskToDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3">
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
              <strong className="font-mono text-indigo-700 font-bold">{taskToDelete.processNumber}</strong>{' '}
              ("{taskToDelete.taskName}")? Esta ação não pode ser desfeita.
            </p>
            {duplicateDeletion&&<>
              <p className="text-xs font-semibold text-emerald-800">
                Processo que será preservado: {duplicateDeletion.retainedNumber}.
              </p>
              <p className="text-xs text-rose-700">
                A exclusão depende da Auditoria Geral ativada para arquivar o histórico original no Firestore.
              </p>
              <label className="block text-xs font-semibold text-slate-900" htmlFor="confirm-duplicate-deletion">
                Para confirmar, digite exatamente {taskToDelete.processNumber}:
              </label>
              <input id="confirm-duplicate-deletion" type="text" value={deleteTyped}
                onChange={event=>setDeleteTyped(event.target.value)}
                autoComplete="off" className="w-full rounded-lg border border-slate-400 px-3 py-2 text-xs text-slate-900" />
              {deleteError&&<p role="alert" className="text-xs font-bold text-rose-800">{deleteError}</p>}
            </>}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => {setTaskToDelete(null);setDuplicateDeletion(null);setDeleteTyped('');setDeleteError('');}}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleteBusy||Boolean(duplicateDeletion&&deleteTyped.trim()!==taskToDelete.processNumber)}
                onClick={async () => {
                  if(!taskToDelete)return;
                  if(duplicateDeletion){
                    if(!onDeleteDuplicateTask||deleteTyped.trim()!==taskToDelete.processNumber)return;
                    setDeleteBusy(true);setDeleteError('');
                    try{
                      await onDeleteDuplicateTask(taskToDelete.id,duplicateDeletion.retainedId);
                      setTaskToDelete(null);setDuplicateDeletion(null);setDeleteTyped('');
                    }catch(error){
                      setDeleteError(error instanceof Error?error.message:String(error));
                    }finally{setDeleteBusy(false);}
                  }else{
                    onDeleteTask?.(taskToDelete.id);
                    setTaskToDelete(null);
                  }
                }}
                className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-md cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                Sim, Excluir Processo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    {archiveCompact&&<aside aria-label="Resumo do processo e menus do Arquivo" className="min-w-0 space-y-2">
      {archivePreview}
      <div className="ft-archive-stacked-menus flex min-w-0 flex-col gap-2">
        {archiveActions}
        {archivePendingReport}
        <ArchiveActionMenu compact={true} title={hasActiveFilters?"Filtros e ordenação · ativos":"Filtros e ordenação"}>{filterPanel}</ArchiveActionMenu>
      </div>
    </aside>}
    </div>
  );
};

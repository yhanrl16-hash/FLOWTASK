import {WindowGlobe} from './holograms/WindowGlobe';
import {addWorkingMs} from '../utils/slaWorkSchedule';
import {CsvColumnMappingPreview} from './CsvColumnMappingPreview';
import {prepareTaskPaste,TASK_PASTE_HEADERS} from '../utils/taskPaste';
import {decodeCsvBytes,readAdministrativeCsv,csvHeaderCandidates} from '../utils/administrativeCsv';
import {completeProcessRecord} from '../utils/processCompletion';
import {SearchableSelect} from './SearchableSelect';
import {standardTaskName} from '../utils/processIdentity';
import {findDuplicateProcesses,findSimilarProcesses,formatDuplicateProcessMessage} from '../utils/processDuplicateGuard';
import {normalizeSaleDate} from '../utils/revenueResponsibility';
import {CompanyWorkFields} from './CompanyWorkFields';
import {companyWorkMetadata,getCompanyWorks} from '../services/companyWorks';
import {invalidNewCompanyWorkLink} from '../utils/companyWorkAudit';
import {formatCpfCnpj} from '../utils/cpfCnpj';
import { CpfCnpjInput } from './CpfCnpjInput';
import { loadClientBlockCatalog } from '../services/clientBlocks';
import { nextProcessNumber } from '../utils/processNumber';
import {ConfiguredDataLists,ConfiguredProcessFields} from './ConfiguredProcessFields';
import {CATEGORIES,catalogListId,snapshotFieldLabels,isConfiguredLoteamento,resolveLoteamentoOption} from '../services/formCatalog';
import { NewBadge } from './NewBadge';
import React, { useEffect, useRef, useState } from 'react';
import {lookupSyncedSale,getZohoSaleTarget,saleWorkKey,lookupWorkCode} from '../services/syncedSaleLookup';
import { useSessionDraftState, clearSessionDraftScope } from '../hooks/useSessionDraftState';
import {
  X,
  Plus,
  Trash2,
  Paperclip,
  Building,
  User,
  Calendar,
  AlertTriangle,
  Calculator,
  Gavel,
  Camera,
  Percent,
  DollarSign,
  AlertOctagon,
  CheckCircle2,
  FileText,
  Briefcase,
} from 'lucide-react';
import {
  ProcessTask,
  Stage,
  User as UserType,
  ProcessCategory,
} from '../types';
import {resolveProcessPriority} from '../utils/processPriority';
import { type CadastroVenda, getCadastroSourceConfig } from '../services/cadastroSheets';

interface NewProcessModalProps {
  stages: Stage[];
  users: UserType[];
  assignedByCategory?:Partial<Record<ProcessCategory,{name:string;department:string}>>;
  currentUser: UserType;
  existingCount: number;
  existingTasks: ProcessTask[];
  spreadsheetId: string | null;
  accessToken: string | null;
  onClose: () => void;
  onCreateTask: (newTask: ProcessTask) => Promise<boolean>;
  onOpenExistingTask?: (task: ProcessTask) => void;
}

export const NewProcessModal: React.FC<NewProcessModalProps> = ({
  stages,
  users,
  assignedByCategory={},
  currentUser,
  existingCount,
  existingTasks,
  spreadsheetId,
  accessToken,
  onClose,
  onCreateTask,
  onOpenExistingTask,
}) => {
  const draftScope='new-process';
  const [mode,setMode]=useState<'individual'|'paste'|'csv'>('individual');
  const openAfterSave=useRef(false);
  const [csvSource,setCsvSource]=useState<string|null>(null);
  const [csvPastedText,setCsvPastedText]=useState('');
  const [pasteHeaders,setPasteHeaders]=useState(TASK_PASTE_HEADERS);
  const [pasteData,setPasteData]=useState('');
  const [pasteMissing,setPasteMissing]=useState<{line:number;missing:string[]}[]>([]);
  const [csvRevision,setCsvRevision]=useState(0);
  const [csvError,setCsvError]=useState('');
  const [csvImporting,setCsvImporting]=useState(false);
  const validateCsvSource=(content:string)=>{
    setCsvError('');setCsvSource(null);
    try{
      if(!content.trim())throw Error('Cole o cabeçalho e pelo menos uma linha do CSV.');
      if(new Blob([content]).size>5*1024*1024)throw Error('O CSV deve ter até 5 MB.');
      const rows=readAdministrativeCsv(content);
      if(rows.length<2||!csvHeaderCandidates(rows).length)throw Error('CSV sem títulos e registros suficientes para associação.');
      setCsvSource(content);setCsvRevision(v=>v+1);
    }catch(e){setCsvError(e instanceof Error?e.message:'Falha ao interpretar o CSV.');}
  };
  const analyzeTaskPaste=(allowTrailingBlanks=false)=>{
    setCsvSource(null);setCsvError('');setPasteMissing([]);
    try{
      if(new Blob([pasteHeaders,pasteData]).size>5*1024*1024)throw Error('Os dados devem ter até 5 MB.');
      const prepared=prepareTaskPaste(pasteHeaders,pasteData,allowTrailingBlanks);
      if(!prepared.source){setPasteMissing(prepared.missing);return;}
      validateCsvSource(prepared.source);
    }catch(e){setCsvError(e instanceof Error?e.message:'Não foi possível associar os dados colados.');}
  };
  const readCsv=async(file:File|undefined)=>{
    if(!file)return;
    if(file.size>5*1024*1024){setCsvError('O CSV deve ter até 5 MB.');setCsvSource(null);return;}
    try{validateCsvSource(decodeCsvBytes(await file.arrayBuffer()));}
    catch(e){setCsvError(e instanceof Error?e.message:'Falha ao ler o CSV.');setCsvSource(null);}
  };
  const importCsv=async(batch:ProcessTask[]):Promise<number>=>{if(csvImporting)return 0;setCsvImporting(true);let done=0;const created:ProcessTask[]=[];try{for(const process of batch){const duplicates=findDuplicateProcesses(process,[...existingTasks,...created],stages);if(duplicates.length)throw Error(formatDuplicateProcessMessage(duplicates[0])+' '+done+' registro(s) incluído(s).');if(existingTasks.some(current=>current.processNumber===process.processNumber||current.csvImport?.key===process.csvImport?.key))throw Error('Processo já cadastrado: '+process.processNumber+'. '+done+' registro(s) incluído(s).');if(!await onCreateTask(process))throw Error('Não foi possível salvar '+process.processNumber+'. '+done+' registro(s) incluído(s).');created.push(process);done++;}return done;}finally{setCsvImporting(false);}};
  const [registerCompleted,setRegisterCompleted]=useSessionDraftState(currentUser.id,draftScope,'registerCompleted',false);
  const [processNumber] = useState(() => nextProcessNumber(existingTasks));
  const [selectedClientBlocks, setSelectedClientBlocks] = useSessionDraftState<string[]>(currentUser.id,draftScope,'selectedClientBlocks',[]);
  const availableClientBlocks = loadClientBlockCatalog();
  const [customValues,setCustomValues]=useSessionDraftState<Record<string,string>>(currentUser.id,draftScope,'customValues',{});
  const [clientId, setClientId] = useSessionDraftState(currentUser.id,draftScope,'clientId','');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving,setSaving] = useState(false);
  const [saleNumber, setSaleNumber] = useSessionDraftState(currentUser.id,draftScope,'saleNumber','');
  const [lookupWork, setLookupWork] = useSessionDraftState(currentUser.id,draftScope,'lookupWork','');
  const [registry, setRegistry] = useState<CadastroVenda | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [zohoHint,setZohoHint]=useState('');
  const [syncedMatch,setSyncedMatch]=useState<{key:string;source:string}|null>(null);
  const zohoLookupSequence=useRef(0);
  const sheetFilledFields=useRef<string[]>([]);

  // 3 Categorias Obrigatórias
  const [category, setCategory] = useSessionDraftState<ProcessCategory>(currentUser.id,draftScope,'category','Distrato Bilateral');

  // Resumo e dados do cliente (Preenchimento opcional)
  const [clientName, setClientName] = useSessionDraftState(currentUser.id,draftScope,'clientName','');
  const [clientDoc, setClientDoc] = useSessionDraftState(currentUser.id,draftScope,'clientDoc','');
  const [enterprise, setEnterprise] = useSessionDraftState(currentUser.id,draftScope,'enterprise','');
  const [loteamento, setLoteamento] = useSessionDraftState(currentUser.id,draftScope,'loteamento','');
  const [quadra, setQuadra] = useSessionDraftState(currentUser.id,draftScope,'quadra','');
  const [lote, setLote] = useSessionDraftState(currentUser.id,draftScope,'lote','');
  const [companySpe, setCompanySpe] = useSessionDraftState(currentUser.id,draftScope,'companySpe','');

  const [currentAssignee, setCurrentAssignee] = useSessionDraftState(currentUser.id,draftScope,'currentAssignee',currentUser.name);
  const categoryAssignee=assignedByCategory[category];
  const [department, setDepartment] = useSessionDraftState(currentUser.id,draftScope,'department',currentUser.department);
  const [openedAt, setOpenedAt] = useSessionDraftState(currentUser.id,draftScope,'openedAt',new Date().toISOString().slice(0, 16));
  const [expectedEndAt, setExpectedEndAt] = useSessionDraftState(currentUser.id,draftScope,'expectedEndAt',
    ''
  );
  const [currentStageId, setCurrentStageId] = useSessionDraftState(currentUser.id,draftScope,'currentStageId',stages[0]?.id || 'stage-1');
  const [description, setDescription] = useSessionDraftState(currentUser.id,draftScope,'description','');
  const [notes, setNotes] = useSessionDraftState(currentUser.id,draftScope,'notes','');

  // Datas de identificação permanecem automáticas e disponíveis às abas especializadas.
  const [saleDate,setSaleDate]=useSessionDraftState<string>(currentUser.id,draftScope,'saleDate','');
  const [calculationDate,setCalculationDate]=useSessionDraftState<string>(currentUser.id,draftScope,'calculationDate',new Date().toISOString().slice(0,10));

  // MODO CORRENTE: a fonte canônica de cadastro é a planilha vinculada.
  // Zoho tem prioridade por categoria; Google é utilizado somente quando não há vínculo Zoho.
  // Cada pesquisa exige Venda + Obra na MESMA linha e não mistura resultados de fontes diferentes.
  const lookupSignature=[category,lookupWorkCode(lookupWork),saleWorkKey(saleNumber)].join('|');
  const sourceConfigured=Boolean(getZohoSaleTarget(category)||getCadastroSourceConfig()?.spreadsheetId||spreadsheetId);
  const clearPreviousSheetMatch=()=>{
    // Se a Obra ou Venda mudou, remover apenas campos importados da busca
    // anterior para não cadastrar acidentalmente dados de outra contratação.
    if(registry){
      setCustomValues(current=>{
        const next={...current};
        for(const key of sheetFilledFields.current)delete next[key];
        return next;
      });
      sheetFilledFields.current=[];
      setClientId('');setClientName('');setClientDoc('');
      setEnterprise('');setCompanySpe('');setLoteamento('');
      setQuadra('');setLote('');setSaleDate('');
    }
    setRegistry(null);setSyncedMatch(null);
  };
  const handleLookup=async()=>{
    if(!saleNumber.trim()||!lookupWork.trim()){
      setZohoHint('Informe Venda e Obra para consultar a planilha vinculada.');
      return;
    }
    const sequence=++zohoLookupSequence.current;
    setLookupLoading(true);
    setZohoHint('Consultando a planilha vinculada à categoria...');
    setFormError(null);
    setRegistry(null);
    setSyncedMatch(null);
    try{
      const workCode=lookupWorkCode(lookupWork);
      const found=await lookupSyncedSale(category,workCode,saleNumber,{
        googleToken:accessToken,googleSpreadsheetId:spreadsheetId
      });
      if(sequence!==zohoLookupSequence.current)return;
      const fields={...found.fields,'Venda':found.sale,'Obra':found.work,'Origem do cadastro':found.source};
      setCustomValues(current=>{
        const next={...current};
        for(const key of sheetFilledFields.current)delete next[key];
        Object.assign(next,fields);
        return next;
      });
      sheetFilledFields.current=Object.keys(fields);
      setClientId(found.clientId);
      setClientName(found.clientName);
      setClientDoc(''); // Documentos pessoais não são carregados automaticamente da planilha.
      setEnterprise(found.work);
      setCompanySpe(found.company);
      setLoteamento(found.loteamento);
      setQuadra(found.quadra);
      setLote(found.lote);
      setSaleDate(found.saleDate?normalizeSaleDate(found.saleDate):'');
      setRegistry(fields);
      setSyncedMatch({key:[category,lookupWorkCode(lookupWork),saleWorkKey(saleNumber)].join('|'),source:found.source});
      setZohoHint(found.source+': Venda '+found.sale+' / Obra '+found.work+' localizada. Dados cadastrais preenchidos a partir da linha correspondente; confira antes de salvar.');
    }catch(error){
      if(sequence!==zohoLookupSequence.current)return;
      setZohoHint(error instanceof Error?error.message:'Consulta à planilha indisponível.');
    }finally{
      if(sequence===zohoLookupSequence.current)setLookupLoading(false);
    }
  };

  useEffect(()=>{
    // Cancela pesquisas anteriores para não aplicar dados de outra venda ou obra.
    const sequence=++zohoLookupSequence.current;
    if(!saleNumber.trim()||!lookupWork.trim()){
      setZohoHint('Informe Venda e Obra para consultar os dados sincronizados.');
      setRegistry(null);setSyncedMatch(null);setLookupLoading(false);
      return;
    }
    const timer=window.setTimeout(()=>{
      if(sequence!==zohoLookupSequence.current)return;
      void handleLookup();
    },650);
    return()=>{window.clearTimeout(timer);zohoLookupSequence.current++;};
  },[saleNumber,lookupWork,category,accessToken,spreadsheetId]);

  const handleAssigneeChange = (userName: string) => {
    setCurrentAssignee(userName);
    const selected = users.find((u) => u.name === userName);
    if (selected) {
      setDepartment(selected.department);
    }
  };

  // Nome padronizado e atualizado automaticamente conforme os dados do cadastro.
  const taskName = standardTaskName({clientId,clientName,quadra,lote,loteamento,customFields:{...customValues,Venda:saleNumber}});
  // Duplicidade de Obra + Venda é obrigatória mesmo com Zoho indisponível.
  const lookupConfirmed=Boolean(syncedMatch&&syncedMatch.key===lookupSignature&&!lookupLoading);
  // Mesmo sem resposta da Zoho, impedir duplicação no Firestore pela identidade
  // informada no formulário: Obra + Venda. A busca externa não é pré-requisito.
  const duplicateAssessmentInput={
    clientId,clientName,clientDoc,enterprise:lookupConfirmed?(enterprise||lookupWork):(lookupWork||enterprise),
    loteamento,quadra,lote,companySpe,category,
    customFields:{...(lookupConfirmed?registry||{}:{}),...customValues,Venda:saleNumber,Obra:lookupWork||enterprise},
    processNumber
  };
  // Somente identidades fortes impedem novo cadastro; evidência parcial
  // recebe alerta não bloqueante para conferência antes de prosseguir.
  const duplicateAssessments=findSimilarProcesses(duplicateAssessmentInput,existingTasks,stages);
  const duplicateCandidates=duplicateAssessments.filter(match=>match.requiresBlock);
  const possibleDuplicates=duplicateAssessments.filter(match=>!match.requiresBlock);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(saving||mode!=='individual')return;
    if(duplicateCandidates.length){setFormError(formatDuplicateProcessMessage(duplicateCandidates[0]));return;}
    const companyError=invalidNewCompanyWorkLink({enterprise:enterprise||lookupWork,companySpe,loteamento,
      customFields:{...(lookupConfirmed?registry||{}:{}),...customValues,Obra:lookupWork||enterprise}});
    if(companyError){setFormError(companyError);return;}
    // O número é gerado automaticamente. Dados cadastrais incompletos não impedem
    // o registro; proteções de duplicidade, integridade financeira e acesso permanecem.
    if (!processNumber.trim()) {
      setFormError('Não foi possível gerar o número único do processo. Tente novamente.');
      return;
    }
    // Um loteamento informado fora do catálogo permanece como foi digitado:
    // é pendência de conferência, não motivo para perder o cadastro manual.
    const loteamentoPendente=Boolean(loteamento.trim()&&!isConfiguredLoteamento(loteamento));
    // As parcelas administrativas são facultativas; inconsistências são exibidas
    // como pendências no editor, mas não impedem criar/salvar outro dado do processo.
    // A lista original é preservada para conferência posterior, sem gerar abatimentos.
    setFormError(null);

    const nowIso = new Date().toISOString();
    const deadline48hIso = addWorkingMs(new Date(nowIso),48*60*60*1000).toISOString();
    const stageObj = stages.find((s) => s.id === currentStageId);

    const newTaskBase: ProcessTask = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `task-${Date.now()}`,
      processNumber: processNumber.trim(),
      customFields: { ...(lookupConfirmed ? registry || {} : {}), ...customValues, 'Venda': saleNumber, 'Obra': lookupWork || enterprise, 'Origem do cadastro': lookupConfirmed ? syncedMatch!.source : 'Cadastro manual — planilha não confirmada', 'Conferência da planilha': lookupConfirmed ? 'Confirmada' : 'Pendente', ...(loteamentoPendente?{'Conferência do loteamento':'Pendente — não consta no catálogo'}:{}), ...(saleDate?{'Data da venda':saleDate}:{}) },
      customFieldLabels: snapshotFieldLabels(),
      taskName: taskName.trim() || `PROCESSO ${processNumber.trim()}`,
      category,
      clientBlocks:selectedClientBlocks,
      clientId: clientId.trim(),
      clientName: clientName.trim(),
      clientDoc: clientDoc.trim(),
      processType: category,
      enterprise: enterprise.trim(),
      loteamento: resolveLoteamentoOption(loteamento),
      quadra: quadra.trim(),
      lote: lote.trim(),
      companySpe: companySpe.trim(),
      currentAssignee:categoryAssignee?.name||currentAssignee,
      assignedAt: nowIso,
      department:categoryAssignee?.department||department,
      priority: 'normal', // Recalculada ao salvar.
      openedAt:
        openedAt && !isNaN(new Date(openedAt).getTime())
          ? new Date(openedAt).toISOString()
          : nowIso,
      processCalculationDate: calculationDate || nowIso.slice(0,10),
      expectedEndAt:
        expectedEndAt && !isNaN(new Date(expectedEndAt).getTime())
          ? new Date(expectedEndAt).toISOString()
          : '',
      description: description.trim(),
      notes: notes.trim() || undefined,
      currentStageId,
      currentStageStartedAt: nowIso,
      currentStageDeadlineAt: deadline48hIso,
      isOverdueEver: false,
      timers: [
        {
          id: `timer-${Date.now()}`,
          stageId: currentStageId,
          stageName: stageObj?.name || 'Início',
          startedAt: nowIso,
          deadlineAt: deadline48hIso,
          status: 'em_andamento',
          elapsedMs: 0,
        },
      ],
      comments: [],
      pendings: [],
      documents: [],
      approvals: [],
      history: [],
      auditLogs: [],
    };

    newTaskBase.priority=resolveProcessPriority(newTaskBase,stages,new Date(nowIso)).level;

    // Não gerar afirmações de saldo zero ou quitação sem a conferência financeira.
    const initialComments = [
      {
        id: `comm-init-${Date.now()}`,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        content: `Processo cadastrado na categoria "${category}" por ${currentUser.name}. Timer de 48h iniciado.`,
        createdAt: nowIso,
        isResolved: true,
      },
    ];

    const newTask: ProcessTask = {
      ...newTaskBase,
      comments: initialComments,
      pendings: [],
      documents: [],
      approvals: [],
      history: [
        {
          id: `hist-${Date.now()}`,
          timestamp: nowIso,
          user: currentUser.name,
          previousStageName: 'Criação',
          newStageName: stageObj?.name || 'Aguardando Conferência',
          reason: `Abertura de processo: ${category}.`,
          newDeadline: deadline48hIso,
        },
      ],
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          user: currentUser.name,
          action: 'Criação de Processo',
          newValue: `Processo ${processNumber} (${category}) criado com sucesso para o cliente ${clientName}.`,
        },
      ],
    };

    setSaving(true);
    try{
      const record=registerCompleted?completeProcessRecord(newTask,stages,currentUser):newTask;
      const accepted=await onCreateTask(record);
      if(!accepted){setFormError('Não foi possível salvar no banco. O rascunho foi mantido nesta aba.');return;}
      clearSessionDraftScope(currentUser.id,draftScope);
      if(openAfterSave.current&&onOpenExistingTask)onOpenExistingTask(record);else onClose();
    }catch(err){
      setFormError('Falha ao salvar: '+(err instanceof Error?err.message:String(err))+'. Seu rascunho continua disponível.');
    }finally{setSaving(false);}
  };

  return (
    <div className="flowtask-form-overlay fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="ft-new-process-modal ft-globe-shell rounded-2xl shadow-2xl border w-[95vw] max-w-none max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="ft-new-process-header px-4 py-2 border-b flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
              <span>Cadastrar Novo Processo</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-100">
                {category}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Preencha os dados do Resumo e dados do cliente. Os demais módulos serão preenchidos dentro do processo.
            </p>

          </div>
          <WindowGlobe/>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Modalidade de cadastro" className="ft-express-nav">{([["individual","Cadastro individual"],["paste","Colar da planilha"],["csv","Importar CSV"]] as const).map(([id,label])=><button key={id} type="button" disabled={saving||csvImporting} aria-pressed={mode===id} onClick={()=>{setMode(id);setCsvSource(null);setCsvError('');}}>{label}</button>)}</nav>
        <form noValidate onSubmit={handleSubmit} className="ft-new-process-body flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="ft-express-scroll min-h-0 overflow-y-auto p-3">
          {mode!=='individual'?<>          <section data-neon-stage="import" className="ft-new-process-neon rounded-xl border border-indigo-300 bg-indigo-50/70 p-4 space-y-3">
            <h3 className="text-sm font-bold text-indigo-950">Adicionar tarefas por colagem ou CSV</h3>
            <section hidden={mode!=='paste'} aria-label="Cadastrar tarefa por cabeçalhos e dados" className="space-y-3 rounded-lg border border-indigo-200 p-3">
              <h4 className="text-xs font-bold text-indigo-950">Cadastro direto da planilha — sem arquivo CSV</h4>
              <p className="text-xs text-indigo-800">Cole primeiro os cabeçalhos e depois uma ou mais linhas de dados na mesma ordem. O padrão de 35 colunas já está disponível. Preserve as tabulações, inclusive as células vazias.</p>
              <div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor="ft-task-paste-headers" className="text-xs font-bold text-indigo-950">1. Cabeçalhos</label><button type="button" disabled={csvImporting||saving} onClick={()=>{setPasteHeaders(TASK_PASTE_HEADERS);setPasteMissing([]);setCsvSource(null);setCsvError('');}} className="rounded border px-2 py-1 text-xs font-semibold">Restaurar cabeçalhos padrão</button></div>
              <textarea id="ft-task-paste-headers" rows={4} value={pasteHeaders} disabled={csvImporting||saving} onChange={e=>{setPasteHeaders(e.target.value);setPasteMissing([]);setCsvSource(null);setCsvError('');}} className="w-full rounded-lg border border-indigo-200 bg-white p-3 font-mono text-xs text-slate-900"/>
              <label htmlFor="ft-task-paste-data" className="block text-xs font-bold text-indigo-950">2. Dados da tarefa</label>
              <textarea id="ft-task-paste-data" rows={5} value={pasteData} disabled={csvImporting||saving} onChange={e=>{setPasteData(e.target.value);setPasteMissing([]);setCsvSource(null);setCsvError('');}} placeholder="Cole aqui a linha de dados copiada da planilha (sem repetir os cabeçalhos)." className="w-full rounded-lg border border-indigo-200 bg-white p-3 font-mono text-xs text-slate-900"/>
              <button type="button" disabled={csvImporting||saving||!pasteHeaders.trim()||!pasteData.trim()} onClick={()=>analyzeTaskPaste()} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Analisar dados da tarefa</button>
              {pasteMissing.length>0&&<div role="alert" className="space-y-2 rounded border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950"><strong>{pasteMissing.length} linha(s) com menos valores que cabeçalhos.</strong><p>Confira se foram omitidas apenas as células do final. Se faltar uma célula intermediária, corrija a colagem antes de continuar.</p><ul className="max-h-36 overflow-auto list-disc pl-4">{pasteMissing.slice(0,10).map(row=><li key={row.line}>Linha {row.line}: {row.missing.join(' · ')}</li>)}</ul><button type="button" disabled={csvImporting||saving} onClick={()=>analyzeTaskPaste(true)} className="rounded border border-amber-600 px-3 py-2 font-bold">Confirmar células finais vazias e analisar</button></div>}
            </section>
            <p hidden={mode!=='csv'} className="text-xs text-indigo-800">Selecione um arquivo CSV ou cole o conteúdo copiado da planilha (colunas separadas por ponto e vírgula, vírgula ou tabulação). Associe as colunas e revise os registros antes de cadastrar. Registros existentes não serão sobrescritos.</p>
            <div hidden={mode!=='csv'} className="space-y-3">
            <label className="block space-y-1 text-xs font-semibold text-indigo-950">
              Importar arquivo CSV
              <input type="file" accept=".csv,text/csv" aria-label="Selecionar arquivo CSV de novos processos" disabled={csvImporting||saving} onChange={e=>void readCsv(e.target.files?.[0])} className="block w-full rounded-lg border border-indigo-200 p-2 text-xs"/>
            </label>
            <div className="space-y-2">
              <label htmlFor="ft-paste-process-csv" className="block text-xs font-semibold text-indigo-950">Ou cole os dados CSV diretamente</label>
              <textarea id="ft-paste-process-csv" aria-label="Colar conteúdo CSV de novos processos"
                rows={5} value={csvPastedText} disabled={csvImporting||saving}
                onChange={e=>setCsvPastedText(e.target.value)}
                placeholder={'CÓD. OBRA;CHAVE;VENDA;NOME DO CLIENTE;TIPO DO DISTRATO\\n9;EXEMPLO001;001;CLIENTE EXEMPLO;UNILATERAL'}
                className="w-full min-w-0 rounded-lg border border-indigo-200 bg-white p-3 font-mono text-xs text-slate-900 placeholder:text-slate-500"/>
              <button type="button" disabled={csvImporting||saving||!csvPastedText.trim()}
                onClick={()=>validateCsvSource(csvPastedText)}
                className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-40">Analisar CSV colado</button>
            </div>
            </div>
            {csvError&&<p role="alert" className="text-xs font-semibold text-rose-700">{csvError}</p>}
            {csvSource&&<CsvColumnMappingPreview key={csvRevision} text={csvSource} separator="auto" stages={stages} actor={currentUser} existing={existingTasks} onImport={importCsv} onCancel={()=>setCsvSource(null)}/>}
          </section>
</>:<div className="ft-express-grid"><div className="ft-express-fields space-y-2">          {duplicateCandidates.length>0&&<section role="alert" aria-live="assertive" className="rounded-xl border-2 border-rose-500 bg-rose-50 p-4 text-rose-950 space-y-2">
            <div className="flex items-center gap-2 font-black text-sm"><AlertTriangle className="h-5 w-5" aria-hidden="true"/> Processo já cadastrado — novo cadastro bloqueado</div>
            <p className="text-xs">Identidade forte encontrada (ex.: Obra + Venda ou imóvel + titular). As coincidências adicionais aumentam o índice de semelhança, mas não são motivo de bloqueio isoladamente.</p>
            {duplicateCandidates.slice(0,4).map(match=><div key={match.task.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-white/85 p-3 text-xs">
              <div><strong className="block text-sm">{match.task.processNumber} — Etapa: {match.stageName}</strong>
                <span className="block mt-1">Titular: {match.task.clientName||'não informado'} · {match.task.loteamento||match.task.enterprise||'Empreendimento não informado'} · Quadra {match.task.quadra||'—'} · Lote {match.task.lote||'—'}</span>
                <span className="block mt-1 font-semibold">Índice {match.score}/100 · {match.matchedFields} dados coincidentes · {match.reasons.join(' · ')}</span>
              </div>
              {onOpenExistingTask&&<button type="button" onClick={()=>onOpenExistingTask(match.task)} className="rounded-lg bg-rose-800 px-3 py-2 font-bold text-white hover:bg-rose-900">Abrir processo existente</button>}
            </div>)}
          </section>}
          {possibleDuplicates.length>0&&<section role="status" aria-label="Possíveis processos semelhantes" className="space-y-2 rounded-xl border border-amber-400 bg-amber-50 p-4 text-amber-950">
            <div className="flex items-center gap-2 text-sm font-extrabold"><AlertTriangle className="h-4 w-4" aria-hidden="true"/> Possível duplicidade — conferir sem bloqueio</div>
            <p className="text-xs">Índice de semelhança calculado apenas com dados preenchidos. Quanto mais informações específicas se repetirem, maior a prioridade. Semelhança parcial não impede o cadastro.</p>
            {possibleDuplicates.slice(0,3).map(match=><div key={match.task.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-white p-3 text-xs">
              <div className="min-w-0"><strong className="block">{match.task.processNumber} · {match.score}/100 ({match.confidence}) · {match.matchedFields} coincidências</strong>
                <p className="mt-1">{match.reasons.join(' · ')}</p>
                {match.differences.length>0&&<p className="mt-1 text-rose-800">Diferenças: {match.differences.join(' · ')}</p>}
              </div>
              {onOpenExistingTask&&<button type="button" onClick={()=>onOpenExistingTask(match.task)} className="shrink-0 rounded-md border border-amber-400 px-3 py-2 font-bold text-amber-950">Abrir processo</button>}
            </div>)}
          </section>}
          <ConfiguredDataLists/>

          {formError && (
            <div role="alert" className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-800 font-semibold">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* 1. SELEÇÃO DA CATEGORIA OBRIGATÓRIA (3 TIPOS) */}
          <div data-neon-stage="category" className="ft-new-process-neon bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              Selecione a Categoria Obrigatória do Processo *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CATEGORIES.map((id) => {
                const cat = {
                  id,
                  label: id,
                  desc: id === 'Distrato Unilateral'
                    ? 'Cancelamento Administrativo por mora ou notificação'
                    : id === 'Distrato Bilateral'
                      ? 'Cancelamento Administrativo consensual entre partes'
                      : 'Cancelamento sob Acordo Judicial homologado',
                  icon: id === 'Distrato Unilateral' ? AlertTriangle : id === 'Distrato Bilateral' ? Building : Gavel,
                  color: id === 'Distrato Unilateral' ? 'hover:border-amber-400' : id === 'Distrato Bilateral' ? 'hover:border-emerald-400' : 'hover:border-blue-400',
                };
                const Icon = cat.icon;
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    aria-pressed={isSelected}
                    data-category={cat.id}
                    className={`ft-category-option p-3.5 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between ${cat.color}`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold">{cat.label}</span>
                        <Icon className="ft-category-option-icon w-4 h-4" />
                      </div>
                      <p className="ft-category-option-description text-[11px] leading-tight">
                        {cat.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div data-neon-stage="identity" className="ft-new-process-neon bg-indigo-50 border border-indigo-200 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-indigo-900">1. Identificação inicial: Obra e Venda *</h3>
            <p className="text-xs text-indigo-700">Informe a Venda e a Obra pelo código (A5, A3, A4, P4 etc.). Se a opção mostrar o nome do loteamento e um código entre parênteses, só esse código será usado para localizar a venda na planilha vinculada. Nenhuma alteração é feita na planilha.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input list={catalogListId("saleNumber")} aria-label="Número da venda" placeholder="Chave ou número da venda" value={saleNumber} onChange={e => {++zohoLookupSequence.current;clearPreviousSheetMatch();setSaleNumber(e.target.value);}} className="p-2 rounded border border-indigo-200 text-sm" />
              <div>
                <input list="ft-synced-work-options" aria-label="Obra" placeholder="A5, A3, A4, P4 ou loteamento (A5)" value={lookupWork} onChange={e=>{++zohoLookupSequence.current;clearPreviousSheetMatch();setLookupWork(e.target.value);}} onBlur={()=>{const code=lookupWorkCode(lookupWork);if(code&&code!==lookupWork)setLookupWork(code);}} className="w-full p-2 rounded border border-indigo-200 text-sm" />
                <datalist id="ft-synced-work-options">{getCompanyWorks().map(row=><option key={row.workCode} value={row.workCode} label={row.loteamento||row.company}/>)}</datalist>
                {lookupWorkCode(lookupWork)&&<p className="mt-1 text-[11px] font-semibold text-indigo-800">Código consultado na planilha: {lookupWorkCode(lookupWork)}</p>}
              </div>
              <button type="button" disabled={lookupLoading||!saleNumber.trim()||!lookupWork.trim()} onClick={()=>void handleLookup()} className="bg-indigo-700 disabled:opacity-50 text-white rounded p-2 text-sm font-bold">{lookupLoading ? 'Consultando...' : 'Buscar e preencher'}</button>
            </div>
            {zohoHint&&<p role="status" className="text-xs text-indigo-900">{zohoHint}</p>}
            {registry && syncedMatch?.key===lookupSignature && <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950" role="status">
              <p className="font-bold">Cadastro confirmado na {syncedMatch.source} — Venda {saleNumber} / código de obra {lookupWorkCode(lookupWork)}.</p>
              <p>Cliente: {clientName||'não informado'} • Código: {clientId||'não informado'} • Loteamento: {loteamento||'não informado'}.</p>
              <p>Outros campos disponíveis são preservados no processo. Dados financeiros, documentos e permissões não são alterados automaticamente.</p>
            </div>}
            {!sourceConfigured&&<p className="text-xs text-amber-900">Nenhuma planilha vinculada a esta categoria. Configure Zoho Sheet ou Google Sheets em Configurações → Importação de dados.</p>}
            {sourceConfigured&&!lookupConfirmed&&<p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-950">Consulta da planilha não confirmada. Você pode cadastrar manualmente no FLOWTASK; a conferência Zoho ficará pendente e nenhuma inclusão automática será realizada. Confira Obra, Venda e dados digitados para evitar duplicidades.</p>}
          </div>

          {/* 2. RESUMO E DADOS DO CLIENTE */}
          <div data-neon-stage="client" className="ft-new-process-neon bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <User className="w-4 h-4 text-indigo-600" />
              Dados Cadastrais (Preenchimento Opcional)<NewBadge feature="optional-customer-data-v1" label="Dados cadastrais opcionais" />
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  ID do Cliente
                </label>
                <input list={catalogListId("clientId")}
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="Ex: CLI-1049"
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-slate-800 focus:bg-white"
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
                  placeholder="Ex: Carlos Eduardo de Oliveira"
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  CPF / CNPJ (opcional, apenas quando necessário)
                </label>
                <CpfCnpjInput aria-label="CPF ou CNPJ do titular" list={catalogListId("clientDoc")}
                  value={clientDoc}
                  onValueChange={setClientDoc}
                  placeholder="Não é obrigatório informar"
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-mono focus:bg-white"
                />
              </div>

              <details className="rounded-xl border border-violet-200 bg-violet-50/50 p-2 space-y-2 sm:col-span-3"><summary className="cursor-pointer text-xs font-bold">Bloqueios no Sistema S</summary>
                <h3 className="text-xs font-bold text-violet-800">Conferência de bloqueios no Sistema S</h3>
                <p className="text-xs text-slate-600">Marque todos os bloqueios existentes para o titular.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {availableClientBlocks.map(block => <label key={block} className="flex items-start gap-2 text-xs text-slate-800"><input type="checkbox" checked={selectedClientBlocks.includes(block)} onChange={e => setSelectedClientBlocks(prev => e.target.checked ? [...prev,block] : prev.filter(x => x !== block))}/><span>{block}</span></label>)}
                </div>
              </details>
            </div>
            {/* Colunas independentes: cartão alto de SPC não cria altura vazia sob os campos curtos. */}
            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
              <div className="min-w-0 lg:col-span-1">
              <details className="rounded-xl border border-sky-200 bg-sky-50/50 p-2 space-y-3"><summary className="cursor-pointer text-xs font-bold">SPC e comissão</summary>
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
              </details>
              </div>
              <div className="grid min-w-0 grid-cols-1 content-start gap-3 sm:grid-cols-2 lg:col-span-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Identificador / Nº do Processo *
                </label>
                <input list={catalogListId("processNumber")}
                  type="text"
                  value={processNumber}
                  readOnly
                  title="Número gerado automaticamente e não editável"
                  className="w-full text-xs p-2.5 bg-slate-50 font-mono font-bold text-indigo-700 border border-slate-300 rounded-lg focus:bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Data de Cálculo/Processo *</label>
                <input type="date" value={calculationDate} onChange={e=>setCalculationDate(e.target.value)} required className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg font-semibold"/>
                <p className="mt-1 text-[10px] text-slate-500">Data em que o processo foi gerado. Esta mesma data será usada como referência para o cálculo proporcional do IPTU.</p>
              </div>

              <CompanyWorkFields company={companySpe} work={enterprise} loteamento={loteamento}
                  onLoteamentoChange={setLoteamento}
                  onCompanyChange={setCompanySpe} onWorkChange={setEnterprise}
                  onSelect={row=>{++zohoLookupSequence.current;setLookupWork(row.workCode);setRegistry(null);setSyncedMatch(null);setCompanySpe(row.company);setEnterprise(row.workCode);setCustomValues(prev=>({...prev,...companyWorkMetadata(row)}));}} />

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Quadra
                  </label>
                  <input list={catalogListId("quadra")}
                    type="text"
                    value={quadra}
                    onChange={(e) => setQuadra(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-indigo-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Lote
                  </label>
                  <input list={catalogListId("lote")}
                    type="text"
                    value={lote}
                    onChange={(e) => setLote(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-bold text-indigo-700"
                  />
                </div>
                
              </div>
              </div>
            </div>
          </div>

          <section className="rounded-xl border border-indigo-200 p-3 text-xs" aria-label="Preenchimento nas abas do processo">
            <strong>Dados operacionais e financeiros</strong>
            <p className="mt-1">Após cadastrar, informe os valores, retenções, IPTU, custas, vistoria, documentos, acordo e pagamentos nas respectivas abas. Os campos da planilha e a identificação automática permanecem preservados.</p>
          </section>

          {/* 6. RESPONSÁVEL, ETAPA INICIAL & PRAZOS */}
          <div data-neon-stage="workflow" className="ft-new-process-neon bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              Responsável, Etapa Inicial & Prazos SLA
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Responsável Inicial *
                </label>
                <SearchableSelect
                  value={categoryAssignee?.name||currentAssignee}
                  disabled={Boolean(categoryAssignee)}
                  onChange={(e) => handleAssigneeChange(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white font-semibold"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </SearchableSelect>
                {categoryAssignee&&<p className="mt-1 text-[11px] text-indigo-800">Responsável automático definido em Configurações → Processos.</p>}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Onde o processo deve ficar? — Etapa inicial *
                </label>
                <SearchableSelect
                  value={currentStageId}
                  onChange={(e) => setCurrentStageId(e.target.value)}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white font-semibold"
                >
                  {[...stages].sort((a,b)=>a.order-b.order).map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name} (Ordem #{st.order})
                    </option>
                  ))}
                </SearchableSelect>
              </div>

            </div>


          </div>


<div className="ft-express-extras grid gap-2 sm:grid-cols-2">          <details className="ft-express-extra rounded-lg border p-2"><summary className="cursor-pointer font-semibold text-xs">Campos personalizados</summary><ConfiguredProcessFields category={category} values={customValues} onChange={setCustomValues}/></details><details className="ft-express-extra rounded-lg border p-2"><summary className="cursor-pointer text-xs font-bold">Datas e prazos</summary><div className="grid gap-2 sm:grid-cols-2"><label className="text-xs">Data da venda<input type="date" value={saleDate} onChange={e=>setSaleDate(e.target.value)} className="block w-full rounded border p-2"/></label><label className="text-xs">Data de abertura<input type="datetime-local" value={openedAt} onChange={e=>setOpenedAt(e.target.value)} className="block w-full rounded border p-2"/></label><label className="text-xs">Prazo final<input type="datetime-local" value={expectedEndAt} onChange={e=>setExpectedEndAt(e.target.value)} className="block w-full rounded border p-2"/></label></div></details><details className="ft-express-extra rounded-lg border p-2"><summary className="cursor-pointer text-xs font-bold">Descrição e observações</summary>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Descrição Detalhada do Processo
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva o contexto do processo, loteamento, motivo do distrato ou minuta..."
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
              />
            <label className="block text-xs">Observações<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)} className="w-full rounded border p-2"/></label></details></div></div><aside className="ft-express-preview rounded-xl border p-3 space-y-3" aria-label="Prévia do processo"><h3 className="font-bold text-sm">Prévia do processo</h3><p className="text-xs font-mono">{processNumber}</p><p className="break-words font-bold text-sm" aria-live="polite">{taskName||'Identificação ainda incompleta'}</p><p className="text-xs">{category}</p><dl className="grid grid-cols-2 gap-2 text-xs"><dt>Etapa inicial</dt><dd>{stages.find(s=>s.id===currentStageId)?.name||'Não informada'}</dd><dt>Responsável</dt><dd>{categoryAssignee?.name||currentAssignee}</dd><dt>Departamento</dt><dd>{categoryAssignee?.department||department}</dd><dt>Planilha</dt><dd>{lookupConfirmed?'Confirmada':lookupLoading?'Consultando':'Não confirmada'}</dd><dt>SLA inicial</dt><dd>{registerCompleted?'Registro concluído':'48 horas úteis (conforme regra atual)'}</dd></dl><div className="border-t pt-2 space-y-1 text-xs"><strong>Conferência cadastral</strong>{[['Obra e venda',Boolean(lookupWork.trim()&&saleNumber.trim())],['Titular e ID',Boolean(clientName.trim()&&clientId.trim())],['Imóvel',Boolean(loteamento.trim()&&quadra.trim()&&lote.trim())],['CPF/CNPJ (opcional)',Boolean(clientDoc.trim())],['Empresa/SPE',Boolean(companySpe.trim())]].map(([label,ok])=><p key={String(label)} className={ok?'text-emerald-600':'text-amber-600'}>{ok?'✓':'!'} {label}</p>)}<p className={duplicateCandidates.length?'text-rose-600 font-bold':'text-xs'}>{duplicateCandidates.length?'Duplicidade confirmada — cadastro bloqueado':possibleDuplicates.length?'Possíveis duplicidades — conferir':'Nenhuma duplicidade forte encontrada nos dados atuais'}</p></div><label className="flex gap-2 items-start text-xs"><input type="checkbox" checked={registerCompleted} onChange={e=>setRegisterCompleted(e.target.checked)}/><span><strong>Registrar como concluído</strong><br/>Não cria pagamentos ou aprovações automaticamente.</span></label></aside></div>}
          </div>
          {/* Footer Buttons */}
          <div className="ft-express-footer flex shrink-0 flex-wrap items-center justify-end gap-2 p-3 border-t border-slate-200">
            <span className="mr-auto text-[11px] text-slate-500">Rascunho guardado nesta aba por até 8 horas. Fechar mantém os dados.</span>
            <button type="button" disabled={saving} onClick={()=>{clearSessionDraftScope(currentUser.id,draftScope);onClose();}} className="rounded px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50">Descartar rascunho</button>
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
            >
              Cancelar
            </button>
            {formError && <span role="alert" className="max-w-xs text-xs font-semibold text-rose-700">{formError}</span>}
            <button
              type="submit" hidden={mode!=='individual'} onClick={()=>{openAfterSave.current=false;}} disabled={saving||duplicateCandidates.length>0}
              className="px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-md transition active:scale-95 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {saving?'Salvando no Firestore...':`Cadastrar Processo (${category})`}
            </button>
            {mode==='individual'&&onOpenExistingTask&&<button type="submit" disabled={saving||duplicateCandidates.length>0} onClick={()=>{openAfterSave.current=true;}} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Cadastrar e abrir processo</button>}
          </div>
        </form>
      </div>
    </div>
  );
};


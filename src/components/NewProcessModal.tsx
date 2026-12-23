import {initialRegistrationStage,registrationStages,resolveRegistrationStage,canRegisterCompletedManually,describeProcessCreationFailure} from '../utils/processRegistration';
import './newProcessCompact.css';
import {WindowGlobe} from './holograms/WindowGlobe';
import {addWorkingMs} from '../utils/slaWorkSchedule';
import {CsvColumnMappingPreview} from './CsvColumnMappingPreview';
import {prepareTaskPaste,prepareCompleteTaskPaste,TASK_PASTE_HEADERS} from '../utils/taskPaste';
import {decodeCsvBytes,readAdministrativeCsv,csvHeaderCandidates,suggestCsvHeaderLine,isJudicialAgreementCsv,JUDICIAL_TASK_PASTE_HEADERS} from '../utils/administrativeCsv';
import {completeProcessRecord} from '../utils/processCompletion';
import {SearchableSelect} from './SearchableSelect';
import {usePersonDirectory} from './PersonDirectoryContext';
import {directoryPersonLabel,resolveDirectoryPerson} from '../utils/processAssigneeRouting';
import {standardTaskName} from '../utils/processIdentity';
import {findDuplicateProcesses,prepareSimilarProcessSearch,formatDuplicateProcessMessage} from '../utils/processDuplicateGuard';
import {normalizeSaleDate} from '../utils/revenueResponsibility';
import {CompanyWorkFields} from './CompanyWorkFields';
import {companyWorkMetadata,getCompanyWorks,findCompanyWork,isCommissionWork,isCommissionCompany,COMPANY_WORKS_UPDATED_EVENT,COMPANY_WORKS_SETTINGS_KEY} from '../services/companyWorks';
import {invalidNewCompanyWorkLink} from '../utils/companyWorkAudit';
import {formatCpfCnpj} from '../utils/cpfCnpj';
import { CpfCnpjInput } from './CpfCnpjInput';
import { nextProcessNumber } from '../utils/processNumber';
import {ConfiguredDataLists,TerminationReasonSelect} from './ConfiguredProcessFields';
import {importedTerminationReason} from '../utils/terminationReason';
import {CATEGORIES,catalogListId,snapshotFieldLabels,isConfiguredLoteamento,resolveLoteamentoOption} from '../services/formCatalog';
import { NewBadge } from './NewBadge';
import React, { useEffect, useRef, useState } from 'react';
import {lookupSyncedSale,saleWorkKey,lookupWorkCode} from '../services/syncedSaleLookup';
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

import {oppositeSaleModality,saleModalityLabel} from '../utils/processDuplication';

// Evita reconstruir listas de opções quando apenas o formulário/relógio renderiza.
const RegistrationDataLists=React.memo(ConfiguredDataLists);

interface NewProcessModalProps {
  inProcessView?:boolean;
  duplicateSource?:ProcessTask;
  stages: Stage[];
  users: UserType[];
  assignedByCategory?:Partial<Record<ProcessCategory,{id?:string;name:string;department:string}>>;
  currentUser: UserType;
  existingCount: number;
  existingTasks: ProcessTask[];
  spreadsheetId: string | null;
  accessToken: string | null;
  onClose: () => void;
  onCreateTask: (newTask: ProcessTask) => Promise<ProcessTask>;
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
  inProcessView=false,
  onOpenExistingTask,
  duplicateSource,
}) => {
  const targetModality=duplicateSource?oppositeSaleModality(duplicateSource):undefined;
  const draftScope=duplicateSource?'duplicate-process:'+duplicateSource.id:'new-process';
  const [category, setCategory] = useSessionDraftState<ProcessCategory>(currentUser.id,draftScope,'category',duplicateSource?.category||'Distrato Bilateral');
  const judicialPaste=category==='Acordo Jurídico';
  const openAfterSave=useRef(false);
  const [csvSource,setCsvSource]=useState<string|null>(null);
  const [csvPastedText,setCsvPastedText]=useState('');
  const [adminPasteHeaders,setAdminPasteHeaders]=useState(TASK_PASTE_HEADERS);
  const [judicialPasteHeaders,setJudicialPasteHeaders]=useState(JUDICIAL_TASK_PASTE_HEADERS);
  const [adminPasteData,setAdminPasteData]=useState('');
  const [judicialPasteData,setJudicialPasteData]=useState('');
  const pasteHeaders=judicialPaste?judicialPasteHeaders:adminPasteHeaders;
  const setPasteHeaders=judicialPaste?setJudicialPasteHeaders:setAdminPasteHeaders;
  const pasteData=judicialPaste?judicialPasteData:adminPasteData;
  const setPasteData=judicialPaste?setJudicialPasteData:setAdminPasteData;
  const [pasteMissing,setPasteMissing]=useState<{line:number;missing:string[]}[]>([]);
  const [csvRevision,setCsvRevision]=useState(0);
  const [csvError,setCsvError]=useState('');
  const [csvImporting,setCsvImporting]=useState(false);
  const importingBatch=useRef(false);
  const [batchProgress,setBatchProgress]=useState({done:0,total:0});
  const [completeTable,setCompleteTable]=useState('');
  const [completeTableMissing,setCompleteTableMissing]=useState<{line:number;missing:string[]}[]>([]);
  const analyzeCompleteTable=(allowTrailingBlanks=false)=>{
    setCsvSource(null);setCsvError('');setCompleteTableMissing([]);
    try{
      if(new Blob([completeTable]).size>5*1024*1024)throw Error('Os dados devem ter até 5 MB.');
      const prepared=prepareCompleteTaskPaste(completeTable,allowTrailingBlanks);
      if(!prepared.source){setCompleteTableMissing(prepared.missing);return;}
      validateCsvSource(prepared.source);
    }catch(e){setCsvError(e instanceof Error?e.message:'Não foi possível ler a tabela colada.');}
  };
  const validateCsvSource=(content:string)=>{
    setCsvError('');setCsvSource(null);
    try{
      if(!content.trim())throw Error('Cole o cabeçalho e pelo menos uma linha do CSV.');
      if(new Blob([content]).size>5*1024*1024)throw Error('O CSV deve ter até 5 MB.');
      const rows=readAdministrativeCsv(content);
      if(rows.length<2||!csvHeaderCandidates(rows).length)throw Error('CSV sem títulos e registros suficientes para associação.');
      const detectedJudicial=isJudicialAgreementCsv(rows[suggestCsvHeaderLine(rows)-1]||[]);
      if(judicialPaste&&!detectedJudicial)throw Error('Use os cabeçalhos exclusivos de Acordo Jurídico.');
      if(!judicialPaste&&detectedJudicial)throw Error('Selecione Acordo Jurídico antes de importar este modelo.');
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
  const importCsv=async(batch:ProcessTask[]):Promise<number>=>{if(importingBatch.current)return 0;importingBatch.current=true;setCsvImporting(true);setBatchProgress({done:0,total:batch.length});let done=0;const created:ProcessTask[]=[];try{for(const process of batch){const duplicates=findDuplicateProcesses(process,[...existingTasks,...created],stages);if(duplicates.length)throw Error(formatDuplicateProcessMessage(duplicates[0])+' '+done+' registro(s) incluído(s).');if(existingTasks.some(current=>current.processNumber===process.processNumber||current.csvImport?.key===process.csvImport?.key))throw Error('Processo já cadastrado: '+process.processNumber+'. '+done+' registro(s) incluído(s).');let committed:ProcessTask;try{committed=await onCreateTask(process);}catch(error){throw Error('Cadastro interrompido após '+done+' registro(s) confirmado(s). '+describeProcessCreationFailure(error));}created.push(committed);done++;setBatchProgress({done,total:batch.length});}return done;}finally{importingBatch.current=false;setCsvImporting(false);}};
  // Concluir é uma intenção explícita da abertura atual, nunca restaurada de rascunho antigo.
  const [completionRequested,setRegisterCompleted]=useState(false);
  const completionAllowed=!duplicateSource&&canRegisterCompletedManually(category);
  const registerCompleted=completionAllowed&&completionRequested;
  useEffect(()=>{if(!completionAllowed)setRegisterCompleted(false);},[completionAllowed]);
  const [processNumber] = useState(() => nextProcessNumber(existingTasks));
  const [selectedClientBlocks] = useSessionDraftState<string[]>(currentUser.id,draftScope,'selectedClientBlocks',[]);

  const [customValues,setCustomValues]=useSessionDraftState<Record<string,string>>(currentUser.id,draftScope,'customValues',{});
  const [clientId, setClientId] = useSessionDraftState(currentUser.id,draftScope,'clientId',duplicateSource?.clientId||'');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving,setSaving] = useState(false);
  const [workRows,setWorkRows]=useState(getCompanyWorks);
  useEffect(()=>{
    const refresh=()=>setWorkRows(getCompanyWorks());
    const onStorage=(event:StorageEvent)=>{
      if(event.key===null||event.key===COMPANY_WORKS_SETTINGS_KEY)refresh();
    };
    window.addEventListener(COMPANY_WORKS_UPDATED_EVENT,refresh);
    window.addEventListener('storage',onStorage);
    return()=>{
      window.removeEventListener(COMPANY_WORKS_UPDATED_EVENT,refresh);
      window.removeEventListener('storage',onStorage);
    };
  },[]);
  const [saleNumber, setSaleNumber] = useSessionDraftState(currentUser.id,draftScope,'saleNumber','');
  const [lookupWork, setLookupWork] = useSessionDraftState(currentUser.id,draftScope,'lookupWork','');
  const [registry, setRegistry] = useState<CadastroVenda | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [saleLookupHint,setSaleLookupHint]=useState('');
  const [syncedMatch,setSyncedMatch]=useState<{key:string;source:string}|null>(null);
  const saleLookupSequence=useRef(0);
  const sheetFilledFields=useRef<string[]>([]);

  // 3 Categorias Obrigatórias


  // Resumo e dados do cliente (Preenchimento opcional)
  const [clientName, setClientName] = useSessionDraftState(currentUser.id,draftScope,'clientName',duplicateSource?.clientName||'');
  const [clientDoc, setClientDoc] = useSessionDraftState(currentUser.id,draftScope,'clientDoc',duplicateSource?.clientDoc||'');
  const [enterprise, setEnterprise] = useSessionDraftState(currentUser.id,draftScope,'enterprise','');
  const [loteamento, setLoteamento] = useSessionDraftState(currentUser.id,draftScope,'loteamento',duplicateSource?.loteamento||'');
  const [cci,setCci]=useSessionDraftState(currentUser.id,draftScope,'cci','');
  const [quadra, setQuadra] = useSessionDraftState(currentUser.id,draftScope,'quadra',duplicateSource?.quadra||'');
  const [lote, setLote] = useSessionDraftState(currentUser.id,draftScope,'lote',duplicateSource?.lote||'');
  const [companySpe, setCompanySpe] = useSessionDraftState(currentUser.id,draftScope,'companySpe','');

  const [currentAssignee, setCurrentAssignee] = useSessionDraftState(currentUser.id,draftScope,'currentAssignee',currentUser.id);
  const categoryAssignee=assignedByCategory[category];
  const personState=usePersonDirectory();
  const personDirectory=personState?.directory??users.map(u=>({...u,active:true}));
  const chosenPerson=resolveDirectoryPerson(personDirectory,currentAssignee);
  const [department, setDepartment] = useSessionDraftState(currentUser.id,draftScope,'department',currentUser.department);
  const [openedAt, setOpenedAt] = useSessionDraftState(currentUser.id,draftScope,'openedAt',new Date().toISOString().slice(0, 16));
  const [expectedEndAt, setExpectedEndAt] = useSessionDraftState(currentUser.id,draftScope,'expectedEndAt',
    ''
  );
  const [currentStageId, setCurrentStageId] = useSessionDraftState(currentUser.id,draftScope,'currentStageId',initialRegistrationStage(stages)?.id||'');
  const eligibleRegistrationStages=registrationStages(stages);
  const resolvedRegistrationStage=resolveRegistrationStage(stages,currentStageId);
  useEffect(()=>{
    if(resolvedRegistrationStage&&resolvedRegistrationStage.id!==currentStageId)setCurrentStageId(resolvedRegistrationStage.id);
  },[resolvedRegistrationStage,currentStageId,setCurrentStageId]);
  const [description] = useSessionDraftState(currentUser.id,draftScope,'description','');
  const [terminationReason,setTerminationReason]=useSessionDraftState(currentUser.id,draftScope,'terminationReason',duplicateSource?.terminationReason||'');
  const [notes] = useSessionDraftState(currentUser.id,draftScope,'notes','');

  // Datas de identificação permanecem automáticas e disponíveis às abas especializadas.
  const [saleDate,setSaleDate]=useSessionDraftState<string>(currentUser.id,draftScope,'saleDate','');
  const [calculationDate,setCalculationDate]=useSessionDraftState<string>(currentUser.id,draftScope,'calculationDate',new Date().toISOString().slice(0,10));

  // MODO CORRENTE: a fonte canônica de cadastro é a planilha vinculada.
  // Consulta somente a planilha Google autorizada.
  // Cada pesquisa exige Venda + Obra na MESMA linha e não mistura resultados de fontes diferentes.
  const normalizedLookupWork=React.useMemo(()=>lookupWorkCode(lookupWork,workRows),[lookupWork,workRows]);
  const lookupSignature=[category,normalizedLookupWork,saleWorkKey(saleNumber)].join('|');
  const sourceConfigured=Boolean(getCadastroSourceConfig()?.spreadsheetId||spreadsheetId);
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
      setQuadra('');setLote('');setSaleDate('');setCci('');setTerminationReason('');
    }
    setRegistry(null);setSyncedMatch(null);
  };
  const handleLookup=async()=>{
    if(!saleNumber.trim()||!lookupWork.trim()){
      setSaleLookupHint('Informe Venda e Obra para consultar a planilha vinculada.');
      return;
    }
    const sequence=++saleLookupSequence.current;
    setLookupLoading(true);
    setSaleLookupHint('Consultando a planilha vinculada à categoria...');
    setFormError(null);
    setRegistry(null);
    setSyncedMatch(null);
    try{
      const workCode=lookupWorkCode(lookupWork);
      const found=await lookupSyncedSale(category,workCode,saleNumber,{
        googleToken:accessToken,googleSpreadsheetId:spreadsheetId
      });
      if(sequence!==saleLookupSequence.current)return;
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
      setCci(String(Object.entries(found.fields).find(([key])=>key.trim().toUpperCase()==='CCI')?.[1]??''));
      setLote(found.lote);
      setSaleDate(found.saleDate?normalizeSaleDate(found.saleDate):'');
      setRegistry(fields);
      setTerminationReason(importedTerminationReason(fields));
      setSyncedMatch({key:[category,lookupWorkCode(lookupWork),saleWorkKey(saleNumber)].join('|'),source:found.source});
      setSaleLookupHint(found.source+': Venda '+found.sale+' / Obra '+found.work+' localizada. Dados cadastrais preenchidos a partir da linha correspondente; confira antes de salvar.');
    }catch(error){
      if(sequence!==saleLookupSequence.current)return;
      setSaleLookupHint(error instanceof Error?error.message:'Consulta à planilha indisponível.');
    }finally{
      if(sequence===saleLookupSequence.current)setLookupLoading(false);
    }
  };

  useEffect(()=>{
    // Cancela pesquisas anteriores para não aplicar dados de outra venda ou obra.
    const sequence=++saleLookupSequence.current;
    if(!saleNumber.trim()||!lookupWork.trim()){
      setSaleLookupHint('Informe Venda e Obra para consultar os dados sincronizados.');
      setRegistry(null);setSyncedMatch(null);setLookupLoading(false);
      return;
    }
    const timer=window.setTimeout(()=>{
      if(sequence!==saleLookupSequence.current)return;
      void handleLookup();
    },650);
    return()=>{window.clearTimeout(timer);saleLookupSequence.current++;};
  },[saleNumber,lookupWork,category,accessToken,spreadsheetId]);

  const handleAssigneeChange = (id: string) => {
    const selected = resolveDirectoryPerson(personDirectory,id);
    if(selected){setCurrentAssignee(selected.id);setDepartment(selected.department);}
  };

  // Nome padronizado e atualizado automaticamente conforme os dados do cadastro.
  const taskName = standardTaskName({clientId,clientName,quadra,lote,loteamento,customFields:{...customValues,Venda:saleNumber}});
  // Duplicidade de Obra + Venda é obrigatória mesmo com a planilha indisponível.
  const lookupConfirmed=Boolean(syncedMatch&&syncedMatch.key===lookupSignature&&!lookupLoading);
  // Mesmo sem resposta da planilha, impedir duplicação no Firestore pela identidade
  // informada no formulário: Obra + Venda. A busca externa não é pré-requisito.
  const duplicateAssessmentInput=React.useMemo(()=>({
    clientId,clientName,clientDoc,enterprise:lookupConfirmed?(enterprise||lookupWork):(lookupWork||enterprise),
    loteamento,quadra,lote,companySpe,category,
    customFields:{...(lookupConfirmed?registry||{}:{}),...customValues,Venda:saleNumber,Obra:lookupWork||enterprise},
    processNumber
  }),[clientId,clientName,clientDoc,enterprise,lookupConfirmed,lookupWork,loteamento,quadra,lote,companySpe,category,registry,customValues,saleNumber,processNumber]);
  // Somente identidades fortes impedem novo cadastro; evidência parcial
  // recebe alerta não bloqueante para conferência antes de prosseguir.
  const searchSimilar=React.useMemo(()=>prepareSimilarProcessSearch(existingTasks,stages,workRows),[existingTasks,stages,workRows]);
  const deferredDuplicateInput=React.useDeferredValue(duplicateAssessmentInput);
  const duplicatePreviewPending=deferredDuplicateInput!==duplicateAssessmentInput;
  const duplicateAssessments=React.useMemo(()=>searchSimilar(deferredDuplicateInput),[searchSimilar,deferredDuplicateInput]);
  // Não exibir um bloqueio/resultado referente a dados que já foram editados.
  const duplicateCandidates=React.useMemo(()=>duplicatePreviewPending?[]:duplicateAssessments.filter(match=>match.requiresBlock),[duplicateAssessments,duplicatePreviewPending]);
  const possibleDuplicates=React.useMemo(()=>duplicatePreviewPending?[]:duplicateAssessments.filter(match=>!match.requiresBlock),[duplicateAssessments,duplicatePreviewPending]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(saving||csvImporting)return;
    if(personState?.ready===false){setFormError('Aguarde a confirmação do diretório de responsáveis.');return;}
    if(!categoryAssignee&&!chosenPerson){setFormError('Selecione um responsável ativo no diretório.');return;}
    // A prévia pode estar atrasada enquanto o usuário digita. Revalidar com
    // os dados atuais antes de criar, sem depender de resultado em cache.
    const currentDuplicates=findDuplicateProcesses(duplicateAssessmentInput,existingTasks,stages);
    if(currentDuplicates.length){setFormError(formatDuplicateProcessMessage(currentDuplicates[0]));return;}
    const selectedWork=findCompanyWork(enterprise||lookupWork,'workCode');
    if(isCommissionCompany(companySpe)&&(!selectedWork||!isCommissionWork(selectedWork))){setFormError('Selecione a unidade IPARATYH pelo código de obra antes de salvar a venda de comissão.');return;}
    if(duplicateSource&&(!targetModality||!selectedWork||!saleNumber.trim()||lookupWorkCode(lookupWork)!==lookupWorkCode(selectedWork.workCode)||isCommissionWork(selectedWork)!==(targetModality==='intermediacao'))){setFormError('Informe a venda e selecione uma obra da modalidade '+saleModalityLabel(targetModality)+' antes de confirmar a cópia.');return;}
    const saleClassification=selectedWork?{'Tipo de venda':isCommissionWork(selectedWork)?'Comissão':'SPE'}:{};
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
    const stageObj = resolveRegistrationStage(stages,currentStageId);
    if(!stageObj){setFormError('Configure uma etapa de cadastro em aberto antes de cadastrar. Etapas finais, canceladas, de aprovação, pagamento ou arquivo não podem ser a etapa inicial.');return;}

    const newTaskBase: ProcessTask = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `task-${Date.now()}`,
      processNumber: processNumber.trim(),
      customFields: { ...(lookupConfirmed ? registry || {} : {}), ...customValues, ...saleClassification, ...(duplicateSource?{'Processo de origem':duplicateSource.processNumber}:{}), 'CCI':cci.trim(), 'Venda': saleNumber, 'Obra': lookupWork || enterprise, 'Origem do cadastro': lookupConfirmed ? syncedMatch!.source : 'Cadastro manual — planilha não confirmada', 'Conferência da planilha': lookupConfirmed ? 'Confirmada' : 'Pendente', ...(loteamentoPendente?{'Conferência do loteamento':'Pendente — não consta no catálogo'}:{}), ...(saleDate?{'Data da venda':saleDate}:{}) },
      ...(duplicateSource&&targetModality?{saleModality:targetModality}:{}),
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
      currentAssignee:categoryAssignee?.name||chosenPerson?.name||currentUser.name,
      currentAssigneeId:categoryAssignee?.id||chosenPerson?.id||currentUser.id,
      assignedAt: nowIso,
      department:categoryAssignee?.department??chosenPerson?.department??currentUser.department,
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
      terminationReason:terminationReason.trim(),
      notes: notes.trim() || undefined,
      currentStageId: stageObj.id,
      currentStageStartedAt: nowIso,
      currentStageDeadlineAt: deadline48hIso,
      isOverdueEver: false,
      timers: [
        {
          id: `timer-${Date.now()}`,
          stageId: stageObj.id,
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
        content: duplicateSource?`Processo originado da duplicação de ${duplicateSource.processNumber} para ${saleModalityLabel(targetModality)} por ${currentUser.name}. Timer de 48h iniciado.`:`Processo cadastrado na categoria "${category}" por ${currentUser.name}. Timer de 48h iniciado.`,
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
          reason: duplicateSource?`Duplicação de ${duplicateSource.processNumber}: ${saleModalityLabel(targetModality)}.`:`Abertura de processo: ${category}.`,
          newDeadline: deadline48hIso,
        },
      ],
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          timestamp: nowIso,
          user: currentUser.name,
          action: duplicateSource?'Duplicação de Processo':'Criação de Processo',
          ...(duplicateSource?{previousValue:duplicateSource.processNumber}:{}),
          newValue: `Processo ${processNumber} (${category}) criado com sucesso para o cliente ${clientName}.`,
        },
      ],
    };

    setSaving(true);
    try{
      const record=registerCompleted?completeProcessRecord(newTask,stages,currentUser):newTask;
      const committed=await onCreateTask(record);
      clearSessionDraftScope(currentUser.id,draftScope);
      if((inProcessView||openAfterSave.current)&&onOpenExistingTask)onOpenExistingTask(committed);else onClose();
    }catch(err){
      setFormError(describeProcessCreationFailure(err)+' O rascunho foi mantido nesta aba.');
    }finally{setSaving(false);}
  };

  return (
    <div className={inProcessView?"flowtask-process ft-process-fullscreen fixed inset-0 z-20 flex bg-[#f5f7fb]":"flowtask-form-overlay fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-1 overflow-hidden"}>
      <div className={inProcessView?"ft-process-layout ft-globe-shell ft-process-registration-view relative z-10 flex h-full min-w-0 w-full flex-col overflow-hidden":"ft-new-process-modal ft-matrix-modal ft-compact-registration ft-globe-shell rounded-xl border flex flex-col overflow-hidden"}>
        <header className="ft-new-process-header flex items-center justify-between gap-3 px-4 py-2 shrink-0"><div className="flex min-w-0 items-center gap-3"><span className="ft-compact-header-icon"><Plus className="h-5 w-5" aria-hidden="true"/></span><div className="min-w-0"><h2 className="font-black">{duplicateSource?"Duplicar processo":"Novo processo"}</h2><p className="text-xs">{processNumber} · Dados do cliente e imóvel</p></div></div><WindowGlobe/><button type="button" disabled={saving||csvImporting} onClick={onClose} aria-label="Fechar"><X className="w-5 h-5"/></button></header>
        {inProcessView&&<div className="ft-process-fixed-header px-4 py-2"><div className="ft-process-tabs flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2"><strong className="ft-navigation-tab ft-settings-tab-active rounded-lg px-3 py-2 text-sm">Resumo e dados do cliente</strong><span className="text-xs font-semibold text-rose-500">Cadastro não salvo</span><span className="text-xs">Preencha os dados disponíveis; após salvar, as demais abas do processo estarão habilitadas.</span></div></div>}
        <form noValidate onSubmit={handleSubmit} className="ft-new-process-body flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className={inProcessView?"ft-process-unified-surface flex-1 min-h-0 overflow-y-auto px-4 py-3":"ft-matrix-scroll"}><div className="ft-matrix-content space-y-2">
            <RegistrationDataLists/>
            {duplicateSource&&<section className="rounded-lg border border-indigo-400 p-3 text-xs space-y-2" aria-label="Prévia de duplicação"><p><strong>Processo de origem: {duplicateSource.processNumber} · Nova modalidade: {saleModalityLabel(targetModality)}</strong></p><p>Dados do cliente e imóvel copiados para conferência. Informe o número da venda de destino e selecione sua obra; pagamentos, valores, documentos e aprovações anteriores não são copiados.</p><label className="ft-matrix-field"><span>Obra de destino ({saleModalityLabel(targetModality)})</span><select className="rounded border p-2 text-xs" value={getCompanyWorks().some(row=>row.workCode===enterprise&&isCommissionWork(row)===(targetModality==='intermediacao'))?enterprise:''} onChange={e=>{const row=findCompanyWork(e.target.value,'workCode');++saleLookupSequence.current;clearPreviousSheetMatch();setLookupWork(row?.workCode||'');setEnterprise(row?.workCode||'');setCompanySpe(row?.company||'');setCustomValues(row?companyWorkMetadata(row):{});}}><option value="">Selecione a obra correspondente</option>{workRows.filter(row=>isCommissionWork(row)===(targetModality==='intermediacao')).map(row=><option key={row.workCode} value={row.workCode}>{row.workCode} — {row.workName||row.company}</option>)}</select></label></section>}
            <div className="ft-matrix-identity border rounded-lg p-2 flex flex-wrap items-center gap-2"><strong className="text-xs">Nome da tarefa:</strong><span className="text-sm font-bold break-words" aria-live="polite">{taskName||'Identificação incompleta'}</span><button type="button" className="ml-auto rounded border px-2 py-1 text-xs" onClick={()=>void navigator.clipboard.writeText(taskName||processNumber)}>Copiar</button></div>
            <div className="ft-matrix-top ft-compact-category">          <div data-neon-stage="category" className="ft-new-process-neon bg-slate-50 border border-slate-200 rounded-xl p-4">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              Categoria do processo *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                    disabled={csvImporting||saving}
                    onClick={() => {if(cat.id!==category){setCategory(cat.id);setCsvSource(null);setPasteMissing([]);setCsvError('');}}}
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

          

</div>
            <div className="ft-matrix-grid ft-compact-primary"><div data-neon-stage="identity" className="ft-new-process-neon ft-compact-search-strip rounded-lg border p-2">
            <div className="ft-compact-search-title"><strong>Consultar cadastro</strong><details><summary>Ajuda</summary><p className="text-xs">Informe o número da venda e o código da obra (ex.: A5). A consulta não altera a planilha. Sem confirmação, o cadastro manual fica com conferência pendente e não é incluído automaticamente na planilha.</p></details></div>
            <div className="ft-compact-lookup-fields grid gap-2">
              <input list={catalogListId("saleNumber")} aria-label="Número da venda" placeholder="Nº da venda" value={saleNumber} onChange={e => {++saleLookupSequence.current;clearPreviousSheetMatch();setSaleNumber(e.target.value);}} className="p-2 rounded border border-indigo-200 text-sm" />
              <div>
                <input list="ft-synced-work-options" aria-label="Obra" placeholder="Código da obra" value={lookupWork} onChange={e=>{++saleLookupSequence.current;clearPreviousSheetMatch();setLookupWork(e.target.value);}} onBlur={()=>{
                  const code=lookupWorkCode(lookupWork);
                  if(code&&code!==lookupWork)setLookupWork(code);
                  const row=findCompanyWork(code,'workCode');
                  if(row&&isCommissionWork(row)&&!lookupConfirmed){
                    setEnterprise(row.workCode);
                    setCompanySpe(row.company);
                    setCustomValues(prev=>({...prev,...companyWorkMetadata(row)}));
                  }
                }} className="w-full p-2 rounded border border-indigo-200 text-sm" />
                <datalist id="ft-synced-work-options">{workRows.map(row=><option key={row.workCode} value={row.workCode} label={(row.workName||row.loteamento||row.company)+(isCommissionWork(row)?' — COMISSÃO':'')}/>)}</datalist>
                {normalizedLookupWork&&<p className="mt-1 text-xs">Código consultado na planilha: <strong>{normalizedLookupWork}</strong></p>}
              </div>
              <button type="button" disabled={lookupLoading||!saleNumber.trim()||!lookupWork.trim()} onClick={()=>void handleLookup()} className="bg-indigo-700 disabled:opacity-50 text-white rounded p-2 text-sm font-bold">{lookupLoading ? 'Consultando...' : 'Buscar'}</button>
            </div>
            {lookupConfirmed ? <p role="status" className="ft-compact-search-status">✓ Cadastro localizado na {syncedMatch?.source}. Confira os dados preenchidos.</p> : !sourceConfigured ? <p role="status" className="ft-compact-search-status">Sem planilha vinculada · cadastro manual disponível.</p> : saleNumber.trim()&&lookupWork.trim() ? <div className="ft-compact-search-status"><span role="status">{lookupLoading?'Consultando planilha…':'Conferência pendente · cadastro manual disponível.'}</span>{!lookupLoading&&saleLookupHint&&<details><summary>Detalhes</summary><p>{saleLookupHint}</p><p>Nenhuma inclusão automática será realizada sem confirmação.</p></details>}</div> : null}
          </div><section className="ft-matrix-module ft-compact-client rounded-lg border p-3"><h3><User className="h-4 w-4" aria-hidden="true"/> Dados do cliente</h3><div className="ft-compact-client-fields"><label className="ft-matrix-field"><span className={!clientName.trim()?"ft-summary-pending":undefined}>Nome completo{!clientName.trim()?" · Pendente":""}</span><input type="text" value={clientName} onChange={e=>setClientName(e.target.value)} list={catalogListId("clientName")} className="rounded border p-1 text-xs"/></label><label className="ft-matrix-field"><span className={!clientId.trim()?"ft-summary-pending":undefined}>ID do cliente{!clientId.trim()?" · Pendente":""}</span><input type="text" value={clientId} onChange={e=>setClientId(e.target.value)} list={catalogListId("clientId")} className="rounded border p-1 text-xs"/></label><label className="ft-matrix-field"><span>CPF/CNPJ (opcional)</span><CpfCnpjInput aria-label="CPF ou CNPJ do titular" value={clientDoc} onValueChange={setClientDoc} list={catalogListId("clientDoc")} className="rounded border p-1 text-xs"/></label></div></section><section className="ft-matrix-module ft-compact-property rounded-lg border p-3"><h3><Building className="h-4 w-4" aria-hidden="true"/> Dados do imóvel</h3><div className="ft-compact-company"><CompanyWorkFields company={companySpe} work={enterprise} loteamento={loteamento}
                  onLoteamentoChange={setLoteamento}
                  onCompanyChange={setCompanySpe} onWorkChange={setEnterprise}
                  onSelect={row=>{++saleLookupSequence.current;setLookupWork(row.workCode);setRegistry(null);setSyncedMatch(null);setCompanySpe(row.company);setEnterprise(row.workCode);setCustomValues(prev=>({...prev,...companyWorkMetadata(row)}));}} /></div><div className="ft-compact-property-fields"><label className="ft-matrix-field"><span className={!quadra.trim()?"ft-summary-pending":undefined}>Quadra{!quadra.trim()?" · Pendente":""}</span><input type="text" value={quadra} onChange={e=>setQuadra(e.target.value)} list={catalogListId("quadra")} className="rounded border p-1 text-xs"/></label><label className="ft-matrix-field"><span className={!lote.trim()?"ft-summary-pending":undefined}>Lote{!lote.trim()?" · Pendente":""}</span><input type="text" value={lote} onChange={e=>setLote(e.target.value)} list={catalogListId("lote")} className="rounded border p-1 text-xs"/></label><label className="ft-matrix-field"><span>CCI (opcional)</span><input type="text" value={cci} onChange={e=>setCci(e.target.value)} className="rounded border p-1 text-xs"/></label></div><label className="ft-matrix-field"><span>Data da venda</span><input type="date" value={saleDate} onChange={e=>setSaleDate(e.target.value)}  className="rounded border p-1 text-xs"/></label></section></div>
            <label className="ft-matrix-field rounded-lg border p-2"><span className={!terminationReason.trim()?"ft-summary-pending":undefined}>Motivo do distrato{!terminationReason.trim()?" · Pendente":""}</span><TerminationReasonSelect value={terminationReason} onChange={setTerminationReason}/></label>
            <details className="ft-compact-details rounded-lg border"><summary>Opções complementares · operação e prazos</summary><div className="ft-compact-extra-grid"><section className="ft-matrix-module rounded-lg border p-2"><h3>03 · Operação</h3><label className="ft-matrix-field"><span>Etapa inicial</span><SearchableSelect value={resolvedRegistrationStage?.id||''} onChange={e=>setCurrentStageId(e.target.value)} className="rounded border p-1 text-xs">{eligibleRegistrationStages.map(st=><option key={st.id} value={st.id}>{st.name}</option>)}</SearchableSelect></label><label className="ft-matrix-field"><span>Responsável</span><SearchableSelect value={categoryAssignee?.id||chosenPerson?.id||''} disabled={Boolean(categoryAssignee)||personState?.ready===false} onChange={e=>handleAssigneeChange(e.target.value)} className="rounded border p-1 text-xs"><option value="" disabled>Selecione um responsável</option>{personDirectory.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{directoryPersonLabel(p)}</option>)}</SearchableSelect></label><label className="ft-matrix-field"><span>Departamento</span><input readOnly value={categoryAssignee?.department||department} className="rounded border p-1 text-xs"/></label><label className="ft-matrix-field"><span>Nº do processo</span><input readOnly value={processNumber} className="rounded border p-1 text-xs font-mono"/></label></section><section className="ft-matrix-module rounded-lg border p-2"><h3>04 · Datas e prazos</h3><label className="ft-matrix-field"><span>Abertura (data e hora)</span><input type="datetime-local" value={openedAt} onChange={e=>setOpenedAt(e.target.value)}  className="rounded border p-1 text-xs"/></label><label className="ft-matrix-field"><span>Data de cálculo</span><input type="date" value={calculationDate} onChange={e=>setCalculationDate(e.target.value)}  className="rounded border p-1 text-xs"/></label><label className="ft-matrix-field"><span>Prazo final</span><input type="datetime-local" value={expectedEndAt} onChange={e=>setExpectedEndAt(e.target.value)}  className="rounded border p-1 text-xs"/></label><p className="text-xs">Data de cálculo: referência para IPTU proporcional.</p></section></div></details>
            <div className="ft-matrix-status border rounded-lg p-2 flex flex-wrap items-center gap-2 text-xs"><span>Planilha: {lookupConfirmed?'Confirmada':lookupLoading?'Consultando':'Pendente'}</span><span>Duplicidades: {duplicatePreviewPending?'Verificando…':duplicateCandidates.length?'Cadastro bloqueado':possibleDuplicates.length?'Conferir semelhanças':'Nenhuma forte identificada'}</span><span>SLA inicial: {registerCompleted?'Registro concluído':'48 horas úteis'}</span>{completionAllowed?<label className="flex items-center gap-2 ml-auto"><input type="checkbox" checked={registerCompleted} onChange={e=>setRegisterCompleted(e.target.checked)}/>Registrar como concluído</label>:<span className="ml-auto font-semibold">Cadastro em aberto — a conferência financeira será exigida somente na finalização.</span>}</div>
            {duplicateCandidates.length>0&&<section role="alert" aria-live="assertive" className="rounded-xl border-2 border-rose-500 bg-rose-50 p-4 text-rose-950 space-y-2">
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

                      {!duplicateSource&&<details className="ft-compact-details rounded-lg border"><summary>Importar processos em lote — vários de uma vez</summary><section data-neon-stage="import" className="ft-new-process-neon rounded-xl border border-indigo-300 bg-indigo-50/70 p-4 space-y-3">
            <h3 className="text-sm font-bold text-indigo-950">Cadastro em lote — adicionar vários processos</h3>
            <section aria-label="Colar tabela completa de novos processos" className="space-y-2 rounded-lg border border-indigo-200 p-3">
              <label htmlFor="ft-batch-table" className="block text-sm font-bold">Colar tabela completa (cabeçalhos + processos)</label>
              <p className="text-xs">Copie todas as linhas do Excel, Sheets ou uma tabela Markdown. Cada linha representa um processo independente; mantenha as células vazias.</p>
              <textarea id="ft-batch-table" rows={7} value={completeTable} disabled={csvImporting||saving} onChange={e=>{setCompleteTable(e.target.value);setCompleteTableMissing([]);setCsvSource(null);setCsvError('');}} placeholder="Cole os cabeçalhos e todas as linhas em uma única operação." className="w-full min-w-0 rounded border p-3 font-mono text-xs"/>
              <button type="button" disabled={csvImporting||saving||!completeTable.trim()} onClick={()=>analyzeCompleteTable()} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Analisar todos os processos</button>
              {!!completeTableMissing.length&&<div role="alert" className="rounded border border-amber-400 p-2 text-xs"><strong>{completeTableMissing.length} linha(s) com células finais ausentes.</strong><p>Confira se não faltam células no meio da linha.</p>{completeTableMissing.slice(0,10).map(row=><p key={row.line}>Linha {row.line}: {row.missing.join(' · ')}</p>)}<button type="button" disabled={csvImporting||saving} onClick={()=>analyzeCompleteTable(true)} className="rounded border p-2 font-bold">Confirmar somente células finais vazias</button></div>}
            </section>
            {batchProgress.total>0&&<p role="status" className="text-xs font-semibold">Processos confirmados: {batchProgress.done} de {batchProgress.total}{csvImporting?' — importando…':''}</p>}
            <section aria-label="Cadastrar tarefa por cabeçalhos e dados" className="ft-matrix-paste rounded-lg border border-indigo-200 p-2">
              <h4 className="text-xs font-bold text-indigo-950">Cadastro direto da planilha — sem arquivo CSV</h4>
              <p className="text-xs text-indigo-800">Cole primeiro os cabeçalhos e depois uma ou mais linhas de dados na mesma ordem. O padrão de {judicialPaste?30:37} colunas para {judicialPaste?'Acordo Jurídico':'Distrato administrativo'} já está disponível. Preserve as tabulações, inclusive as células vazias.</p>
              <div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor="ft-task-paste-headers" className="text-xs font-bold text-indigo-950">1. Cabeçalhos</label><button type="button" disabled={csvImporting||saving} onClick={()=>{setPasteHeaders(judicialPaste?JUDICIAL_TASK_PASTE_HEADERS:TASK_PASTE_HEADERS);setPasteMissing([]);setCsvSource(null);setCsvError('');}} className="rounded border px-2 py-1 text-xs font-semibold">Restaurar cabeçalhos padrão</button></div>
              <textarea id="ft-task-paste-headers" rows={3} value={pasteHeaders} disabled={csvImporting||saving} onChange={e=>{setPasteHeaders(e.target.value);setPasteMissing([]);setCsvSource(null);setCsvError('');}} className="w-full rounded-lg border border-indigo-200 bg-white p-3 font-mono text-xs text-slate-900"/>
              <label htmlFor="ft-task-paste-data" className="block text-xs font-bold text-indigo-950">2. Dados dos processos (uma linha por processo)</label>
              <textarea id="ft-task-paste-data" rows={6} value={pasteData} disabled={csvImporting||saving} onChange={e=>{setPasteData(e.target.value);setPasteMissing([]);setCsvSource(null);setCsvError('');}} placeholder="Cole aqui todas as linhas de dados copiadas da planilha (sem repetir os cabeçalhos)." className="w-full rounded-lg border border-indigo-200 bg-white p-3 font-mono text-xs text-slate-900"/>
              <button type="button" disabled={csvImporting||saving||!pasteHeaders.trim()||!pasteData.trim()} onClick={()=>analyzeTaskPaste()} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Analisar linhas dos processos</button>
              {pasteMissing.length>0&&<div role="alert" className="space-y-2 rounded border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950"><strong>{pasteMissing.length} linha(s) com menos valores que cabeçalhos.</strong><p>Confira se foram omitidas apenas as células do final. Se faltar uma célula intermediária, corrija a colagem antes de continuar.</p><ul className="max-h-36 overflow-auto list-disc pl-4">{pasteMissing.slice(0,10).map(row=><li key={row.line}>Linha {row.line}: {row.missing.join(' · ')}</li>)}</ul><button type="button" disabled={csvImporting||saving} onClick={()=>analyzeTaskPaste(true)} className="rounded border border-amber-600 px-3 py-2 font-bold">Confirmar células finais vazias e analisar</button></div>}
            </section>
            <p className="text-xs text-indigo-800">Selecione um arquivo CSV ou cole o conteúdo copiado da planilha (colunas separadas por ponto e vírgula, vírgula ou tabulação). Associe as colunas e revise os registros antes de cadastrar. Registros existentes não serão sobrescritos.</p>
            <div className="ft-matrix-csv space-y-2">
            <label className="block space-y-1 text-xs font-semibold text-indigo-950">
              Importar arquivo CSV
              <input type="file" accept=".csv,text/csv" aria-label="Selecionar arquivo CSV de novos processos" disabled={csvImporting||saving} onChange={e=>void readCsv(e.target.files?.[0])} className="block w-full rounded-lg border border-indigo-200 p-2 text-xs"/>
            </label>
            <div className="space-y-2">
              <label htmlFor="ft-paste-process-csv" className="block text-xs font-semibold text-indigo-950">Ou cole os dados CSV diretamente</label>
              <textarea id="ft-paste-process-csv" aria-label="Colar conteúdo CSV de novos processos"
                rows={3} value={csvPastedText} disabled={csvImporting||saving}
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
          </section></details>}

          </div></div>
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
              type="submit" onClick={()=>{openAfterSave.current=inProcessView;}} disabled={saving||csvImporting||duplicateCandidates.length>0}
              className="px-5 py-2.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-md transition active:scale-95 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              {saving?'Salvando no Firestore...':duplicateSource?'Confirmar duplicação':inProcessView?'Salvar processo':'Cadastrar processo'}
            </button>
            {!inProcessView&&onOpenExistingTask&&<button type="submit" disabled={saving||csvImporting||duplicateCandidates.length>0} onClick={()=>{openAfterSave.current=true;}} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Cadastrar e abrir processo</button>}
          </div>

        </form>
      </div>
    </div>
  );
};

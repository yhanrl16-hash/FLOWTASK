import {normalizeProcessFieldLabel} from '../utils/processCustomFieldDeduplication';
import {WindowGlobe} from './holograms/WindowGlobe';
import {changeProcessIdentity} from '../services/processIdentity';
import type {AccountProfile} from '../services/accessPolicy';
import {SearchableSelect} from './SearchableSelect';
import {usePersonDirectory} from './PersonDirectoryContext';
import {directoryPersonLabel,resolveDirectoryPerson} from '../utils/processAssigneeRouting';
import {standardTaskName} from '../utils/processIdentity';
import {preserveImportedIptu} from '../utils/administrativeCsv';
import {normalizeSaleDate} from '../utils/revenueResponsibility';
import {CompanyWorkFields} from './CompanyWorkFields';
import {companyWorkMetadata,lookupWorkCode,findCompanyWork,isCommissionCompany,isCommissionWork} from '../services/companyWorks';
import {companyCorrectionConflictsWithSale} from '../utils/companyWorkCorrection';
import {invalidNewCompanyWorkLink} from '../utils/companyWorkAudit';
import { CpfCnpjInput } from './CpfCnpjInput';
import { clientBlockApplies, clientBlockOptionsForProcess, clientBlockSelectionMatches } from '../services/clientBlocks';
import {CollaborativeProcessScope} from './CollaborativeProcessScope';
import {FinancialSummary} from './FinancialSummary';
import {resolvePaymentAllocations} from '../utils/paymentAllocations';
import {processTerminationReason,terminationReasonPatch} from '../utils/terminationReason';
import {ConfiguredDataLists,ConfiguredProcessFields,TerminationReasonSelect} from './ConfiguredProcessFields';
import {CATEGORIES,catalogListId,snapshotFieldLabels,isConfiguredLoteamento,resolveLoteamentoOption,loteamentoKey} from '../services/formCatalog';
import { NewBadge } from './NewBadge';
import React, { useState } from 'react';
import { useSessionDraftState, clearSessionDraftScope } from '../hooks/useSessionDraftState';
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
  ProcessCategory,
} from '../types';
import {resolveProcessPriority} from '../utils/processPriority';
import { SLA_MS } from '../utils/sla';
import {addWorkingMs,calculateWorkingMsBetween} from '../utils/slaWorkSchedule';

interface EditProcessModalProps {
  task: ProcessTask;
  inline?: boolean;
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
  inline=false,
  stages,
  users,
  currentUser,
  onClose,
  onSaveTask,
  onReloadFromShared,
  onDeleteTask,
}) => {
  const draftScope=`edit-process:${task.id}`;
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
  const [clientId, setClientId] = useSessionDraftState(currentUser.id,draftScope,'clientId',task.clientId || '');
  const [clientName, setClientName] = useSessionDraftState(currentUser.id,draftScope,'clientName',task.clientName);
  const [clientDoc, setClientDoc] = useSessionDraftState(currentUser.id,draftScope,'clientDoc',task.clientDoc);
  const [enterprise, setEnterprise] = useSessionDraftState(currentUser.id,draftScope,'enterprise',task.enterprise);
  const [loteamento, setLoteamento] = useSessionDraftState(currentUser.id,draftScope,'loteamento',task.loteamento || task.enterprise);
  const blockScope={enterprise,loteamento};
  const availableClientBlocks=clientBlockOptionsForProcess(blockScope,selectedClientBlocks);
  const historicalClientBlocks=selectedClientBlocks.filter(block=>!clientBlockApplies(blockScope,block));
  const [cci,setCci]=useSessionDraftState(currentUser.id,draftScope,'cci',String(Object.entries(task.customFields||{}).find(([key])=>key.trim().toUpperCase()==='CCI')?.[1]??''));
  const [quadra, setQuadra] = useSessionDraftState(currentUser.id,draftScope,'quadra',task.quadra);
  const [lote, setLote] = useSessionDraftState(currentUser.id,draftScope,'lote',task.lote);
  const [companySpe, setCompanySpe] = useSessionDraftState(currentUser.id,draftScope,'companySpe',task.companySpe);

  const [currentAssignee, setCurrentAssignee] = useSessionDraftState(currentUser.id,draftScope,'currentAssignee',task.currentAssigneeId||task.currentAssignee);
  const personState=usePersonDirectory();
  const personDirectory=personState?.directory??users.map(u=>({...u,active:true}));
  const chosenPerson=resolveDirectoryPerson(personDirectory,currentAssignee);
  const [department, setDepartment] = useSessionDraftState(currentUser.id,draftScope,'department',task.department);
  const [currentStageId, setCurrentStageId] = useSessionDraftState(currentUser.id,draftScope,'currentStageId',task.currentStageId);
  const [openedAt, setOpenedAt] = useSessionDraftState(currentUser.id,draftScope,'openedAt',safeIsoSlice(task.openedAt));
  const [expectedEndAt, setExpectedEndAt] = useSessionDraftState(currentUser.id,draftScope,'expectedEndAt',safeIsoSlice(task.expectedEndAt));
  const [description, setDescription] = useSessionDraftState(currentUser.id,draftScope,'description',task.description || '');
  const [terminationReason,setTerminationReason]=useSessionDraftState(currentUser.id,draftScope,'terminationReason',processTerminationReason(task));
  const [notes, setNotes] = useSessionDraftState(currentUser.id,draftScope,'notes',task.notes || '');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Cadastro não altera os módulos especializados, nem reaplica seus rascunhos.
  const [calculationDate,setCalculationDate]=useSessionDraftState<string>(currentUser.id,draftScope,'calculationDate',task.processCalculationDate||task.adminCancellationData?.calculationDate||safeIsoSlice(task.openedAt).slice(0,10));
  const [error,setError]=useState('');

  const handleAssigneeChange = (id: string) => {
    const selected = resolveDirectoryPerson(personDirectory,id);
    if(selected){setCurrentAssignee(selected.id);setDepartment(selected.department);}
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(identityBusy)return;
    setError('');
    if(currentAssignee!==(task.currentAssigneeId||task.currentAssignee)&&currentAssignee!==task.currentAssignee&&!chosenPerson){setError('Selecione um responsável ativo no diretório.');return;}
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
    const selectedWork=findCompanyWork(enterprise,'workCode');
    const identityChanged=enterprise!==task.enterprise||companySpe!==task.companySpe;
    if(identityChanged&&isCommissionCompany(companySpe)&&(!selectedWork||!isCommissionWork(selectedWork))){setError('Selecione a unidade IPARATYH pelo código da obra.');return;}
    const saleClassification=selectedWork&&(identityChanged||isCommissionCompany(companySpe)===isCommissionWork(selectedWork))?{'Tipo de venda':isCommissionWork(selectedWork)?'Comissão':'SPE'}:{};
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
    if(terminationReason.trim()!==processTerminationReason(task))changedFields.push('Motivo do distrato: '+processTerminationReason(task)+' → '+terminationReason.trim());
    if (savedTaskName !== task.taskName) changedFields.push(`Nome: "${task.taskName}" → "${savedTaskName}"`);
    if (category !== task.category) changedFields.push(`Categoria: "${task.category}" → "${category}"`);
    if(cci.trim()!==String(Object.entries(task.customFields||{}).find(([key])=>key.trim().toUpperCase()==='CCI')?.[1]??''))changedFields.push('CCI: '+cci.trim());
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
          reason: 'Etapa alterada na edição cadastral',
          previousTimerDurationMs: elapsedMs,
          completedOnTime: !wasOverdue,
          newDeadline: newDeadlineIso,
        },
        ...task.history,
      ];
    }

    const auditEntry = {
      id: `aud-edit-${Date.now()}`,
      taskId: task.id,
      processNumber: processNumber.trim(),
      timestamp: nowIso,
      user: currentUser.name,
      action: 'Edição do cadastro do processo',
      previousValue: `Dados anteriores de ${task.processNumber}`,
      newValue: changedFields.length > 0 ? changedFields.join('; ') : 'Informações salvas',
      details: `Edição efetuada por ${currentUser.name}`,
    };

    // Preservar saldo negativo calculado, sem bloquear a edição do processo.

    const updatedTask: ProcessTask = {
      ...task,
      customFields: {...Object.fromEntries(Object.entries({...task.customFields,...customValues}).filter(([key])=>key.trim().toUpperCase()!=='CCI')),CCI:cci.trim(),...saleClassification},
      clientBlocks: selectedClientBlocks,
      customFieldLabels: {...snapshotFieldLabels(),...task.customFieldLabels},
      taskName: savedTaskName,
      category,
      processType: category,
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
      currentAssignee:chosenPerson?.name||task.currentAssignee,
      currentAssigneeId:chosenPerson?.id||task.currentAssigneeId,
      department:chosenPerson?.department??department,
      priority: task.priority, // Valor transitório recalculado ao salvar.
      openedAt: openedAt&&openedAt!==safeIsoSlice(task.openedAt)?new Date(openedAt).toISOString():task.openedAt,
      processCalculationDate: calculationDate || task.processCalculationDate || safeIsoSlice(task.openedAt),
      expectedEndAt: expectedEndAt&&expectedEndAt!==safeIsoSlice(task.expectedEndAt)?new Date(expectedEndAt).toISOString():task.expectedEndAt,
      description: description.trim(),
      ...(terminationReason.trim()!==processTerminationReason(task)?terminationReasonPatch(task,terminationReason):{}),
      notes: notes.trim() || undefined,
      currentStageId,
      currentStageStartedAt: stageStartedAt,
      currentStageDeadlineAt: stageDeadlineAt,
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

  const formContent=(
    <>
        { !inline && <div className="p-4 sm:p-5 border-b border-slate-200 bg-white text-slate-900 flex items-center justify-between shrink-0">
        {/* Header */}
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
        </div>}
        {inline&&<div className="mb-3 flex flex-wrap items-center gap-2 rounded border border-amber-400 px-3 py-2 text-xs"><strong className="mr-auto">Modo de edição — cadastro do processo</strong><button type="submit" form={'ft-inline-cadastro-'+task.id} disabled={identityBusy} className="rounded bg-emerald-700 px-3 py-1.5 font-bold text-white disabled:opacity-50">Salvar alterações</button><button type="button" disabled={identityBusy} onClick={onClose} className="rounded border px-2 py-1.5 font-semibold">Cancelar</button>{onReloadFromShared&&<button type="button" onClick={()=>{if(window.confirm('Descartar alterações não salvas e recarregar o cadastro atual?'))onReloadFromShared();}} className="rounded border px-2 py-1 font-semibold">Recarregar cadastro atual</button>}</div>}
        {!inline&&<div className="border-b border-slate-200 px-4 py-2 text-xs font-bold">Resumo e dados do cliente</div>}
        {/* Form Body */}
        <form id={inline?'ft-inline-cadastro-'+task.id:undefined} onSubmit={handleSubmit} aria-label="Editar cadastro do processo" className={inline?'ft-summary-inline-edit space-y-3 min-w-0':'flex-1 overflow-y-auto p-4 sm:p-6 space-y-4'}>
          <ConfiguredDataLists/>
          <label className="block text-xs font-semibold text-slate-700">Departamento<input data-collab-field="department" list={catalogListId("department")} aria-label="Departamento" value={department} onChange={e=>setDepartment(e.target.value)} className="mt-1 w-full rounded border border-slate-300 p-2 text-sm"/></label>
          <label className="block text-xs font-semibold">Motivo do distrato<TerminationReasonSelect value={terminationReason} onChange={setTerminationReason}/></label>
          <ConfiguredProcessFields category={category} values={customValues} onChange={setCustomValues}/>
          {/* Campos de origem, inclusive quando não vieram na importação. */}
          {(()=>{const keys=Object.keys(task.customFields||{}).filter(key=>!key.startsWith('extra:')&&!['CCI','STATUS DO PROCESSO DE DISTRATO','STATUS DO PROCESSO','ETAPA ATUAL'].includes(normalizeProcessFieldLabel(task.customFieldLabels?.[key]||key)));
            for(const label of ['USR. CADASTRO','DATA E HORA QUE O ACORDO FOI FEITO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)']){
              if(!keys.some(key=>normalizeProcessFieldLabel(task.customFieldLabels?.[key]||key)===normalizeProcessFieldLabel(label)))keys.push(label);
            }
            return keys.map(key=><label key={key} className="block min-w-0 break-words text-xs font-semibold text-slate-700">
              {task.customFieldLabels?.[key]||key}
              <input aria-label={task.customFieldLabels?.[key]||key} data-collab-field={'customFields.'+key}
                maxLength={4000} value={customValues[key]??''}
                onChange={event=>setCustomValues(prev=>({...prev,[key]:event.target.value}))}
                className="mt-1 w-full rounded border border-slate-300 p-2 text-sm"/>
            </label>);
          })()}
          <p className="text-xs text-slate-500">Valores calculados de IPTU, custas, retenção e provisionado são alterados na fonte financeira. Confira os vínculos Obra/SPE e Venda antes de salvar.</p>
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Dados gerais e categoria */}
          {(
            <div className="space-y-4">
              <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3 space-y-2 ">
                <h3 className="text-xs font-bold text-violet-800">Conferência de bloqueios no Sistema S</h3>
                <p className="text-xs text-slate-600">Marque todos os bloqueios existentes para o titular.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {historicalClientBlocks.length>0&&<p className="col-span-full text-xs text-slate-500">Histórico de outros códigos (preservado): {historicalClientBlocks.join('; ')}</p>}
                  {availableClientBlocks.map(block => <label key={block} className="flex items-start gap-2 text-xs text-slate-800"><input type="checkbox" checked={selectedClientBlocks.some(item=>clientBlockSelectionMatches(blockScope,item,block))} onChange={e => setSelectedClientBlocks(prev => e.target.checked ? [...prev.filter(item=>!clientBlockSelectionMatches(blockScope,item,block)),block] : prev.filter(item=>!clientBlockSelectionMatches(blockScope,item,block)))}/><span>{block}</span></label>)}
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
                    value={chosenPerson?.id||currentAssignee}
                    disabled={personState?.ready===false}
                    onChange={(e) => handleAssigneeChange(e.target.value)}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  >
                    {!chosenPerson&&<option value={currentAssignee}>{task.currentAssignee} (referência anterior)</option>}{personDirectory.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{directoryPersonLabel(p)}</option>)}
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
              <label className="block text-xs font-semibold">Observações<textarea rows={2} value={notes} onChange={e=>setNotes(e.target.value)} className="w-full rounded border p-2 text-xs"/></label>
            </div>
          )}

          {/* Dados cadastrais */}
          {(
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
                  <label className="block text-[11px] font-bold text-slate-700">CCI (opcional)<input type="text" value={cci} onChange={e=>setCci(e.target.value)} className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg"/></label>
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

          <section className="rounded-xl border border-indigo-200 p-3 text-xs">
            <strong>Dados operacionais e financeiros</strong>
            <p className="mt-1">Edite os valores, retenções, IPTU, custas, vistoria, documentos, acordo e pagamentos nas abas do processo. Salvar o cadastro preserva os dados já informados nesses módulos.</p>
          </section>
          {!inline&&(task.distratoData||task.agreementData||task.adminCancellationData)&&<details className="rounded-xl border p-3">
            <summary className="cursor-pointer text-xs font-bold">Resumo financeiro automático — somente leitura</summary>
            <div className="mt-2"><FinancialSummary source={task} paymentAllocations={resolvePaymentAllocations(task)}/></div>
          </details>}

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
                disabled={identityBusy}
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
          <div className={inline?'mt-3 rounded border border-rose-500 p-2':'fixed inset-0 z-60 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4'}>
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
    </>
  );
  if(inline)return formContent;
  return <div className="flowtask-form-overlay fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"><div className="ft-globe-shell bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden my-auto"><CollaborativeProcessScope user={currentUser} processId={task.id}>{formContent}</CollaborativeProcessScope></div></div>;
};


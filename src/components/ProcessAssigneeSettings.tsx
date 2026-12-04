import React,{useEffect,useState} from 'react';
import type {AccountProfile} from '../services/accessPolicy';
import type {ProcessCategory,Stage} from '../types';
import {watchWorkflowParticipants} from '../services/workflowParticipants';
import type {WorkflowParticipant} from '../utils/workflowParticipants';
import {saveProcessAssigneeRules,watchProcessAssigneeRules} from '../services/processAssigneeSettings';
import {
 PROCESS_ASSIGNEE_CATEGORIES,PROCESS_ASSIGNEE_FUNCTIONS,validateProcessAssigneeRules,buildAssigneeDirectory,participantAssigneeId,
 type ProcessAssigneeRules,type ProcessAssigneeFunction,
} from '../utils/processAssigneeRouting';

/** Responsáveis independentes para cada função dentro da categoria de distrato. */
export function ProcessAssigneeSettings({actor,users,stages=[]}:{
 actor:AccountProfile;
 users:AccountProfile[];
 stages?:Stage[];
}){
 const [rules,setRules]=useState<ProcessAssigneeRules>({});
 const [category,setCategory]=useState<ProcessCategory>('Distrato Unilateral');
 const [loading,setLoading]=useState(true);
 const [ready,setReady]=useState(false);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [participants,setParticipants]=useState<WorkflowParticipant[]>([]);
 const [participantsReady,setParticipantsReady]=useState(false);
 const [participantError,setParticipantError]=useState('');
 useEffect(()=>watchWorkflowParticipants(items=>{setParticipants(items);setParticipantsReady(true);setParticipantError('');},error=>{setParticipantsReady(false);setParticipantError('Não foi possível carregar participantes: '+error.message);}),[]);
 const directory=buildAssigneeDirectory(users,participants);
 const active=directory.filter(user=>user.active===true);
 const directoryOptions=<><optgroup label="Usuários com login">{users.filter(user=>user.active).map(user=><option key={user.id} value={user.id}>{user.name} — {user.jobTitle||'Cargo não informado'} — {user.department}</option>)}</optgroup><optgroup label="Participantes cadastrados">{participants.filter(p=>p.active&&active.some(entry=>entry.id===participantAssigneeId(p.id))).map(p=><option key={participantAssigneeId(p.id)} value={participantAssigneeId(p.id)}>{p.name} — {p.jobTitle||'Cargo não informado'} — {p.department||'Departamento não informado'} {p.linkedUserId?'(participante vinculado)':'(sem login)'}</option>)}</optgroup></>;
 useEffect(()=>watchProcessAssigneeRules(next=>{
  setRules(next);setLoading(false);setReady(true);setError('');
 },problem=>{setError(problem.message);setLoading(false);setReady(false);}),[]);
 const canConfigure=actor.role==='Administrador'&&actor.active===true;
 const setDefault=(value:string)=>{
  setRules(previous=>({...previous,[category]:value}));setError('');setNotice('');
 };
 const setFunction=(role:ProcessAssigneeFunction,value:string)=>{
  setRules(previous=>({
   ...previous,
   byFunction:{
    ...previous.byFunction,
    [category]:{...previous.byFunction?.[category],[role]:value},
   },
  }));
  setError('');setNotice('');
 };
 const setStage=(stageId:string,value:string)=>{
  setRules(previous=>({...previous,byStage:{...previous.byStage,[category]:{...previous.byStage?.[category],[stageId]:value}}}));
  setError('');setNotice('');
 };
 const save=async()=>{
  if(!ready||!participantsReady||!canConfigure)return;
  const validation=validateProcessAssigneeRules(rules,active);
  if(validation){setError(validation);return;}
  setSaving(true);setError('');setNotice('');
  try{
   await saveProcessAssigneeRules(rules,actor,directory);
   setNotice('Responsáveis por função e categoria de distrato salvos para todos os usuários.');
  }catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível salvar.');}
  finally{setSaving(false);}
 };
 const options=(current:string,role:ProcessAssigneeFunction)=><>
  <option value="">{role==='entrega'?'Usar usuário emissor do relatório':role==='arquivo'?'Não definir recebedor no relatório':'Usar responsável padrão da categoria'}</option>
  {directoryOptions}
  {current&&!active.some(user=>user.id===current)&&<option value={current} disabled>Responsável indisponível (reconfigure)</option>}
 </>;
 return <section className="space-y-4 rounded-xl border border-indigo-200 bg-white p-4" aria-label="Responsáveis por função e categoria de distrato">
  <div className="space-y-1">
   <h4 className="text-sm font-bold text-indigo-950">Responsáveis por função</h4>
   <p className="text-xs font-semibold text-indigo-800">Configuração definida por categoria de distrato.</p>
   <p className="text-xs text-slate-600">Selecione usuários com login ou participantes sem login. A indicação não concede acesso nem registra assinatura ou aprovação efetiva.</p>
   <p className="text-xs text-slate-600">Selecione a categoria e indique quem será responsável por cada função do fluxo. Ao criar ou movimentar um processo, o FLOWTASK utiliza a função correspondente à etapa de destino. Funções não configuradas utilizam o responsável padrão da categoria; se nenhum estiver definido, o responsável atual permanece. Os processos existentes não são reatribuídos retroativamente.</p>
   <p className="text-xs text-slate-600">A guia e o relatório do Arquivo usam o nome e o cargo cadastrados para Entrega ao Arquivo e Arquivo / Recebimento. Sem entregador específico, o emissor é indicado; sem recebedor específico, a assinatura fica em branco. A indicação não confirma entrega nem recebimento.</p>
  </div>
  <div role="tablist" aria-label="Categoria de distrato para configuração de responsáveis" className="flex flex-wrap gap-2">
   {PROCESS_ASSIGNEE_CATEGORIES.map(item=><button type="button" key={item} role="tab"
    aria-selected={category===item} onClick={()=>setCategory(item)}
    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${category===item?'bg-indigo-700 border-indigo-700 text-white':'bg-white border-slate-300 text-slate-700 hover:bg-indigo-50'}`}>
    {item}
   </button>)}
  </div>
  <div role="tabpanel" aria-label={'Responsáveis da categoria '+category} className="space-y-3">
   <label className="block text-xs font-semibold text-slate-700">
    Responsável padrão — {category}
    <select aria-label={'Responsável padrão por '+category} value={rules[category]||''}
     disabled={loading||saving||!ready||!participantsReady||!canConfigure} onChange={event=>setDefault(event.target.value)}
     className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900">
     <option value="">Sem responsável padrão</option>
     {directoryOptions}
     {rules[category]&&!active.some(user=>user.id===rules[category])&&<option value={rules[category]} disabled>Responsável indisponível (reconfigure)</option>}
    </select>
   </label>
   <div className="grid gap-3 md:grid-cols-2">
    {PROCESS_ASSIGNEE_FUNCTIONS.map(role=>{
      const current=rules.byFunction?.[category]?.[role.id]||'';
      return <label key={role.id} className="block text-xs font-semibold text-slate-700">
       {role.label}
       <select aria-label={`Responsável pela função ${role.label} em ${category}`}
        value={current} disabled={loading||saving||!ready||!participantsReady||!canConfigure}
        onChange={event=>setFunction(role.id,event.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900">
        {options(current,role.id)}
       </select>
      </label>;
    })}
   </div>
   <section className="space-y-3 border-t pt-3" aria-label="Atribuição específica por etapa">
    <h4 className="text-sm font-bold">Responsáveis por etapa do fluxo</h4>
    <p className="text-xs">As etapas cadastradas no Flow Designer aparecem automaticamente. A atribuição específica tem prioridade sobre a função e o responsável padrão da categoria. Não altera permissões nem substitui a assinatura de entrega ou recebimento do relatório.</p>
    {!stages.length&&<p className="text-xs">Nenhuma etapa disponível no catálogo.</p>}
    <div className="grid gap-3 md:grid-cols-2">
    {[...stages].sort((a,b)=>a.order-b.order).map(stage=>{
      const current=rules.byStage?.[category]?.[stage.id]||'';
      return <label key={stage.id} className="block text-xs font-semibold">
       {stage.name}
       <select aria-label={'Responsável pela etapa '+stage.name+' em '+category} value={current}
        disabled={loading||saving||!ready||!participantsReady||!canConfigure} onChange={event=>setStage(stage.id,event.target.value)}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900">
        <option value="">Usar regra da função ou da categoria</option>
        {directoryOptions}
        {current&&!active.some(user=>user.id===current)&&<option value={current} disabled>Responsável indisponível (reconfigure)</option>}
       </select>
      </label>;
    })}
    </div>
   </section>
  </div>
  {canConfigure&&<button type="button" onClick={save} disabled={loading||saving||!ready||!participantsReady}
   className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
   {saving?'Salvando...':'Salvar responsáveis por função'}
  </button>}
  {!canConfigure&&<p className="text-xs text-amber-800">Somente administradores ativos podem alterar a configuração de responsáveis por função.</p>}
  {participantError&&<p role="alert" className="text-xs text-rose-700">{participantError}</p>}
  {error&&<p role="alert" className="text-xs text-rose-700">{error}</p>}
  {notice&&<p role="status" className="text-xs text-emerald-800">{notice}</p>}
 </section>;
}

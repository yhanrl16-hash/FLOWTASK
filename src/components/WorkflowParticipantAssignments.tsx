import {SearchableSelect} from './SearchableSelect';
import React,{useEffect,useState} from 'react';
import type {ProcessTask} from '../types';
import {useAccess} from './AccessGate';
import {canEditProcess} from '../services/accessPolicy';
import {assignWorkflowParticipants} from '../services/workflowParticipants';
import {usePersonDirectory} from './PersonDirectoryContext';
import {WORKFLOW_FUNCTIONS,workflowAccountReference,type WorkflowParticipant,type WorkflowFunction} from '../utils/workflowParticipants';
type FormProps={task:ProcessTask;directory:WorkflowParticipant[];ids:Partial<Record<WorkflowFunction,string>>;disabled:boolean;onChange:(role:WorkflowFunction,id:string)=>void;onSave:()=>void};
export function WorkflowParticipantAssignmentFields({task,directory,ids,disabled,onChange,onSave}:FormProps){
 return <section aria-label="Responsáveis por função do processo" className="space-y-3 rounded-xl border border-blue-200 bg-white p-4">
  <h3 className="font-bold text-blue-950">Responsáveis por função</h3>
  <p className="text-xs text-slate-600">Indique os responsáveis pelas atividades operacionais do processo. Participantes sem login são referências; não executam ações nem recebem acesso ao sistema.</p>
  <div className="grid gap-3 sm:grid-cols-2">{WORKFLOW_FUNCTIONS.map(role=>{
   const current=task.workflowParticipants?.[role.id],options=directory.filter(p=>p.active&&(!p.functions.length||p.functions.includes(role.id)));
   return <label key={role.id} className="text-xs font-semibold">{role.label}<SearchableSelect aria-label={`Participante: ${role.label}`} disabled={disabled} value={ids[role.id]||''} onChange={e=>onChange(role.id,e.target.value)} className="mt-1 block w-full rounded border p-2"><option value="">Não indicado</option>{current&&!options.some(p=>p.id===current.participantId)&&<option value={current.participantId}>{current.name} (referência anterior)</option>}{options.map(p=><option key={p.id} value={p.id}>{p.name} — {p.jobTitle||'Cargo não informado'} — {p.department||'Sem departamento'}{p.id.startsWith('account:')?' (com login)':p.linkedUserId?' (vinculado)':' (sem login)'}</option>)}</SearchableSelect></label>;
  })}</div>
  <button type="button" disabled={disabled} onClick={onSave} className="rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-40">Salvar responsáveis por função</button>
 </section>;
}
export function WorkflowParticipantAssignments({task}:{task:ProcessTask}){
 const {profile,users}=useAccess();
 const shared=usePersonDirectory();
 const directory=[...users.map(workflowAccountReference),...(shared?.participants??[])];
 const ready=shared?.ready??false;
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const initial=()=>Object.fromEntries(WORKFLOW_FUNCTIONS.map(f=>[f.id,task.workflowParticipants?.[f.id]?.participantId||'']));
 const [ids,setIds]=useState<Partial<Record<WorkflowFunction,string>>>(initial);
 const [editing,setEditing]=useState(false);
 const [savedLocally,setSavedLocally]=useState(false);
 const hasAssignments=WORKFLOW_FUNCTIONS.some(f=>Boolean(task.workflowParticipants?.[f.id]));
 useEffect(()=>{setIds(initial());},[task.id,JSON.stringify(task.workflowParticipants)]);
 useEffect(()=>{setEditing(false);setSavedLocally(false);},[task.id]);
 const save=async()=>{setBusy(true);setError('');setMessage('');try{await assignWorkflowParticipants(task.id,ids,profile);setMessage('Responsáveis por função salvos.');setSavedLocally(true);setEditing(false);}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 const collapsed=(hasAssignments||savedLocally)&&!editing;
 return <div className="space-y-2">
  {collapsed?<div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-white px-4 py-3">
   <div className="min-w-0"><h3 className="text-sm font-bold text-blue-950">Responsáveis por função</h3><p className="text-xs text-slate-600">Indicações salvas. {WORKFLOW_FUNCTIONS.filter(f=>Boolean(task.workflowParticipants?.[f.id])).map(f=>{const saved=task.workflowParticipants?.[f.id];const live=directory.find(p=>p.id===saved?.participantId);return f.label+': '+(live?.name??saved?.name??'')+((live?.jobTitle??saved?.jobTitle)?' — '+(live?.jobTitle??saved?.jobTitle):'');}).join(' · ')}</p></div>
   {canEditProcess(profile)&&<button type="button" onClick={()=>{setIds(initial());setEditing(true);setMessage('');}} className="rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-700">Editar responsáveis</button>}
  </div>:<>
   <WorkflowParticipantAssignmentFields task={task} directory={directory} ids={ids} disabled={busy||!ready||!canEditProcess(profile)} onChange={(role,id)=>setIds(previous=>({...previous,[role]:id}))} onSave={save}/>
   {(hasAssignments||savedLocally)&&editing&&<button type="button" onClick={()=>{setIds(initial());setEditing(false);setError('');}} className="text-xs font-semibold text-slate-600">Cancelar edição</button>}
  </>}
  {shared?.error&&<p role="alert" className="text-xs text-red-700">Diretório indisponível: {shared.error}</p>}
  {error&&<p role="alert" className="text-xs text-red-700">{error}</p>}
  {message&&<p role="status" className="text-xs text-emerald-800">{message}</p>}
 </div>;
}

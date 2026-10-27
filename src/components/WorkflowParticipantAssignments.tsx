import {SearchableSelect} from './SearchableSelect';
import React,{useEffect,useState} from 'react';
import type {ProcessTask} from '../types';
import {useAccess} from './AccessGate';
import {canEditProcess} from '../services/accessPolicy';
import {watchWorkflowParticipants,assignWorkflowParticipants} from '../services/workflowParticipants';
import {WORKFLOW_FUNCTIONS,type WorkflowParticipant,type WorkflowFunction} from '../utils/workflowParticipants';
type FormProps={task:ProcessTask;directory:WorkflowParticipant[];ids:Partial<Record<WorkflowFunction,string>>;disabled:boolean;onChange:(role:WorkflowFunction,id:string)=>void;onSave:()=>void};
export function WorkflowParticipantAssignmentFields({task,directory,ids,disabled,onChange,onSave}:FormProps){
 return <section aria-label="Responsáveis por função do processo" className="space-y-3 rounded-xl border border-blue-200 bg-white p-4">
  <h3 className="font-bold text-blue-950">Responsáveis por função</h3>
  <p className="text-xs text-slate-600">Indique quem monta, confere, aprova e cuida do financeiro. Participantes sem login são referências; não executam ações nem recebem acesso ao sistema.</p>
  <div className="grid gap-3 sm:grid-cols-2">{WORKFLOW_FUNCTIONS.map(role=>{
   const current=task.workflowParticipants?.[role.id],options=directory.filter(p=>p.active&&(!p.functions.length||p.functions.includes(role.id)));
   return <label key={role.id} className="text-xs font-semibold">{role.label}<SearchableSelect aria-label={`Participante: ${role.label}`} disabled={disabled} value={ids[role.id]||''} onChange={e=>onChange(role.id,e.target.value)} className="mt-1 block w-full rounded border p-2"><option value="">Não indicado</option>{current&&!options.some(p=>p.id===current.participantId)&&<option value={current.participantId}>{current.name} (referência anterior)</option>}{options.map(p=><option key={p.id} value={p.id}>{p.name} — {p.department||'Sem departamento'}{p.linkedUserId?' (vinculado)':' (sem login)'}</option>)}</SearchableSelect></label>;
  })}</div>
  <button type="button" disabled={disabled} onClick={onSave} className="rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-40">Salvar responsáveis por função</button>
 </section>;
}
export function WorkflowParticipantAssignments({task}:{task:ProcessTask}){
 const {profile}=useAccess();
 const [directory,setDirectory]=useState<WorkflowParticipant[]>([]),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const initial=()=>Object.fromEntries(WORKFLOW_FUNCTIONS.map(f=>[f.id,task.workflowParticipants?.[f.id]?.participantId||'']));
 const [ids,setIds]=useState<Partial<Record<WorkflowFunction,string>>>(initial);
 useEffect(()=>{setIds(initial());},[task.id,JSON.stringify(task.workflowParticipants)]);
 useEffect(()=>watchWorkflowParticipants(value=>{setDirectory(value);setReady(true);setError('');},e=>{setReady(false);setError('Não foi possível carregar participantes. Confira as permissões e a publicação das regras: '+e.message);}),[]);
 const save=async()=>{setBusy(true);setError('');setMessage('');try{await assignWorkflowParticipants(task.id,ids,profile);setMessage('Responsáveis por função salvos.');}catch(e){setError((e as Error).message);}finally{setBusy(false);}};
 return <div className="space-y-2"><WorkflowParticipantAssignmentFields task={task} directory={directory} ids={ids} disabled={busy||!ready||!canEditProcess(profile)} onChange={(role,id)=>setIds(previous=>({...previous,[role]:id}))} onSave={save}/>{error&&<p role="alert" className="text-xs text-red-700">{error}</p>}{message&&<p role="status" className="text-xs text-emerald-800">{message}</p>}</div>;
}

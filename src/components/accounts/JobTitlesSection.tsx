import React,{useEffect,useMemo,useState} from 'react';
import {collection,doc,onSnapshot,runTransaction} from 'firebase/firestore';
import {accessDb,updateAccountJobTitle} from '../../services/accountAccess';
import type {AccountProfile} from '../../services/accessPolicy';
import {watchWorkflowParticipants,updateWorkflowParticipantJobTitle,readWorkflowParticipantFromServer} from '../../services/workflowParticipants';
import type {WorkflowParticipant} from '../../utils/workflowParticipants';
import {participantAssigneeId} from '../../utils/processAssigneeRouting';
import {SearchableSelect} from '../SearchableSelect';
import {recordTechnicalFailure} from '../../utils/technicalLogs';
export type JobTitle={id:string;name:string;active:boolean};
export const jobTitleKey=(name:string)=>encodeURIComponent(name.trim().replace(/\s+/g,' ').normalize('NFC').toLocaleLowerCase('pt-BR'));
/** A mesma lista de cargos é utilizada na gestão de usuários e participantes. */
export function mergeJobTitleCatalog(catalog:JobTitle[],users:Pick<AccountProfile,'jobTitle'>[]):JobTitle[]{
 const all=new Map(catalog.map(t=>[jobTitleKey(t.name),t]));
 for(const u of users){const name=u.jobTitle?.trim();if(name&&!all.has(jobTitleKey(name)))all.set(jobTitleKey(name),{id:jobTitleKey(name),name,active:true});}
 return [...all.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
export function participantJobTitleOptions(catalog:JobTitle[],users:Pick<AccountProfile,'jobTitle'>[],current:string):JobTitle[]{
 const titles=mergeJobTitleCatalog(catalog,users);
 if(current.trim()&&!titles.some(t=>jobTitleKey(t.name)===jobTitleKey(current)))titles.push({id:jobTitleKey(current),name:current,active:false});
 return titles.filter(t=>t.active||jobTitleKey(t.name)===jobTitleKey(current));
}
export function useJobTitles(enabled:boolean){
 const [titles,setTitles]=useState<JobTitle[]>([]),[error,setError]=useState(''),[ready,setReady]=useState(false);
 useEffect(()=>{if(!enabled)return;setReady(false);setError('');return onSnapshot(collection(accessDb,'flowtaskJobTitles'),s=>{setTitles(s.docs.map(d=>d.data() as JobTitle));setReady(true)},e=>{setError(e.message);setReady(false)});},[enabled]);
 return {titles,error,ready};
}
export function JobTitlesSection({users,data,actor}:{users:AccountProfile[];data:ReturnType<typeof useJobTitles>;actor:AccountProfile}){
 const [name,setName]=useState(''),[uid,setUid]=useState(''),[jobId,setJobId]=useState(''),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState(''),[failure,setFailure]=useState('');
 const [participants,setParticipants]=useState<WorkflowParticipant[]>([]);
 const [participantsReady,setParticipantsReady]=useState(false);
 const [participantError,setParticipantError]=useState('');
 useEffect(()=>watchWorkflowParticipants(items=>{setParticipants(items);setParticipantsReady(true);setParticipantError('');},e=>{setParticipantsReady(false);setParticipantError(e.message);}),[]);
 const titles=useMemo(()=>mergeJobTitleCatalog(data.titles,[...users,...participants]),[users,participants,data.titles]);
 const selectedParticipant=participants.find(p=>participantAssigneeId(p.id)===uid);
 const selectedUser=users.find(u=>u.id===uid);
 const selectedTitle=selectedParticipant?.jobTitle||selectedUser?.jobTitle||'';
 const titleOptions=participantJobTitleOptions(data.titles,[...users,...participants],selectedTitle);
 const selectPerson=(id:string)=>{
  setUid(id);
  const person=participants.find(p=>participantAssigneeId(p.id)===id)||users.find(u=>u.id===id);
  setJobId(person?.jobTitle?jobTitleKey(person.jobTitle):'');
 };
 async function run(fn:()=>Promise<void>,success:string){setBusy(true);setFailure('');setFeedback('');try{await fn();setFeedback(success)}catch(e){recordTechnicalFailure(actor.id,'settings/accounts/jobs','job-title-save',e);setFailure(e instanceof Error?e.message:'Não foi possível salvar.')}finally{setBusy(false)}}
 const disabled=busy||!data.ready;
 return <section className="space-y-4 rounded-xl border bg-white p-4">
 <h2 className="font-bold text-blue-950">Cargos</h2><p className="text-xs text-slate-600">Catálogo de cargos e vínculos atuais. O cargo salvo no cadastro do usuário ou participante é utilizado na identificação e nas assinaturas; não concede permissões.</p>
 {participantError&&<p role="alert" className="text-xs text-rose-700">Não foi possível carregar participantes: {participantError}</p>}
 {data.error&&<p role="alert" className="text-xs text-rose-700">Não foi possível carregar o catálogo. Verifique as regras Firestore: {data.error}</p>}{failure&&<p role="alert" className="text-xs text-rose-700">{failure}</p>}{feedback&&<p role="status" className="text-xs text-emerald-700">{feedback}</p>}
 <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void run(async()=>{const normalized=name.trim().replace(/\s+/g,' ').normalize('NFC');if(!normalized||normalized.length>120)throw Error('Informe um cargo válido.');const id=jobTitleKey(normalized);if(titles.some(t=>t.id===id))throw Error('Este cargo já existe.');const ref=doc(accessDb,'flowtaskJobTitles',id);await runTransaction(accessDb,async tx=>{if((await tx.get(ref)).exists())throw Error('Este cargo já existe.');tx.set(ref,{id,name:normalized,active:true})});setName('')},'Cargo cadastrado.')}}><input aria-label="Nome do cargo" value={name} required maxLength={120} onChange={e=>setName(e.target.value)} className="flex-1 rounded border p-2 text-sm" placeholder="Nome do cargo"/><button disabled={disabled} className="rounded bg-emerald-700 px-3 text-sm text-white disabled:opacity-50">+ Novo cargo</button></form>
 {titles.map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm"><div><strong>{t.name}</strong><p className="text-xs text-slate-500">{[...users,...participants].filter(u=>u.jobTitle&&jobTitleKey(u.jobTitle)===jobTitleKey(t.name)).length} vínculos · {t.active?'Ativo':'Inativo'}</p></div><button type="button" disabled={disabled} onClick={()=>void run(async()=>{const ref=doc(accessDb,'flowtaskJobTitles',t.id);await runTransaction(accessDb,async tx=>{const old=await tx.get(ref);if(old.exists())tx.update(ref,{active:!t.active});else tx.set(ref,{...t,active:!t.active})})},'Situação atualizada; cargos existentes preservados.')} className="text-blue-700">{t.active?'Desativar':'Reativar'}</button></div>)}
 <form className="space-y-2 border-t pt-3" onSubmit={e=>{e.preventDefault();void run(async()=>{
  const title=titleOptions.find(t=>jobTitleKey(t.name)===jobId&&t.active);
  if(jobId&&!title)throw Error('Selecione um cargo ativo.');
  if(selectedParticipant){
   if(!participantsReady||!selectedParticipant.active)throw Error('Selecione um participante ativo.');
   await updateWorkflowParticipantJobTitle(selectedParticipant.id,title?.name||'',actor);
   const saved=await readWorkflowParticipantFromServer(selectedParticipant.id);if(!saved||(saved.jobTitle||'')!==(title?.name||'').trim())throw Error('Cargo não confirmado no servidor. Verifique a sincronização e as regras do Firestore.');
  }else if(selectedUser){await updateAccountJobTitle(selectedUser,title?.name||'');}
  else throw Error('Selecione um usuário ou participante.');
 },'Vínculo de cargo atualizado.')}}>
 <h3 className="text-sm font-semibold">Vincular cargo ao usuário ou participante</h3>
 <div className="grid gap-2 sm:grid-cols-2">
 <SearchableSelect required aria-label="Usuário ou participante para vínculo de cargo" value={uid} onChange={e=>selectPerson(e.target.value)} className="w-full rounded border p-2 text-sm"><option value="">Selecionar usuário ou participante</option><optgroup label="Usuários com login">{users.map(u=><option key={u.id} value={u.id}>{u.name} — {u.department}</option>)}</optgroup><optgroup label="Participantes sem login">{participants.filter(p=>!p.linkedUserId&&(p.active||participantAssigneeId(p.id)===uid)).map(p=><option key={participantAssigneeId(p.id)} value={participantAssigneeId(p.id)} disabled={!p.active}>{p.name} — {p.department||'Sem departamento'} (sem login)</option>)}</optgroup><optgroup label="Participantes vinculados">{participants.filter(p=>p.linkedUserId&&(p.active||participantAssigneeId(p.id)===uid)).map(p=><option key={participantAssigneeId(p.id)} value={participantAssigneeId(p.id)} disabled={!p.active}>{p.name} — {p.department||'Sem departamento'} (vinculado)</option>)}</optgroup></SearchableSelect>
 <SearchableSelect aria-label="Cargo do usuário ou participante" value={jobId} onChange={e=>setJobId(e.target.value)} className="w-full rounded border p-2 text-sm"><option value="">Sem cargo vinculado</option>{titleOptions.map(t=><option key={jobTitleKey(t.name)} value={jobTitleKey(t.name)} disabled={!t.active}>{t.name}{!t.active?' (inativo)':''}</option>)}</SearchableSelect>
 </div><button disabled={disabled||!uid||(!selectedUser&&(!participantsReady||!selectedParticipant?.active))} className="rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-50">Salvar vínculo</button></form>
 </section>
}

import React,{useEffect,useMemo,useState} from 'react';
import {collection,doc,onSnapshot,runTransaction} from 'firebase/firestore';
import {accessDb,updateAccountJobTitle} from '../../services/accountAccess';
import type {AccountProfile} from '../../services/accessPolicy';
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
export function JobTitlesSection({users,data}:{users:AccountProfile[];data:ReturnType<typeof useJobTitles>}){
 const [name,setName]=useState(''),[uid,setUid]=useState(''),[jobId,setJobId]=useState(''),[busy,setBusy]=useState(false),[feedback,setFeedback]=useState(''),[failure,setFailure]=useState('');
 const titles=useMemo(()=>mergeJobTitleCatalog(data.titles,users),[users,data.titles]);
 async function run(fn:()=>Promise<void>,success:string){setBusy(true);setFailure('');setFeedback('');try{await fn();setFeedback(success)}catch(e){setFailure(e instanceof Error?e.message:'Não foi possível salvar.')}finally{setBusy(false)}}
 const disabled=busy||!data.ready;
 return <section className="space-y-4 rounded-xl border bg-white p-4">
 <h2 className="font-bold text-blue-950">Cargos</h2><p className="text-xs text-slate-600">Catálogo de cargos e vínculos atuais. O cargo salvo na conta é a fonte única para identificação e assinaturas; não concede permissões.</p>
 {data.error&&<p role="alert" className="text-xs text-rose-700">Não foi possível carregar o catálogo. Verifique as regras Firestore: {data.error}</p>}{failure&&<p role="alert" className="text-xs text-rose-700">{failure}</p>}{feedback&&<p role="status" className="text-xs text-emerald-700">{feedback}</p>}
 <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void run(async()=>{const normalized=name.trim().replace(/\s+/g,' ').normalize('NFC');if(!normalized||normalized.length>120)throw Error('Informe um cargo válido.');const id=jobTitleKey(normalized);if(titles.some(t=>t.id===id))throw Error('Este cargo já existe.');const ref=doc(accessDb,'flowtaskJobTitles',id);await runTransaction(accessDb,async tx=>{if((await tx.get(ref)).exists())throw Error('Este cargo já existe.');tx.set(ref,{id,name:normalized,active:true})});setName('')},'Cargo cadastrado.')}}><input aria-label="Nome do cargo" value={name} required maxLength={120} onChange={e=>setName(e.target.value)} className="flex-1 rounded border p-2 text-sm" placeholder="Nome do cargo"/><button disabled={disabled} className="rounded bg-emerald-700 px-3 text-sm text-white disabled:opacity-50">+ Novo cargo</button></form>
 {titles.map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm"><div><strong>{t.name}</strong><p className="text-xs text-slate-500">{users.filter(u=>u.jobTitle&&jobTitleKey(u.jobTitle)===t.id).length} vínculos · {t.active?'Ativo':'Inativo'}</p></div><button type="button" disabled={disabled} onClick={()=>void run(async()=>{const ref=doc(accessDb,'flowtaskJobTitles',t.id);await runTransaction(accessDb,async tx=>{const old=await tx.get(ref);if(old.exists())tx.update(ref,{active:!t.active});else tx.set(ref,{...t,active:!t.active})})},'Situação atualizada; cargos existentes preservados.')} className="text-blue-700">{t.active?'Desativar':'Reativar'}</button></div>)}
 <form className="space-y-2 border-t pt-3" onSubmit={e=>{e.preventDefault();void run(async()=>{const user=users.find(u=>u.id===uid);if(!user)throw Error('Selecione um usuário.');const title=titles.find(t=>t.id===jobId&&t.active);if(jobId&&!title)throw Error('Selecione um cargo ativo.');await updateAccountJobTitle(user,title?.name||'')},'Cargo do usuário atualizado.')}}>
 <h3 className="text-sm font-semibold">Vincular cargo ao usuário</h3><div className="grid gap-2 sm:grid-cols-2"><select required aria-label="Usuário para vínculo de cargo" value={uid} onChange={e=>{setUid(e.target.value);const title=users.find(u=>u.id===e.target.value)?.jobTitle;setJobId(title?jobTitleKey(title):'')}} className="rounded border p-2 text-sm"><option value="">Selecionar usuário</option>{users.map(u=><option key={u.id} value={u.id}>{u.name} — {u.department}</option>)}</select><select aria-label="Cargo do usuário" value={jobId} onChange={e=>setJobId(e.target.value)} className="rounded border p-2 text-sm"><option value="">Sem cargo vinculado</option>{titles.filter(t=>t.active||t.id===jobId).map(t=><option key={t.id} value={t.id} disabled={!t.active}>{t.name}{!t.active?' (inativo)':''}</option>)}</select></div><button disabled={disabled||!uid} className="rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-50">Salvar vínculo</button></form>
 </section>
}

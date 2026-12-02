import React,{useEffect,useState} from 'react';
import {IDENTITY_POLICY_EXAMPLES,type IdentityPolicyExample} from '../../services/identityPolicyExamples';
import {collection,getDocsFromServer} from 'firebase/firestore';
import {accessDb} from '../../services/accountAccess';
import {PROCESS_PERMISSIONS,authorizeProcessAction,canAccess,type AccountProfile,type Department,type ProcessPermission} from '../../services/accessPolicy';
import {IDENTITY_POLICY_KINDS,loadIdentityPlan,publishIdentityPlan,loadIdentityVersions,loadAccountAccessEvents,loadIdentityPresence,validateIdentityPlan,type IdentityPlan,type IdentityPolicy,type IdentityPolicyKind,type IdentityVersion,type AccountAccessEvent,type IdentityPresence} from '../../services/identityGovernance';
const field='mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
const button='rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-800 disabled:opacity-40';
const panel='rounded-xl border bg-white p-4 space-y-3';
export function effectiveIdentityPermission(user:AccountProfile,departments:Department[],action:ProcessPermission){
 if(!canAccess(user,true,departments))return {allowed:false,reason:'Conta ou departamento inativo/incompatível.'};
 if(!authorizeProcessAction(user,action))return {allowed:false,reason:'Permissão não concedida no cadastro atual.'};
 if((action==='decide_approval'||action==='pause_sla')&&!authorizeProcessAction(user,'edit'))return {allowed:false,reason:'A ação também exige permissão de edição.'};
 return {allowed:true,reason:user.role==='Administrador'?'Perfil administrador vigente.':'Autorização individual registrada no cadastro (ou edição legada).'};
}
export function IdentityOverview(){
 const [data,setData]=useState<{users:AccountProfile[];departments:Department[];sessions:IdentityPresence[]}|null>(null);
 const [status,setStatus]=useState('Consultando base compartilhada…');
 const refresh=async()=>{setData(null);setStatus('Consultando base compartilhada…');try{
 const [u,d,s]=await Promise.all([getDocsFromServer(collection(accessDb,'flowtaskAccounts')),getDocsFromServer(collection(accessDb,'flowtaskDepartments')),loadIdentityPresence()]);
 setData({users:u.docs.map(doc=>doc.data() as AccountProfile),departments:d.docs.map(doc=>doc.data() as Department),sessions:s});setStatus('Dados confirmados no servidor em '+new Date().toLocaleString('pt-BR'));
 }catch(e){setStatus('Falha ao confirmar dados: '+String(e));}};
 useEffect(()=>{void refresh();},[]);
 return <section className={panel}><div className="flex items-center justify-between"><h2 className="font-bold">Visão geral de identidades</h2><button className={button} onClick={()=>void refresh()}>Atualizar</button></div><p role="status" className="text-xs">{status}</p>{data&&<><div className="grid gap-3 sm:grid-cols-3">{[
 ['Contas habilitadas',data.users.filter(u=>canAccess(u,true,data.departments)).length],['Departamentos ativos',data.departments.filter(d=>d.active).length],['Perfis utilizados',new Set(data.users.filter(u=>u.active).map(u=>u.role)).size],['Sessões de presença',data.sessions.length],['Contas inativas',data.users.filter(u=>!u.active).length],['Administradores habilitados',data.users.filter(u=>u.role==='Administrador'&&canAccess(u,true,data.departments)).length]
 ].map(([label,value])=><div key={label} className="rounded-lg border p-3"><p className="text-xs text-slate-600">{label}</p><p className="text-2xl font-bold">{value}</p></div>)}</div>
 <p className="text-xs text-slate-600">Contas habilitadas não representam necessariamente usuários autenticados agora. Presença corresponde a abas com registro não expirado.</p></>}</section>
}
export function IdentitySimulator({users,departments}:{users:AccountProfile[];departments:Department[]}){
 const [uid,setUid]=useState('');const [action,setAction]=useState<ProcessPermission>('decide_approval');
 const user=users.find(u=>u.id===uid);
 const result=user?effectiveIdentityPermission(user,departments,action):null;
 return <section className={panel}><h2 className="font-bold">Simulador de permissões cadastrais</h2><p className="text-xs">Consulta o motor atual de permissões. Não simula requisitos do processo, aceite de política, sessão autenticada ou regras documentais futuras. Não executa nenhuma ação.</p>
 <label className="block text-sm">Usuário<select className={field} value={uid} onChange={e=>setUid(e.target.value)}><option value="">Selecione</option>{users.map(u=><option key={u.id} value={u.id}>{u.name} · {u.department}</option>)}</select></label>
 <label className="block text-sm">Ação<select className={field} value={action} onChange={e=>setAction(e.target.value as ProcessPermission)}>{PROCESS_PERMISSIONS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
 {result&&<div role="status" className="rounded-lg border p-3"><strong className={result.allowed?'text-emerald-700':'text-rose-700'}>{result.allowed?'Permissão cadastral presente':'Permissão cadastral negada'}</strong><p className="text-sm">{result.reason}</p></div>}</section>
}
export function IdentitySessions(){
 const [rows,setRows]=useState<IdentityPresence[]|null>(null);const [status,setStatus]=useState('Consultando presença…');
 const refresh=async()=>{setRows(null);try{setRows(await loadIdentityPresence());setStatus('Presença confirmada em '+new Date().toLocaleString('pt-BR'));}catch(e){setStatus('Falha: '+String(e));}};
 useEffect(()=>{void refresh();},[]);
 return <section className={panel}><div className="flex justify-between"><h2 className="font-bold">Sessões de presença</h2><button className={button} onClick={()=>void refresh()}>Atualizar</button></div><p role="status" className="text-xs">{status}</p><p className="text-xs">Registros reais de presença por aba. Não são tokens de autenticação nem permitem encerramento remoto ou identificação do dispositivo.</p>{rows&&(!rows.length?<p className="text-sm">Nenhuma presença vigente na consulta.</p>:<div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{['Usuário','Departamento','Local','Última atividade'].map(s=><th key={s} className="p-2">{s}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t"><td className="p-2">{r.name}</td><td>{r.department}</td><td>{r.location||'Não informado'}</td><td>{r.lastSeen.toDate().toLocaleString('pt-BR')}</td></tr>)}</tbody></table></div>)}</section>
}
export function IdentityPlanning({actor,kind}:{actor:AccountProfile;kind:IdentityPolicyKind|'governance'}){
 const [baseline,setBaseline]=useState<IdentityPlan|null>(null);const [draft,setDraft]=useState<IdentityPolicy[]>([]);
 const [versions,setVersions]=useState<IdentityVersion[]>([]);const [reason,setReason]=useState('');const [protocol,setProtocol]=useState<'0'|'1'>('0');const [busy,setBusy]=useState(false);const [status,setStatus]=useState('');
 const [historyError,setHistoryError]=useState('');
 const dirty=baseline!==null&&JSON.stringify(baseline.policies)!==JSON.stringify(draft);
 const refresh=async()=>{setBusy(true);setStatus('Consultando planejamento…');try{const plan=await loadIdentityPlan();validateIdentityPlan(plan.policies);setBaseline(plan);setDraft(plan.policies);setReason('');setProtocol('0');setStatus('Versão '+plan.revision+' confirmada.');}catch(e){setStatus('Falha ao consultar: '+String(e));}finally{setBusy(false);}try{setVersions(await loadIdentityVersions());setHistoryError('');}catch(e){setHistoryError('Histórico indisponível: '+String(e));}};
 useEffect(()=>{void refresh();},[actor.id]);
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[dirty]);
 const patch=(id:string,changes:Partial<IdentityPolicy>)=>setDraft(old=>old.map(p=>p.id===id?{...p,...changes}:p));
 const publish=async()=>{if(!baseline||!dirty||busy||!reason.trim())return;
 try{validateIdentityPlan(draft);}catch(e){setStatus(String(e));return;}
 if(!window.confirm('Publicar somente o planejamento documental? Nenhuma permissão efetiva será alterada.'))return;
 setBusy(true);try{await publishIdentityPlan(baseline,draft,actor.id,reason,protocol);await refresh();setStatus('Planejamento publicado e versionado.');}catch(e){setStatus('Falha ao publicar: '+String(e));setBusy(false);}};
 const policyKind=IDENTITY_POLICY_KINDS.find(k=>k.id===kind);
 const current=kind==='governance'?draft:draft.filter(p=>p.kind===kind);
 const examples=kind==='governance'?[]:IDENTITY_POLICY_EXAMPLES[kind];
 const addExample=(example:IdentityPolicyExample)=>{
  if(kind==='governance'||busy||!baseline)return;
  setDraft(old=>old.length>=100?old:[...old,{id:crypto.randomUUID(),kind,...example,start:'',end:''}]);
 };

 return <section className={panel}><h2 className="font-bold">{policyKind?.label||'Governança de políticas planejadas'}</h2><p className="text-sm text-amber-800 font-semibold">Planejamento documental — não altera permissões, não delega autoridade, não impõe restrições e não executa automações.</p><p className="text-xs">{policyKind?.description}</p><p role="status" className="text-xs">{status}</p>{baseline&&<>
 <div className="flex gap-2 flex-wrap"><button className={button} disabled={busy} onClick={()=>{if(!dirty||window.confirm('Descartar rascunho?'))void refresh();}}>Recarregar / descartar</button>{kind!=='governance'&&<button className={button} disabled={busy||draft.length>=100} onClick={()=>setDraft(old=>[...old,{id:crypto.randomUUID(),kind,name:'',subject:'',details:'',start:'',end:''}])}>+ Nova política documental</button>}<span className="text-xs self-center">{dirty?'Rascunho não publicado':'Sem alterações'}</span></div>
 {examples.length>0&&<section aria-label="Exemplos de políticas documentais" className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-3">
 <div><h3 className="font-bold text-sm text-indigo-950">Exemplos de preenchimento</h3><p className="text-xs text-slate-600">Modelos ilustrativos para orientar a redação. Use um exemplo para criar um novo rascunho editável; nenhum modelo é publicado, ativado ou convertido em permissão automaticamente.</p></div>
 <div className="grid gap-2 md:grid-cols-2">{examples.map(example=><article key={example.name} className="rounded-lg border border-indigo-100 bg-white p-3 space-y-2">
 <div><span className="text-xs font-semibold text-slate-500">Título</span><p className="text-sm font-bold">{example.name}</p></div>
 <div><span className="text-xs font-semibold text-slate-500">Responsável / escopo</span><p className="text-xs">{example.subject}</p></div>
 <div><span className="text-xs font-semibold text-slate-500">Regra proposta e critérios</span><p className="text-xs leading-relaxed">{example.details}</p></div>
 {kind==='delegation'&&<p className="text-xs text-amber-800">Informe as datas reais de início e término no rascunho.</p>}
 <button type="button" className={button} disabled={busy||draft.length>=100} onClick={()=>addExample(example)}>Usar exemplo no rascunho</button>
 </article>)}</div></section>}
 <fieldset disabled={busy} className="space-y-3">{current.map(p=><article key={p.id} className="rounded-lg border p-3 space-y-2"><p className="text-xs font-bold">{IDENTITY_POLICY_KINDS.find(k=>k.id===p.kind)?.label}</p><label className="block text-xs">Título<input className={field} maxLength={120} placeholder={IDENTITY_POLICY_EXAMPLES[p.kind][0].name} value={p.name} onChange={e=>patch(p.id,{name:e.target.value})}/></label><label className="block text-xs">Responsável / escopo<input className={field} maxLength={200} placeholder={IDENTITY_POLICY_EXAMPLES[p.kind][0].subject} value={p.subject} onChange={e=>patch(p.id,{subject:e.target.value})}/></label><label className="block text-xs">Regra proposta e critérios<textarea className={field} rows={3} maxLength={1000} placeholder={IDENTITY_POLICY_EXAMPLES[p.kind][0].details} value={p.details} onChange={e=>patch(p.id,{details:e.target.value})}/></label>{p.kind==='delegation'&&<div className="grid grid-cols-2 gap-2"><label className="text-xs">Início (data real)<input className={field} type="date" value={p.start} onChange={e=>patch(p.id,{start:e.target.value})}/></label><label className="text-xs">Fim (data real)<input className={field} type="date" value={p.end} onChange={e=>patch(p.id,{end:e.target.value})}/></label></div>}<button type="button" className={button} onClick={()=>setDraft(old=>old.filter(x=>x.id!==p.id))}>Remover do rascunho</button></article>)}</fieldset>
 {dirty&&<div className="rounded-lg border p-3 space-y-2"><h3 className="font-bold text-sm">Revisão das alterações documentais</h3>{draft.filter(p=>JSON.stringify(p)!==JSON.stringify(baseline.policies.find(x=>x.id===p.id))).map(p=><p key={p.id} className="text-xs">+ {p.name||'Nova política sem título'} ({baseline.policies.some(x=>x.id===p.id)?'alterada':'nova'})</p>)}{baseline.policies.filter(p=>!draft.some(x=>x.id===p.id)).map(p=><p key={p.id} className="text-xs">− {p.name}</p>)}<label className="block text-xs">Justificativa<textarea className={field} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label><button type="button" className={button} disabled={busy||!reason.trim()} onClick={()=>void publish()}>Publicar planejamento · Protocolo {protocol}</button></div>}
 {kind==='governance'&&<div className="space-y-2"><h3 className="font-bold text-sm">Histórico de versões documentais</h3>{historyError&&<p role="alert" className="text-xs">{historyError}</p>}{versions.map(v=><article key={v.id} className="rounded border p-3 text-xs space-y-1"><strong>Versão {v.revision} · Protocolo {v.protocol}</strong><p>{v.at.toDate().toLocaleString('pt-BR')} · {v.actor}</p><p>{v.reason}</p><button className={button} disabled={busy} onClick={()=>{if(dirty&&!window.confirm('Substituir rascunho?'))return;setDraft(v.previous);setProtocol('1');setReason('Restauração anterior à versão '+v.revision);}}>Restaurar conteúdo anterior em rascunho</button></article>)}</div>}
 </>}</section>
}
export function IdentityAccessHistory({onRestore}:{onRestore:(event:AccountAccessEvent)=>void}){
 const [events,setEvents]=useState<AccountAccessEvent[]|null>(null);const [status,setStatus]=useState('Consultando histórico…');
 const refresh=async()=>{try{setEvents(await loadAccountAccessEvents());setStatus('Histórico confirmado (últimos 50 registros).');}catch(e){setStatus('Falha: '+String(e));}};
 useEffect(()=>{void refresh();},[]);
 return <section className={panel}><div className="flex justify-between"><h2 className="font-bold">Alterações de acesso · Protocolos 0 e 1</h2><button className={button} onClick={()=>void refresh()}>Atualizar</button></div><p role="status" className="text-xs">{status}</p><p className="text-xs">Registra edições de contas feitas no Identity Manager após esta implantação. Convites, criação de contas e revogações por outros serviços não são abrangidos por esta trilha.</p>{events?.map(e=><article key={e.id} className="rounded border p-3 space-y-2 text-xs"><strong>{String(e.after.name||e.uid)} · Protocolo {e.protocol}</strong><p>{e.at.toDate().toLocaleString('pt-BR')} · {e.actor}</p><p>{e.reason}</p>{Object.keys({...e.before,...e.after}).filter(k=>k!=='updatedAt'&&JSON.stringify(e.before[k])!==JSON.stringify(e.after[k])).map(k=><div key={k} className="break-words"><strong>{k}</strong><p className="text-rose-700">Antes: {JSON.stringify(e.before[k]??null)}</p><p className="text-emerald-700">Depois: {JSON.stringify(e.after[k]??null)}</p></div>)}<button className={button} onClick={()=>onRestore(e)}>Preparar reversão da conta</button></article>)}</section>
}

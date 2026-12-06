import React,{useEffect,useMemo,useState} from 'react';
import type {Stage,ProcessTask} from '../types';
import {DOCK_DESTINATIONS,stageDockDestination,defaultStageDestination,lockedStageDestination,stageDockLists,validDockDestination,type DockRoute,type DockDestination} from '../utils/stageDockRouting';
import {sameStageCatalog} from '../utils/flowDesignerCatalog';

type Props={stages:Stage[];tasks:ProcessTask[];ready:boolean;isAdmin:boolean;onPublish:(next:Stage[],expected:Stage[],reason:string)=>Promise<void>};
export function StageDockRoutingSettings({stages,tasks,ready,isAdmin,onPublish}:Props){
 const [base,setBase]=useState(stages),[draft,setDraft]=useState(stages),[reason,setReason]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const dirty=!sameStageCatalog(base,draft),stale=!sameStageCatalog(base,stages);
 useEffect(()=>{if(!dirty&&!busy){setBase(stages);setDraft(stages);}},[stages,dirty,busy]);
 const before=useMemo(()=>ready?stageDockLists(tasks,stages):null,[tasks,stages,ready]);
 const after=useMemo(()=>ready?stageDockLists(tasks,draft):null,[tasks,draft,ready]);
 const counts=useMemo(()=>{const m=new Map<string,Set<string>>();for(const t of tasks){if(!t.id)continue;const ids=m.get(t.currentStageId)??new Set<string>();ids.add(t.id);m.set(t.currentStageId,ids);}return m;},[tasks]);
 const changed=draft.filter(s=>s.dockDestination!==base.find(b=>b.id===s.id)?.dockDestination);
 const update=(id:string,value:string)=>{if(!isAdmin||busy)return;setDraft(old=>old.map(s=>{if(s.id!==id||lockedStageDestination(s,old))return s;const {dockDestination,...rest}=s;return validDockDestination(value)?{...rest,dockDestination:value}:rest;}));setNotice('');};
 const reset=()=>{setBase(stages);setDraft(stages);setReason('');setNotice('Rascunho descartado.');};
 const publish=async()=>{if(!isAdmin||!ready||busy||!dirty||stale||!reason.trim())return;
  if(!window.confirm('Publicar os destinos de contabilização para todos os usuários? Nenhuma etapa real dos processos será alterada.'))return;
  setBusy(true);setNotice('');
  try{await onPublish(draft,base,'Contabilização do Dock: '+reason.trim());setBase(draft);setReason('');setNotice('Configuração publicada. Aguardando confirmação compartilhada.');}
  catch(e){setNotice(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 const label=(id:DockDestination)=>DOCK_DESTINATIONS.find(([key])=>key===id)?.[1]??id;
 return <section className="space-y-3 rounded-xl border border-slate-500 p-3" aria-label="Contabilização e destino dos processos">
 <header><h3 className="font-bold">Contabilização e destino dos processos</h3><p className="text-xs">Cada processo possui um destino exclusivo conforme a etapa vigente. Registros anteriores de pagamento e aprovação não alimentam outros contadores. Alterações compartilhadas, com histórico de versões, não movem processos nem alteram validações.</p></header>
 {!ready&&<p role="status" className="text-sm">Aguardando confirmação de processos e etapas. Totais indisponíveis.</p>}
 <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-7">{DOCK_DESTINATIONS.map(([id,name])=><div key={id} className="rounded-lg border border-slate-500 p-2"><p className="text-xs">{name}</p><strong className="block text-xl tabular-nums">{after?after[id].length:'—'}</strong>{before&&after&&before[id].length!==after[id].length&&<p className="text-xs">Atual: {before[id].length}</p>}</div>)}</div>
 <div className="max-h-[55vh] overflow-auto"><table className="w-full text-sm"><thead><tr><th className="p-2 text-left">Etapa vigente</th><th className="p-2 text-left">Processos nesta etapa</th><th className="p-2 text-left">Destino do contador e fila</th></tr></thead><tbody>{[...draft].sort((a,b)=>a.order-b.order).map(s=>{
  const locked=lockedStageDestination(s,draft);
  return <tr key={s.id} className="border-t border-slate-500/40"><td className="p-2">{s.order}. {s.name}</td><td className="p-2 tabular-nums">{ready?counts.get(s.id)?.size??0:'—'}</td><td className="p-2">{locked?<span>{label(locked)} · protegido</span>:<select aria-label={'Destino da etapa '+s.name} className="w-full rounded border p-2" disabled={!isAdmin||busy||!ready||stale} value={s.dockDestination??'auto'} onChange={e=>update(s.id,e.target.value)}><option value="auto">Automático · {label(defaultStageDestination(s,draft))}</option>{DOCK_DESTINATIONS.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>}<small className="block text-xs">Destino efetivo: {label(stageDockDestination(s,draft))}</small></td></tr>;
 })}</tbody></table></div>
 <p className="text-xs">Cancelados não entram nos contadores. Arquivamento vigente e etapas de Arquivo/Financeiro permanecem protegidos no Arquivo. Etapas não identificadas ficam em Processos para conferência. A previsão usa a base confirmada; não é uma nova movimentação.</p>
 {stale&&dirty&&<p role="alert">Catálogo alterado por outro usuário. Descarte e recarregue antes de publicar.</p>}
 {isAdmin&&<><label className="block text-xs font-semibold">Justificativa obrigatória<input maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} className="block w-full rounded border p-2" disabled={busy} placeholder="Motivo da alteração de destino"/></label><div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40" disabled={!ready||!dirty||stale||busy||!reason.trim()} onClick={()=>void publish()}>{busy?'Publicando…':'Publicar contabilização'} · {changed.length} etapa(s)</button><button type="button" disabled={busy||!dirty} onClick={reset} className="rounded border px-3 py-2 text-xs disabled:opacity-40">Descartar e recarregar</button><button type="button" disabled={busy||!ready||stale} onClick={()=>{setDraft(old=>old.map(({dockDestination,...stage})=>stage));setNotice('Padrões restaurados em prévia.');}} className="rounded border px-3 py-2 text-xs disabled:opacity-40">Restaurar destinos automáticos</button></div></>}
 {notice&&<p role="status" className="text-xs">{notice}</p>}
 </section>;
}

export function StageDockQueue({route,rows,stages,ready,onOpen}:{route:DockRoute;rows:ProcessTask[];stages:Stage[];ready:boolean;onOpen:(task:ProcessTask)=>void}){
 const [search,setSearch]=useState('');
 const names=new Map(stages.map(s=>[s.id,s.name]));
 const q=search.trim().toLocaleLowerCase('pt-BR');
 const visible=rows.filter(t=>[t.clientName,t.taskName,t.processNumber,names.get(t.currentStageId)].join(' ').toLocaleLowerCase('pt-BR').includes(q));
 return <details key={route} className="mb-3 rounded-xl border border-slate-500/60 p-3" aria-label="Fila exclusiva do Dock">
 <summary className="cursor-pointer text-sm font-semibold">Fila da etapa vigente · {ready?rows.length+' processo(s)':'aguardando confirmação'}</summary>
 <p className="mt-2 text-xs">Esta fila corresponde exatamente ao contador do menu inferior. As consultas especializadas e históricos abaixo podem incluir registros de outras etapas, sem aumentar este contador.</p>
 {ready&&<><input aria-label="Pesquisar fila da etapa" placeholder="Pesquisar processo, titular ou etapa" value={search} onChange={e=>setSearch(e.target.value)} className="my-2 w-full rounded border p-2 text-xs"/><div className="max-h-72 overflow-auto"><table className="w-full text-xs"><thead><tr><th className="p-2 text-left">Processo</th><th className="p-2 text-left">Titular</th><th className="p-2 text-left">Etapa vigente</th><th className="p-2 text-left">Ação</th></tr></thead><tbody>{visible.map(t=><tr key={t.id} className="border-t border-slate-500/40"><td className="p-2">{t.processNumber||'Não informado'}</td><td className="p-2">{t.clientName||t.taskName}</td><td className="p-2">{names.get(t.currentStageId)||'Etapa não identificada'}</td><td className="p-2"><button type="button" className="rounded border px-2 py-1" onClick={()=>onOpen(t)}>Abrir</button></td></tr>)}</tbody></table>{visible.length===0&&<p className="p-2">Nenhum processo nesta fila.</p>}</div></>}
 </details>;
}

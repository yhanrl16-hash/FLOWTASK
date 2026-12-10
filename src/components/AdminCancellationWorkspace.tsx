import React,{useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {ChevronUp,ChevronDown,Maximize2,Minimize2,Lock,LockOpen,ArrowUp,ArrowDown,MoveHorizontal,RotateCcw,LayoutGrid,List} from 'lucide-react';
import './adminCancellationWorkspace.css';

export type AdminWorkspaceView='todos'|'operacional'|'financeiro'|'consolidacao';
export type AdminPanelId='dados'|'vistoria'|'bloqueios'|'iptu'|'custas'|'receitas'|'restituicao'|'resumo';
export type AdminPanel={id:AdminPanelId;title:string;group:Exclude<AdminWorkspaceView,'todos'>;summary:React.ReactNode;content:React.ReactNode;wide?:boolean;pending?:boolean};
type Prefs={order:AdminPanelId[];wide:AdminPanelId[]};
const ids:AdminPanelId[]=['dados','vistoria','bloqueios','iptu','custas','receitas','restituicao','resumo'];
const defaults:Prefs={order:ids,wide:['iptu','receitas','restituicao','resumo']};
const views:[AdminWorkspaceView,string][]=[['todos','Visão integrada'],['operacional','Operacional'],['financeiro','Financeiro'],['consolidacao','Consolidação']];
export function normalizeAdminWorkspacePrefs(value:unknown):Prefs{
 const input=value as Partial<Prefs>|null;
 const normalize=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter((id):id is AdminPanelId=>ids.includes(id)))]:[];
 const order=normalize(input?.order);
 return {order:[...order,...ids.filter(id=>!order.includes(id))],wide:Array.isArray(input?.wide)?normalize(input?.wide):[...defaults.wide]};
}
const storageKey=(uid:string)=>'flowtask:admin-workspace:v1:'+encodeURIComponent(uid);
function readPrefs(uid:string):Prefs{try{return normalizeAdminWorkspacePrefs(JSON.parse(localStorage.getItem(storageKey(uid))||'null'));}catch{return normalizeAdminWorkspacePrefs(null);}}
type Props={userId:string;isAdmin:boolean;view:AdminWorkspaceView;onView:(view:AdminWorkspaceView)=>void;panels:AdminPanel[];indicators:React.ReactNode;sidebar:React.ReactNode;comment:React.ReactNode;target?:{id:AdminPanelId;seq:number}};
export function AdminCancellationWorkspace({userId,isAdmin,view,onView,panels,indicators,sidebar,comment,target}:Props){
 const [prefs,setPrefs]=useState(()=>readPrefs(userId));
 const [locked,setLocked]=useState(true);
 const [list,setList]=useState(false);
 const [collapsed,setCollapsed]=useState<AdminPanelId[]>(()=>[...ids]);
 const menuId=useId();
 const [focus,setFocus]=useState<AdminPanelId|null>(null);
 const [commentOpen,setCommentOpen]=useState(false);
 const [summaryOpen,setSummaryOpen]=useState(false);
 const [sidebarOpen,setSidebarOpen]=useState(true);
 const grid=useRef<HTMLDivElement>(null);
 const panelRefs=useRef<Partial<Record<AdminPanelId,HTMLElement|null>>>({});
 const editable=isAdmin&&!locked;
 const visible=panels.filter(p=>view==='todos'||p.group===view);
 const ordered=prefs.order.map(id=>visible.find(p=>p.id===id)).filter((p):p is AdminPanel=>!!p);
 const updatePrefs=(next:Prefs)=>{
  if(!editable)return;
  const normalized=normalizeAdminWorkspacePrefs(next);setPrefs(normalized);
  try{localStorage.setItem(storageKey(userId),JSON.stringify(normalized));}catch{/* preference remains usable in memory */}
 };
 useEffect(()=>{setPrefs(readPrefs(userId));setLocked(true);setFocus(null);setCollapsed([...ids]);setSummaryOpen(false);setCommentOpen(false);},[userId]);
 useEffect(()=>{
  if(!target)return;
  setFocus(null);setCollapsed(old=>old.filter(id=>id!==target.id));
  const frame=requestAnimationFrame(()=>panelRefs.current[target.id]?.scrollIntoView({block:'start',behavior:'smooth'}));
  return ()=>cancelAnimationFrame(frame);
 },[target]);
 useLayoutEffect(()=>{
  const root=grid.current;if(!root||typeof ResizeObserver==='undefined')return;
  const resize=(el:HTMLElement)=>{if(el.hidden)return;const h=el.getBoundingClientRect().height;el.style.setProperty('--acc-rows',String(Math.max(1,Math.ceil((h+8)/4))));};
  const observer=new ResizeObserver(entries=>entries.forEach(e=>resize(e.target as HTMLElement)));
  Array.from(root.children).forEach(el=>{resize(el as HTMLElement);observer.observe(el);});
  root.dataset.masonry='true';
  return ()=>observer.disconnect();
 },[view,list,focus,prefs,collapsed,panels.length]);
 const move=(id:AdminPanelId,step:number)=>{
  const visibleIds=ordered.map(p=>p.id),i=visibleIds.indexOf(id),other=visibleIds[i+step];if(!other)return;
  const order=[...prefs.order],a=order.indexOf(id),b=order.indexOf(other);[order[a],order[b]]=[order[b],order[a]];updatePrefs({...prefs,order});
 };
 const pickView=(next:AdminWorkspaceView)=>{setFocus(null);onView(next);};
 return <section className="ft-acc space-y-3" aria-label="Central integrada de cancelamento administrativo">
  <div className="ft-acc-indicators">{indicators}</div>
  <div className="ft-acc-toolbar flex flex-wrap items-center gap-2 rounded-xl border border-slate-500/30 p-2">
   <div role="tablist" aria-label="Seções do cancelamento administrativo" className="ft-admin-subtabs flex flex-wrap gap-1">
    {views.map(([id,label])=><button key={id} type="button" role="tab" aria-selected={view===id} onClick={()=>pickView(id)} className={'ft-navigation-tab rounded-lg px-3 py-2 text-xs font-semibold '+(view===id?'bg-emerald-700 text-white':'bg-slate-100 text-slate-700')}>{label}{panels.some(p=>p.pending&&(id==='todos'||p.group===id))&&<span className="ft-pending-window-dot" aria-label="Há pendência neste grupo"/>}</button>)}
   </div>
   <div className="ml-auto flex flex-wrap items-center gap-1">
    <button type="button" className="ft-acc-control" onClick={()=>{setFocus(null);setCollapsed([]);setSidebarOpen(true);setSummaryOpen(true);setCommentOpen(true);}}><ChevronDown size={14}/> Expandir todos</button>
    <button type="button" className="ft-acc-control" onClick={()=>{setFocus(null);setCollapsed([...ids]);setSummaryOpen(false);setCommentOpen(false);}}><ChevronUp size={14}/> Recolher todos</button>
    <button type="button" className="ft-acc-control" aria-pressed={!list} onClick={()=>setList(false)}><LayoutGrid size={14}/> Mosaico</button>
    <button type="button" className="ft-acc-control" aria-pressed={list} onClick={()=>setList(true)}><List size={14}/> Lista</button>
    {isAdmin&&<button type="button" className="ft-acc-control" aria-pressed={!locked} onClick={()=>setLocked(v=>!v)}>{locked?<Lock size={14}/>:<LockOpen size={14}/>} {locked?'Desbloquear layout':'Bloquear layout'}</button>}
    {editable&&<button type="button" className="ft-acc-control" onClick={()=>updatePrefs(defaults)}><RotateCcw size={14}/> Restaurar</button>}
    <button type="button" className="ft-acc-control" aria-expanded={sidebarOpen} onClick={()=>setSidebarOpen(v=>!v)}>{sidebarOpen?'Recolher painel lateral':'Abrir painel lateral'}</button>
   </div>
  </div>
  {editable&&<p className="text-xs">Use as setas para mover janelas e a opção de largura para alternar entre meia tela e tela inteira. Preferências neste navegador.</p>}
  <div className="ft-acc-body" data-sidebar={sidebarOpen}>
   <div ref={grid} className="ft-acc-grid" data-list={list||!!focus}>
    {prefs.order.map(id=>{
     const p=panels.find(item=>item.id===id);if(!p)return null;
     const hidden=(view!=='todos'&&p.group!==view)||Boolean(focus&&focus!==id);
     const isCollapsed=collapsed.includes(id);
     return <article key={id} ref={el=>{panelRefs.current[id]=el;}} hidden={hidden} data-wide={prefs.wide.includes(id)} data-collapsed={isCollapsed} data-pending-highlight={p.pending||undefined} className="ft-acc-window min-w-0 rounded-xl border border-slate-500/40">
      <header className="ft-acc-window-header flex flex-wrap items-center gap-1 px-3 py-2">
       <h3 className="flex-1 min-w-0 text-sm font-bold"><button type="button" className="ft-acc-menu-trigger" aria-expanded={!isCollapsed} aria-controls={menuId+'-'+id} onClick={()=>setCollapsed(old=>old.includes(id)?old.filter(v=>v!==id):[...old,id])}><span className="min-w-0">{p.title}{p.pending&&<span className="ft-pending-window-label">Pendente</span>}</span>{isCollapsed?<ChevronDown size={16}/>:<ChevronUp size={16}/>}</button></h3>
       {editable&&<><button type="button" className="ft-acc-icon" title="Mover para cima" aria-label={'Mover '+p.title+' para cima'} disabled={ordered[0]?.id===id||!!focus} onClick={()=>move(id,-1)}><ArrowUp size={14}/></button><button type="button" className="ft-acc-icon" title="Mover para baixo" aria-label={'Mover '+p.title+' para baixo'} disabled={ordered.at(-1)?.id===id||!!focus} onClick={()=>move(id,1)}><ArrowDown size={14}/></button><button type="button" className="ft-acc-icon" title="Alternar largura" aria-label={'Alternar largura de '+p.title} onClick={()=>updatePrefs({...prefs,wide:prefs.wide.includes(id)?prefs.wide.filter(v=>v!==id):[...prefs.wide,id]})}><MoveHorizontal size={14}/></button></>}
       <button type="button" className="ft-acc-icon" aria-label={(focus===id?'Restaurar ':'Expandir ')+p.title} onClick={()=>{setFocus(focus===id?null:id);setCollapsed(old=>old.filter(v=>v!==id));}}>{focus===id?<Minimize2 size={14}/>:<Maximize2 size={14}/>}</button>
      </header>
      {isCollapsed&&<div className="px-3 pb-3 text-xs">{p.summary}</div>}
      <div hidden={isCollapsed} id={menuId+'-'+id} className="ft-acc-window-content min-w-0 p-2">{p.content}</div>
     </article>;
    })}
   </div>
   <aside hidden={!sidebarOpen} className="ft-acc-side space-y-3 min-w-0">
    <section className="ft-acc-window rounded-xl border border-slate-500/40 p-2">
     <button type="button" className="ft-acc-menu-trigger text-sm font-bold" aria-expanded={summaryOpen} aria-controls={menuId+'-summary'} onClick={()=>setSummaryOpen(v=>!v)}>Resumo financeiro {summaryOpen?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button>
     <div id={menuId+'-summary'} hidden={!summaryOpen} className="min-w-0 mt-2">{sidebar}</div>
    </section>
    <section className="ft-acc-window rounded-xl border border-slate-500/40 p-2">
     <button type="button" className="ft-acc-menu-trigger text-sm font-bold" aria-expanded={commentOpen} aria-controls={menuId+'-comment'} onClick={()=>setCommentOpen(v=>!v)}>Comentário oficial {commentOpen?<ChevronUp size={14}/>:<ChevronDown size={14}/>}</button>
     <div hidden={!commentOpen} id={menuId+'-comment'} className="min-w-0 mt-2">{comment}</div>
    </section>
   </aside>
  </div>
 </section>;
}

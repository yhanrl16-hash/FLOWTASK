import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUp,ArrowDown,LockKeyhole,LockKeyholeOpen,GripVertical,MoveDiagonal2} from 'lucide-react';
import {
 normalizeDashboardWindowLayout,
 setDashboardWindowPosition,sortedDashboardSiblings,placeDashboardWindow,resizeDashboardWindow,type DashboardWindowLayout
} from '../utils/dashboardWindowLayout';
import {watchSharedDashboardWindowLayout,saveSharedDashboardWindowLayout} from '../services/sharedDashboardWindowLayout';

type Panel={id:string;element:HTMLElement};
type Props={
 rootRef:React.RefObject<HTMLDivElement|null>;
 isAdmin:boolean;
 userId:string;
 showControls:boolean;
 compact?:boolean;
};
const LABELS:Record<string,string>={
 'ops-kpi-total':'Processos cadastrados','ops-kpi-active':'Em andamento','ops-kpi-completed':'Em etapa final','ops-sla-overdue':'Vencidos','ops-panel-gauge':'Saúde do SLA','ops-entries':'Entradas × Conclusões','ops-gauge':'Saúde operacional','ops-attention':'Central de atenção','ops-stage-volume':'Etapas com maior volume','ops-priority':'Prioridades operacionais','ops-analytics':'Analytics',
 'section-chart':'Novos processos','section-operational':'Indicadores operacionais',
 'section-sla':'Controle de SLA','section-kpis':'Indicadores gerais',
 'section-today':'Prioridades de hoje','section-health':'Saúde dos prazos e distribuição por etapa',
 'section-categories-status':'Categorias e indicadores de processos',
 'section-risk-volume':'Atenção imediata e volume por etapa',
 'section-categories':'Categorias e valores financeiros','section-status':'Indicadores de processos',
 'panel-chart':'Novos processos','panel-today':'Prioridades de hoje',
 'panel-gauge':'Saúde dos prazos','panel-stages':'Distribuição por etapa',
 'operational-heatmap':'Mapa de calor','operational-stalled':'Processos paralisados',
 'operational-rework':'Índice de retrabalho',
 'attention':'Processos que exigem atenção','volume':'Volume por etapa',
 'productivity':'Produtividade por responsável','inspection-alert':'Vistorias vencidas',
 'sla-on-time':'No prazo','sla-near':'Atenção SLA','sla-due':'Vencendo SLA',
 'sla-overdue':'Vencidos SLA','sla-plus24':'Atraso acima de 24h','sla-plus48':'Atraso acima de 48h',
 'kpi-total':'Processos cadastrados','kpi-active':'Em andamento',
 'kpi-completed':'Na aba finalizados','kpi-overdue':'SLA vencido',
 'status-total':'Total geral','status-review':'Em conferência','status-approval':'Em aprovação',
 'status-awaiting-payment':'Controle de pagamento','status-payment':'Em pagamento',
 'status-done':'Arquivo','status-canceled':'Cancelados',
 'category-unilateral':'Distrato unilateral','category-bilateral':'Distrato bilateral',
 'category-legal':'Acordo jurídico','finance-agreements':'Total de acordos',
 'finance-refunds':'Restituição líquida','finance-iptu':'IPTU retido'
};

/** A single shared grid; keep DOM ownership with React, flatten only presentation wrappers. */
export function DashboardWindowLayout({rootRef,isAdmin,userId,showControls,compact=false}:Props){
 const [windows,setWindows]=useState<DashboardWindowLayout>({});
 const latest=useRef<DashboardWindowLayout>({});
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[panels,setPanels]=useState<Panel[]>([]),[selected,setSelected]=useState('');
 const [localEditing,setLocalEditing]=useState(showControls);
 const [targetId,setTargetId]=useState('');
 const [dropTarget,setDropTarget]=useState('');
 useEffect(()=>setLocalEditing(showControls),[showControls]);
 const [preview,setPreview]=useState<{id:string;columns:number;rows:number}|null>(null);
 const defaults=useRef(new Map<string,{columns:number;rows:number}>());
 const extras=useRef<HTMLElement[]>([]);
 const drag=useRef('');
 const saveQueue=useRef<Promise<void>>(Promise.resolve());
 const pending=useRef(0);
 const gesture=useRef<{id:string;x:number;y:number;columns:number;rows:number;cell:number}|null>(null);
 const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(n)));
 useEffect(()=>watchSharedDashboardWindowLayout(next=>{if(!pending.current){latest.current=next;setWindows(next);}setReady(true);setError('');},err=>{setReady(false);setError('Não foi possível carregar o layout: '+err.message);}),[]);
 useEffect(()=>{
  const root=rootRef.current;if(!root)return;
  const cleanup=()=>{for(const e of root.querySelectorAll<HTMLElement>('[data-dashboard-grid-flatten],[data-dashboard-grid-accessory],[data-dashboard-grid-item]')){e.removeAttribute('data-dashboard-grid-flatten');e.removeAttribute('data-dashboard-grid-accessory');e.removeAttribute('data-dashboard-grid-item');for(const key of ['--dashboard-order','--dashboard-columns','--dashboard-rows'])e.style.removeProperty(key);}};
  let observer:ResizeObserver|undefined;
  const collect=()=>{
   const marked=Array.from(root.querySelectorAll<HTMLElement>('[data-dashboard-window]'));
   const leaves=marked.filter(el=>!el.querySelector('[data-dashboard-window]')).map(element=>({id:element.dataset.dashboardWindow||'',element})).filter(p=>p.id);
   const next=leaves.filter((p,i)=>leaves.findIndex(q=>q.id===p.id)===i);
   for(const p of next){
    if(!defaults.current.has(p.id)){
     const rect=p.element.getBoundingClientRect(),w=Math.max(1,root.getBoundingClientRect().width);
     const small=/^(ops-kpi|ops-sla|ops-panel-gauge|sla-|status-|finance-|category-|kpi-)/.test(p.id);
     const wide=/^(ops-module-|productivity|review-work-average|panel-today|inspection-alert)/.test(p.id);
     defaults.current.set(p.id,{columns:small?2:wide?12:clamp(rect.width/w*12||4,3,12),rows:clamp(Math.ceil((rect.height+8)/32)||10,small?4:7,60)});
    }
   }
   observer?.disconnect();cleanup();
   const targets=new Set(next.map(p=>p.element)),other:HTMLElement[]=[];
   const walk=(parent:HTMLElement)=>{for(const child of Array.from(parent.children)){
    if(!(child instanceof HTMLElement)||child.hasAttribute('data-dashboard-grid-ui'))continue;
    if(child.matches('h2.ops-integrated-title,h2,h3')&&parent!==root&&next.some(p=>parent.contains(p.element))){child.setAttribute('data-dashboard-grid-flatten','heading');continue;}
    if(targets.has(child)){child.setAttribute('data-dashboard-grid-item','true');continue;}
    if(next.some(p=>child.contains(p.element))){child.setAttribute('data-dashboard-grid-flatten','true');walk(child);}
    else {child.setAttribute('data-dashboard-grid-accessory','true');other.push(child);}
   }};
   walk(root);extras.current=other;
   root.setAttribute('data-dashboard-global-grid','true');
   const measure=(el:HTMLElement)=>{el.style.setProperty('--dashboard-rows',String(clamp(Math.ceil((el.getBoundingClientRect().height+8)/32),1,60)));};
   other.forEach(measure);
   if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(entries=>{for(const entry of entries)measure(entry.target as HTMLElement);});other.forEach(el=>observer!.observe(el));}
   setPanels(next);
  };
  collect();
  const mutation=new MutationObserver(records=>{if(records.some(r=>[...Array.from(r.addedNodes),...Array.from(r.removedNodes)].some(n=>n instanceof HTMLElement&&(n.matches('[data-dashboard-window]')||n.querySelector('[data-dashboard-window]')))))collect();});
  mutation.observe(root,{subtree:true,childList:true});
  return ()=>{mutation.disconnect();observer?.disconnect();cleanup();root.removeAttribute('data-dashboard-global-grid');};
 },[rootRef]);
 const ids=panels.map(p=>p.id),ordered=sortedDashboardSiblings(ids,windows);
 const size=(id:string)=>{const d=defaults.current.get(id)??{columns:4,rows:10};return {columns:windows[id]?.columns??d.columns,rows:windows[id]?.rows??d.rows};};
 useEffect(()=>{
  for(const {id,element} of panels){
   const d=preview?.id===id?preview:size(id);
   element.style.setProperty('--dashboard-order',String(ordered.indexOf(id)*2+2));
   element.style.setProperty('--dashboard-columns',String(d.columns));
   element.style.setProperty('--dashboard-rows',String(d.rows));
   element.setAttribute('data-dashboard-grid-item','true');
  }
  for(const el of extras.current){const next=panels.find(p=>Boolean(el.compareDocumentPosition(p.element)&Node.DOCUMENT_POSITION_FOLLOWING));el.style.setProperty('--dashboard-order',String(next?ordered.indexOf(next.id)*2+1:ordered.length*2+3));}
 },[panels,windows,preview]);
 const persist=useCallback((next:DashboardWindowLayout)=>{
  if(!isAdmin||!ready)return;
  const value=normalizeDashboardWindowLayout(next);latest.current=value;setWindows(value);setError('');pending.current++;
  const operation=saveQueue.current.catch(()=>undefined).then(()=>saveSharedDashboardWindowLayout(value,userId));
  saveQueue.current=operation;
  void operation.catch(e=>setError('Não foi possível salvar o layout: '+String(e))).finally(()=>{pending.current--;});
 },[isAdmin,ready,userId]);
 const move=(id:string,target:string)=>{if(isAdmin&&localEditing&&ready&&target)persist(placeDashboardWindow(latest.current,ids,id,target));};
 const resize=(id:string,columns:number,rows:number)=>{if(isAdmin&&localEditing&&ready&&!latest.current[id]?.locked)persist(resizeDashboardWindow(latest.current,id,columns,rows));};
 const start=(e:React.PointerEvent<HTMLButtonElement>,id:string)=>{if(!ready||latest.current[id]?.locked)return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);gesture.current={id,x:e.clientX,y:e.clientY,...size(id),cell:Math.max(1,((rootRef.current?.clientWidth||1200)+8)/12)};};
 const moveSize=(e:React.PointerEvent<HTMLButtonElement>)=>{const g=gesture.current;if(g)setPreview({id:g.id,columns:clamp(g.columns+(e.clientX-g.x)/g.cell,1,12),rows:clamp(g.rows+(e.clientY-g.y)/32,3,60)});};
 const finish=(e:React.PointerEvent<HTMLButtonElement>,commit:boolean)=>{const g=gesture.current;gesture.current=null;setPreview(null);if(g&&commit)resize(g.id,g.columns+(e.clientX-g.x)/g.cell,g.rows+(e.clientY-g.y)/32);};
 const switchWindow=(id:string)=>{setSelected(id);setTargetId('');if(!localEditing)panels.find(p=>p.id===id)?.element.scrollIntoView({block:'start',behavior:'smooth'});};
 const editing=isAdmin&&localEditing;
 const movable=ordered.filter(id=>!windows[id]?.locked);
 const chosen=ids.includes(selected)?selected:'';
 const chosenSize=chosen?size(chosen):null;
 const canEdit=editing&&ready&&!!chosen&&!windows[chosen]?.locked;
 // Full-card drop zones, including cards in other groups. Scrolling occurs in the actual scroll container.
 useEffect(()=>{
  const root=rootRef.current;if(!root||!editing||!ready)return;
  const card=(event:DragEvent)=>{const target=event.target;return target instanceof Element?target.closest<HTMLElement>('[data-dashboard-grid-item="true"]'):null;};
  const hover=(event:DragEvent)=>{if(!drag.current)return;const el=card(event),id=el?.dataset.dashboardWindow||'';
   event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='move';
   setDropTarget(id&&id!==drag.current&&!latest.current[id]?.locked?id:'');
   let scroller:HTMLElement|null=root.parentElement;while(scroller&&scroller!==document.body){const style=getComputedStyle(scroller);if(/auto|scroll/.test(style.overflowY)&&scroller.scrollHeight>scroller.clientHeight)break;scroller=scroller.parentElement;}
   if(scroller&&scroller!==document.body){const r=scroller.getBoundingClientRect();if(event.clientY<r.top+60)scroller.scrollBy(0,-24);else if(event.clientY>r.bottom-60)scroller.scrollBy(0,24);}
   else if(event.clientY<60)window.scrollBy(0,-24);else if(event.clientY>window.innerHeight-60)window.scrollBy(0,24);
  };
  const drop=(event:DragEvent)=>{if(!drag.current)return;event.preventDefault();const id=card(event)?.dataset.dashboardWindow||'';const source=drag.current;drag.current='';setDropTarget('');if(id&&source!==id&&!latest.current[id]?.locked)persist(placeDashboardWindow(latest.current,ids,source,id));};
  const end=()=>{drag.current='';setDropTarget('');};
  root.addEventListener('dragover',hover);root.addEventListener('drop',drop,true);root.addEventListener('dragend',end);
  return ()=>{root.removeEventListener('dragover',hover);root.removeEventListener('drop',drop,true);root.removeEventListener('dragend',end);};
 },[rootRef,editing,ready,panels,persist]);
 useEffect(()=>{for(const p of panels){if(p.id===dropTarget)p.element.setAttribute('data-dashboard-drop-target','true');else p.element.removeAttribute('data-dashboard-drop-target');}return ()=>{for(const p of panels)p.element.removeAttribute('data-dashboard-drop-target');};},[panels,dropTarget]);
 return <>
 {(!compact||isAdmin||showControls)&&<nav data-dashboard-grid-ui="true" className="ft-dashboard-grid-toolbar flex flex-wrap items-center gap-2 rounded-lg border p-2 text-xs" aria-label="Alternar entre janelas da Dashboard">
 <strong>Organizar janelas</strong>{isAdmin&&<button type="button" aria-pressed={editing} onClick={()=>setLocalEditing(v=>!v)} className="rounded border px-2 py-1">{editing?'Concluir organização':'Editar layout'}</button>}<select aria-label="Ir para janela" value={selected} onChange={e=>switchWindow(e.target.value)} className="min-w-0 flex-1 rounded border p-1"><option value="">Selecione uma janela</option>{ordered.map(id=><option key={id} value={id}>{LABELS[id]||id.replace(/-/g,' ')}</option>)}</select>
 {editing&&<><span>{ready?'Arraste pelo ícone e solte em qualquer card. Ou selecione uma janela para mover diretamente.':'Aguardando confirmação do layout compartilhado.'}</span><button type="button" disabled={!ready} onClick={()=>persist(Object.fromEntries(Object.entries(latest.current).map(([id,v])=>[id,{...v,locked:false}])))} className="rounded border px-2 py-1">Desbloquear janelas</button><button type="button" disabled={!ready} onClick={()=>{if(window.confirm('Restaurar a grade automática?'))persist({});}} className="rounded border px-2 py-1">Restaurar grade</button></>}
 {editing&&chosen&&<div className="flex w-full flex-wrap items-center gap-2 border-t pt-2"><strong>{LABELS[chosen]||chosen}</strong><button type="button" disabled={!canEdit||movable[0]===chosen} onClick={()=>move(chosen,movable[0])}>↑ Início</button><button type="button" disabled={!canEdit||movable[movable.length-1]===chosen} onClick={()=>move(chosen,movable[movable.length-1])}>↓ Final</button><select aria-label="Posicionar em outra janela" value={targetId} onChange={e=>setTargetId(e.target.value)} className="min-w-0 flex-1 rounded border p-1"><option value="">Escolha uma posição</option>{movable.filter(id=>id!==chosen).map(id=><option key={id} value={id}>{LABELS[id]||id}</option>)}</select><button type="button" disabled={!canEdit||!targetId||!movable.includes(targetId)||targetId===chosen} onClick={()=>{move(chosen,targetId);setTargetId('');}}>Mover</button>{chosenSize&&<><label>Largura <select aria-label="Largura da janela" disabled={!canEdit} value={chosenSize.columns} onChange={e=>resize(chosen,Number(e.target.value),chosenSize.rows)}>{Array.from({length:12},(_,i)=><option key={i+1} value={i+1}>{i+1}/12</option>)}</select></label><label>Altura <input aria-label="Altura da janela" type="number" min={3} max={60} value={chosenSize.rows} disabled={!canEdit} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=3&&n<=60)resize(chosen,chosenSize.columns,n);}} className="w-16 rounded border p-1"/></label></>}<button type="button" disabled={!ready} onClick={()=>persist(setDashboardWindowPosition(latest.current,chosen,{locked:!windows[chosen]?.locked}))}>{windows[chosen]?.locked?'Desbloquear':'Bloquear'}</button></div>}
 </nav>}
 {error&&<p data-dashboard-grid-ui="true" role="alert" className="ft-dashboard-grid-toolbar rounded border p-2 text-xs">{error}</p>}
 {editing&&panels.map(({id,element})=>{
  const locked=Boolean(windows[id]?.locked),d=preview?.id===id?preview:size(id),label=LABELS[id]||id.replace(/-/g,' '),movable=ordered.filter(key=>!windows[key]?.locked),i=movable.indexOf(id);
  const disabled=!ready||locked;
  return createPortal(<div data-dashboard-movement-controls="true" className="ft-dashboard-window-tools" onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()} onDragOver={e=>{if(!disabled){e.preventDefault();e.dataTransfer.dropEffect='move';}}} onDrop={e=>{e.preventDefault();e.stopPropagation();const source=drag.current;drag.current='';if(!disabled&&source)move(source,id);}}>
   <button type="button" title="Arrastar janela" aria-label={'Arrastar '+label} draggable={!disabled} disabled={disabled} onDragStart={e=>{drag.current=id;e.dataTransfer.setData('text/plain',id);e.dataTransfer.effectAllowed='move';}} onDragEnd={()=>{drag.current='';setDropTarget('');}}><GripVertical size={13}/></button>
   <button type="button" title="Mover diretamente ao início" aria-label={'Mover '+label+' ao início'} disabled={disabled||i<=0} onClick={()=>move(id,movable[0])}>⇈</button>
   <button type="button" title="Mover para cima" aria-label={'Mover '+label+' para cima'} disabled={disabled||i<=0} onClick={()=>move(id,movable[i-1])}><ArrowUp size={13}/></button>
   <button type="button" title="Mover para baixo" aria-label={'Mover '+label+' para baixo'} disabled={disabled||i>=movable.length-1} onClick={()=>move(id,movable[i+1])}><ArrowDown size={13}/></button>
   <button type="button" title="Mover diretamente ao final" aria-label={'Mover '+label+' ao final'} disabled={disabled||i>=movable.length-1} onClick={()=>move(id,movable[movable.length-1])}>⇊</button>
   <button type="button" title="Reduzir largura" disabled={disabled||d.columns<=1} onClick={()=>resize(id,d.columns-1,d.rows)}>−L</button><button type="button" title="Aumentar largura" disabled={disabled||d.columns>=12} onClick={()=>resize(id,d.columns+1,d.rows)}>+L</button>
   <button type="button" title="Reduzir altura" disabled={disabled||d.rows<=3} onClick={()=>resize(id,d.columns,d.rows-1)}>−A</button><button type="button" title="Aumentar altura" disabled={disabled||d.rows>=60} onClick={()=>resize(id,d.columns,d.rows+1)}>+A</button>
   <button type="button" title={locked?'Desbloquear':'Bloquear'} aria-label={(locked?'Desbloquear ':'Bloquear ')+label} aria-pressed={locked} disabled={!ready} onClick={()=>persist(setDashboardWindowPosition(latest.current,id,{locked:!locked}))}>{locked?<LockKeyhole size={13}/>:<LockKeyholeOpen size={13}/>}</button>
   <button type="button" aria-label={'Redimensionar '+label} title="Arraste para redimensionar" className="ft-dashboard-resize-handle" disabled={disabled} onPointerDown={e=>start(e,id)} onPointerMove={moveSize} onPointerUp={e=>finish(e,true)} onPointerCancel={e=>finish(e,false)}><MoveDiagonal2 size={15}/></button>
  </div>,element,id);
 })}
 </>;
}

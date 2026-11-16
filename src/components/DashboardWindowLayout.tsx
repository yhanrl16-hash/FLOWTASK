import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Grip,LockKeyhole,LockKeyholeOpen} from 'lucide-react';
import {normalizeDashboardWindowLayout,setDashboardWindowPosition,type DashboardWindowLayout} from '../utils/dashboardWindowLayout';
import {watchSharedDashboardWindowLayout,saveSharedDashboardWindowLayout} from '../services/sharedDashboardWindowLayout';

type Panel={id:string;element:HTMLElement};
type Props={
 rootRef:React.RefObject<HTMLDivElement|null>;
 isAdmin:boolean;
 userId:string;
 showControls:boolean;
};

const LABELS:Record<string,string>={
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

export function DashboardWindowLayout({rootRef,isAdmin,userId,showControls}:Props){
 const [windows,setWindows]=useState<DashboardWindowLayout>({});
 const windowsRef=useRef(windows);
 const [ready,setReady]=useState(false);
 const [error,setError]=useState('');
 const [panels,setPanels]=useState<Panel[]>([]);
 const [moving,setMoving]=useState<string|null>(null);
 const cancelDrag=useRef<null|(()=>void)>(null);
 const desktop=()=>typeof window!=='undefined'&&window.matchMedia('(min-width: 768px)').matches;

 useEffect(()=>{
  return watchSharedDashboardWindowLayout(next=>{
   if(cancelDrag.current)return; // não sobrescreve um arraste em curso
   windowsRef.current=next;setWindows(next);setReady(true);setError('');
  },err=>{
   setReady(true);
   setError('Não foi possível carregar o layout compartilhado: '+err.message);
  });
 },[]);

 useEffect(()=>{
  const root=rootRef.current;
  if(!root)return;
  const collect=()=>{
   const next=Array.from(root.querySelectorAll<HTMLElement>('[data-dashboard-window]'))
     .map(element=>({id:element.dataset.dashboardWindow||'',element}))
     .filter(({id})=>Boolean(id));
   setPanels(previous=>previous.length===next.length&&previous.every((p,i)=>p.id===next[i].id&&p.element===next[i].element)?previous:next);
  };
  collect();
  const observer=new MutationObserver(collect);
  observer.observe(root,{subtree:true,childList:true});
  return ()=>observer.disconnect();
 },[rootRef]);

 useEffect(()=>{
  const apply=()=>{
   for(const {id,element} of panels){
    const position=windows[id];
    const x=desktop()?position?.x||0:0;
    const y=desktop()?position?.y||0:0;
    element.style.position='relative';
    element.style.translate=x||y?`${x}px ${y}px`:'';
    element.style.zIndex=x||y?'2':'';
   }
  };
  apply();
  window.addEventListener('resize',apply);
  return ()=>window.removeEventListener('resize',apply);
 },[panels,windows]);

 useEffect(()=>()=>{cancelDrag.current?.();},[]);

 const persist=useCallback((id:string,patch:{x?:number;y?:number;locked?:boolean})=>{
  if(!isAdmin||!ready)return;
  const updated=setDashboardWindowPosition(windowsRef.current,id,patch);
  windowsRef.current=updated;
  setWindows(updated);
  setError('');
  void saveSharedDashboardWindowLayout(updated,userId).catch(err=>{
   setError('Não foi possível salvar a posição no Firebase: '+(err instanceof Error?err.message:String(err)));
  });
 },[isAdmin,ready,userId]);

 const startDrag=(event:React.PointerEvent<HTMLButtonElement>,id:string,element:HTMLElement)=>{
  event.stopPropagation();
  if(!isAdmin||!ready||!showControls||windowsRef.current[id]?.locked||!desktop()||event.button!==0)return;
  event.preventDefault();
  cancelDrag.current?.();
  const origin=windowsRef.current[id]||{x:0,y:0,locked:false};
  const initialX=event.clientX,initialY=event.clientY;
  let x=origin.x,y=origin.y;
  setMoving(id);
  element.style.zIndex='30';
  const move=(e:PointerEvent)=>{
   x=Math.max(-6000,Math.min(6000,Math.round(origin.x+e.clientX-initialX)));
   y=Math.max(-6000,Math.min(6000,Math.round(origin.y+e.clientY-initialY)));
   element.style.translate=`${x}px ${y}px`;
  };
  const cleanup=()=>{
   window.removeEventListener('pointermove',move);
   window.removeEventListener('pointerup',complete);
   window.removeEventListener('pointercancel',cancel);
   window.removeEventListener('blur',cancel);
   cancelDrag.current=null;
   setMoving(null);
  };
  const complete=()=>{
   cleanup();
   if(x!==origin.x||y!==origin.y)persist(id,{x,y});
   else element.style.zIndex=origin.x||origin.y?'2':'';
  };
  const cancel=()=>{
   cleanup();
   element.style.translate=origin.x||origin.y?`${origin.x}px ${origin.y}px`:'';
   element.style.zIndex=origin.x||origin.y?'2':'';
  };
  cancelDrag.current=cancel;
  window.addEventListener('pointermove',move);
  window.addEventListener('pointerup',complete,{once:true});
  window.addEventListener('pointercancel',cancel,{once:true});
  window.addEventListener('blur',cancel,{once:true});
 };

 if(!isAdmin||!showControls)return null;
 return <>
  {error&&<p role="alert" className="rounded-lg border border-rose-400 bg-rose-950 p-2 text-sm text-white">{error}</p>}
  {panels.map(({id,element})=>{
   const locked=Boolean(windows[id]?.locked);
   const label=LABELS[id]||id.replace(/-/g,' ');
   return createPortal(
    <div data-dashboard-movement-controls="true"
      onClick={event=>event.stopPropagation()}
      onPointerDown={event=>event.stopPropagation()}
      className="absolute right-1 top-1 z-30 flex items-center gap-1 rounded-lg border border-slate-500 bg-slate-950/95 p-1 text-white shadow-lg"
      style={{touchAction:'none'}}>
      <button type="button" disabled={!ready||locked||!desktop()}
       aria-label={'Arrastar janela '+label} title={locked?'Desbloqueie esta janela':'Arraste para mover '+label}
       className="cursor-grab rounded p-1.5 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
       onPointerDown={event=>startDrag(event,id,element)}
       onKeyDown={event=>{
        const step=event.shiftKey?50:10;
        const delta:Record<string,[number,number]>={ArrowUp:[0,-step],ArrowDown:[0,step],ArrowLeft:[-step,0],ArrowRight:[step,0]};
        if(!delta[event.key]||locked||!desktop())return;
        event.stopPropagation();event.preventDefault();
        const position=windowsRef.current[id]||{x:0,y:0,locked:false};
        persist(id,{x:position.x+delta[event.key][0],y:position.y+delta[event.key][1]});
       }}>
       <Grip size={15} aria-hidden="true"/>
      </button>
      <button type="button" disabled={!ready}
       aria-label={(locked?'Desbloquear ':'Bloquear ')+label} title={locked?'Desbloquear posição':'Bloquear posição'}
       aria-pressed={locked}
       className="rounded p-1.5 hover:bg-slate-700 disabled:opacity-40"
       onClick={()=>persist(id,{locked:!locked})}>
       {locked?<LockKeyhole size={15} aria-hidden="true"/>:<LockKeyholeOpen size={15} aria-hidden="true"/>}
      </button>
      {moving===id&&<span className="sr-only">Movendo {label}</span>}
    </div>,element,id);
  })}
 </>;
}

import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {recordTechnicalFailure} from '../utils/technicalLogs';
import {ArrowUp,ArrowDown,LockKeyhole,LockKeyholeOpen} from 'lucide-react';
import {
 moveDashboardWindowInGrid,normalizeDashboardWindowLayout,rotatedDashboardSiblings,
 setDashboardWindowPosition,sortedDashboardSiblings,groupedDashboardLayout,type DashboardWindowLayout
} from '../utils/dashboardWindowLayout';
import {watchSharedDashboardWindowLayout,saveSharedDashboardWindowLayout} from '../services/sharedDashboardWindowLayout';

type Panel={id:string;element:HTMLElement};
type Props={
 rootRef:React.RefObject<HTMLDivElement|null>;
 isAdmin:boolean;
 userId:string;
 showControls:boolean;
 compact?:boolean;
 rotation?:number;
};
const LABELS:Record<string,string>={
 'ops-base':'Indicadores de processos','ops-finance':'Categorias e indicadores financeiros','ops-kpi-total':'Processos cadastrados','ops-kpi-active':'Em andamento','ops-kpi-completed':'Em etapa final','ops-sla-overdue':'Vencidos','ops-panel-gauge':'Saúde do SLA','ops-entries':'Entradas × Conclusões','ops-gauge':'Controle de SLA','ops-attention':'Atenção e riscos','ops-stage-volume':'Etapas com maior volume','ops-priority':'Prioridades operacionais','ops-priorities':'Prioridades operacionais','ops-stalled':'Processos paralisados','review-work-average':'Tempo médio de revisão','process-completion-average':'Tempo médio de conclusão do processo','ops-advanced-analytics':'Analytics avançado','ops-analytics':'Mapa de movimentações','ops-workflow':'Desempenho por etapa',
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

/** Cada seta troca uma janela com a vizinha da mesma grade. Sem coordenadas livres. */
export function DashboardWindowLayout({rootRef,isAdmin,userId,showControls,compact=false,rotation=0}:Props){
 const [windows,setWindows]=useState<DashboardWindowLayout>({});
 const windowsRef=useRef<DashboardWindowLayout>({});
 const [ready,setReady]=useState(false);
 const [error,setError]=useState('');
 const [panels,setPanels]=useState<Panel[]>([]);
 const [selectedWindowId,setSelectedWindowId]=useState('');

 useEffect(()=>watchSharedDashboardWindowLayout(next=>{
  const grouped=groupedDashboardLayout(next);
  windowsRef.current=grouped;
  setWindows(grouped);
  setReady(true);
  setError('');
 },err=>{
  setReady(false);
  recordTechnicalFailure(userId,'dashboard/layout','layout-load',err);
  setError('Não foi possível carregar o layout compartilhado: '+err.message);
 }),[userId]);

 useEffect(()=>{
  const root=rootRef.current;
  if(!root)return;
  const collect=()=>{
   const next=Array.from(root.querySelectorAll<HTMLElement>('[data-dashboard-window]'))
    .map(element=>({id:element.dataset.dashboardWindow||'',element}))
    .filter(panel=>Boolean(panel.id));
   setPanels(previous=>previous.length===next.length&&
    previous.every((panel,i)=>panel.id===next[i].id&&panel.element===next[i].element)?previous:next);
  };
  collect();
  const observer=new MutationObserver(collect);
  observer.observe(root,{subtree:true,childList:true});
  return ()=>observer.disconnect();
 },[rootRef]);

 useEffect(()=>{
  // As posições são sempre slots nativos da grade/flex: nunca alterar translate ou top/left.
  for(const {id,element} of panels){
   const siblings=panels.filter(panel=>panel.element.parentElement===element.parentElement);
   const fixed=new Set(siblings.filter(panel=>panel.element.dataset.dashboardFixed==='true').map(panel=>panel.id));
   const sorted=fixed.size===siblings.length?siblings.map(panel=>panel.id):rotatedDashboardSiblings(siblings.map(panel=>panel.id),windows,showControls?0:rotation,fixed);
   element.style.position='relative';
   element.style.translate='';
   element.style.left='';
   element.style.top='';
   element.style.zIndex='';
   element.style.order=String(sorted.indexOf(id));
  }
 },[panels,windows,rotation,showControls]);

 const persist=useCallback((next:DashboardWindowLayout)=>{
  if(!isAdmin||!ready)return;
  const normalized=normalizeDashboardWindowLayout(Object.fromEntries(Object.entries(next).map(([id,v])=>[id,{...v,groupOrder:v.order,order:undefined,columns:undefined,rows:undefined}])));
  const grouped=groupedDashboardLayout(normalized);
  windowsRef.current=grouped;setWindows(grouped);setError('');
  void saveSharedDashboardWindowLayout(normalized,userId).catch(err=>{
   recordTechnicalFailure(userId,'dashboard/layout','layout-save',err);
   setError('Não foi possível salvar o layout no Firebase: '+(err instanceof Error?err.message:String(err)));
  });
 },[isAdmin,ready,userId]);

 const move=(id:string,direction:-1|1,ids:string[])=>{
  if(!isAdmin||!showControls||!ready)return;
  const updated=moveDashboardWindowInGrid(windowsRef.current,ids,id,direction);
  if(updated!==windowsRef.current)persist(updated);
 };
 const toggleLock=(id:string)=>{
  if(!isAdmin||!ready)return;
  persist(setDashboardWindowPosition(windowsRef.current,id,{locked:!windowsRef.current[id]?.locked}));
 };

 const switchWindow=(id:string)=>{
  setSelectedWindowId(id);
  const element=panels.find(panel=>panel.id===id)?.element;
  if(!element)return;
  // Navegação independente da permissão de alterar o layout compartilhado.
  element.scrollIntoView({behavior:'smooth',block:'start'});
  if(!element.hasAttribute('tabindex'))element.tabIndex=-1;
  element.focus({preventScroll:true});
 };
 const unlockAll=()=>{
  if(!isAdmin||!ready)return;
  const current=windowsRef.current;
  const next=normalizeDashboardWindowLayout(Object.fromEntries(
   Object.entries(current).map(([id,value])=>[id,{...value,locked:false}])
  ));
  persist(next);
 };
 const switcher=compact&&!showControls?null:(
  <nav aria-label="Alternar entre janelas da Dashboard"
   className={compact?'flex flex-wrap items-center gap-2 text-xs text-white':'sticky top-0 z-40 order-[-1] flex flex-wrap items-center gap-2 rounded-lg border border-slate-500/50 bg-slate-900/95 px-3 py-2 text-xs text-white'}>
   <label htmlFor={compact?"dashboard-window-selector-overview":"dashboard-window-selector-detail"} className="font-bold">Ir para janela</label>
   <select id={compact?"dashboard-window-selector-overview":"dashboard-window-selector-detail"} aria-label="Alternar entre janelas da Dashboard"
    value={selectedWindowId} onChange={event=>switchWindow(event.target.value)}
    className="min-w-0 max-w-full flex-1 rounded border border-slate-500 bg-slate-950 px-2 py-1.5 text-white">
    <option value="">Selecione uma janela</option>
    {panels.map(panel=><option key={panel.id} value={panel.id}>{LABELS[panel.id]||panel.id.replace(/-/g,' ')}</option>)}
   </select>
   {isAdmin&&showControls&&Object.values(windows).some(item=>item.locked)&&
    <button type="button" disabled={!ready} onClick={unlockAll}
     className="rounded border border-cyan-400 px-2 py-1.5 font-semibold text-cyan-100 hover:bg-slate-700 disabled:opacity-50">
     Desbloquear janelas
    </button>}
  </nav>
 );
 if(!isAdmin||!showControls)return compact?null:switcher;
 return <>
  {switcher}
  {error&&<p role="alert" className="rounded-lg border border-rose-400 bg-rose-950 p-2 text-sm text-white">{error}</p>}
  {panels.filter(panel=>panel.element.dataset.dashboardFixed!=='true').map(({id,element})=>{
   const siblings=panels.filter(panel=>panel.element.parentElement===element.parentElement);
   const ids=siblings.map(panel=>panel.id);
   const ordered=sortedDashboardSiblings(ids,windows);
   const index=ordered.indexOf(id);
   const locked=Boolean(windows[id]?.locked);
   const label=LABELS[id]||id.replace(/-/g,' ');
   const before=ordered[index-1],after=ordered[index+1];
   return createPortal(
    <div data-dashboard-movement-controls="true"
     onClick={event=>event.stopPropagation()}
     onPointerDown={event=>event.stopPropagation()}
     className="absolute right-1 top-1 z-30 flex items-center gap-1 rounded-md bg-slate-950/90 p-1 text-white shadow-md">
      <button type="button" aria-label={'Mover '+label+' para cima'} title={'Mover '+label+' para posição anterior'}
       disabled={!ready||locked||!before||Boolean(windows[before]?.locked)}
       onClick={()=>move(id,-1,ids)}
       className="flex h-6 w-5 items-center justify-center rounded-md border border-slate-400 text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-30">
       <ArrowUp size={12} aria-hidden="true"/>
      </button>
      <button type="button" aria-label={'Mover '+label+' para baixo'} title={'Mover '+label+' para próxima posição'}
       disabled={!ready||locked||!after||Boolean(windows[after]?.locked)}
       onClick={()=>move(id,1,ids)}
       className="flex h-6 w-5 items-center justify-center rounded-md border border-slate-400 text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-30">
       <ArrowDown size={12} aria-hidden="true"/>
      </button>
      <button type="button" aria-label={(locked?'Desbloquear ':'Bloquear ')+label}
       title={locked?'Desbloquear posição':'Bloquear posição'} aria-pressed={locked} disabled={!ready}
       onClick={()=>toggleLock(id)}
       className="ml-1 flex h-6 w-5 items-center justify-center rounded-md border border-slate-400 text-white hover:bg-slate-700 disabled:opacity-30">
       {locked?<LockKeyhole size={12} aria-hidden="true"/>:<LockKeyholeOpen size={12} aria-hidden="true"/>}
      </button>
    </div>,element,id);
  })}
 </>;
}

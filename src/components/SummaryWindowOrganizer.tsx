import React,{useState,useRef} from 'react';
import {ArrowUp,ArrowDown,GripVertical,LockKeyhole,LockKeyholeOpen,Maximize2,Minimize2,RotateCcw} from 'lucide-react';
import {defaultSummaryLayout,loadSummaryLayout,saveSummaryLayout,moveSummaryWindow,stepSummaryWindow,toggleSummaryWidth,setSummaryWindowLock,type SummaryLayout,type SummaryWindowId,type SummaryLane} from '../utils/summaryWindowLayout';
type Props={userId?:string;panels:Partial<Record<SummaryWindowId,React.ReactNode>>};
const labels:Record<SummaryWindowId,string>={cadastro:'Dados cadastrais',financeiro:'Resumo financeiro',andamento:'Andamento e prazos',datas:'Datas importantes',pendencias:'Pendências e alertas',conferencias:'Conferências essenciais',observacoes:'Observações',equipe:'Responsáveis e equipe'};
const laneLabels:Record<SummaryLane,string>={left:'Coluna esquerda',right:'Coluna direita',wide:'Largura total'};
const button='inline-flex min-h-7 min-w-7 items-center justify-center gap-1 rounded border border-slate-500 px-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300 disabled:opacity-35';
export function SummaryWindowOrganizer({userId,panels}:Props){
 // Keyed by UID at the caller so preferences cannot leak between accounts.
 const [layout,setLayout]=useState(()=>loadSummaryLayout(userId));
 const current=useRef(layout),drag=useRef<SummaryWindowId|null>(null);
 const [notice,setNotice]=useState('');
 const persist=(next:SummaryLayout)=>{
  if(next===current.current)return;
  current.current=next;setLayout(next);
  setNotice(saveSummaryLayout(userId,next)?'Layout salvo neste navegador.':'Layout aplicado nesta sessão; armazenamento local indisponível.');
 };
 const visible=layout.windows.filter(x=>panels[x.id]!=null&&panels[x.id]!==false).map(x=>x.id);
 const drop=(event:React.DragEvent,lane:SummaryLane,before?:SummaryWindowId)=>{
  if(current.current.locked||!drag.current)return;
  event.preventDefault();event.stopPropagation();
  persist(moveSummaryWindow(current.current,drag.current,lane,before));drag.current=null;
 };
 const renderLane=(lane:SummaryLane)=>{
  const items=layout.windows.filter(x=>x.lane===lane&&visible.includes(x.id));
  if(!items.length&&layout.locked)return null;
  return <div className={'ft-summary-column ft-summary-window-lane ft-summary-lane-'+lane} data-summary-lane={lane} aria-label={laneLabels[lane]}
    onDragOver={e=>{if(!layout.locked&&drag.current)e.preventDefault();}} onDrop={e=>drop(e,lane)}>
    {!layout.locked&&<p className="ft-summary-lane-label">{laneLabels[lane]}{!items.length?' · Solte uma janela aqui':''}</p>}
    {items.map((item,index)=><div key={item.id} className="ft-summary-window" data-summary-window={item.id} data-window-locked={item.locked}
      onDragOver={e=>{if(!layout.locked&&!item.locked&&drag.current)e.preventDefault();}} onDrop={e=>{if(!item.locked)drop(e,lane,item.id);}}>
      {!layout.locked&&<div className="ft-summary-window-controls" role="group" aria-label={'Organizar '+labels[item.id]}>
       <span draggable={!item.locked} onDragStart={e=>{if(item.locked){e.preventDefault();return;}drag.current=item.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',item.id);}} onDragEnd={()=>{drag.current=null;}} title="Arraste para outra posição ou coluna" className={item.locked?'opacity-40':'cursor-grab'}><GripVertical size={16} aria-hidden="true"/></span>
       <span className="mr-auto min-w-0 text-xs font-semibold">{labels[item.id]}</span>
       <button type="button" className={button} disabled={item.locked||index===0||items[index-1]?.locked} aria-label={'Mover '+labels[item.id]+' para cima'} onClick={()=>persist(stepSummaryWindow(current.current,item.id,-1,visible))}><ArrowUp size={13}/></button>
       <button type="button" className={button} disabled={item.locked||index===items.length-1||items[index+1]?.locked} aria-label={'Mover '+labels[item.id]+' para baixo'} onClick={()=>persist(stepSummaryWindow(current.current,item.id,1,visible))}><ArrowDown size={13}/></button>
       <select className="min-w-0 max-w-full rounded border border-slate-500 bg-slate-950 p-1 text-xs text-white" value={item.lane} disabled={item.locked} aria-label={'Posição de '+labels[item.id]} onChange={e=>persist(moveSummaryWindow(current.current,item.id,e.target.value as SummaryLane))}>{Object.entries(laneLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
       <button type="button" className={button} disabled={item.locked} aria-label={(item.lane==='wide'?'Restaurar largura de ':'Expandir ')+labels[item.id]} title={item.lane==='wide'?'Restaurar largura':'Expandir para largura total'} onClick={()=>persist(toggleSummaryWidth(current.current,item.id))}>{item.lane==='wide'?<Minimize2 size={13}/>:<Maximize2 size={13}/>}</button>
       <button type="button" className={button} aria-pressed={item.locked} aria-label={(item.locked?'Desbloquear ':'Bloquear ')+labels[item.id]} onClick={()=>persist(setSummaryWindowLock(current.current,item.id))}>{item.locked?<LockKeyhole size={13}/>:<LockKeyholeOpen size={13}/>}</button>
      </div>}
      {panels[item.id]}
    </div>)}
  </div>;
 };
 return <div className="ft-summary-organizer" data-layout-locked={layout.locked}>
  <div className="ft-summary-organizer-bar" aria-label="Organização das janelas">
   <button type="button" className={button} aria-pressed={!layout.locked} onClick={()=>{drag.current=null;persist({...current.current,locked:!current.current.locked});}}>{layout.locked?<LockKeyhole size={15}/>:<LockKeyholeOpen size={15}/>} {layout.locked?'Organizar janelas':'Bloquear layout'}</button>
   {!layout.locked&&<button type="button" className={button} onClick={()=>persist({...defaultSummaryLayout(),locked:false})}><RotateCcw size={13}/> Restaurar padrão</button>}
   <span role="status" className="text-xs text-slate-300">{notice}</span>
  </div>
  {!layout.locked&&<p className="text-xs text-slate-300">Arraste pelo ícone, use as setas ou escolha uma coluna. Expandir ocupa toda a largura; os demais dados continuam visíveis.</p>}
  {renderLane('wide')}
  <div className="ft-summary-columns">{renderLane('left')}{renderLane('right')}</div>
 </div>;
}

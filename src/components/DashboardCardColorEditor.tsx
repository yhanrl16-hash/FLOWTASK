import React from 'react';
import {DASHBOARD_CARD_GROUPS,type DashboardCardColors,type DashboardCardId} from '../utils/dashboardCardColors';

/** As cores dos indicadores são independentes do tema global. */
export function DashboardCardColorEditor({colors,onChange,onClose}:{
 colors:DashboardCardColors;
 onChange:(value:DashboardCardColors)=>void;
 onClose:()=>void;
}){
 const setColor=(id:DashboardCardId,color:string)=>onChange({...colors,[id]:color});
 const reset=(id:DashboardCardId)=>{
  const next={...colors};delete next[id];onChange(next);
 };
 return <section aria-label="Personalizar as cores das caixas do Dashboard"
  className="space-y-4 rounded-2xl border border-indigo-400/50 bg-slate-900 p-4 text-white shadow-lg sm:p-5">
  <div className="flex flex-wrap items-start justify-between gap-3">
   <div>
    <h2 className="text-base font-bold text-white">Cores individuais das caixas</h2>
    <p className="mt-1 text-xs leading-5 text-slate-200">
     Cada indicador pode ter uma cor própria. As alterações aparecem imediatamente e são armazenadas
     neste navegador, sem modificar os dados dos processos ou as cores dos outros usuários.
    </p>
   </div>
   <button type="button" onClick={onClose}
    className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-700">
    Fechar editor
   </button>
  </div>
  {DASHBOARD_CARD_GROUPS.map(group=><fieldset key={group.name} className="space-y-3">
   <legend className="text-sm font-extrabold text-blue-200">{group.name}</legend>
   <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
    {group.items.map(card=><div key={card.id}
      className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2">
     <label className="min-w-0 flex-1 text-xs font-medium text-white" htmlFor={'dashboard-color-'+card.id}>
      {card.label}
      <span className="mt-0.5 block font-mono text-[10px] text-slate-300">
       {colors[card.id]||'Cor original'}
      </span>
     </label>
     <input id={'dashboard-color-'+card.id} type="color"
      aria-label={'Cor da caixa '+card.label}
      value={colors[card.id]||card.defaultColor}
      onChange={event=>setColor(card.id,event.target.value)}
      className="h-9 w-11 shrink-0 cursor-pointer rounded border border-slate-500 bg-slate-700 p-0.5"/>
     {colors[card.id]&&<button type="button" onClick={()=>reset(card.id)}
      aria-label={'Restaurar cor original da caixa '+card.label}
      className="shrink-0 rounded-lg border border-slate-400 px-2 py-1 text-[11px] font-bold text-white hover:bg-slate-700">
      Restaurar
     </button>}
    </div>)}
   </div>
  </fieldset>)}
  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-600 pt-4">
   <p className="text-xs text-slate-200">O sistema ajusta o contraste do texto automaticamente para a cor escolhida.</p>
   <button type="button" onClick={()=>onChange({})}
    className="rounded-lg border border-indigo-300 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800">
    Restaurar todas as cores originais
   </button>
  </div>
 </section>;
}

import React from 'react';
import {DESIGN_THEMES} from '../utils/designStudioThemes';
import {DASHBOARD_CARD_IDS,type DashboardCardColors} from '../utils/dashboardCardColors';

/** Whole-dashboard themes only; no arbitrary foreground/background inputs. */
export function DashboardCardColorEditor({colors,onChange,onClose}:{colors:DashboardCardColors;onChange:(value:DashboardCardColors)=>void;onClose:()=>void}){
 const selected=DESIGN_THEMES.find(t=>DASHBOARD_CARD_IDS.every(id=>colors[id]===t[4]))?.[0];
 return <section aria-label="Temas completos do Dashboard" className="space-y-4 rounded-2xl border border-slate-500 bg-slate-900 p-4 text-white">
 <div className="flex justify-between gap-3"><div><h2 className="font-bold">Temas completos do Dashboard</h2><p className="text-xs">O tema do Design Studio é o padrão. Selecione uma combinação completa para todos os cartões; a cor do texto é protegida automaticamente. Indicadores mantêm os estados semânticos.</p></div><button type="button" onClick={onClose} className="rounded border px-3 py-2 text-xs">Fechar</button></div>
 <button type="button" aria-pressed={!Object.keys(colors).length} onClick={()=>onChange({})} className="rounded-lg border px-3 py-2 text-sm font-semibold">Herdar tema do Design Studio</button>
 <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{DESIGN_THEMES.map(t=><button key={t[0]} type="button" aria-pressed={selected===t[0]} onClick={()=>onChange(Object.fromEntries(DASHBOARD_CARD_IDS.map(id=>[id,t[4]])) as DashboardCardColors)} className="rounded-xl border p-3 text-left" style={{background:t[4],color:'#ffffff',borderColor:selected===t[0]?t[6]:'#8495aa'}}><strong>{t[1]}</strong><p className="text-xs" style={{color:'#d7e2f0'}}>Indicadores e painéis</p><span className="block h-1 mt-2 rounded" style={{background:t[6]}}/>{selected===t[0]&&<span className="text-xs">Selecionado</span>}</button>)}</div>
 <p className="text-xs">A escolha é local a este navegador e não altera dados operacionais.</p>
 </section>;
}

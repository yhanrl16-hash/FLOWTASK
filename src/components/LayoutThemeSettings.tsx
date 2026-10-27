import React from 'react';
export type LayoutColors = { sidebar: string; background: string; primary: string; accent: string; surface: string };
export const DEFAULT_LAYOUT_COLORS: LayoutColors = { sidebar: '#102747', background: '#f5f7fb', primary: '#2563eb', accent: '#0e7490', surface: '#ffffff' };
export const LAYOUT_COLORS_KEY = 'flowtask_layout_colors_v1';
const valid = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
export function loadLayoutColors(): LayoutColors {
  try {
    const stored = JSON.parse(localStorage.getItem(LAYOUT_COLORS_KEY) || '{}') as Partial<LayoutColors>;
    return { sidebar: valid(stored.sidebar) ? stored.sidebar : DEFAULT_LAYOUT_COLORS.sidebar, background: valid(stored.background) ? stored.background : DEFAULT_LAYOUT_COLORS.background, primary: valid(stored.primary) ? stored.primary : DEFAULT_LAYOUT_COLORS.primary, accent: valid(stored.accent) ? stored.accent : DEFAULT_LAYOUT_COLORS.accent, surface: valid(stored.surface) ? stored.surface : DEFAULT_LAYOUT_COLORS.surface };
  } catch { return { ...DEFAULT_LAYOUT_COLORS }; }
}
const palettes: {name: string; colors: LayoutColors}[] = [
 {name: 'FLOWTASK original', colors: DEFAULT_LAYOUT_COLORS},
 {name: 'Azul noturno', colors: {sidebar:'#0f172a',background:'#eaf0f8',primary:'#1d4ed8',accent:'#0891b2',surface:'#ffffff'}},
 {name: 'Verde profissional', colors: {sidebar:'#11372f',background:'#f1f7f2',primary:'#166534',accent:'#0f766e',surface:'#ffffff'}},
 {name: 'Violeta', colors: {sidebar:'#292047',background:'#f7f5fc',primary:'#6d28d9',accent:'#7c3aed',surface:'#ffffff'}}
];
export function LayoutThemeSettings({value,onChange}:{value:LayoutColors;onChange:(value:LayoutColors)=>void}) {
 const fields: { key: keyof LayoutColors; label: string; description: string }[] = [
  {key:'sidebar', label:'Menu lateral', description:'Fundo da navegação'},
  {key:'background',label:'Fundo da página',description:'Área externa aos painéis'},
  {key:'primary',label:'Cor principal',description:'Botões e seleção de menus'},
  {key:'accent',label:'Cor de destaque',description:'Detalhes de navegação'},
  {key:'surface',label:'Painéis e cartões',description:'Superfície dos conteúdos'}
 ];
 return <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
  <div><h2 className="text-lg font-bold text-slate-900">Aparência e cores da página</h2><p className="text-sm text-slate-600">Personalize o layout e veja as alterações imediatamente. A escolha é salva somente neste navegador, sem modificar a aparência de outros usuários.</p></div>
  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{palettes.map(p=><button key={p.name} type="button" onClick={()=>onChange({...p.colors})} className="rounded-lg border border-slate-200 p-3 text-left hover:border-blue-500"><span className="mb-2 flex overflow-hidden rounded-md" aria-hidden="true">{[p.colors.sidebar,p.colors.primary,p.colors.accent,p.colors.background].map((color,i)=><span key={i} className="h-7 flex-1" style={{backgroundColor:color}}/>)}</span><span className="text-xs font-semibold text-slate-800">{p.name}</span></button>)}</div>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(f=><label key={f.key} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3"><input type="color" value={value[f.key]} onChange={e=>onChange({...value,[f.key]:e.target.value})} aria-label={f.label} className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1"/><span className="min-w-0"><strong className="block text-sm text-slate-900">{f.label}</strong><small className="block text-xs text-slate-500">{f.description}</small><span className="font-mono text-xs text-slate-500">{value[f.key]}</span></span></label>)}</div>
  <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">Cores de alertas, erros, pagamentos e acessibilidade continuam preservadas.</p><button type="button" onClick={()=>onChange({...DEFAULT_LAYOUT_COLORS})} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Restaurar cores originais</button></div>
 </section>;
}

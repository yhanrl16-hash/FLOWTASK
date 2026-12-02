/** Legacy storage shape; the editor now selects one validated complete palette. */
import {DESIGN_THEMES} from './designStudioThemes';
export const DASHBOARD_CARD_COLORS_KEY='flowtask_dashboard_card_colors_v1';

export const DASHBOARD_CARD_GROUPS=[
 {name:'Indicadores principais',items:[
  {id:'kpi-total',label:'Processos cadastrados',defaultColor:'#243754'},
  {id:'kpi-active',label:'Em andamento',defaultColor:'#1c514d'},
  {id:'kpi-completed',label:'Em etapa final',defaultColor:'#244875'},
  {id:'kpi-overdue',label:'Ativos sem SLA em curso',defaultColor:'#4a3265'},
 ]},
 {name:'Painéis e gráficos',items:[
  {id:'panel-chart',label:'Novos processos',defaultColor:'#1d2e47'},
  {id:'panel-today',label:'Prioridades operacionais',defaultColor:'#1d2e47'},
  {id:'panel-gauge',label:'Saúde dos prazos',defaultColor:'#1d2e47'},
  {id:'panel-stages',label:'5 etapas com maior volume',defaultColor:'#1d2e47'},
 ]},
 {name:'Tipos de processo',items:[
  {id:'category-unilateral',label:'Distrato Unilateral',defaultColor:'#fff2d6'},
  {id:'category-bilateral',label:'Distrato Bilateral',defaultColor:'#e6f9ed'},
  {id:'category-legal',label:'Acordo Jurídico',defaultColor:'#e5eeff'},
 ]},
 {name:'Indicadores financeiros',items:[
  {id:'finance-agreements',label:'Total Acordos Judiciais',defaultColor:'#f8fafc'},
  {id:'finance-refunds',label:'Restituição Líquida',defaultColor:'#f8fafc'},
  {id:'finance-iptu',label:'IPTU administrativo calculado',defaultColor:'#f8fafc'},
 ]},
 {name:'Controle de SLA',items:[
  {id:'sla-on-time',label:'No Prazo',defaultColor:'#e8fff0'},
  {id:'sla-near',label:'Atenção (<12h)',defaultColor:'#fff6db'},
  {id:'sla-due',label:'Vencendo (<4h)',defaultColor:'#fff0e4'},
  {id:'sla-overdue',label:'Vencidos',defaultColor:'#ffdee5'},
  {id:'sla-plus24',label:'Atraso >24h',defaultColor:'#ffd2d9'},
  {id:'sla-plus48',label:'Atraso >48h',defaultColor:'#7f1d1d'},
 ]},
 {name:'Resumo de processos',items:[
  {id:'status-total',label:'Etapa não localizada',defaultColor:'#f8fafc'},
  {id:'status-review',label:'Em Conferência',defaultColor:'#eff6ff'},
  {id:'status-approval',label:'Em Aprovação',defaultColor:'#f5f3ff'},
  {id:'status-awaiting-payment',label:'Controle de Pagamento',defaultColor:'#f0f9ff'},
  {id:'status-payment',label:'Em Pagamento',defaultColor:'#e0f2fe'},
  {id:'status-done',label:'Arquivo',defaultColor:'#ecfdf5'},
  {id:'status-canceled',label:'Cancelados',defaultColor:'#f1f5f9'},
 ]},
] as const;
export type DashboardCardId=(typeof DASHBOARD_CARD_GROUPS)[number]['items'][number]['id'];
export type DashboardCardColors=Partial<Record<DashboardCardId,string>>;
export const DASHBOARD_CARD_IDS:DASHBOARD_CARD_ID_TYPES=Object.freeze(
 DASHBOARD_CARD_GROUPS.flatMap(group=>group.items.map(item=>item.id))
);
type DASHBOARD_CARD_ID_TYPES=readonly DashboardCardId[];
const validColor=(value:unknown):value is string=>typeof value==='string'&&/^#[0-9a-fA-F]{6}$/.test(value);
export function cleanDashboardCardColors(raw:unknown):DashboardCardColors{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const source=raw as Record<string,unknown>,colors:DashboardCardColors={};
 for(const id of DASHBOARD_CARD_IDS)if(validColor(source[id]))colors[id]=source[id] as string;
 return colors;
}
export function normalizeDashboardTheme(raw:unknown):DashboardCardColors{
 const colors=cleanDashboardCardColors(raw);
 const theme=DESIGN_THEMES.find(t=>DASHBOARD_CARD_IDS.every(id=>colors[id]===t[4]));
 return theme?Object.fromEntries(DASHBOARD_CARD_IDS.map(id=>[id,theme[4]])) as DashboardCardColors:{};
}
export function loadDashboardCardColors():DashboardCardColors{
 try{
  if(typeof localStorage==='undefined')return {};
  return normalizeDashboardTheme(JSON.parse(localStorage.getItem(DASHBOARD_CARD_COLORS_KEY)||'{}'));
 }catch{return {};}
}
export function saveDashboardCardColors(colors:DashboardCardColors):void{
 if(typeof localStorage==='undefined')throw Error('O armazenamento deste navegador está indisponível.');
 localStorage.setItem(DASHBOARD_CARD_COLORS_KEY,JSON.stringify(normalizeDashboardTheme(colors)));
}
export function bestCardTextColor(hex:string):'#101827'|'#ffffff'{
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const light=rgb.map(c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4));
 const luminance=light[0]*.2126+light[1]*.7152+light[2]*.0722;
 return luminance>.179?'#101827':'#ffffff';
}

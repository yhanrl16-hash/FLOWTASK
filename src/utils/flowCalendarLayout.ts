import {calendarCategories,categoryColor,type CalendarCategory} from './calendarCategories';
export type CalendarMode='month'|'week'|'day'|'agenda';
export type CalendarLayout={mode:CalendarMode;left:boolean;right:boolean;leftWidth:number;rightWidth:number;density:'compact'|'comfortable';fontSize:number;opacity:number;colors:Partial<Record<CalendarCategory,string>>;heatmap:boolean;summary:boolean};
export const DEFAULT_CALENDAR_LAYOUT:CalendarLayout={mode:'month',left:true,right:true,leftWidth:19,rightWidth:27,density:'compact',fontSize:12,opacity:85,colors:{},heatmap:true,summary:true};
export function normalizeCalendarLayout(raw:unknown):CalendarLayout{
 const v=raw&&typeof raw==='object'?raw as Partial<CalendarLayout>:{};
 const bounded=(n:unknown,min:number,max:number,fallback:number)=>typeof n==='number'&&Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;
 const colors:CalendarLayout['colors']={};for(const k of calendarCategories){const c=v.colors?.[k];if(typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))colors[k]=c;}
 return {mode:['month','week','day','agenda'].includes(String(v.mode))?v.mode!:'month',left:v.left!==false,right:v.right!==false,leftWidth:bounded(v.leftWidth,12,26,19),rightWidth:bounded(v.rightWidth,18,36,27),density:v.density==='comfortable'?'comfortable':'compact',fontSize:bounded(v.fontSize,11,16,12),opacity:bounded(v.opacity,0,100,85),colors,heatmap:v.heatmap!==false,summary:v.summary!==false};
}
export const layoutColor=(layout:CalendarLayout,category:CalendarCategory)=>layout.colors[category]||categoryColor(category);
export const calendarLocalDay=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export function shiftCalendarDay(day:string,delta:number){const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+delta);return calendarLocalDay(d);}
export function calendarWeek(day:string){const d=new Date(day+'T12:00:00');return Array.from({length:7},(_,i)=>shiftCalendarDay(day,i-d.getDay()));}
export function calendarPeriod(mode:CalendarMode,year:number,month:number,anchor:string):{start:string;end:string}{
 if(mode==='day')return {start:anchor,end:anchor};
 if(mode==='week'){const days=calendarWeek(anchor);return {start:days[0],end:days[6]};}
 return {start:calendarLocalDay(new Date(year,month,1)),end:calendarLocalDay(new Date(year,month+1,0))};
}
export const inCalendarPeriod=(day:string,period:{start:string;end:string})=>day>=period.start&&day<=period.end;
export const FLOWTASK_CHANGE_PROMPT=`SOLICITAÇÃO DE ALTERAÇÃO — FLOWTASK
1. Menu ou funcionalidade: [aba / janela]
2. Situação atual: [problema]
3. Alteração solicitada: [o que mudar]
4. Comportamento esperado: [resultado]
5. Regras e condições: [critérios / exceções]
6. Layout e aparência: [posição / dimensões / cores / transparência]
7. Permissões: [usuários / cargos / departamentos]
8. Preservação: manter dados, históricos, cálculos, permissões, integrações e funcionalidades não relacionadas. Não inventar registros.
9. Critérios de aceitação: dados reais, responsividade, contraste, persistência e ausência de regressões.
10. Entrega: analisar dependências e aplicar Castelo de Cartas, Âncora e Corrente, Protocolos 0 e 1. Criar PR, registrar testes, riscos e status real de integração, compilação, publicação e validação funcional.`;

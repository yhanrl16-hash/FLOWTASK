export type CalendarCategory='parcela'|'pagamento'|'prazo'|'manual'|'google'|'feriado';
const baseColors:Record<CalendarCategory,string>={parcela:'#2563eb',pagamento:'#16a34a',prazo:'#ea580c',manual:'#0891b2',google:'#0d9488',feriado:'#dc2626'};
export const calendarCategoryLabels:Record<CalendarCategory,string>={parcela:'Parcelas',pagamento:'Pagamentos',prazo:'Prazos',manual:'Eventos manuais',google:'Google Calendar',feriado:'Feriados'};
/** Increase HSL saturation by 30%, preserving hue and lightness, capped at 100%. */
export function vibrantColor(hex:string):string{
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
 if(!d)return hex;
 const s=Math.min(1,d/(1-Math.abs(2*l-1))*1.3);
 const h=hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4;
 const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h%2-1)),m=l-c/2;
 const rgb=h<1?[c,x,0]:h<2?[x,c,0]:h<3?[0,c,x]:h<4?[0,x,c]:h<5?[x,0,c]:[c,0,x];
 return '#'+rgb.map(v=>Math.round(Math.min(1,Math.max(0,v+m))*255).toString(16).padStart(2,'0')).join('');
}
export const calendarCategories=Object.keys(baseColors) as CalendarCategory[];
export const categoryColor=(category:CalendarCategory)=>vibrantColor(baseColors[category]);
export type CalendarSubscription={id:string;summary?:string;summaryOverride?:string;primary?:boolean;accessRole?:string};
export function isHolidayCalendar(calendar:CalendarSubscription):boolean{
 if(/#holiday@group\.v\.calendar\.google\.com$/i.test(calendar.id))return true;
 // Localized subscription labels are useful only for read-only calendars.
 const name=(calendar.summary||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 return calendar.accessRole==='reader'&&/^(feriados|holidays|festivos|jours feries|feiertage)\b/i.test(name);
}
export function calendarReadSources(selected:string,calendars:CalendarSubscription[]){
 const chosen=calendars.find(c=>c.id===selected||(selected==='primary'&&c.primary));
 const main=chosen||{id:selected};
 return [...new Map([main,...calendars.filter(isHolidayCalendar)].map(c=>[c.id,c])).values()];
}

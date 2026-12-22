import type {DashboardPeriodRange} from './dashboardPeriodRange';
const timezone='America/Sao_Paulo';
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const dayKey=(date:Date)=>{const p=fmt.formatToParts(date);const get=(type:string)=>p.find(x=>x.type===type)?.value||'';return get('year').padStart(4,'0')+'-'+get('month')+'-'+get('day');};
export type FinancialDateScope='include'|'outside'|'undated';
/** Datas civis não são interpretadas como meia-noite UTC. Instantes exigem fuso explícito.
 * Programações podem ser futuras; baixas e aprovações registradas não. */
export function financialDateScope(value:string|undefined,range:DashboardPeriodRange|undefined,now:Date,allowFuture=false):FinancialDateScope{
 if(!range||range.kind==='all')return 'include';
 if(range.kind==='invalid')return 'outside';
 if(!value)return 'undated';
 let day:string;
 if(/^\d{4}-\d{2}-\d{2}$/.test(value)){
  const date=new Date(value+'T00:00:00Z');
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return 'undated';
  day=value;
 }else{
  if(!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value))return 'undated';
  const localPart=value.slice(0,10),civil=new Date(localPart+'T00:00:00Z');
  if(!Number.isFinite(civil.getTime())||civil.toISOString().slice(0,10)!==localPart)return 'undated';
  const time=Date.parse(value);
  if(!Number.isFinite(time))return 'undated';
  if(!allowFuture&&time>now.getTime())return 'outside';
  day=dayKey(new Date(time));
 }
 if(!allowFuture&&day>dayKey(now))return 'outside';
 return day>=range.startDay&&day<=range.endDay?'include':'outside';
}

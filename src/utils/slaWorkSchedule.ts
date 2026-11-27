export interface SlaWorkSchedule { workingDays:number[]; intervals:{start:string;end:string}[]; }
export const DEFAULT_SLA_WORK_SCHEDULE:SlaWorkSchedule={workingDays:[1,2,3,4,5],intervals:[{start:'08:00',end:'12:00'},{start:'13:00',end:'18:00'}]};
let activeSchedule=SlaWorkScheduleDefault();
function SlaWorkScheduleDefault(){return DEFAULT_SLA_WORK_SCHEDULE;}
export function normalizeSlaWorkSchedule(value:unknown):SlaWorkSchedule{
 if(!value||typeof value!=='object')return DEFAULT_SLA_WORK_SCHEDULE;
 const raw=value as Partial<SlaWorkSchedule>;
 const workingDays=Array.isArray(raw.workingDays)?[...new Set(raw.workingDays.filter((d):d is number=>Number.isInteger(d)&&d>=0&&d<=6))]:[];
 const intervals=Array.isArray(raw.intervals)?raw.intervals.filter((v):v is {start:string;end:string}=>!!v&&typeof v.start==='string'&&typeof v.end==='string'&&/^(?:([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(v.start)&&/^(?:([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(v.end)&&v.start<v.end).sort((a,b)=>a.start.localeCompare(b.start)).slice(0,4):[];
 if(!workingDays.length||!intervals.length||intervals.some((v,i)=>i>0&&v.start<intervals[i-1].end))return DEFAULT_SLA_WORK_SCHEDULE;
 return {workingDays,intervals};
}
export function setActiveSlaWorkSchedule(value:unknown){activeSchedule=normalizeSlaWorkSchedule(value);return activeSchedule;}
export function getActiveSlaWorkSchedule(){return activeSchedule;}
// Registros confirmados pelo servidor: um primeiro acesso por sábado civil em Tocantins.
export interface SlaSaturdayAccess { day:string; firstAccessAt:number; }
let saturdayAccesses:ReadonlyMap<string,number>=new Map();
const civilKey=(day:Date)=>[day.getFullYear(),day.getMonth()+1,day.getDate()].join('-');
export function saturdayAccessKey(date:Date):string|null{
 if(!Number.isFinite(date.getTime()))return null;
 const local=new Date(date.getTime()-3*3600000);
 return local.getUTCDay()===6?[local.getUTCFullYear(),local.getUTCMonth()+1,local.getUTCDate()].join('-'):null;
}
export function setSlaSaturdayAccesses(records:readonly SlaSaturdayAccess[]){
 const next=new Map<string,number>();
 for(const record of records){
  if(saturdayAccessKey(new Date(record.firstAccessAt))!==record.day)continue;
  next.set(record.day,Math.min(next.get(record.day)??Infinity,record.firstAccessAt));
 }
 saturdayAccesses=next;
}
export function getSlaSaturdayAccess(day:Date):number|undefined{
 const key=saturdayAccessKey(day);
 return key?saturdayAccesses.get(key):undefined;
}
const mins=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
function intervalsFor(day:Date,s:SlaWorkSchedule,includeExceptional=true){
 const regular=s.workingDays.includes(day.getDay());
 const exceptional=includeExceptional&&day.getDay()===6?saturdayAccesses.get(civilKey(day)):undefined;
 if(!regular&&exceptional===undefined)return [];
 return s.intervals.map(v=>({start:Math.max(new Date(day.getFullYear(),day.getMonth(),day.getDate(),Math.floor(mins(v.start)/60),mins(v.start)%60).getTime(),regular?-Infinity:exceptional!),end:new Date(day.getFullYear(),day.getMonth(),day.getDate(),Math.floor(mins(v.end)/60),mins(v.end)%60).getTime()})).filter(v=>v.end>v.start);
}
export function calculateWorkingMsBetween(start:Date|string,end:Date|string,schedule=getActiveSlaWorkSchedule(),includeExceptional=true):number{
 const a=typeof start==='string'?new Date(start):start,b=typeof end==='string'?new Date(end):end;
 if(!Number.isFinite(a.getTime())||!Number.isFinite(b.getTime())||b<=a)return 0;
 let total=0;const day=new Date(a.getFullYear(),a.getMonth(),a.getDate()),last=new Date(b.getFullYear(),b.getMonth(),b.getDate());
 while(day<=last){for(const span of intervalsFor(day,schedule,includeExceptional)){const from=Math.max(a.getTime(),span.start),to=Math.min(b.getTime(),span.end);if(to>from)total+=to-from;}day.setDate(day.getDate()+1);}
 return total;
}
/** Only replace a stored deadline when a newly recognized Saturday contributes
 * within the original window. Do not rewrite task history or unrelated deadlines. */
export function hasExceptionalSaturdayBetween(start:Date|string,end:Date|string,schedule=getActiveSlaWorkSchedule()):boolean{
 if(schedule.workingDays.includes(6))return false;
 const a=new Date(start instanceof Date?start.getTime():start),b=new Date(end instanceof Date?end.getTime():end);
 if(!Number.isFinite(a.getTime())||!Number.isFinite(b.getTime())||b<=a)return false;
 return calculateWorkingMsBetween(a,b,schedule)>calculateWorkingMsBetween(a,b,schedule,false);
}
export function addWorkingMs(start:Date|string,durationMs:number,schedule=getActiveSlaWorkSchedule()):Date{
 let cursor=typeof start==='string'?new Date(start):new Date(start.getTime());let remaining=Math.max(0,durationMs);
 if(!Number.isFinite(cursor.getTime()))return new Date();
 for(let guard=0;remaining>0&&guard<3660;guard++){
  for(const span of intervalsFor(cursor,schedule)){
   if(cursor.getTime()>=span.end)continue;
   if(cursor.getTime()<span.start)cursor=new Date(span.start);
   const available=span.end-cursor.getTime();if(remaining<=available)return new Date(cursor.getTime()+remaining);
   remaining-=available;cursor=new Date(span.end);
  }
  if(remaining>0){cursor.setDate(cursor.getDate()+1);cursor.setHours(0,0,0,0);}
 }
 return cursor;
}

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
const mins=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
function intervalsFor(day:Date,s:SlaWorkSchedule){
 if(!s.workingDays.includes(day.getDay()))return [];
 return s.intervals.map(v=>({start:new Date(day.getFullYear(),day.getMonth(),day.getDate(),Math.floor(mins(v.start)/60),mins(v.start)%60).getTime(),end:new Date(day.getFullYear(),day.getMonth(),day.getDate(),Math.floor(mins(v.end)/60),mins(v.end)%60).getTime()}));
}
export function calculateWorkingMsBetween(start:Date|string,end:Date|string,schedule=getActiveSlaWorkSchedule()):number{
 const a=typeof start==='string'?new Date(start):start,b=typeof end==='string'?new Date(end):end;
 if(!Number.isFinite(a.getTime())||!Number.isFinite(b.getTime())||b<=a)return 0;
 let total=0;const day=new Date(a.getFullYear(),a.getMonth(),a.getDate()),last=new Date(b.getFullYear(),b.getMonth(),b.getDate());
 while(day<=last){for(const span of intervalsFor(day,schedule)){const from=Math.max(a.getTime(),span.start),to=Math.min(b.getTime(),span.end);if(to>from)total+=to-from;}day.setDate(day.getDate()+1);}
 return total;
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

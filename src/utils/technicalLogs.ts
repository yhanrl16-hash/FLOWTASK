import {APP_VERSION} from '../services/releaseNotes';

export type TechnicalLevel='info'|'warning'|'error';
export type TechnicalEvent={id:string;at:string;scope:string;operation:string;level:TechnicalLevel;code:string;version:string};
export type TechnicalStore={enabled:string[];events:TechnicalEvent[]};
export const TECHNICAL_LIMIT=1000;
const empty=():TechnicalStore=>({enabled:[],events:[]});
const key=(uid:string)=>'flowtask_technical_logs_v1:'+encodeURIComponent(uid);
const changedEvent='flowtask-technical-logs-changed';
const safeId=(value:string)=>/^[a-zA-Z0-9_:/.-]{1,120}$/.test(value)?value:'unknown';
/** Never persist arbitrary exception messages, stack traces, form values, URLs or credentials. */
export function classifyTechnicalFailure(value:unknown):string{
 const source=value&&typeof value==='object'?value as {code?:unknown;name?:unknown;message?:unknown}:undefined;
 const hint=[source?.code,source?.name,source?.message,typeof value==='string'?value:''].filter(v=>typeof v==='string').join(' ').toLowerCase();
 if(/permission.denied|insufficient permissions|permiss[aã]o|unauthorized|forbidden/.test(hint))return 'PERMISSION_DENIED';
 if(/unauthenticated|auth\/|oauth|token|authentication/.test(hint))return 'AUTHENTICATION';
 if(/quota|resource.exhausted|storage.full|quotaexceeded/.test(hint))return 'QUOTA_EXCEEDED';
 if(/timeout|deadline.exceeded|timed out/.test(hint))return 'TIMEOUT';
 if(/network|unavailable|offline|failed to fetch|conex[aã]o/.test(hint))return 'NETWORK_OR_UNAVAILABLE';
 if(/not.found|n[aã]o encontrad/.test(hint))return 'NOT_FOUND';
 if(/invalid.argument|validation|inv[aá]lid/.test(hint))return 'VALIDATION';
 if(/aborted|conflict|concorr[eê]ncia/.test(hint))return 'CONFLICT';
 if(/typeerror|referenceerror|syntaxerror|rangeerror/.test(hint))return 'RUNTIME_ERROR';
 return 'UNCLASSIFIED_FAILURE';
}
const codes=new Set(['PERMISSION_DENIED','AUTHENTICATION','QUOTA_EXCEEDED','TIMEOUT','NETWORK_OR_UNAVAILABLE','NOT_FOUND','VALIDATION','CONFLICT','RUNTIME_ERROR','UNCLASSIFIED_FAILURE','MANUAL_MARK','CAPTURE_STARTED','CAPTURE_STOPPED','ONLINE','OFFLINE']);
export function readTechnicalStore(uid:string):TechnicalStore{
 try{
  const raw=JSON.parse(localStorage.getItem(key(uid))||'null');
  if(!raw||!Array.isArray(raw.enabled)||!Array.isArray(raw.events))return empty();
  return {enabled:raw.enabled.filter((s:unknown):s is string=>typeof s==='string'&&(s==='*'||safeId(s)===s)).slice(0,200),events:raw.events.filter((e:TechnicalEvent)=>e&&typeof e.scope==='string'&&safeId(e.scope)===e.scope&&typeof e.operation==='string'&&safeId(e.operation)===e.operation&&codes.has(e.code)&&['info','warning','error'].includes(e.level)&&typeof e.id==='string'&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&typeof e.version==='string').slice(-TECHNICAL_LIMIT)};
 }catch{return empty();}
}
function write(uid:string,data:TechnicalStore){
 localStorage.setItem(key(uid),JSON.stringify(data));
 window.dispatchEvent(new Event(changedEvent));
}
export function subscribeTechnicalLogs(fn:()=>void){
 window.addEventListener(changedEvent,fn);window.addEventListener('storage',fn);
 return ()=>{window.removeEventListener(changedEvent,fn);window.removeEventListener('storage',fn);};
}
export function isTechnicalEnabled(state:TechnicalStore,scope:string){return state.enabled.includes('*')||state.enabled.includes(scope)||state.enabled.some(item=>scope.startsWith(item+'/'));}
export function setTechnicalCapture(uid:string,scope:string,enabled:boolean){
 const state=readTechnicalStore(uid);const selected=scope==='*'?'*':safeId(scope);
 const next=enabled?[...new Set([...state.enabled,selected])]:state.enabled.filter(s=>s!==selected);
 write(uid,{...state,enabled:next});
}
export function clearTechnicalEvents(uid:string,scope:string){
 const state=readTechnicalStore(uid);
 write(uid,{...state,events:scope==='*'?[]:state.events.filter(e=>e.scope!==scope&&!e.scope.startsWith(scope+'/'))});
}
export function recordTechnicalEvent(uid:string,scope:string,operation:string,level:TechnicalLevel,code:string,force=false){
 if(!uid)return false;
 try{
  const state=readTechnicalStore(uid);scope=safeId(scope);operation=safeId(operation);
  if(!force&&!isTechnicalEnabled(state,scope))return false;
  const now=new Date().toISOString();const safeCode=codes.has(code)?code:'UNCLASSIFIED_FAILURE';
  if(!force&&state.events.slice(-20).some(e=>e.scope===scope&&e.operation===operation&&e.code===safeCode&&e.level===level&&Date.parse(now)-Date.parse(e.at)<5000))return false;
  const event:TechnicalEvent={id:crypto.randomUUID(),at:now,scope,operation,level,code:safeCode,version:APP_VERSION};
  write(uid,{...state,events:[...state.events,event].slice(-TECHNICAL_LIMIT)});return true;
 }catch{return false;/* Diagnostics never interrupt operational work. */}
}
export const recordTechnicalFailure=(uid:string,scope:string,operation:string,error:unknown)=>recordTechnicalEvent(uid,scope,operation,'error',classifyTechnicalFailure(error));
export function technicalEventsForScope(state:TechnicalStore,scope:string){return state.events.filter(e=>scope==='*'||e.scope===scope||e.scope.startsWith(scope+'/'));}

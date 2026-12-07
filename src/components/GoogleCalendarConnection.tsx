import {useTechnicalFailure} from './TechnicalLogsPanel';
import {workerCall} from '../services/calendarConnection';
import {ContextualSettingsDrawer} from './ContextualSettingsDrawer';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {createPortal} from 'react-dom';
import {RefreshCw} from 'lucide-react';
import {auth} from '../services/googleAuth';
import type {PersonalCalendarEvent} from './CalendarView';
import {calendarReadSources,isHolidayCalendar,type CalendarSubscription} from '../utils/calendarCategories';

export type GoogleCalendarEntry={id:string;date:string;time:string;title:string;description:string;url:string;manualId?:string;processEventId?:string;holiday?:boolean};
export type ProcessSyncEvent={id:string;date:string;time:string;title:string;description:string;detailedDescription?:string};
type SyncEvent=ProcessSyncEvent & {source:'manual'|'process';containsProcessDetails?:boolean};
const EMPTY_DETAILS:Record<string,string>={};
const oauthStart=(_:Record<string,never>)=>workerCall<{url:string}>('connect');
const oauthStatus=(_:Record<string,never>)=>workerCall<{connected:boolean}>('status');
const oauthToken=(_:Record<string,never>)=>workerCall<{accessToken:string}>('token');
const oauthDisconnect=(_:Record<string,never>)=>workerCall<{connected:boolean}>('disconnect');
const calendarApi='https://www.googleapis.com/calendar/v3';
const AUTO_REFRESH_MS=5*60*1000;
const RETURN_REFRESH_MIN_MS=30*1000;
function calendarError(e:unknown):string{return e instanceof Error?e.message:'Falha no Google Calendar. Verifique o Worker no Cloudflare.';}
async function googleGet(path:string,token:string){
 const response=await fetch(calendarApi+path,{headers:{Authorization:'Bearer '+token}});
 if(!response.ok){if(response.status===401)throw Error('Autorização expirada. Conecte novamente.');throw Error('Google Calendar retornou erro HTTP '+response.status+'. Verifique a permissão da API.');}
 return response.json() as Promise<unknown>;
}
type GoogleCalendar=CalendarSubscription;
type LinkedEvent={id:string;calendarId:string;googleId:string;fingerprint:string};
const linkKey='flowtask_google_event_links_v1';
const readLinks=():LinkedEvent[]=>{try{const value:unknown=JSON.parse(localStorage.getItem(linkKey)||'[]');return Array.isArray(value)?value.filter((v):v is LinkedEvent=>isRecord(v)&&typeof v.id==='string'&&typeof v.calendarId==='string'&&typeof v.googleId==='string'&&typeof v.fingerprint==='string'):[];}catch{return [];}};
async function fetchCalendarList(accessToken:string):Promise<GoogleCalendar[]>{
 const result:GoogleCalendar[]=[];let page='';
 do{
  const params=new URLSearchParams({minAccessRole:'reader',maxResults:'250'});if(page)params.set('pageToken',page);
  const raw=await googleGet('/users/me/calendarList?'+params,accessToken);
  if(!isRecord(raw))throw Error('Resposta inesperada da lista de agendas.');
  result.push(...(Array.isArray(raw.items)?raw.items.filter((v):v is GoogleCalendar=>isRecord(v)&&typeof v.id==='string'):[]));
  page=typeof raw.nextPageToken==='string'?raw.nextPageToken:'';
 }while(page);
 return result;
}
const eventFingerprint=async(e:SyncEvent)=>{const raw=JSON.stringify([e.title,e.date,e.time,e.description]);return e.containsProcessDetails?'sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join(''):raw;};
const eventPayload=(e:SyncEvent)=>{const endDate=new Date(e.date+'T12:00:00');endDate.setDate(endDate.getDate()+1);const nextDate=[endDate.getFullYear(),String(endDate.getMonth()+1).padStart(2,'0'),String(endDate.getDate()).padStart(2,'0')].join('-');return{summary:e.title,description:e.description,start:e.time?{dateTime:new Date(e.date+'T'+e.time+':00').toISOString()}:{date:e.date},end:e.time?{dateTime:new Date(new Date(e.date+'T'+e.time+':00').getTime()+60*60000).toISOString()}:{date:nextDate},extendedProperties:{private:e.source==='process'?{flowtaskProcessEventId:e.id}:{flowtaskManualId:e.id}}};};
const processGoogleId=async(id:string)=>'ft'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id))),b=>b.toString(16).padStart(2,'0')).join('');
const isRecord=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null;
export function GoogleCalendarConnection({year,month,onEvents,manualEvents,processEvents=[],manualProcessDetails=EMPTY_DETAILS,active=true,today,settingsOpen=true,onCloseSettings,children,refreshTarget}:{ refreshTarget?:HTMLElement|null; settingsOpen?:boolean; onCloseSettings?:()=>void; children?:React.ReactNode;year:number;month:number;onEvents:(events:GoogleCalendarEntry[])=>void;manualEvents:PersonalCalendarEvent[];processEvents?:ProcessSyncEvent[];manualProcessDetails?:Record<string,string>;active?:boolean;today?:string}){
 const token=useRef('');
 const requestSequence=useRef(0);
 const restoring=useRef(false);
 const expires=useRef(0);
 const alive=useRef(true);
 const [connected,setConnected]=useState(false);
 const [checking,setChecking]=useState(true);
 const [lastRefresh,setLastRefresh]=useState<number|null>(null);
 const [connectionError,setConnectionError]=useState('');
 const [holidayError,setHolidayError]=useState('');
 const [restoreAttempt,setRestoreAttempt]=useState(0);
 const lastAttempt=useRef(0);
 const reading=useRef(false);
 const [calendars,setCalendars]=useState<GoogleCalendar[]>([]);
 const [calendar,setCalendar]=useState('primary');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [count,setCount]=useState(0);
 const [links,setLinks]=useState(readLinks);
 const [syncMessage,setSyncMessage]=useState('');
 const [automatic,setAutomatic]=useState(()=>{try{return localStorage.getItem('flowtask_calendar_auto_sync')==='true';}catch{return false;}});
 const [lastUid,setLastUid]=useState<string|null>(null);
 useTechnicalFailure(lastUid||'','calendar/calendar','calendar-connection',connectionError);
 useTechnicalFailure(lastUid||'','calendar/calendar','calendar-operation',error);
 useTechnicalFailure(lastUid||'','calendar/calendar','calendar-holidays',holidayError);
 const [processSharing,setProcessSharing]=useState<Record<string,boolean>>(()=>{try{const raw=JSON.parse(localStorage.getItem('flowtask_google_process_sharing_v1')||'{}');return raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};}catch{return {};}});
 const processSharingKey=JSON.stringify([lastUid,calendar]);
 const processEnabled=!!lastUid&&processSharing[processSharingKey]===true;
 const updateProcessSharing=(checked:boolean)=>{if(!lastUid)return;const next={...processSharing,[processSharingKey]:checked};setProcessSharing(next);try{localStorage.setItem('flowtask_google_process_sharing_v1',JSON.stringify(next));}catch{}};
 const [detailConsent,setDetailConsent]=useState<string|null>(null);
 const detailsEnabled=connected&&processEnabled&&detailConsent===processSharingKey;
 const updateDetails=(checked:boolean)=>{if(!lastUid||!processEnabled)return;if(checked&&!window.confirm('Confirma que esta agenda Google está autorizada a receber nome do titular, identificadores do imóvel, etapa, responsável e valores do compromisso? Pessoas com acesso à agenda poderão consultar essas informações.'))return;setDetailConsent(checked?processSharingKey:null);};
 useEffect(()=>{setDetailConsent(null);},[lastUid,calendar,connected,processEnabled]);
 const syncLock=useRef(false);
 const latest=useRef({manualEvents,processEvents,manualProcessDetails,detailsEnabled,processEnabled,calendar,calendars,links,year,month,lastUid});
 latest.current={manualEvents,processEvents,manualProcessDetails,detailsEnabled,processEnabled,calendar,calendars,links,year,month,lastUid};
 const access=useCallback(async()=>{
  if(!auth.currentUser)throw Error('Entre no FLOWTASK para acessar o Google Calendar.');
  if(token.current && Date.now()<expires.current-120000)return token.current;
  const r=await oauthToken({});
  token.current=r.data.accessToken;
  expires.current=Date.now()+45*60*1000;
  return token.current;
 },[]);
 const fetchEvents=useCallback(async(accessToken:string,id:string,y:number,m:number,holiday=false)=>{
  // Include the adjacent days needed for a Sunday–Saturday week crossing a month boundary.
  const begin=new Date(y,m,1-6).toISOString(),end=new Date(y,m+1,1+6).toISOString();
  const entries:GoogleCalendarEntry[]=[];
  let page='';
  for(let pageCount=0;pageCount<10;pageCount++){
   const params=new URLSearchParams({timeMin:begin,timeMax:end,singleEvents:'true',orderBy:'startTime',maxResults:'2500'});
   if(page)params.set('pageToken',page);
   const raw=await googleGet('/calendars/'+encodeURIComponent(id)+'/events?'+params,accessToken);
   if(!isRecord(raw))throw Error('Resposta inesperada da API do Google Calendar.');
   for(const item of Array.isArray(raw.items)?raw.items:[]){
    if(!isRecord(item)||!isRecord(item.start)||typeof item.id!=='string')continue;
    const dateRaw=typeof item.start.date==='string'?item.start.date:typeof item.start.dateTime==='string'?item.start.dateTime:'';
    if(!dateRaw)continue;
    const allDay=typeof item.start.date==='string';
    const local=allDay?dateRaw.slice(0,10):new Date(dateRaw);
    const day=typeof local==='string'?local:[local.getFullYear(),String(local.getMonth()+1).padStart(2,'0'),String(local.getDate()).padStart(2,'0')].join('-');
    const time=allDay?'':new Date(dateRaw).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day))continue;
    const privateProperties=isRecord(item.extendedProperties)&&isRecord(item.extendedProperties.private)?item.extendedProperties.private:undefined;
    entries.push({processEventId:typeof privateProperties?.flowtaskProcessEventId==='string'?privateProperties.flowtaskProcessEventId:undefined,manualId:typeof privateProperties?.flowtaskManualId==='string'?privateProperties.flowtaskManualId:undefined,id:holiday?JSON.stringify([id,item.id]):item.id,holiday,date:day,time,title:typeof item.summary==='string'?item.summary:'Sem título',description:typeof item.description==='string'?item.description:'',url:typeof item.htmlLink==='string'?item.htmlLink:''});
   }
   page=typeof raw.nextPageToken==='string'?raw.nextPageToken:'';
   if(!page)break;
  }
  return entries;
 },[]);
 const refresh=useCallback(async(accessToken:string,id:string,y:number,m:number,showError=false)=>{
  if(!connected)return;
  const request=++requestSequence.current;
  const uid=auth.currentUser?.uid;
  const isCurrent=()=>alive.current&&request===requestSequence.current&&auth.currentUser?.uid===uid;
  lastAttempt.current=Date.now();reading.current=true;
  setBusy(true);if(showError)setError('');
  try{
   const accessToken=await access();
   const list=await fetchCalendarList(accessToken);
   const sources=calendarReadSources(id,list);
   const current=new Date(),cy=current.getFullYear(),cm=current.getMonth();
   const load=async(source:GoogleCalendar)=>{
    const holiday=isHolidayCalendar(source);
    const entries=await fetchEvents(accessToken,source.id,y,m,holiday);
    const extra=y===cy&&m===cm?[]:await fetchEvents(accessToken,source.id,cy,cm,holiday);
    return {entries,extra};
   };
   const main=await load(sources[0]);
   // Holiday subscriptions are read-only; never change the selected write target.
   const results=await Promise.allSettled(sources.slice(1).map(load));
   const successful=results.flatMap(result=>result.status==='fulfilled'?[result.value]:[]);
   const unique=(entries:GoogleCalendarEntry[])=>[...new Map(entries.map(e=>[e.holiday?JSON.stringify(['holiday',e.date,e.title.trim().toLocaleLowerCase('pt-BR')]):JSON.stringify(['event',e.id]),e])).values()];
   const entries=unique([main,...successful].flatMap(r=>r.entries));
   const extra=[main,...successful].flatMap(r=>r.extra);
   if(isCurrent()){setCalendars(list);onEvents(unique([...entries,...extra]));setCount(entries.length);setLastRefresh(Date.now());setConnectionError('');setHolidayError(results.some(result=>result.status==='rejected')?'Não foi possível consultar todas as agendas de feriados. Os outros eventos foram mantidos.':'');}
  }catch(e){if(isCurrent()){token.current='';expires.current=0;setConnectionError(calendarError(e));}}
  finally{if(isCurrent()){reading.current=false;setBusy(false);}}
 },[access,connected,fetchEvents,onEvents]);
 useEffect(()=>{void refresh(token.current,calendar,year,month);},[year,month,calendar,refresh,today]);
 // Read-only refresh is independent of opt-in outbound synchronization.
 useEffect(()=>{
  if(!connected)return;
  const check=()=>{const {calendar,year,month}=latest.current;if(!syncLock.current&&!reading.current)void refresh(token.current,calendar,year,month);};
  const onReturn=()=>{if(document.visibilityState==='visible'&&Date.now()-lastAttempt.current>=RETURN_REFRESH_MIN_MS)check();};
  const timer=window.setInterval(check,AUTO_REFRESH_MS);
  window.addEventListener('focus',onReturn);window.addEventListener('online',check);document.addEventListener('visibilitychange',onReturn);
  return()=>{window.clearInterval(timer);window.removeEventListener('focus',onReturn);window.removeEventListener('online',check);document.removeEventListener('visibilitychange',onReturn);};
 },[connected,refresh]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const loadCalendars=useCallback(async()=>{
  const accessToken=await access();
  const list=await fetchCalendarList(accessToken);
  if(alive.current){
   setCalendars(list);
   const preferred=(()=>{try{return localStorage.getItem('flowtask_calendar_selected')||'';}catch{return '';}})();
   const chosen=list.find(c=>c.id===preferred)?.id||list.find(c=>c.primary)?.id||list[0]?.id||'primary';
   setCalendar(chosen);
  }
 },[access]);
 useEffect(()=>{
  return onAuthStateChanged(auth,user=>{setLastUid(user?.uid||null);});
 },[]);
 useEffect(()=>{
  requestSequence.current++;reading.current=false;lastAttempt.current=0;token.current='';expires.current=0;onEvents([]);setCount(0);setConnected(false);setLastRefresh(null);setConnectionError('');setHolidayError('');setBusy(false);
  if(!lastUid){setChecking(false);return;}
  let active=true;
  setChecking(true);restoring.current=true;
  oauthStatus({}).then(async r=>{
   if(!active)return;
   if(r.data.connected){
    try{await loadCalendars();if(active)setConnected(true);}catch(e){if(active){setConnected(false);setError(calendarError(e));setConnectionError(calendarError(e));}}
   }
  }).catch(e=>{if(active){setConnected(false);setError(calendarError(e));setConnectionError(calendarError(e));}})
   .finally(()=>{if(active){restoring.current=false;setChecking(false);}});
  return()=>{active=false;};
 },[lastUid,loadCalendars,onEvents,restoreAttempt]);
 useEffect(()=>{
  if(!lastUid||connected||checking||!connectionError)return;
  const retry=()=>setRestoreAttempt(n=>n+1);
  const timer=window.setTimeout(retry,AUTO_REFRESH_MS);
  window.addEventListener('online',retry);
  return()=>{window.clearTimeout(timer);window.removeEventListener('online',retry);};
 },[lastUid,connected,checking,connectionError]);
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const status=params.get('calendar');
  if(status==='connected'||status==='error'){
   if(status==='error'){
    const reason=params.get('calendar_reason');
    const reasons:Record<string,string>={'configuration':'Confira as credenciais e URLs OAuth no Cloudflare.','oauth-state':'A tentativa expirou ou não foi confirmada. Inicie novamente.','consent':'A autorização no Google não foi concluída.','authorization':'Confira a sessão e a permissão ativa no FLOWTASK.','token-exchange':'Falha inesperada durante a troca do token OAuth (token-exchange). Consulte o diagnóstico do Worker.', 'pkce-decrypt':'Não foi possível recuperar o verificador de segurança da autorização (pkce-decrypt). Inicie uma nova conexão.', 'token-network':'O Worker não conseguiu comunicar-se com o servidor de tokens do Google (token-network).', 'token-invalid-client':'O Google recusou as credenciais do aplicativo (invalid_client). Confira se o ID e o secret são do mesmo cliente OAuth ativo.', 'token-unauthorized-client':'Cliente OAuth não autorizado para esta operação. Confira o tipo Aplicativo da Web.', 'token-invalid-grant':'Código de autorização inválido, expirado ou já utilizado. Inicie uma nova conexão.', 'token-invalid-request':'Solicitação de token inválida. Confira a configuração OAuth.', 'token-redirect-mismatch':'O URI de redirecionamento não corresponde ao cliente OAuth.', 'token-invalid-scope':'Permissões do Google Calendar inválidas. Confira os escopos.', 'token-access-denied':'Acesso ao token negado pelo Google.', 'token-google-unavailable':'Serviço OAuth do Google temporariamente indisponível. Tente novamente.', 'token-response-invalid':'Resposta inesperada do serviço OAuth do Google.', 'token-rejected':'O Google rejeitou a troca do código por token. Confira a configuração OAuth.', 'token-refresh-missing':'O Google não retornou autorização permanente. Revogue o acesso do aplicativo no Google e conecte novamente.','credential-storage':'Não foi possível guardar a autorização no Cloudflare. Verifique os secrets e D1.'};
    setError('Google Calendar: '+(reason&&Object.hasOwn(reasons,reason)?reasons[reason]:'autorização não concluída. Consulte os logs da função.'));
   }
   params.delete('calendar');params.delete('calendar_reason');
   window.history.replaceState(window.history.state,'',window.location.pathname+(params.toString()?'?'+params.toString():'')+window.location.hash);
  }
 },[]);
 const connect=async()=>{
  if(!auth.currentUser){setError('Entre no FLOWTASK antes de vincular o Google Calendar.');return;}
  setBusy(true);setError('');
  try{
   const {data}=await oauthStart({});
   const url=new URL(data.url);
   if(url.protocol!=='https:'||url.hostname!=='accounts.google.com')throw Error('Endereço de autorização inválido.');
   window.location.assign(url.toString());
  }catch(e){setError(calendarError(e));setBusy(false);}
 };
 const syncToGoogle=async(confirm=true)=>{
  if(!connected||syncLock.current)return;
  const {manualEvents,processEvents,manualProcessDetails,detailsEnabled,processEnabled,calendar,calendars,links,year,month,lastUid}=latest.current;
  const current=calendars.find(c=>c.id===calendar);
  if(current&&(isHolidayCalendar(current)||current.accessRole==='reader'||current.accessRole==='freeBusyReader')){setError('Essa agenda não permite gravação. Selecione uma agenda com permissão de edição.');return;}
  if(!lastUid||auth.currentUser?.uid!==lastUid)return;
  const linkId=(e:SyncEvent)=>e.source==='process'?JSON.stringify(['process',lastUid,e.id]):e.id;
  const candidates:SyncEvent[]=[...manualEvents.map(e=>{const details=detailsEnabled?manualProcessDetails[e.id]:undefined;return {...e,source:'manual' as const,containsProcessDetails:!!details,description:details?[e.description.trim(),details].filter(Boolean).join('\n\n'):e.description};}),...(processEnabled?processEvents.map(e=>({...e,source:'process' as const,containsProcessDetails:detailsEnabled&&!!e.detailedDescription,description:detailsEnabled&&e.detailedDescription?e.detailedDescription:e.description})):[])];
  const fingerprints=new Map<string,string>();
  try{for(const e of candidates)fingerprints.set(linkId(e),await eventFingerprint(e));}catch{setError('Não foi possível preparar a sincronização.');return;}
  if(syncLock.current)return;
  const pending=candidates.filter(e=>{const link=links.find(l=>l.id===linkId(e)&&l.calendarId===calendar);return !link||link.fingerprint!==fingerprints.get(linkId(e));});
  if(!pending.length){setSyncMessage('Os eventos selecionados já estão sincronizados nesta agenda.');return;}
  if(confirm&&!window.confirm('Enviar '+pending.length+' evento(s) do FLOWTASK para a agenda selecionada (incluindo '+pending.filter(e=>e.source==='process').length+' compromisso(s) de processos)? Eventos vinculados serão atualizados.'))return;
  syncLock.current=true;setBusy(true);setError('');setSyncMessage('');
  let next=[...links];let success=0;
  try{
   for(const event of pending){
    if(auth.currentUser?.uid!==lastUid)throw Error('A sessão mudou. Envio interrompido.');
    if(event.containsProcessDetails&&(!latest.current.detailsEnabled||latest.current.calendar!==calendar))throw Error('A autorização de detalhes mudou. Envio interrompido.');
    if(event.source==='process'&&(!latest.current.processEnabled||latest.current.calendar!==calendar))throw Error('A agenda ou autorização de envio mudou. Envio interrompido.');
    const key=linkId(event);
    const link=next.find(l=>l.id===key&&l.calendarId===calendar);
    const base=calendarApi+'/calendars/'+encodeURIComponent(calendar)+'/events';
    const stableId=event.source==='process'?await processGoogleId(event.id):undefined;
    const googleId=stableId||link?.googleId;
    const payload=eventPayload(event);
    const send=async(method:string,url:string,body:unknown)=>{const accessToken=await access();if(auth.currentUser?.uid!==lastUid||latest.current.calendar!==calendar||((event.source==='process'||event.containsProcessDetails)&&!latest.current.processEnabled)||(event.containsProcessDetails&&!latest.current.detailsEnabled))throw Error('A sessão, agenda ou autorização mudou. Envio interrompido.');return fetch(url,{method,headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify(body)});};
    const itemUrl=googleId?base+'/'+encodeURIComponent(googleId):base;
    let response=await send(googleId?'PATCH':'POST',itemUrl,payload);
    if(stableId&&response.status===404){response=await send('POST',base,{...payload,id:stableId});if(response.status===409)response=await send('PATCH',itemUrl,payload);}
    if(!response.ok)throw new Error('Falha ao enviar "'+event.title+'" (HTTP '+response.status+'). Os eventos já enviados foram preservados.');
    const result=await response.json() as {id?:string};
    if(!result.id)throw Error('Google não retornou um ID de evento.');
    next=next.filter(l=>!(l.id===key&&l.calendarId===calendar));
    next.push({id:key,calendarId:calendar,googleId:result.id,fingerprint:fingerprints.get(key)!});
    localStorage.setItem(linkKey,JSON.stringify(next));setLinks([...next]);success++;
   }
   setSyncMessage(success+' evento(s) enviado(s) ao Google Calendar.');
   await refresh(token.current,calendar,year,month);
  }catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{syncLock.current=false;setBusy(false);}
 };
 // Sincronização automática somente durante a sessão conectada: sem credenciais persistentes.
 useEffect(()=>{
  if(!active||!automatic||!connected)return;
  const check=()=>{if(document.visibilityState==='visible'&&!syncLock.current)void syncToGoogle(false);};
  const timer=window.setInterval(check,5*60*1000);
  const changed=()=>check();
  document.addEventListener('visibilitychange',changed);
  return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',changed);};
 },[active,automatic,connected]);
 useEffect(()=>{
  if(!active||!automatic||!connected)return;
  // A edição de eventos manuais dispara o envio, com pequeno intervalo para agrupar alterações.
  const timer=window.setTimeout(()=>{if(!syncLock.current)void syncToGoogle(false);},1400);
  return()=>window.clearTimeout(timer);
 },[active,manualEvents,processEvents,manualProcessDetails,detailsEnabled,processEnabled,calendar,automatic,connected]);
 const disconnect=async()=>{
  if(!window.confirm('Desconectar o Google Calendar deste usuário?'))return;
  setBusy(true);setError('');
  try{
   await oauthDisconnect({});
   requestSequence.current++;reading.current=false;lastAttempt.current=0;token.current='';expires.current=0;setConnected(false);setCalendars([]);setCount(0);setLastRefresh(null);setConnectionError('');setHolidayError('');onEvents([]);
  }catch(e){setError(calendarError(e));}
  finally{setBusy(false);}
 };
 const updateAutomatic=(checked:boolean)=>{
  setAutomatic(checked);
  try{localStorage.setItem('flowtask_calendar_auto_sync',String(checked));}catch{/* Somente sessão atual. */}
 };
 const updateCalendar=(id:string)=>{
  setCalendar(id);setLastRefresh(null);setConnectionError('');
  try{localStorage.setItem('flowtask_calendar_selected',id);}catch{/* Somente sessão atual. */}
 };
 const statusText=checking?'Verificando conexão...':connectionError?'Falha na conexão':!connected?'Desconectado':busy||!lastRefresh?'Atualizando...':'Conectado';
 const statusColor=checking||(!connectionError&&connected&&(busy||!lastRefresh))?'#facc15':connectionError?'#f87171':connected?'#4ade80':'#94a3b8';
 const refreshControl=active&&refreshTarget?createPortal(<><div role="status" aria-live="polite" className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-slate-500 px-3 py-2 text-xs" style={{backgroundColor:'#172033',color:'#f1f5f9'}}><span className="inline-block h-2.5 w-2.5 rounded-full" aria-hidden="true" style={{backgroundColor:statusColor}}/><span className="font-semibold">Google Calendar: {statusText}</span>{connected&&<span style={{color:'#cbd5e1'}}> · Automático a cada 5 min</span>}{lastRefresh!==null&&<span style={{color:'#cbd5e1'}}> · Última atualização: {new Date(lastRefresh).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})}</span>}</div>{(connected||connectionError)&&<button type="button" disabled={busy||checking} aria-busy={busy||checking} onClick={()=>{if(connected)void refresh(token.current,calendar,year,month,true);else setRestoreAttempt(n=>n+1);}} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50"><RefreshCw aria-hidden="true" className={'h-4 w-4'+(busy||checking?' animate-spin':'')}/>{busy||checking?'Atualizando...':'Atualizar'}</button>}{!settingsOpen&&(connectionError||error||holidayError)&&<p role="alert" className="basis-full text-xs font-semibold text-rose-400">{connectionError||error||holidayError}</p>}</>,refreshTarget):null;
 if(!settingsOpen)return refreshControl;
 const panel=<section className="rounded-xl border border-blue-200 bg-white p-4" aria-label="Integração Google Calendar">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-blue-950">Google Calendar · Integração bidirecional</h2><p className="text-xs text-slate-600">Google → FLOWTASK: consulta automática a cada 5 minutos, incluindo agendas de feriados vinculadas. FLOWTASK → Google: eventos manuais e compromissos de processos autorizados, com opção de sincronização automática.</p></div><div className="flex flex-wrap gap-2">{connected?<><button type="button" onClick={()=>void disconnect()} className="rounded-lg border border-rose-300 px-3 py-2 text-xs text-rose-700">Desconectar</button></>:<button type="button" onClick={()=>void connect()} disabled={busy||checking} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Conectar Google Calendar</button>}</div></div>
  {connected&&<div className="mt-3 flex flex-wrap items-center gap-3"><label className="text-xs text-slate-700">Agenda <select value={calendar} onChange={e=>updateCalendar(e.target.value)} className="ml-2 rounded border p-2">{calendars.map(c=><option key={c.id} value={c.id}>{c.summary||c.id}</option>)}</select></label><span className="text-xs text-slate-600">{busy?'Consultando agenda...':count+' eventos neste mês'}</span></div>}
  {connected&&<div className="mt-3 space-y-2 rounded-lg border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-800">Enviar eventos do FLOWTASK ao Google</p><p className="text-xs text-slate-600">Exclusões no FLOWTASK não excluem eventos no Google. Ative os compromissos de processos apenas em uma agenda autorizada para informações de trabalho.</p><label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={processEnabled} onChange={e=>updateProcessSharing(e.target.checked)}/>Incluir compromissos dos processos ({processEvents.length})</label><p className="text-xs text-slate-600">Por padrão, envia datas cadastradas, tipo de compromisso e referência do processo, sem nome de cliente ou valores financeiros.</p><label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" disabled={!processEnabled||busy} checked={detailsEnabled} onChange={e=>updateDetails(e.target.checked)}/>Incluir detalhes dos processos nas descrições (agenda autorizada)</label><p className="text-xs text-slate-600">Autorização válida nesta sessão e agenda. Inclui dados cadastrais e valores do compromisso, inclusive em eventos manuais vinculados. Não inclui CPF, documentos ou comentários internos. Ao desativar, atualize os eventos para substituir as descrições detalhadas; isso não elimina cópias anteriores nem informações de outras agendas.</p><label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={automatic} onChange={e=>updateAutomatic(e.target.checked)}/>Sincronização automática nesta sessão (até 5 minutos)</label><button type="button" disabled={busy||(!manualEvents.length&&!(processEnabled&&processEvents.length))} onClick={()=>void syncToGoogle()} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Enviar / atualizar eventos</button>{syncMessage&&<p role="status" className="text-xs text-emerald-800">{syncMessage}</p>}</div>}
  {checking&&<p role="status" className="mt-2 text-xs text-slate-600">Restaurando conexão do Google Calendar...</p>}
  {(connectionError||error||holidayError)&&<p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{connectionError||error||holidayError}</p>}
  <p className="mt-2 text-xs text-slate-500">A conexão é restaurada pelo Cloudflare após recarregar. O token de longa duração permanece criptografado no servidor. A sincronização automática funciona com o FLOWTASK aberto.</p>
 </section>;
 return <>{refreshControl}{onCloseSettings?<ContextualSettingsDrawer title="Configurações do Calendário" onClose={onCloseSettings}><div className="space-y-4">{panel}{children}</div></ContextualSettingsDrawer>:panel}</>;
}

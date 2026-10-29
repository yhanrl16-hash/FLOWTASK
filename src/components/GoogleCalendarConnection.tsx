import React,{useCallback,useEffect,useRef,useState} from 'react';

export type GoogleCalendarEntry={id:string;date:string;time:string;title:string;description:string;url:string};
type TokenResponse={access_token?:string;error?:string};
type TokenClient={requestAccessToken:(options:{prompt?:string})=>void};
type GoogleIdentity={accounts:{oauth2:{initTokenClient:(options:{client_id:string;scope:string;callback:(response:TokenResponse)=>void})=>TokenClient;revoke:(token:string,callback:()=>void)=>void}}};
declare global {interface Window {google?:GoogleIdentity}}
const CLIENT_ID=import.meta.env.VITE_GOOGLE_CALENDAR_CLIENT_ID as string|undefined;
const googleScript='https://accounts.google.com/gsi/client';
const calendarApi='https://www.googleapis.com/calendar/v3';
function loadIdentity():Promise<void>{
 if(window.google?.accounts.oauth2)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  const existing=document.querySelector<HTMLScriptElement>('script[data-flowtask-google-calendar]');
  const script=existing||document.createElement('script');
  const done=()=>window.google?.accounts.oauth2?resolve():reject(new Error('Não foi possível iniciar o login do Google.'));
  script.addEventListener('load',done,{once:true});
  script.addEventListener('error',()=>reject(new Error('Falha ao carregar Google Identity Services.')),{once:true});
  if(!existing){script.src=googleScript;script.async=true;script.dataset.flowtaskGoogleCalendar='true';document.head.appendChild(script);}
 });
}
async function googleGet(path:string,token:string){
 const response=await fetch(calendarApi+path,{headers:{Authorization:'Bearer '+token}});
 if(!response.ok){if(response.status===401)throw Error('Autorização expirada. Conecte novamente.');throw Error('Google Calendar retornou erro HTTP '+response.status+'. Verifique a permissão da API.');}
 return response.json() as Promise<unknown>;
}
type GoogleCalendar={id:string;summary?:string;primary?:boolean};
const isRecord=(x:unknown):x is Record<string,unknown>=>typeof x==='object'&&x!==null;
export function GoogleCalendarConnection({year,month,onEvents}:{year:number;month:number;onEvents:(events:GoogleCalendarEntry[])=>void}){
 const token=useRef('');
 const client=useRef<TokenClient|null>(null);
 const alive=useRef(true);
 const [connected,setConnected]=useState(false);
 const [calendars,setCalendars]=useState<GoogleCalendar[]>([]);
 const [calendar,setCalendar]=useState('primary');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [count,setCount]=useState(0);
 const fetchEvents=useCallback(async(accessToken:string,id:string,y:number,m:number)=>{
  const begin=new Date(y,m,1).toISOString(),end=new Date(y,m+1,1).toISOString();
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
    entries.push({id:item.id,date:day,time,title:typeof item.summary==='string'?item.summary:'Sem título',description:typeof item.description==='string'?item.description:'',url:typeof item.htmlLink==='string'?item.htmlLink:''});
   }
   page=typeof raw.nextPageToken==='string'?raw.nextPageToken:'';
   if(!page)break;
  }
  if(alive.current){onEvents(entries);setCount(entries.length);}
 },[onEvents]);
 const refresh=useCallback(async(accessToken:string,id:string,y:number,m:number)=>{
  if(!accessToken)return;
  setBusy(true);setError('');
  try{await fetchEvents(accessToken,id,y,m);}catch(e){if(alive.current){onEvents([]);setCount(0);setError(e instanceof Error?e.message:String(e));}}
  finally{if(alive.current)setBusy(false);}
 },[fetchEvents,onEvents]);
 useEffect(()=>{void refresh(token.current,calendar,year,month);},[year,month,calendar,refresh]);
 useEffect(()=>()=>{alive.current=false;},[]);
 const connect=async()=>{
  if(!CLIENT_ID){setError('Client ID indisponível nesta compilação. Configure VITE_GOOGLE_CALENDAR_CLIENT_ID nas variáveis de Build e publique novamente.');return;}
  setBusy(true);setError('');
  try{
   await loadIdentity();
   if(!client.current)client.current=window.google!.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:'https://www.googleapis.com/auth/calendar.readonly',callback:response=>{
    if(response.error||!response.access_token){setBusy(false);setError('O Google não concedeu acesso de leitura: '+(response.error||'autorização não concluída'));return;}
    token.current=response.access_token;setConnected(true);
    void (async()=>{try{
     const raw=await googleGet('/users/me/calendarList?minAccessRole=reader&maxResults=250',token.current);
     const list=isRecord(raw)&&Array.isArray(raw.items)?raw.items.filter((v):v is GoogleCalendar=>isRecord(v)&&typeof v.id==='string'):[];
     if(alive.current){setCalendars(list);const preferred=list.find(x=>x.primary)?.id||list[0]?.id||'primary';setCalendar(preferred);await refresh(token.current,preferred,year,month);}
    }catch(e){if(alive.current){setBusy(false);setError(e instanceof Error?e.message:String(e));}}})();
   }});
   client.current.requestAccessToken({prompt:token.current?'':'consent'});
  }catch(e){setError(e instanceof Error?e.message:String(e));setBusy(false);}
 };
 const disconnect=()=>{
  const old=token.current;token.current='';setConnected(false);setCalendars([]);setCount(0);onEvents([]);setError('');
  if(old&&window.google?.accounts.oauth2)window.google.accounts.oauth2.revoke(old,()=>{});
 };
 return <section className="rounded-xl border border-blue-200 bg-white p-4" aria-label="Integração Google Calendar somente leitura">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold text-blue-950">Google Calendar · Somente leitura</h2><p className="text-xs text-slate-600">Google → FLOWTASK. Nenhum evento é criado, alterado ou excluído no Google.</p></div><div className="flex flex-wrap gap-2">{connected?<><button type="button" disabled={busy} onClick={()=>void refresh(token.current,calendar,year,month)} className="rounded-lg border px-3 py-2 text-xs font-semibold">Atualizar</button><button type="button" onClick={disconnect} className="rounded-lg border border-rose-300 px-3 py-2 text-xs text-rose-700">Desconectar</button></>:<button type="button" onClick={()=>void connect()} disabled={busy||!CLIENT_ID} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Conectar Google Calendar</button>}</div></div>
  {connected&&<div className="mt-3 flex flex-wrap items-center gap-3"><label className="text-xs text-slate-700">Agenda <select value={calendar} onChange={e=>setCalendar(e.target.value)} className="ml-2 rounded border p-2">{calendars.map(c=><option key={c.id} value={c.id}>{c.summary||c.id}</option>)}</select></label><span className="text-xs text-slate-600">{busy?'Consultando agenda...':count+' eventos neste mês'}</span></div>}
  {!CLIENT_ID&&<p className="mt-2 text-xs text-amber-800">Adicione VITE_GOOGLE_CALENDAR_CLIENT_ID às variáveis de compilação do Cloudflare e publique a versão atualizada.</p>}
  {error&&<p role="alert" className="mt-2 text-xs font-semibold text-rose-700">{error}</p>}
  <p className="mt-2 text-xs text-slate-500">O token de acesso fica apenas na memória desta aba e não é enviado ao Firestore. Ao recarregar a página, conecte novamente.</p>
 </section>;
}

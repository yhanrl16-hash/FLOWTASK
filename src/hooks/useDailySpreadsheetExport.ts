import {useEffect,useRef,useState} from 'react';
import type {ProcessTask,Stage} from '../types';
import {buildAllProcessesSpreadsheet,buildIndividualProcessSheets,normalizeAdminExportHeaders} from '../utils/processSpreadsheet';
import {buildProcessXlsx} from '../utils/processXlsx';
import {chooseDailyExportFolder,dailyExportDueDay,EXPORT_HEADER_ORDER_KEY,isDailyExportDue,localExportDay,readDailyExportSettings,removeDailyExportSettings,replaceDailyExportFile,saveDailyExportSettings,supportsDailyExport,DAILY_EXPORT_NAME,type DailyExportSettings} from '../utils/dailySpreadsheetExport';

export const loadExportHeaderOrder=()=>{
 try{
  const raw:unknown=JSON.parse(localStorage.getItem(EXPORT_HEADER_ORDER_KEY)||'null');
  return normalizeAdminExportHeaders(Array.isArray(raw)?raw:undefined);
 }catch{return normalizeAdminExportHeaders();}
};
interface Source {
 uid:string;authorized:boolean;ready:boolean;
 tasks:readonly ProcessTask[]|null;stages:readonly Stage[];end:string;sessionValid:()=>boolean;
}
export function useDailySpreadsheetExport(source:Source){
 const current=useRef(source);current.current=source;
 const [settings,setSettings]=useState<DailyExportSettings|undefined>();
 const settingsOwner=useRef('');
 const [loaded,setLoaded]=useState(false);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState('');
 const supported=supportsDailyExport();
 const operating=useRef(0);
 const mounted=useRef(false);
 const scope=useRef(0);
 const uid=source.uid;
 const authorized=source.authorized;
 const validSession=()=>mounted.current&&current.current.uid===uid&&current.current.authorized&&current.current.sessionValid();
 const ready=()=>validSession()&&current.current.ready&&navigator.onLine&&!!current.current.tasks?.length;
 const update=(value:DailyExportSettings|undefined,message?:string)=>{
  if(validSession()){settingsOwner.current=uid;setSettings(value);setLoaded(true);if(message!==undefined)setStatus(message);}
 };
 const exclusive=async(fn:()=>Promise<void>,wait=false)=>{
  if(!supported||!validSession()||(!wait&&operating.current>0))return;
  operating.current++;if(wait)setBusy(true);
  try{
   if(wait) await navigator.locks.request('flowtask-local-export:'+uid,async()=>{if(validSession())await fn();});
   else await navigator.locks.request('flowtask-local-export:'+uid,{ifAvailable:true},async lock=>{if(lock&&validSession())await fn();});
  }catch{if(validSession()){setLoaded(true);setStatus('Falha ao acessar a pasta ou salvar a planilha. Confira a permissão e se o arquivo está aberto no Excel. A exportação automática tentará novamente.');}}
  finally{operating.current--;if(validSession()&&operating.current===0)setBusy(false);}
 };
 const run=async(manual=false)=>{
  await exclusive(async()=>{
   const saved=await readDailyExportSettings(uid);
   if(!validSession())return;
   update(saved);
   if(!saved)return;
   const snapshot=current.current;
   const stamp=new Date();
   const scheduled=isDailyExportDue(stamp,snapshot.end,saved.enabledDay,saved.lastDueDay);
   if(!manual&&!scheduled)return;
   if(!ready()){setStatus('Aguardando base confirmada, conexão e registros para exportar.');return;}
   if(await saved.folder.queryPermission({mode:'readwrite'})!=='granted'){
    setStatus('A pasta precisa ser reautorizada. Nenhum arquivo foi substituído.');return;
   }
   if(!ready())return;
   setBusy(true);setStatus('Gerando planilha integral…');
   const fresh=current.current;
   const rows=buildAllProcessesSpreadsheet(fresh.tasks!,fresh.stages,stamp,loadExportHeaderOrder());
   const workbook=buildProcessXlsx(rows.headers,rows.rows,buildIndividualProcessSheets(fresh.tasks!,fresh.stages,stamp,loadExportHeaderOrder()));
   const blob=new Blob([workbook.slice().buffer as ArrayBuffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
   await replaceDailyExportFile(saved.folder,blob,ready);
   const due=dailyExportDueDay(stamp,fresh.end);
   const next={...saved,lastSavedAt:new Date().toISOString(),lastCount:rows.count,lastDueDay:due&&due>=saved.enabledDay?due:saved.lastDueDay};
   await saveDailyExportSettings(uid,next);
   update(next,'Planilha salva e substituída com sucesso.');
  },manual);
 };
 useEffect(()=>{
  mounted.current=true;
  const generation=++scope.current;
  settingsOwner.current=uid;setSettings(undefined);setLoaded(false);setStatus('');setBusy(false);
  if(!authorized||!supported)return()=>{mounted.current=false;};
  let active=true;
  void readDailyExportSettings(uid).then(saved=>{if(active&&scope.current===generation&&validSession()){update(saved);void run();}}).catch(()=>{if(active&&validSession()){setLoaded(true);setStatus('Não foi possível ler a configuração local.');}});
  const tick=()=>{if(active)void run();};
  const timer=window.setInterval(tick,30000);
  window.addEventListener('online',tick);window.addEventListener('focus',tick);
  document.addEventListener('visibilitychange',tick);
  return()=>{active=false;mounted.current=false;clearInterval(timer);window.removeEventListener('online',tick);window.removeEventListener('focus',tick);document.removeEventListener('visibilitychange',tick);};
 },[uid,authorized,supported]);
 const choose=async()=>{
  if(!validSession()||!supported)return;
  try{
   // O seletor precisa ser chamado diretamente na interação do usuário.
   const folder=await chooseDailyExportFolder();
   if(!validSession()||!window.confirm('Autorizar exportação diária de todos os processos, inclusive arquivados e dados pessoais, para esta pasta protegida? O arquivo '+DAILY_EXPORT_NAME+' será substituído sem manter versões anteriores.'))return;
   await exclusive(async()=>{
    if(await folder.queryPermission({mode:'readwrite'})!=='granted'){setStatus('A pasta não recebeu autorização de gravação.');return;}
    if(!validSession())return;
    const next={folder,enabledDay:localExportDay(new Date())};
    await saveDailyExportSettings(uid,next);update(next,'Exportação diária ativada.');
   },true);
  }catch(error){if(validSession()&&!(error instanceof DOMException&&error.name==='AbortError'))setStatus('Não foi possível selecionar a pasta.');}
 };
 const reauthorize=async()=>{
  if(!settings||!validSession())return;
  try{
   const permission=await settings.folder.requestPermission({mode:'readwrite'});
   if(validSession()){setStatus(permission==='granted'?'Pasta reautorizada.':'Permissão de gravação não concedida.');if(permission==='granted')void run();}
  }catch{if(validSession())setStatus('Não foi possível reautorizar. Selecione a pasta novamente.');}
 };
 const stop=()=>exclusive(async()=>{
  await removeDailyExportSettings(uid);update(undefined,'Exportação desativada. O arquivo existente foi mantido.');
 },true);
 return {supported,loaded:loaded&&settingsOwner.current===uid,settings:settingsOwner.current===uid?settings:undefined,busy,status,choose,reauthorize,stop,runNow:()=>run(true),end:source.end,ready:source.ready&&!!source.tasks?.length};
}

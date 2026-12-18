/** Exportação local: não utiliza downloads com nomes duplicados nem caminhos arbitrários. */
export const DAILY_EXPORT_NAME='FLOWTASK_Todos_os_Processos.xlsx';
export const EXPORT_HEADER_ORDER_KEY='flowtask_process_export_header_order_v1';
const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Araguaina',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function civilTime(now:Date){return clock.format(now).split(' ');}
function previousDate(day:string){const date=new Date(day+'T00:00:00Z');date.setUTCDate(date.getUTCDate()-1);return date.toISOString().slice(0,10);}
export function localExportDay(now:Date){return civilTime(now)[0];}
/** Último encerramento diário que já ocorreu, inclusive se o sistema reabrir após a meia-noite. */
export function dailyExportDueDay(now:Date,end:string):string|null{
 if(!Number.isFinite(now.getTime())||!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(end))return null;
 const [day,time]=civilTime(now);
 return time>=end?day:previousDate(day);
}
export function isDailyExportDue(now:Date,end:string,enabledDay:string,lastDueDay?:string){
 const due=dailyExportDueDay(now,end);
 return !!due&&due>=enabledDay&&(!lastDueDay||due>lastDueDay);
}
export interface ExportFolder extends FileSystemDirectoryHandle{
 queryPermission(descriptor:{mode:'readwrite'}):Promise<PermissionState>;
 requestPermission(descriptor:{mode:'readwrite'}):Promise<PermissionState>;
}
export interface DailyExportSettings {
 folder:ExportFolder;
 enabledDay:string;
 lastDueDay?:string;
 lastSavedAt?:string;
 lastCount?:number;
}
type DirectoryPickerWindow=Window&{showDirectoryPicker?:(options:{mode:'readwrite'})=>Promise<ExportFolder>};
export function supportsDailyExport(){
 return typeof window!=='undefined'&&window.isSecureContext&&typeof (window as DirectoryPickerWindow).showDirectoryPicker==='function'&&typeof indexedDB!=='undefined'&&!!navigator.locks;
}
export function chooseDailyExportFolder(){
 const picker=(window as DirectoryPickerWindow).showDirectoryPicker;
 if(!picker)throw Error('Seleção de pasta indisponível neste navegador.');
 return picker.call(window,{mode:'readwrite'});
}
async function settingsTransaction<T>(mode:IDBTransactionMode,operation:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const request=indexedDB.open('flowtask-daily-export',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('settings');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('Armazenamento local ocupado.'));
 });
 try{return await new Promise<T>((resolve,reject)=>{
  const tx=db.transaction('settings',mode);
  const request=operation(tx.objectStore('settings'));
  tx.oncomplete=()=>resolve(request.result);
  tx.onabort=()=>reject(tx.error||Error('Configuração local não gravada.'));
  tx.onerror=()=>reject(tx.error||request.error);
 });}finally{db.close();}
}
export function readDailyExportSettings(uid:string){return settingsTransaction<DailyExportSettings|undefined>('readonly',store=>store.get(uid));}
export function saveDailyExportSettings(uid:string,settings:DailyExportSettings){return settingsTransaction('readwrite',store=>store.put(settings,uid));}
export function removeDailyExportSettings(uid:string){return settingsTransaction('readwrite',store=>store.delete(uid));}
/** createWritable só efetiva a substituição ao fechar; não apaga previamente o arquivo anterior. */
export async function replaceDailyExportFile(folder:Pick<ExportFolder,'getFileHandle'>,blob:Blob,canWrite:()=>boolean){
 if(!blob.size||!canWrite())throw Error('Base ou sessão indisponível.');
 const file=await folder.getFileHandle(DAILY_EXPORT_NAME,{create:true});
 if(!canWrite())throw Error('Base ou sessão indisponível.');
 const writer=await file.createWritable({keepExistingData:false});
 try{
  if(!canWrite())throw Error('Base ou sessão indisponível.');
  await writer.write(blob);
  if(!canWrite())throw Error('Base ou sessão indisponível.');
  await writer.close();
 }catch(error){await writer.abort().catch(()=>{});throw error;}
}

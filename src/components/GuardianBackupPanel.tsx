import React,{useEffect,useRef,useState} from 'react';
import type {ProcessTask} from '../types';
import {auth} from '../services/googleAuth';
import {createGuardianFolder,verifyGuardianFolder,GUARDIAN_BACKUP_INTERVAL,makeGuardianSnapshot,readGuardianBackup,saveGuardianBackupSettings,uploadGuardianSnapshot,type BackupSettings} from '../services/guardianBackup';

export function useGuardianBackup(uid:string,allowed:boolean,confirmed:readonly ProcessTask[]|null,ready:boolean){
 const [settings,setSettings]=useState(()=>readGuardianBackup(uid));
 const [status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const running=useRef(false),current=useRef({uid,allowed,confirmed,ready});
 current.current={uid,allowed,confirmed,ready};
 useEffect(()=>{setSettings(readGuardianBackup(uid));},[uid]);
 const update=(next:BackupSettings)=>{saveGuardianBackupSettings(uid,next);setSettings(next);};
 const configure=async(existingFolderId?:string)=>{
  if(!allowed||running.current||auth.currentUser?.uid!==uid)return;
  running.current=true;setBusy(true);
  try{const folderId=existingFolderId?await verifyGuardianFolder(uid,existingFolderId):await createGuardianFolder(uid);update({folderId,enabled:false,lastAt:'',lastHash:'',lastFileId:''});setStatus('Pasta de backup confirmada. Autorize o backup automático abaixo.');}
  catch(e){setStatus(e instanceof Error?e.message:'Falha ao criar pasta.');}
  finally{running.current=false;setBusy(false);}
 };
 const run=async(manual=false,expectedIds?:readonly string[])=>{
  if(running.current||!current.current.allowed||!current.current.ready||!current.current.confirmed||current.current.uid!==uid||auth.currentUser?.uid!==uid)return;
  running.current=true;setBusy(true);
  const work=async()=>{
   const cfg=readGuardianBackup(uid);
   if(!cfg.folderId||(!cfg.enabled&&!manual))return;
   const last=Date.parse(cfg.lastAt);
   if(!manual&&Number.isFinite(last)&&Date.now()-last<GUARDIAN_BACKUP_INTERVAL)return;
   const source=current.current.confirmed;
   if(!source||!current.current.ready||!current.current.allowed)return;
   if(expectedIds&&(source.length!==expectedIds.length||new Set(expectedIds).size!==expectedIds.length||source.some(t=>!expectedIds.includes(t.id))))throw Error('A base confirmada mudou. Atualize a lista e exporte novamente.');
   const snapshot=await makeGuardianSnapshot(source);
   if(!manual&&snapshot.sha256===cfg.lastHash)return;
   if(!current.current.ready||!current.current.allowed||current.current.uid!==uid||auth.currentUser?.uid!==uid||readGuardianBackup(uid).folderId!==cfg.folderId)return;
   setStatus('Gravando snapshot confirmado no Google Drive…');
   const id=await uploadGuardianSnapshot(uid,cfg.folderId,snapshot);
   const latest=readGuardianBackup(uid);
   if(latest.folderId!==cfg.folderId||current.current.uid!==uid)return;
   update({...latest,lastAt:snapshot.capturedAt,lastHash:snapshot.sha256,lastFileId:id});
   setStatus(snapshot.count+' processo(s) confirmados no backup.');
   return {count:snapshot.count,fileId:id};
  };
  try{
   if(navigator.locks)return await navigator.locks.request('flowtask-guardian-backup:'+uid,{ifAvailable:true},async lock=>{if(lock)return await work();});
   return await work();
  }catch(e){setStatus(e instanceof Error?e.message:'Falha ao gravar backup. A versão anterior foi preservada.');if(expectedIds)throw e;}
  finally{running.current=false;setBusy(false);}
 };
 useEffect(()=>{
  if(!allowed||!ready||!confirmed||!settings.enabled||!settings.folderId)return;
  const timer=window.setTimeout(()=>void run(),1000);
  const interval=window.setInterval(()=>void run(),GUARDIAN_BACKUP_INTERVAL);
  return()=>{window.clearTimeout(timer);window.clearInterval(interval);};
 },[uid,allowed,ready,confirmed,settings.enabled,settings.folderId]);
 const toggle=(enabled:boolean)=>{if(!allowed||!settings.folderId)return;try{update({...readGuardianBackup(uid),enabled});setStatus(enabled?'Gatilho habilitado neste navegador.':'Gatilho pausado.');}catch{setStatus('Não foi possível salvar a configuração local.');}};
 return {settings,status,busy,ready,configure,run,toggle};
}
export function GuardianBackupPanel({backup}:{backup:ReturnType<typeof useGuardianBackup>}){
 const {settings,status,busy,ready,configure,run,toggle}=backup;
 const [folderDraft,setFolderDraft]=useState('1FwK2CkqV_JNmJAA_xW3oK3BUQ0J8B73y');
 return <section className="space-y-3 rounded-xl border bg-white p-4">
  <h2 className="text-lg font-bold">Guardian · Backup de contingência no Google Drive</h2>
  <p className="text-sm">Cria arquivos JSON integrais, versionados e privados, a partir de snapshots confirmados pelo Firestore. Inclui todos os campos dos processos da coleção operacional; não inclui o conteúdo binário dos anexos.</p>
  <p className="text-xs">Utiliza a autorização Drive da conexão Google Calendar. O gatilho funciona enquanto uma sessão administrativa autorizada deste navegador está aberta. Mudanças são agrupadas em intervalos mínimos de 15 minutos, sem sobrescrever versões anteriores.</p>
  {!settings.folderId?<div className="space-y-2"><label className="block text-sm">ID da pasta existente<input className="block w-full rounded border p-2" value={folderDraft} onChange={e=>setFolderDraft(e.target.value)}/></label><button type="button" disabled={busy||!folderDraft.trim()} onClick={()=>void configure(folderDraft.trim())} className="rounded border px-3 py-2 font-semibold">Vincular pasta existente</button> <button type="button" disabled={busy} onClick={()=>void configure()} className="rounded border px-3 py-2 font-semibold">Criar outra pasta privada no Drive</button></div>:<>
   <a className="text-blue-700 underline" href={'https://drive.google.com/drive/folders/'+encodeURIComponent(settings.folderId)} target="_blank" rel="noreferrer">Abrir pasta privada de backup</a>
   <label className="flex items-center gap-2"><input type="checkbox" checked={settings.enabled} disabled={busy} onChange={e=>toggle(e.target.checked)}/> Ativar backup automático após alterações confirmadas</label>
   <button type="button" disabled={busy||!ready} onClick={()=>void run(true)} className="rounded bg-indigo-700 px-3 py-2 font-bold text-white disabled:opacity-50">Criar backup agora</button>
  </>}
  <p className="text-xs">Último backup confirmado: {settings.lastAt?new Date(settings.lastAt).toLocaleString('pt-BR'):'Nenhum'}.</p>
  {settings.lastFileId&&<a className="block text-xs text-blue-700 underline" href={'https://drive.google.com/file/d/'+encodeURIComponent(settings.lastFileId)+'/view'} target="_blank" rel="noreferrer">Último arquivo confirmado</a>}
  {!ready&&<p className="text-xs">Aguardando dados confirmados do servidor; nenhuma versão incompleta será criada.</p>}
  {status&&<p role="status" className="text-sm">{status}</p>}
  <p className="text-xs">Não compartilhe a pasta publicamente. A consulta emergencial exige autenticação independente e autorização de leitura específica. Nenhuma gravação no Firestore é feita pelo backup.</p>
 </section>;
}

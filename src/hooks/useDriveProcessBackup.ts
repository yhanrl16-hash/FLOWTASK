import {useEffect,useRef,useState} from 'react';
import type {AccountProfile} from '../services/accessPolicy';
import {connectProcessBackupDrive,backupConfirmedProcesses,type DriveBackupConnection,type DriveBackupVersion} from '../services/driveProcessBackup';
import type {ConfirmedProcessBackup} from '../utils/driveProcessBackup';

const INTERVAL=5*60*1000;
export function useDriveProcessBackup(actor:AccountProfile,source:ConfirmedProcessBackup|null){
 const [connection,setConnection]=useState<DriveBackupConnection|null>(null);
 const [version,setVersion]=useState<DriveBackupVersion|null>(null);
 const [automatic,setAutomatic]=useState(false);
 const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState('');
 const [progress,setProgress]=useState<{done:number;total:number}|null>(null);
 const running=useRef(false),lastCapture=useRef<ConfirmedProcessBackup|null>(null);
 const latest=useRef({actor,source,connection,version,automatic});
 latest.current={actor,source,connection,version,automatic};
 const epoch=useRef(0);
 useEffect(()=>{
  return ()=>{epoch.current++;};
 },[actor.id]);
 const validAdmin=actor.active&&actor.role==='Administrador';
 useEffect(()=>{
  if(!validAdmin||connection?.uid!==actor.id){setAutomatic(false);setConnection(null);setVersion(null);lastCapture.current=null;}
 },[validAdmin,actor.id,connection?.uid]);
 async function connect(){
  if(running.current||!latest.current.actor.active||latest.current.actor.role!=='Administrador')return;
  running.current=true;setBusy(true);setStatus('');
  const current=epoch.current;
  try{
   const next=await connectProcessBackupDrive();
   if(current!==epoch.current)return;
   setConnection(next);setVersion(null);lastCapture.current=null;setStatus('Drive autorizado. Crie a primeira cópia integral ou habilite a atualização automática.');
  }catch(e){if(current===epoch.current)setStatus(e instanceof Error?e.message:String(e));}
  finally{running.current=false;if(current===epoch.current)setBusy(false);}
 }
 async function run(force=false){
  const {actor,source,connection,version}=latest.current;
  if(running.current||!actor.active||actor.role!=='Administrador'||!connection||connection.uid!==actor.id)return;
  if(!source||!source.documents.length){setStatus('Sem cópia completa confirmada pelo servidor. Nenhum arquivo foi alterado.');return;}
  if(!force&&source===lastCapture.current)return;
  running.current=true;setBusy(true);setProgress({done:0,total:source.documents.length});setStatus('');
  const current=epoch.current;
  try{
   const next=await backupConfirmedProcesses(connection,source,version,force,(done,total)=>{if(current===epoch.current)setProgress({done,total});});
   if(current!==epoch.current)return;
   lastCapture.current=source;
   if(next){setVersion(next);setStatus('Backup confirmado: '+next.manifest.count+' processos, '+next.changed+' arquivos novos.');}
   else setStatus('Sem alterações nos processos desde o último backup desta sessão.');
  }catch(e){
   if(current===epoch.current){setAutomatic(false);setStatus((e instanceof Error?e.message:String(e))+' Atualização automática pausada; versões anteriores preservadas.');}
  }finally{running.current=false;if(current===epoch.current){setBusy(false);setProgress(null);}}
 }
 useEffect(()=>{
  if(!automatic||!connection||!validAdmin||connection.uid!==actor.id)return;
  const timer=window.setInterval(()=>{
   const current=latest.current;
   if(Date.now()>=connection.expiresAt){setAutomatic(false);setConnection(null);setStatus('Autorização do Drive expirada. Reconecte para continuar.');return;}
   if(document.visibilityState==='visible'&&navigator.onLine&&current.source)void run();
  },INTERVAL);
  return()=>window.clearInterval(timer);
 },[automatic,connection,validAdmin,actor.id]);
 return {connected:Boolean(connection&&connection.uid===actor.id&&validAdmin),automatic,setAutomatic,busy,status,progress,version,sourceReady:Boolean(source?.documents.length),count:source?.documents.length,connect,run,disconnect:()=>{if(!running.current){setAutomatic(false);setConnection(null);setVersion(null);lastCapture.current=null;setStatus('Drive desconectado. Os backups existentes foram preservados.');}}};
}

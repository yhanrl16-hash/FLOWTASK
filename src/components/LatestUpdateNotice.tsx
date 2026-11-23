import React, {useEffect, useState} from 'react';
import {doc, getDoc, setDoc, serverTimestamp} from 'firebase/firestore';
import {accessDb} from '../services/accountAccess';
import {APP_VERSION, RELEASE_NOTES} from '../services/releaseNotes';

type Status = 'loading'|'unread'|'read'|'error';
const latest = RELEASE_NOTES.find(note => note.version === APP_VERSION);
export function LatestUpdateNotice({uid}:{uid:string}) {
  const [status,setStatus]=useState<Status>('loading');
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{
    let cancelled=false;
    setStatus('loading');
    setError('');
    if(!uid || !latest?.changes.length){setStatus('read');return;}
    getDoc(doc(accessDb,'flowtaskReleaseAcknowledgements',uid)).then(snapshot=>{
      if(!cancelled)setStatus(snapshot.data()?.version===APP_VERSION?'read':'unread');
    }).catch(e=>{if(!cancelled){setStatus('error');setError(e instanceof Error?e.message:String(e));}});
    return()=>{cancelled=true;};
  },[uid]);
  if(!latest || status==='loading'||status==='read')return null;
  const acknowledge=async()=>{
    if(saving)return;
    setSaving(true);setError('');
    try{
      await setDoc(doc(accessDb,'flowtaskReleaseAcknowledgements',uid),{uid,version:APP_VERSION,seenAt:serverTimestamp()});
      setStatus('read');
    }catch(e){setError(e instanceof Error?e.message:String(e));setStatus('unread');}
    finally{setSaving(false);}
  };
  return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 p-4" role="presentation">
    <section role="dialog" aria-modal="true" aria-labelledby="flowtask-latest-release-title" className="w-full max-w-lg rounded-2xl border border-cyan-400/30 bg-slate-900 p-5 text-white shadow-2xl">
      <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">FLOWTASK · Última atualização</p>
      <h2 id="flowtask-latest-release-title" className="mt-2 text-xl font-bold">O que mudou na última atualização?</h2>
      <p className="mt-1 text-sm text-slate-300">Versão {latest.version} · {latest.date}</p>
      <ul className="mt-4 max-h-64 list-disc space-y-2 overflow-y-auto pl-5 text-sm text-slate-100">
        {latest.changes.map((change,index)=><li key={index}>{change}</li>)}
      </ul>
      {error&&<p role="alert" className="mt-3 text-sm text-amber-300">Não foi possível confirmar a leitura: {error}</p>}
      <div className="mt-5 flex justify-end">
        <button type="button" disabled={saving||status==='error'} onClick={()=>void acknowledge()} className="rounded-lg bg-cyan-400 px-5 py-2 font-bold text-slate-950 disabled:opacity-50">{saving?'Salvando...':'Entendi'}</button>
      </div>
      {status==='error'&&<button type="button" onClick={()=>{setStatus('loading');getDoc(doc(accessDb,'flowtaskReleaseAcknowledgements',uid)).then(s=>setStatus(s.data()?.version===APP_VERSION?'read':'unread')).catch(e=>{setError(String(e));setStatus('error');});}} className="mt-3 text-sm text-cyan-300 underline">Tentar novamente</button>}
    </section>
  </div>;
}

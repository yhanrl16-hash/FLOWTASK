import React,{useState} from 'react';
import {useAccess} from './AccessGate';
import {hasProcessPermission} from '../services/accessPolicy';
import {completeSharedProcess} from '../services/processCompletion';
import {isTaskCompletedOrFinal} from '../utils/sla';
import type {ProcessTask,Stage} from '../types';
export function ProcessCompletionButton({task,stages}:{task:ProcessTask;stages:Stage[]}){
 const {profile}=useAccess();const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const completed=isTaskCompletedOrFinal(task.currentStageId,stages);
 return <div className="mb-2 flex flex-wrap items-center gap-2"><button type="button" disabled={busy||completed||!hasProcessPermission(profile,'approve')} onClick={async()=>{setBusy(true);setMessage('');try{await completeSharedProcess(task.id,stages,profile);setMessage('Conclusão registrada. O prazo de vistoria não será contado.');}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}} className="rounded border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-50">{completed?'Concluído':busy?'Registrando…':'Marcar como concluído'}</button>{message&&<span role="status" className="text-xs">{message}</span>}</div>;
}

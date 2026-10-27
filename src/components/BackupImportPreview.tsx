import {SearchableSelect} from './SearchableSelect';
import React,{useState} from 'react';
import type {ProcessTask,Stage,User} from '../types';
import {planBackupImport,restoreBackupStage} from '../utils/backupFormats';
type Props={incoming:ProcessTask[];existing:ProcessTask[];stages:Stage[];actor:User;format:string;onImport:(tasks:ProcessTask[])=>Promise<number>;onCancel:()=>void};
export function BackupImportPreview({incoming,existing,stages,actor,format,onImport,onCancel}:Props){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[imported,setImported]=useState<string[]>([]),[stageId,setStageId]=useState('');
 const plan=planBackupImport(incoming,existing);
 const missing=plan.newTasks.filter(t=>!imported.includes(t.id));
 const unavailable=missing.filter(t=>!stages.some(s=>s.id===t.currentStageId));
 const replacement=stages.find(s=>s.id===stageId&&!s.isFinal&&!s.isCanceled&&!s.isApprovalStage&&!s.isPaymentStage);
 const batch=missing.slice(0,100);
 const submit=async()=>{
  if(busy||!batch.length||(unavailable.length&&!replacement))return;
  setBusy(true);setError('');
  try{
   const tasks=batch.map(t=>stages.some(s=>s.id===t.currentStageId)?t:restoreBackupStage(t,replacement!,actor.name));
   await onImport(tasks);setImported(previous=>[...previous,...batch.map(t=>t.id)]);
  }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 return <section aria-label="Prévia de importação do backup" className="space-y-3 rounded-xl border border-blue-200 bg-white p-4">
  <h3 className="font-bold text-blue-950">Conferir backup {format}</h3>
  <p className="text-sm">{incoming.length} processo(s) no arquivo. {plan.duplicates.length} já existente(s), preservados. {missing.length} novo(s) disponível(is).</p>
  <p className="text-xs text-slate-600">Inclui os processos ausentes com os dados disponíveis no arquivo. No backup completo, isso inclui financeiro, comentários, histórico e documentos registrados. Anexos externos continuam dependendo dos links originais. Contas, credenciais e configurações não são restauradas.</p>
  {!!unavailable.length&&<label className="block text-sm">{unavailable.length} registro(s) com etapa indisponível. Escolha a etapa substituta:<SearchableSelect aria-label="Etapa substituta para o backup" value={stageId} disabled={busy} onChange={e=>setStageId(e.target.value)} className="mt-1 block w-full rounded border p-2"><option value="">Selecione para continuar</option>{stages.filter(s=>!s.isFinal&&!s.isCanceled&&!s.isApprovalStage&&!s.isPaymentStage).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</SearchableSelect><span className="text-xs text-slate-600">Somente registros cuja etapa original não existe recebem essa etapa, com nova contagem e registro no histórico.</span></label>}
  <div className="max-h-48 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th>Processo</th><th>Cliente</th><th>Categoria</th></tr></thead><tbody>{batch.map(task=><tr key={task.id} className="border-t"><td className="p-1">{task.processNumber}</td><td className="p-1">{task.clientName}</td><td className="p-1">{task.category}</td></tr>)}</tbody></table></div>
  {missing.length>100&&<p className="text-xs">São incluídos até 100 por confirmação. Após o primeiro lote, confirme o próximo até concluir o arquivo.</p>}
  {!!imported.length&&<p role="status" className="text-sm font-semibold text-emerald-800">{imported.length} processo(s) adicionados à base compartilhada.</p>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  <div className="flex gap-2"><button type="button" onClick={submit} disabled={busy||!batch.length||!!unavailable.length&&!replacement} className="rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?'Importando…':`Confirmar inclusão de ${batch.length} processo(s)`}</button><button type="button" disabled={busy} onClick={onCancel} className="rounded border px-3 py-2 text-sm">Fechar prévia</button></div>
 </section>;
}

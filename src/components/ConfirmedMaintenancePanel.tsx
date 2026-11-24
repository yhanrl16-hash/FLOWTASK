import React,{useState} from 'react';
import type {ProcessTask,MaintenancePaymentRecord} from '../types';
import {confirmedMaintenanceRows,maintenanceGroupTotal} from '../utils/confirmedMaintenanceGroups';
import {formatBRL} from '../utils/processCalculations';
export function ConfirmedMaintenancePanel({task,onEdit,onSave,actor}:{task:ProcessTask;onEdit?:()=>void;onSave?:(records:MaintenancePaymentRecord[])=>boolean|void;actor?:string}){
 const rows=confirmedMaintenanceRows(task);
 const [draft,setDraft]=useState<MaintenancePaymentRecord|null>(null);
 const [error,setError]=useState('');
 if(!rows.length)return null;
 const total=maintenanceGroupTotal(task);
 const records=task.maintenancePayments||[];
 const save=()=>{
  if(!draft||!onSave)return;
  const row=rows.find(r=>r.groupId===draft.groupId&&r.number===draft.number);
  if(!row||row.amountCents!==draft.amountCents||row.dueDate!==draft.dueDate){setError('O cronograma mudou. Confira novamente.');return;}
  if(['programado','encaminhado','pago'].includes(draft.status)&&(!draft.processNumber.trim()||!draft.plannedDate)){setError('Informe processo de pagamento e data prevista.');return;}
  if(draft.status==='pago'&&(!draft.paidDate||!draft.proof.trim())){setError('Informe data efetiva e referência do comprovante.');return;}
  const updated={...draft,updatedAt:new Date().toISOString(),updatedBy:actor||''};
  if(onSave([...records.filter(r=>r.id!==draft.id),updated])===false){setError('Alteração não aceita.');return;}
  setDraft(null);setError('');
 };
 return <section className="rounded-xl border p-4 space-y-3" aria-label="Parcelas confirmadas da manutenção">
 <h3 className="font-bold">Parcelas confirmadas da manutenção</h3>
 <p>Montante planejado: <strong>{formatBRL(total)}</strong></p>
 <p className="text-xs">Planejamento separado do cronograma oficial: não somar novamente. O status registrado é controle interno e não comprova liquidação bancária.</p>
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{['Destinatário','Finalidade','Parcela','Vencimento','Valor','Situação','Processo','Ação'].map(v=><th key={v} className="p-2 text-left">{v}</th>)}</tr></thead><tbody>{rows.map(r=>{
 const id=r.groupId+':'+r.number,record=records.find(x=>x.id===id);
 const stale=record&&(record.amountCents!==r.amountCents||record.dueDate!==r.dueDate);
 const status=stale?'Divergente':record?.status||'pendente';
 const overdue=status==='pendente'&&r.dueDate&&r.dueDate<new Date().toISOString().slice(0,10);
 return <tr key={id} className="border-t"><td className="p-2">{r.recipient}</td><td>{r.purpose}</td><td>{r.number}</td><td>{r.dueDate?r.dueDate.split('-').reverse().join('/'):'Não informado'}</td><td>{formatBRL(r.amountCents/100)}</td><td>{overdue?'atrasado':status}</td><td>{record?.processNumber||'—'}</td><td>{onSave&&<button type="button" disabled={Boolean(stale&&record?.status==='pago')} onClick={()=>{setError('');setDraft(record&&!stale?record:{id,groupId:r.groupId,number:r.number,amountCents:r.amountCents,dueDate:r.dueDate,status:'pendente',processNumber:'',plannedDate:'',paidDate:'',proof:'',updatedAt:'',updatedBy:''});}}>Editar</button>}</td></tr>;
 })}</tbody></table></div>
 {draft&&onSave&&<div className="grid gap-2 border rounded p-3">
 <label>Situação<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as MaintenancePaymentRecord['status']})}>{['pendente','programado','encaminhado','pago','cancelado'].map(s=><option key={s}>{s}</option>)}</select></label>
 <label>Processo de pagamento<input value={draft.processNumber} onChange={e=>setDraft({...draft,processNumber:e.target.value})}/></label>
 <label>Data prevista<input type="date" value={draft.plannedDate} onChange={e=>setDraft({...draft,plannedDate:e.target.value})}/></label>
 <label>Data efetiva<input type="date" value={draft.paidDate} onChange={e=>setDraft({...draft,paidDate:e.target.value})}/></label>
 <label>Referência do comprovante<input value={draft.proof} onChange={e=>setDraft({...draft,proof:e.target.value})}/></label>
 {error&&<p role="alert">{error}</p>}<button type="button" onClick={save}>Salvar registro</button><button type="button" onClick={()=>setDraft(null)}>Cancelar</button></div>}
 {onEdit&&<button type="button" className="rounded border px-3 py-2" onClick={onEdit}>Abrir manutenção de parcelas</button>}
 </section>;
}

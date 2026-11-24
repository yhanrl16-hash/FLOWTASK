import React from 'react';
import type {ProcessTask} from '../types';
import {confirmedMaintenanceRows,maintenanceGroupTotal} from '../utils/confirmedMaintenanceGroups';
import {formatBRL} from '../utils/processCalculations';
export function ConfirmedMaintenancePanel({task,onEdit}:{task:ProcessTask;onEdit?:()=>void}){
 const rows=confirmedMaintenanceRows(task);if(!rows.length)return null;
 const total=maintenanceGroupTotal(task);
 return <section className="rounded-xl border p-4 space-y-3" aria-label="Parcelas confirmadas da manutenção">
 <h3 className="font-bold">Parcelas confirmadas da manutenção</h3>
 <p>Montante planejado: <strong>{formatBRL(total)}</strong></p>
 <p className="text-xs">Planejamento por beneficiário. Não representa pagamento realizado nem deve ser somado novamente ao cronograma do acordo.</p>
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{['Destinatário','Finalidade','Parcela','Vencimento','Valor'].map(v=><th key={v} className="p-2 text-left">{v}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.groupId+':'+r.number} className="border-t"><td className="p-2">{r.recipient}</td><td>{r.purpose}</td><td>{r.number}</td><td>{r.dueDate?r.dueDate.split('-').reverse().join('/'):'Não informado'}</td><td>{formatBRL(r.amountCents/100)}</td></tr>)}</tbody></table></div>
 {onEdit&&<button type="button" className="rounded border px-3 py-2" onClick={onEdit}>Abrir manutenção de parcelas</button>}
 </section>;
}

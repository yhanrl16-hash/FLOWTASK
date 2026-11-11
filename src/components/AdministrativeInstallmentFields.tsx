import React from 'react';
import type {AdministrativeInstallment} from '../utils/administrativeInstallmentValidation';
import {validateAdministrativeInstallments} from '../utils/administrativeInstallmentValidation';
import {QuickSumInput} from './QuickSumInput';

interface Props {
 overdue:AdministrativeInstallment[];
 notice:AdministrativeInstallment[];
 onOverdue:(items:AdministrativeInstallment[])=>void;
 onNotice:(items:AdministrativeInstallment[])=>void;
 disabled?:boolean;
 requireBoth?:boolean;
}
const input='w-full min-w-0 rounded border border-slate-300 bg-white p-2 text-xs';
export function AdministrativeInstallmentFields({overdue,notice,onOverdue,onNotice,disabled=false,requireBoth=false}:Props){
 const validation=validateAdministrativeInstallments(overdue,notice,{requireBoth});
 const render=(title:string,items:AdministrativeInstallment[],change:(items:AdministrativeInstallment[])=>void,showAmount:boolean)=>
  <div className="min-w-0 space-y-2">
   <h4 className="text-sm font-bold text-blue-950">{title}</h4>
   <div className="overflow-x-auto"><table className="w-full min-w-[390px] border-collapse text-xs">
    <thead><tr className="bg-slate-100"><th className="p-2 text-left">Parcela nº</th><th className="p-2 text-left">Vencimento</th>{showAmount&&<th className="p-2 text-left">Valor (R$) · opcional</th>}<th className="p-2">Ação</th></tr></thead>
    <tbody>{items.map(item=><tr key={item.id} className="border-t">
     <td className="p-1"><input aria-label={title+' - número da parcela'} value={item.number} disabled={disabled} onChange={e=>change(items.map(i=>i.id===item.id?{...i,number:e.target.value}:i))} placeholder="Ex.: 3" className={input}/></td>
     <td className="p-1"><input aria-label={title+' - vencimento'} type="date" value={item.dueDate} disabled={disabled} onChange={e=>change(items.map(i=>i.id===item.id?{...i,dueDate:e.target.value}:i))} className={input}/></td>
     {showAmount&&<td className="p-1"><QuickSumInput><input aria-label={title+' - valor'} type="number" step="0.01" min="0" value={item.amount} disabled={disabled} onChange={e=>change(items.map(i=>i.id===item.id?{...i,amount:Math.max(0,Number(e.target.value)||0)}:i))} className={input}/></QuickSumInput></td>}
     <td className="p-1 text-center"><button type="button" disabled={disabled} onClick={()=>change(items.filter(i=>i.id!==item.id))} className="font-semibold text-rose-700">Remover</button></td>
    </tr>)}</tbody></table></div>
   <button type="button" disabled={disabled} onClick={()=>change([...items,{id:crypto.randomUUID(),number:'',dueDate:'',amount:0}])} className="rounded border border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-blue-700">Adicionar parcela</button>
  </div>;
 return <section className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4" aria-label="Conferência das parcelas administrativas">
  <h3 className="text-sm font-extrabold text-blue-950">Conferência de inadimplência e notificação administrativa</h3>
  <p className="text-xs text-slate-700">As duas listas são opcionais, mesmo que estejam incompletas. Pendências de número, valor ou correspondência serão indicadas para conferência posterior, sem bloquear o cadastro ou a edição. Nenhuma parcela desta conferência é descontada automaticamente da restituição.</p>
  <div className="grid gap-4 lg:grid-cols-2">{render('Parcelas em atraso (sem valor obrigatório)',overdue,onOverdue,false)}{render('Parcelas da notificação administrativa',notice,onNotice,true)}</div>
  {(overdue.length>0||notice.length>0||requireBoth)&&<p role="status" aria-live="polite" className={'rounded p-3 text-xs font-bold '+(validation.valid?'bg-emerald-50 text-emerald-900':'bg-amber-50 text-amber-900')}>
    {validation.valid?(validation.matching.length?'Correspondência validada — parcela(s): '+validation.matching.join(', '):'Dados opcionais registrados.'):'Pendência para conferência (não impede o cadastro): '+validation.error}
  </p>}
 </section>;
}

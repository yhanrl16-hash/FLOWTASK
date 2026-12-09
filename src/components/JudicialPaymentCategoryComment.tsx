import React,{useState} from 'react';
import {Copy} from 'lucide-react';
import type {ProcessTask} from '../types';
import {configuredComment} from '../services/advancedSettings';
import {generateOfficialProcessComment,officialCommentBody} from '../utils/officialProcessComment';
import {financialCommentValues,renderProcessFinancialComment} from '../utils/financialCommentTemplates';
import {deriveProcessCommentSchedule} from '../utils/commentProcessBindings';
import {finalCommentText} from '../utils/finalCommentText';
import {JUDICIAL_PAYMENT_CATEGORY} from '../utils/postApprovalRequirements';

export function JudicialPaymentCategoryComment({task}:{task:ProcessTask}){
 const [status,setStatus]=useState('');
 const original=configuredComment(task,'process',generateOfficialProcessComment(task));
 const rendered=renderProcessFinancialComment(original,financialCommentValues(task),{hasDueDates:deriveProcessCommentSchedule(task).hasDueDates});
 const automatic=officialCommentBody(task,finalCommentText(rendered.text,true));
 const text=officialCommentBody(task,task.editedProcessComments?.process?.content??automatic);
 const copy=async(value:string)=>{try{await navigator.clipboard.writeText(value);setStatus('Copiado.');}catch{setStatus('Não foi possível copiar automaticamente. Selecione e copie o texto.');}};
 return <section aria-label="Categoria e comentário oficial do processo de pagamento" className="space-y-2 rounded border p-3 text-xs">
  <p>Confira a categoria do processo de pagamento existente, corrigindo-a no sistema de origem se necessário.</p>
  <div className="flex flex-wrap items-center gap-2"><strong>{JUDICIAL_PAYMENT_CATEGORY}</strong><button type="button" onClick={()=>void copy(JUDICIAL_PAYMENT_CATEGORY)} className="rounded border px-2 py-1">Copiar categoria</button></div>
  <label className="block font-semibold">Novo comentário — Comentário Oficial do Processo<textarea readOnly value={text} rows={Math.min(16,Math.max(6,text.split('\n').length+1))} className="mt-1 block w-full rounded border p-2 font-normal"/></label>
  <button type="button" disabled={!text.trim()} onClick={()=>void copy(text)} className="inline-flex items-center gap-1 rounded border px-3 py-2 font-bold"><Copy size={14}/> Copiar comentário oficial</button>
  {rendered.missing.length>0&&<p role="alert">Confira os campos faltantes do comentário antes de registrar no sistema de origem.</p>}
  <p>Copiar não altera o processo de pagamento nem conclui a pendência. Confirme somente depois da conferência e do registro do novo comentário.</p>
  <p role="status">{status}</p>
 </section>;
}

import {paymentSchedulingRequirements,type StageReviewMode} from '../utils/postApprovalRequirements';
import {buildCapysFinalizationComment} from '../utils/capysFinalizationComment';
import React from 'react';
import {CheckCircle,AlertCircle,ArrowRight,Copy} from 'lucide-react';
import type {ProcessTask} from '../types';
import {unilateralFinancialRequirements,missingUnilateralFinancialRequirements} from '../utils/unilateralFinancialFinalization';
import {CAPYS_ID,STATUS52_ID,CAPYS_LABEL,STATUS52_LABEL,isStatus52,status52Done,capysDone} from '../utils/postApprovalRequirements';
import {missingProcessFolderPath,requiresProcessFolderPath} from '../utils/processFolderPathPending';
import {formatBRL} from '../utils/processCalculations';
type Props={task:ProcessTask;final:boolean;mode?:StageReviewMode;canEdit:boolean;onConfirm:(id:string)=>void;onNavigate:(tab:'pagamento'|'admin'|'documentos')=>void};
export function PostApprovalReview({task,final,mode=final?'final':'settlement',canEdit,onConfirm,onNavigate}:Props){
 const [copyStatus,setCopyStatus]=React.useState('');
 const capysComment=final?buildCapysFinalizationComment(task):'';
 const copyCapys=async()=>{try{await navigator.clipboard.writeText(capysComment);setCopyStatus('Comentário copiado.');}catch{setCopyStatus('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.');}};
 const rows=unilateralFinancialRequirements(task);
 const scheduling=paymentSchedulingRequirements(task);
 const financialMissing=[...missingUnilateralFinancialRequirements(task),...scheduling.filter(r=>!r.done).map(r=>r.label)];
 const finalRows=[
  {id:(task.pendings||[]).find(isStatus52)?.id||STATUS52_ID,label:STATUS52_LABEL,done:status52Done(task)},
  {id:CAPYS_ID,label:CAPYS_LABEL,done:capysDone(task)},
  ...(requiresProcessFolderPath(task)?[{id:'path',label:'Caminho do processo cadastrado',done:!missingProcessFolderPath(task)}]:[]),
 ];
 const indicator=(done:boolean)=>done?<CheckCircle className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true"/>:<AlertCircle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true"/>;
 return <section aria-label={final?'Revisão final':'Revisão de pagamento'} className="space-y-4">
  <header className="rounded-xl border p-4"><h3 className="font-bold">{final?'Revisão final — liberação para o Arquivo':mode==='payment'?'Revisão de pagamento — dados e programação':mode==='settlement'?'Revisão de liquidação':'Revisão da etapa atual'}</h3><p className="mt-1 text-xs">O checklist anterior foi preservado no histórico. Esta revisão consulta os dados atuais de cada tarefa e não confirma pagamentos automaticamente.</p></header>
  {mode==='operational'&&<p className="text-sm">A revisão anterior está no histórico de comentários. Nenhum requisito de Arquivo é exigido nesta etapa.</p>}
  {(mode==='payment'||mode==='settlement'||final)&&<section className="rounded-xl border p-4 space-y-3"><h4 className="font-semibold">Dados de pagamento por obrigação</h4>
   {!scheduling.length?<p className="text-xs">Nenhum pagamento positivo identificado nos lançamentos atuais. Confira os dados de origem se houver débitos ou restituições.</p>:scheduling.map(r=><div key={r.id} className="flex items-center gap-2 rounded border p-2 text-xs">{indicator(r.done)}<span className="flex-1">{r.label} — {formatBRL(r.amountCents/100)}</span><span>{r.done?'Concluído':'Pendente'}</span>{!r.done&&<button type="button" className="rounded border px-2 py-1 font-bold" onClick={()=>onNavigate('pagamento')}>Abrir Pagamento</button>}</div>)}
   <button type="button" className="rounded border px-3 py-1.5 text-xs font-bold" onClick={()=>onNavigate('pagamento')}>Abrir controle de pagamentos</button>
  </section>}
  {(mode==='settlement'||final)&&<section className="rounded-xl border p-4 space-y-3">
   <h4 className="font-semibold">Validação financeira {task.category==='Distrato Unilateral'?'— Cancelamento Unilateral':''}</h4>
   {task.category!=='Distrato Unilateral'?<p className="text-xs">Consulte os pagamentos do processo. Os novos critérios financeiros de bloqueio são exclusivos do cancelamento unilateral.</p>:!rows.length?<p className="text-sm font-semibold text-emerald-600">Nenhuma obrigação financeira identificada nos dados cadastrados.</p>:rows.map(r=><div key={r.id} className="rounded-lg border p-3">
    <div className="flex items-start gap-2">{indicator(r.done)}<div className="min-w-0 flex-1"><p className="font-semibold text-sm">{r.label}</p><p className="text-xs">{r.detail}</p>{!r.review&&!r.blockingReview&&<p className="mt-1 text-xs">Obrigação: <strong>{formatBRL(r.required/100)}</strong> · Pago: {formatBRL(r.paid/100)} · Saldo: <strong>{formatBRL(r.remaining/100)}</strong></p>}<p className="text-xs font-semibold">{r.done?'Concluído':'Pendente'}</p></div></div>
    {!r.done&&<div className="mt-2 flex flex-wrap gap-2">{r.blockingReview?<><button type="button" className="rounded border px-3 py-1.5 text-xs font-bold" onClick={()=>onNavigate('admin')}>Corrigir dados financeiros</button><button type="button" className="rounded border px-3 py-1.5 text-xs" onClick={()=>onNavigate('pagamento')}>Conferir pagamentos</button></>:r.review?<><button type="button" disabled={!canEdit} className="rounded border px-3 py-1.5 text-xs font-bold disabled:opacity-50" onClick={()=>onConfirm(r.id)}>Registrar conferência e evidência</button><button type="button" className="rounded border px-3 py-1.5 text-xs" onClick={()=>onNavigate('admin')}>Conferir lançamentos</button></>:<button type="button" className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-semibold" onClick={()=>onNavigate('pagamento')}>Registrar pagamento <ArrowRight className="h-3 w-3"/></button>}</div>}
   </div>)}
   <button type="button" className="rounded border px-3 py-1.5 text-xs font-bold" onClick={()=>onNavigate('pagamento')}>Abrir controle de pagamentos</button>
  </section>}
  {final&&<section className="rounded-xl border p-4 space-y-3"><h4 className="font-bold">Requisitos obrigatórios para o Arquivo</h4>{!requiresProcessFolderPath(task)&&<p className="text-xs">Caminho da pasta dispensado — arquivo físico.</p>}{finalRows.map(r=><div key={r.id} className="rounded-lg border p-3 space-y-2">
    <div className="flex flex-wrap items-center gap-2">{indicator(r.done)}<span className="flex-1 text-sm font-semibold">{r.label}</span><span className="text-xs">{r.done?'Concluído':'Pendente'}</span>{!r.done&&<button type="button" disabled={!canEdit&&r.id!=='path'} className="rounded border px-2 py-1 text-xs font-bold disabled:opacity-50" onClick={()=>r.id==='path'?onNavigate('documentos'):onConfirm(r.id)}>{r.id==='path'?'Cadastrar caminho':'Confirmar'}</button>}</div>
    {r.id===CAPYS_ID&&<div className="space-y-2">
      <label className="block text-xs font-semibold" htmlFor="capys-finalization-comment">Sugestão de comentário de finalização</label>
      <textarea id="capys-finalization-comment" readOnly value={capysComment} rows={Math.min(12,Math.max(5,capysComment.split('\n').length+1))} className="block w-full resize-y rounded-md border border-slate-400 bg-transparent p-2 text-xs font-medium leading-relaxed"/>
      <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={()=>void copyCapys()} className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-bold"><Copy className="h-3.5 w-3.5"/> Copiar comentário</button><span role="status" className="text-xs">{copyStatus}</span></div>
      <p className="text-xs">Confira os dados e o destinatário no CAPYS. A frase final é um modelo para o encaminhamento efetivo ao Arquivo, não uma confirmação de remessa. Copiar não conclui a pendência nem registra o comentário no CAPYS.</p>
    </div>}
   </div>)}
   <p role="status" className="text-sm font-semibold">{financialMissing.length||finalRows.some(r=>!r.done)?'Arquivo bloqueado: conclua os requisitos financeiros e administrativos.':'Requisitos atendidos. O encaminhamento ao Arquivo está liberado.'}</p></section>}
 </section>;
}

import React,{useMemo,useState} from 'react';
import type {ProcessTask,Stage} from '../types';
import {TAX_CONTROL_DEBT_PENDING_ID,TAX_CONTROL_DEBT_PENDING_LABEL} from '../utils/taxControlDebtPending';
import {pendingsWithSavedReview,getReviewRequirements} from '../utils/reviewPendings';
import {stageReviewMode,finalCommentDestinationLabel,STATUS52_LABEL} from '../utils/postApprovalRequirements';
import {APPROVAL_FORWARDING_PENDING_LABEL} from '../utils/approvalForwardingPending';
import {DEFAULT_CONFERENCE_DOCUMENTS,DEFAULT_CONFERENCE_RULES,DEFAULT_CONFERENCE_BLOCKS} from './CancelamentoAdminTab';
import {mergeBilateralDocuments} from '../utils/bilateralReviewChecklist';
import {mergeAdminReviewDocuments} from '../utils/reviewInspectionEvidence';
import {activeReviewRules} from '../utils/reviewDocumentChecks';

const categories=['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const;
export function StagePendingSettings({stages,tasks}:{stages:Stage[];tasks:ProcessTask[]}){
 const ordered=useMemo(()=>[...stages].sort((a,b)=>a.order-b.order),[stages]);
 const [selected,setSelected]=useState('');
 const [category,setCategory]=useState<ProcessTask['category']>('Distrato Unilateral');
 const stage=ordered.find(s=>s.id===selected)||ordered[0];
 const current=tasks.filter(t=>t.currentStageId===stage?.id&&t.category===category);
 const counts=new Map<string,number>();
 let unavailable=0;
 for(const task of current){
  try{for(const p of pendingsWithSavedReview(task,stages)){
   if(p.status!=='pendente'&&p.status!=='em_andamento')continue;
   // Stable system IDs only. Never expose free-form descriptions or client data.
   const id=p.id.startsWith('post-approval:payment-data:')?'post-approval:payment-data:*':
    /^(review-pending:|post-approval:|approval-forwarding:|process-folder-path:|tax-control:)/.test(p.id)?p.id:'Outras pendências';
   counts.set(id,(counts.get(id)||0)+1);
  }}catch{unavailable++;}
 }
 const exemplar={category,currentStageId:stage?.id||'',pendings:[],approvals:[],history:[],comments:[],remittances:[]} as unknown as ProcessTask;
 const mode=stage?stageReviewMode(exemplar,stages):'inactive';
 const documents=category==='Distrato Bilateral'?mergeBilateralDocuments([]):mergeAdminReviewDocuments(DEFAULT_CONFERENCE_DOCUMENTS,exemplar);
 const review=getReviewRequirements(exemplar,{documents,rules:activeReviewRules(DEFAULT_CONFERENCE_RULES),clientBlocks:DEFAULT_CONFERENCE_BLOCKS,hasClientBlockChecked:false,consultationResult:''});
 const names=new Map(review.map(r=>[r.id,r.description]));
 names.set('post-approval:payment-data:*','Dados de pagamento por obrigação');
 names.set('post-approval:collection-status-52',STATUS52_LABEL);
 names.set('post-approval:capys-responsible-comment',finalCommentDestinationLabel(exemplar));
 names.set('approval-forwarding:date-time',APPROVAL_FORWARDING_PENDING_LABEL);
 names.set('process-folder-path:missing','Caminho da pasta / diretório do processo');
 names.set(TAX_CONTROL_DEBT_PENDING_ID,TAX_CONTROL_DEBT_PENDING_LABEL);
 const rules:string[]=[];
 if(mode!=='inactive'&&category!=='Acordo Jurídico')rules.push(TAX_CONTROL_DEBT_PENDING_LABEL+' (quando houver débito informado)');
 if(mode==='pre'||mode==='correction')rules.push(...review.map(r=>r.description),'Itens condicionais conforme obra, benfeitorias, custas e documentos do processo.','Caminho da pasta do processo, quando exigido.');
 if(mode==='approval')rules.push(APPROVAL_FORWARDING_PENDING_LABEL);
 if(mode==='payment'||mode==='settlement'||mode==='final')rules.push('Informar data e número do processo de pagamento por obrigação existente.');
 if((mode==='settlement'||mode==='final')&&category==='Distrato Unilateral')rules.push('Conferência financeira de IPTU, custas, restituição e demais impedimentos aplicáveis.');
 if(mode==='final')rules.push(STATUS52_LABEL,finalCommentDestinationLabel(exemplar),'Informar caminho da pasta / diretório, quando exigido.');
 return <section className="space-y-3 rounded-xl border bg-white p-4" aria-label="Pendências por etapa">
  <h2 className="text-lg font-bold">Pendências por etapa</h2>
  <p className="text-xs">Catálogo de consulta das regras vigentes e contagem de pendências ativas. Não altera requisitos, não dispensa verificações e não modifica processos. As regras condicionais dependem dos dados de cada processo.</p>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="block text-xs font-bold">Etapa<select className="mt-1 block w-full rounded border p-2" value={stage?.id||''} onChange={e=>setSelected(e.target.value)}>{ordered.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   <label className="block text-xs font-bold">Modalidade<select className="mt-1 block w-full rounded border p-2" value={category} onChange={e=>setCategory(e.target.value as ProcessTask['category'])}>{categories.map(c=><option key={c} value={c}>{c==='Acordo Jurídico'?'Acordo Judicial':c}</option>)}</select></label>
  </div>
  <h3 className="text-sm font-bold">Regras de referência da etapa</h3>
  {rules.length?<ul className="space-y-1 text-xs">{[...new Set(rules)].map(rule=><li key={rule} className="rounded border p-2">{rule}</li>)}</ul>:<p className="text-xs">Sem checklist padrão específico identificado para esta etapa. Consulte as pendências efetivamente ativas abaixo.</p>}
  <h3 className="text-sm font-bold">Pendências ativas nos processos desta etapa ({current.length} processos)</h3>
  {counts.size?<ul className="space-y-1 text-xs">{[...counts].sort((a,b)=>b[1]-a[1]).map(([id,count])=><li key={id} className="flex justify-between gap-2 rounded border p-2"><span className="min-w-0 break-words">{names.get(id)||id}</span><strong>{count}</strong></li>)}</ul>:<p className="text-xs">Nenhuma pendência ativa identificada.</p>}
  {unavailable>0&&<p role="alert" className="text-xs">{unavailable} processo(s) não puderam ser consultados. Contagem parcial.</p>}
 </section>;
}

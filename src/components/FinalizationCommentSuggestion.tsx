import React from 'react';
import {Copy} from 'lucide-react';
import type {ProcessTask} from '../types';
import {buildCapysFinalizationComment} from '../utils/capysFinalizationComment';
import {officialCommentDestination} from '../utils/judicialReviewChecklist';
export function FinalizationCommentSuggestion({task}:{task:ProcessTask}){
 const [status,setStatus]=React.useState('');
 const text=buildCapysFinalizationComment(task),destination=officialCommentDestination(task.category);
 const copy=async()=>{try{await navigator.clipboard.writeText(text);setStatus('Comentário copiado.');}catch{setStatus('Não foi possível copiar. Selecione o texto e copie manualmente.');}};
 return <section className="min-w-0 space-y-2 rounded border border-slate-400/60 p-2" aria-label="Sugestão de comentário de finalização"><label className="block text-xs font-bold">Sugestão de comentário {task.category==='Acordo Jurídico'?'para a venda — categoria Cancelamento':'para '+destination}<textarea aria-label={'Comentário de finalização para '+destination} readOnly value={text} rows={Math.min(14,Math.max(6,text.split('\n').length+1))} className="mt-1 block w-full resize-y rounded border p-2 text-xs font-medium leading-relaxed"/></label><div className="flex flex-wrap items-center gap-2"><button type="button" onClick={()=>void copy()} className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-bold"><Copy className="h-3.5 w-3.5"/> Copiar comentário</button><span role="status" className="text-xs">{status}</span></div><p className="text-xs">{task.category==='Acordo Jurídico'?'Confira os dados e registre o comentário de cancelamento na venda, selecionando a categoria Cancelamento. Não é necessário finalizar o atendimento no CRM. Confirme somente após registrar o comentário.':`Confira os dados, insira o comentário no ${destination} e confirme o destinatário.`} Copiar não conclui a pendência nem comprova remessa. Após a confirmação, o Arquivo registra somente a movimentação.</p></section>;
}

import React,{useState} from 'react';
import {readSessionDraft,writeSessionDraft} from '../hooks/useSessionDraftState';
import type {GeneratedTextEntry} from '../utils/generatedCommentBatch';
type Batch={id:string;createdAt:string;entries:GeneratedTextEntry[];origin:'rascunho'|'registro'};
const field='temporary-comment-batches';
export function useTemporaryCommentShelf(userId:string,scope:string){
 const key='temporary-comments:'+scope;
 const [cache,setCache]=useState<{key:string;uid:string;batches:Batch[]}|null>(null);
 const [feedback,setFeedback]=useState<{key:string;uid:string;text:string;error:boolean}|null>(null);
 const batches=cache?.key===key&&cache.uid===userId?cache.batches:readSessionDraft<Batch[]>(userId,key,field,[]);
 const persist=(next:Batch[],message:string)=>{
  if(!writeSessionDraft(userId,key,field,next)){setFeedback({key,uid:userId,text:'Não foi possível guardar os comentários temporários neste navegador (limite ou armazenamento indisponível). Copie os textos antes de sair.',error:true});return false;}
  setCache({key,uid:userId,batches:next});setFeedback({key,uid:userId,text:message,error:false});return true;
 };
 const save=(entries:ReadonlyArray<GeneratedTextEntry>,origin:Batch['origin']='rascunho')=>{
  const clean=entries.filter(entry=>entry.model.trim()&&entry.content.trim()).map(entry=>({...entry}));
  if(!clean.length)return false;
  const id=JSON.stringify(clean);
  const existing=batches.find(batch=>JSON.stringify(batch.entries)===id&&batch.origin===origin);
  if(existing){setFeedback({key,uid:userId,text:'Esses textos já estão guardados nesta sessão.',error:false});return true;}
  // Não apagar rascunhos antigos silenciosamente quando a capacidade é atingida.
  if(batches.length>=10){setFeedback({key,uid:userId,text:'Limite de 10 conjuntos temporários. Exclua um conjunto antigo para guardar outro.',error:true});return false;}
  return persist([{id:crypto.randomUUID(),createdAt:new Date().toISOString(),entries:clean,origin},...batches],'Textos guardados nesta sessão.');
 };
 return {batches,save,remove:(id:string)=>persist(batches.filter(batch=>batch.id!==id),'Conjunto temporário excluído.'),feedback:feedback?.key===key&&feedback.uid===userId?feedback:null};
}
export function TemporaryCommentShelf({shelf,entries}:{shelf:ReturnType<typeof useTemporaryCommentShelf>;entries:ReadonlyArray<GeneratedTextEntry>}){
 const [copyNotice,setCopyNotice]=useState('');
 const copy=async(text:string)=>{try{await navigator.clipboard.writeText(text);setCopyNotice('Texto copiado.');}catch{setCopyNotice('Não foi possível copiar automaticamente.');}};
 return <section className="space-y-2 rounded-lg border border-slate-400/50 p-3 text-xs" aria-label="Comentários temporários">
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Comentários temporários ({shelf.batches.length})</h3><button type="button" className="rounded border px-3 py-2 font-bold" disabled={!entries.some(entry=>entry.content.trim())} onClick={()=>shelf.save(entries)}>Salvar temporariamente</button></div>
  <p>Guarda uma cópia dos textos, sem publicar comentário ou registrar pagamento. Disponível nesta sessão do navegador por até 8 horas; o histórico oficial do processo é separado.</p>
  {shelf.feedback&&<p role={shelf.feedback.error?'alert':'status'}>{shelf.feedback.text}</p>}
  {shelf.batches.map(batch=><details className="rounded border p-2" key={batch.id}>
   <summary className="cursor-pointer font-semibold">{new Date(batch.createdAt).toLocaleString('pt-BR')} · {batch.entries.length} texto(s) · {batch.origin==='registro'?'Cópia após salvar no processo':'Rascunho'}</summary>
   {batch.entries.map((entry,index)=><div className="mt-2 space-y-1 border-t pt-2" key={index}><div className="flex flex-wrap justify-between gap-1"><strong>{entry.model}</strong><button type="button" className="underline" onClick={()=>void copy(entry.content)}>Copiar texto</button></div><pre className="whitespace-pre-wrap break-words text-xs select-text">{entry.content}</pre></div>)}
   <div className="mt-2 flex flex-wrap gap-2"><button type="button" className="rounded border px-2 py-1" onClick={()=>void copy(batch.entries.map(entry=>entry.content).join('\n\n'))}>Copiar todos</button><button type="button" className="rounded border px-2 py-1" onClick={()=>{if(window.confirm('Excluir somente esta cópia temporária?'))shelf.remove(batch.id);}}>Excluir cópia</button></div>
  </details>)}
  {copyNotice&&<p role="status">{copyNotice}</p>}
 </section>;
}

import React,{useEffect,useState} from 'react';
import {FileText,Plus,Trash2,Download,Eye} from 'lucide-react';
import type {jsPDF} from 'jspdf';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {CORRESPONDENCE_PROTOCOL_TITLE,emptyCorrespondenceProtocol,emptyCorrespondenceRow,createCorrespondenceProtocolPdf,validateCorrespondenceProtocol,correspondenceSentLabel,type CorrespondenceProtocol,type CorrespondenceRow} from '../utils/correspondenceProtocol';
import {directoryPersonLabel} from '../utils/processAssigneeRouting';
import {SearchableSelect} from './SearchableSelect';
import {correspondencePeople,resolveCorrespondencePeople,type CorrespondencePerson} from '../utils/correspondenceProtocol';
import {downloadPdf} from '../utils/exportDownload';

const field='mt-1 block w-full rounded-lg border border-slate-500/50 bg-transparent p-2 text-sm';
const panel='rounded-xl border border-slate-500/40 p-4 space-y-3 ft-payment-glass-panel';
const button='inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50';
export function CorrespondenceProtocolView({uid,users,directoryReady=true}:{uid:string;users:readonly CorrespondencePerson[];directoryReady?:boolean}){
 const [draft,setDraft]=useSessionDraftState<CorrespondenceProtocol>(uid,'correspondence-protocol','draft',emptyCorrespondenceProtocol);
 const [preview,setPreview]=useState<{url:string;doc:jsPDF;snapshot:string}|null>(null);
 const [error,setError]=useState('');
 const people=correspondencePeople(users);
 const resolved=resolveCorrespondencePeople(draft,people);
 const document=resolved.value;
 const selectedIds=[draft.dispatchResponsibleId,draft.receiptResponsibleId,...draft.rows.flatMap(row=>[row.senderId,row.destinationId])];
 const directoryPending=!directoryReady&&selectedIds.some(id=>id?.startsWith('participant:'));
 const snapshot=JSON.stringify({draft,document,errors:resolved.errors,directoryPending});
 const currentPreview=preview?.snapshot===snapshot?preview:null;
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview]);
 const edit=(change:Partial<CorrespondenceProtocol>)=>{setDraft(old=>({...old,...change}));setError('');};
 const editRow=(index:number,key:keyof CorrespondenceRow,value:string)=>{setDraft(old=>({...old,rows:old.rows.map((row,i)=>i===index?{...row,[key]:value}:row)}));setError('');};
 const personSelect=(label:string,id:string|undefined,onChange:(id:string)=>void)=><SearchableSelect aria-label={label} className={field} value={id||''} onChange={e=>onChange(e.target.value)}>
  <option value="">Preenchimento manual / externo</option>
  {!!id&&!people.some(person=>person.id===id)&&<option value={id} disabled>Pessoa indisponível — selecione novamente</option>}
  {people.map(person=><option key={person.id} value={person.id}>{directoryPersonLabel(person)}</option>)}
 </SearchableSelect>;
 const selectSigner=(kind:'dispatch'|'receipt',id:string)=>{
  const person=people.find(user=>user.id===id);
  if(kind==='dispatch')edit({dispatchResponsibleId:id,dispatchResponsible:person?.name||'',dispatchJobTitle:person?.jobTitle||'',dispatchDepartment:person?.department||''});
  else edit({receiptResponsibleId:id,receiptResponsible:person?.name||'',receiptJobTitle:person?.jobTitle||'',receiptDepartment:person?.department||''});
 };
 const selectRowPerson=(index:number,kind:'sender'|'destination',id:string)=>{
  const person=people.find(user=>user.id===id);
  setDraft(old=>({...old,rows:old.rows.map((row,i)=>i===index?{...row,[kind+'Id']:id,[kind]:person?.name||''}:row)}));setError('');
 };
 const makePreview=()=>{
  try{
   if(directoryPending)throw Error('O cadastro de participantes sem login ainda não foi confirmado.');
   if(resolved.errors.length)throw Error(resolved.errors.join('\n'));
   const doc=createCorrespondenceProtocolPdf(document);
   setPreview({doc,url:URL.createObjectURL(doc.output('blob')),snapshot});setError('');
  }catch(cause){setError(cause instanceof Error?cause.message:String(cause));}
 };
 const reset=()=>{if(!window.confirm('Limpar o rascunho do protocolo de malote?'))return;setDraft(emptyCorrespondenceProtocol());setPreview(null);setError('');};
 const issues=[...resolved.errors,...validateCorrespondenceProtocol(document)];
 return <section aria-label="Protocolo de correspondência - malote" className="space-y-4 pb-8">
  <header className={panel}><div className="flex items-center gap-3"><FileText size={26}/><div><h2 className="text-xl font-bold">Protocolo de Correspondência — Malote</h2><p className="text-xs">Documento institucional em A4 paisagem · seleção de usuários e participantes sem login ou preenchimento manual e prévia antes da emissão.</p></div></div></header>
  <div className="grid gap-4 xl:grid-cols-2">
   <div className={panel}>
    {!directoryReady&&<p role="status" className="text-xs text-amber-600">Diretório de participantes sem login ainda não confirmado; a lista pode estar incompleta.</p>}
    <div className="flex flex-wrap items-end gap-3"><label className="text-sm font-semibold">Enviado em<input type="date" className={field} value={draft.sentOn} onChange={e=>edit({sentOn:e.target.value})}/></label><p className="text-sm">{correspondenceSentLabel(draft.sentOn)}</p></div>
    <div className="space-y-3">{draft.rows.map((row,index)=><fieldset key={index} className="rounded-lg border border-slate-500/50 p-3 space-y-2"><legend className="px-2 text-sm font-bold">Correspondência {index+1}</legend>
     <div><label className="block text-sm font-semibold">Remetente — pessoa cadastrada</label>{personSelect('Remetente da correspondência '+(index+1),row.senderId,id=>selectRowPerson(index,'sender',id))}</div>
     {!row.senderId&&<label className="block text-sm">Remetente manual<input className={field} maxLength={240} value={row.sender} onChange={e=>editRow(index,'sender',e.target.value)} placeholder="Nome ou departamento remetente"/></label>}
     <label className="block text-sm font-semibold">Assunto<textarea className={field} rows={2} maxLength={240} value={row.subject} onChange={e=>editRow(index,'subject',e.target.value)} placeholder="Descreva a correspondência"/></label>
     <div><label className="block text-sm font-semibold">Destino — pessoa cadastrada</label>{personSelect('Destino da correspondência '+(index+1),row.destinationId,id=>selectRowPerson(index,'destination',id))}</div>
     {!row.destinationId&&<label className="block text-sm">Destino manual<input className={field} maxLength={240} value={row.destination} onChange={e=>editRow(index,'destination',e.target.value)} placeholder="Órgão, empresa ou destinatário externo"/></label>}
     <label className="block text-sm">Cidade / UF do destino (opcional)<input className={field} maxLength={120} value={row.destinationCity||''} onChange={e=>editRow(index,'destinationCity',e.target.value)} placeholder="Ex.: Gurupi - TO"/></label>
     <p className="text-xs">Data de recebimento e assinatura reservadas exclusivamente para preenchimento manual no documento impresso.</p>
     <button type="button" className={button} disabled={draft.rows.length===1} onClick={()=>edit({rows:draft.rows.filter((_,i)=>i!==index)})}><Trash2 size={15}/> Remover linha</button>
    </fieldset>)}</div>
    <button type="button" className={button} disabled={draft.rows.length>=100} onClick={()=>edit({rows:[...draft.rows,emptyCorrespondenceRow()]})}><Plus size={16}/> Adicionar correspondência</button>
    <div className="grid gap-3 md:grid-cols-2">
     <fieldset className="rounded border p-3 space-y-2"><legend className="px-1 text-sm font-bold">Responsável pelo envio</legend>
      {personSelect('Responsável pelo envio',draft.dispatchResponsibleId,id=>selectSigner('dispatch',id))}
      <label className="block text-sm">Nome<input className={field} maxLength={160} readOnly={!!draft.dispatchResponsibleId} value={document.dispatchResponsible} onChange={e=>edit({dispatchResponsible:e.target.value})}/></label>
      <label className="block text-sm">Cargo<input className={field} maxLength={120} readOnly={!!draft.dispatchResponsibleId} value={document.dispatchJobTitle||''} onChange={e=>edit({dispatchJobTitle:e.target.value})}/></label>
      <label className="block text-sm">Departamento<input className={field} maxLength={120} readOnly={!!draft.dispatchResponsibleId} value={document.dispatchDepartment||''} onChange={e=>edit({dispatchDepartment:e.target.value})}/></label>
     </fieldset>
     <fieldset className="rounded border p-3 space-y-2"><legend className="px-1 text-sm font-bold">Responsável pelo recebimento</legend>
      {personSelect('Responsável pelo recebimento',draft.receiptResponsibleId,id=>selectSigner('receipt',id))}
      <label className="block text-sm">Nome<input className={field} maxLength={160} readOnly={!!draft.receiptResponsibleId} value={document.receiptResponsible} onChange={e=>edit({receiptResponsible:e.target.value})}/></label>
      <label className="block text-sm">Cargo<input className={field} maxLength={120} readOnly={!!draft.receiptResponsibleId} value={document.receiptJobTitle||''} onChange={e=>edit({receiptJobTitle:e.target.value})}/></label>
      <label className="block text-sm">Departamento<input className={field} maxLength={120} readOnly={!!draft.receiptResponsibleId} value={document.receiptDepartment||''} onChange={e=>edit({receiptDepartment:e.target.value})}/></label>
     </fieldset>
    </div>
    <div className="flex flex-wrap gap-2"><button type="button" className={button+' bg-indigo-700 text-white'} onClick={makePreview}><Eye size={16}/> Gerar prévia</button><button type="button" className={button+' bg-emerald-700 text-white'} disabled={!currentPreview} onClick={()=>{if(currentPreview)downloadPdf(currentPreview.doc,'Protocolo de correspondência - malote - '+draft.sentOn+'.pdf');}}><Download size={16}/> Baixar PDF</button><button type="button" className={button} onClick={reset}>Novo protocolo</button></div>
    {resolved.errors.length>0&&<p role="alert" className="text-sm text-amber-600">{resolved.errors.join(' ')}</p>}
    {error&&<p role="alert" className="whitespace-pre-line text-sm text-rose-600">{error}</p>}
    {!error&&issues.length>0&&<p className="text-xs">Preencha os campos obrigatórios antes de gerar a prévia.</p>}
    <p className="text-xs">Rascunho desta sessão. A emissão não registra envio, recebimento ou movimentação no cadastro de processos.</p>
   </div>
   <div className={panel}><h3 className="font-bold">Pré-visualização · A4 paisagem</h3>
    {currentPreview?<><iframe title={CORRESPONDENCE_PROTOCOL_TITLE} src={currentPreview.url} className="w-full min-h-[680px] rounded border bg-white"/><a className="text-sm underline" href={currentPreview.url} target="_blank" rel="noopener noreferrer">Abrir prévia em nova guia / imprimir</a></>:<div className="flex min-h-[420px] items-center justify-center rounded border border-dashed p-6 text-center text-sm">{preview?'Os dados foram alterados. Gere uma nova prévia antes de baixar.':'Preencha as informações e gere a prévia do protocolo.'}</div>}
   </div>
  </div>
 </section>;
}

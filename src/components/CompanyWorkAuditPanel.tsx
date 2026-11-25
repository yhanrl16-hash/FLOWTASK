import React,{useEffect,useMemo,useState} from 'react';
import type {ProcessTask} from '../types';
import {
 COMPANY_WORKS_UPDATED_EVENT,getCompanyWorks,
} from '../services/companyWorks';
import {auditCompanyWorkProcesses,type CompanyAuditStatus} from '../utils/companyWorkAudit';
import {planCompanyWorkCorrections,type CompanyWorkCorrection} from '../utils/companyWorkCorrection';
import {downloadExport} from '../utils/exportDownload';

export function CompanyWorkAuditPanel({tasks,onOpenTask,onCorrect}:{
 tasks:readonly ProcessTask[];
 onOpenTask:(task:ProcessTask)=>void;
 onCorrect?:(preview:readonly CompanyWorkCorrection[])=>Promise<number>;
}){
 const [open,setOpen]=useState(false);
 const [filter,setFilter]=useState<'todos'|'problemas'>('problemas');
 const [search,setSearch]=useState('');
 const [preview,setPreview]=useState<CompanyWorkCorrection[]|null>(null);
 const [busy,setBusy]=useState(false);
 const [result,setResult]=useState('');
 const [catalog,setCatalog]=useState(getCompanyWorks);
 useEffect(()=>{
  const update=()=>setCatalog(getCompanyWorks());
  window.addEventListener(COMPANY_WORKS_UPDATED_EVENT,update);
  window.addEventListener('storage',update);
  return ()=>{
   window.removeEventListener(COMPANY_WORKS_UPDATED_EVENT,update);
   window.removeEventListener('storage',update);
  };
 },[]);
 const rows=useMemo(()=>auditCompanyWorkProcesses(tasks,catalog),[tasks,catalog]);
 const applicable=preview?.filter(row=>!row.blocked)||[];
 const affected=rows.filter(row=>row.status!=='conforme');
 const visible=rows.filter(row=>(filter==='todos'||row.status!=='conforme')&&
  (!search.trim()||[
   row.task.processNumber,row.task.enterprise,row.task.companySpe,
   row.task.loteamento,row.configured?.company,row.configured?.workCode,
   ...row.issues,
  ].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(
   search.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim())));
 const labels:Record<CompanyAuditStatus,string>={
  conforme:'Conforme',divergente:'Divergência',incompleto:'Incompleto',sem_referencia:'Sem referência',
 };
 const exportRows=()=>{
  const escape=(value:unknown)=>'"'+String(value??'').replace(/"/g,'""')+'"';
  const header=['Processo','Obra do processo','Empresa do processo','Loteamento',
   'Código de obra configurado','SPE configurada','Cidade','UF','Status','Divergências'];
  const output=[header,...visible.map(row=>[
   row.task.processNumber,row.task.enterprise,row.task.companySpe,row.task.loteamento,
   row.configured?.workCode||'',row.configured?.company||'',row.configured?.city||'',
   row.configured?.uf||'',labels[row.status],row.issues.join(' | '),
  ])].map(line=>line.map(escape).join(';')).join('\r\n');
  downloadExport(new Blob(['\uFEFF'+output],{type:'text/csv;charset=utf-8'}),
   'FLOWTASK_AUDITORIA_VINCULOS_EMPRESA_OBRA_'+new Date().toISOString().slice(0,10)+'.csv');
 };
 return <section aria-label="Auditoria entre processos e cadastro de obras e empresas"
  className="rounded-xl border border-blue-300 bg-white p-4 text-slate-900 space-y-3">
  <div className="flex flex-wrap items-center justify-between gap-3">
   <div>
    <h2 className="text-base font-extrabold text-slate-950">Auditoria de empresas e obras</h2>
    <p className="text-xs text-slate-700">Confere loteamento, obra e SPE com o catálogo de empresas e obras.</p>
   </div>
   <div className="flex flex-wrap gap-2">
    <button type="button" onClick={()=>setOpen(old=>!old)}
     className="rounded-lg border border-indigo-400 bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-950">
     {open?'Ocultar auditoria':'Auditar vínculos'}
    </button>
    {onCorrect&&<button type="button" disabled={busy} onClick={()=>{
     setOpen(true);
     setResult('');
     setPreview(planCompanyWorkCorrections(tasks,catalog));
    }} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Prévia da correção forçada</button>}
   </div>
  </div>
  {open&&<>
   <p role="status" className="text-sm font-semibold text-slate-900">
    {rows.length} processo(s) analisado(s) · {affected.length} exigem conferência ·
    {' '}{rows.filter(r=>r.status==='divergente').length} divergente(s)
   </p>
   <p className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950">
    O catálogo de empresas/obras atualmente está armazenado neste navegador.
    A auditoria usa exatamente essa configuração local e não comprova correspondência
    com a configuração de outros usuários. Não serão atribuídas empresas por semelhança,
    sufixo, ordem de seleção ou ausência de informação. Corrija somente após validar
    a origem (Obra + Venda, loteamento e cadastro oficial).
   </p>
   <div className="flex flex-wrap items-center gap-2">
    <button type="button" aria-pressed={filter==='problemas'} onClick={()=>setFilter('problemas')}
     className={`rounded border px-3 py-1.5 text-xs font-bold ${filter==='problemas'?'bg-amber-100 border-amber-400 text-amber-950':'bg-white text-slate-800'}`}>Somente divergências e ausências</button>
    <button type="button" aria-pressed={filter==='todos'} onClick={()=>setFilter('todos')}
     className={`rounded border px-3 py-1.5 text-xs font-bold ${filter==='todos'?'bg-blue-100 border-blue-400 text-blue-950':'bg-white text-slate-800'}`}>Todos os processos</button>
    <input type="search" aria-label="Pesquisar auditoria de empresas" value={search}
     onChange={event=>setSearch(event.target.value)} placeholder="Processo, obra, SPE..."
     className="min-w-40 flex-1 rounded border border-slate-300 p-2 text-xs text-slate-950"/>
    <button type="button" disabled={!visible.length} onClick={exportRows}
     className="rounded border border-indigo-400 bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Exportar auditoria CSV</button>
   </div>
   {onCorrect&&(preview||result)&&<div className="space-y-2 rounded-lg border border-indigo-300 bg-indigo-50 p-3 text-xs text-indigo-950">
    {preview&&<>
     <p><strong>{applicable.length} correção(ões) disponível(is)</strong> · {preview.length-applicable.length} com chave de venda conflitante. A prévia considera todos os processos carregados.</p>
     {!preview.length&&<p>Nenhuma correção pôde ser identificada pelo catálogo atual.</p>}
     <ul className="max-h-52 space-y-1 overflow-y-auto" aria-label="Prévia das alterações de loteamento, obra e SPE">
      {preview.map(row=><li key={row.id}><strong>{row.processNumber}</strong> · {row.before.loteamento||'Sem loteamento'} / {row.before.enterprise||'Sem obra'} / {row.before.companySpe||'Sem SPE'} → {row.after.loteamento||'Sem loteamento'} / {row.after.enterprise} / {row.after.companySpe}
       {row.before.taskName!==row.after.taskName&&<div>Nome da tarefa: {row.before.taskName||'Sem nome'} → {row.after.taskName}</div>}
       {row.blocked&&<strong> · Revisar chave de venda</strong>}</li>)}
     </ul>
     <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy||!applicable.length} className="rounded bg-indigo-700 px-3 py-2 font-bold text-white disabled:opacity-50" onClick={async()=>{
       setBusy(true);
       try{setResult((await onCorrect(applicable))+' processo(s) corrigido(s).');}
       catch(error){setResult(error instanceof Error?error.message:'Falha ao corrigir os cadastros.');}
       finally{setBusy(false);setPreview(null);}
      }}>Confirmar correção de {applicable.length} processo(s)</button>
      <button type="button" disabled={busy} onClick={()=>setPreview(null)} className="rounded border border-indigo-400 px-3 py-2 font-bold">Cancelar</button>
     </div>
    </>}
    {result&&<p role="status">{result}</p>}
   </div>}
   <div className="max-h-[28rem] space-y-2 overflow-y-auto" aria-label="Resultados da auditoria de empresas">
    {visible.map(row=><article key={row.task.id}
     className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <strong className="text-sm text-slate-950">{row.task.processNumber}</strong>
      <span className={`rounded px-2 py-1 font-bold ${row.status==='conforme'?'bg-emerald-100 text-emerald-900':row.status==='divergente'?'bg-rose-100 text-rose-900':'bg-amber-100 text-amber-900'}`}>
       {labels[row.status]}
      </span>
      <button type="button" onClick={()=>{const current=tasks.find(task=>task.id===row.task.id);if(current)onOpenTask(current);}}
       className="rounded border border-indigo-400 bg-white px-3 py-1.5 font-bold text-indigo-900 hover:bg-indigo-50">Abrir processo</button>
     </div>
     <p className="mt-1 text-slate-800"><strong>Processo:</strong> {row.task.enterprise||'Obra não informada'} · {row.task.companySpe||'Empresa não informada'}</p>
     <p className="mt-1 text-slate-700"><strong>Configuração:</strong> {row.configured
      ?row.configured.workCode+' — '+row.configured.company+' ('+row.configured.city+'/'+row.configured.uf+')'
      :'Nenhum vínculo comprovado com código de obra cadastrado'}</p>
     {row.issues.length>0&&<p className="mt-1 text-rose-900"><strong>Conferir:</strong> {row.issues.join(' · ')}</p>}
    </article>)}
    {!visible.length&&<p className="rounded-lg border border-slate-300 bg-slate-50 p-4 text-center text-sm text-slate-700">Nenhum resultado para este filtro.</p>}
   </div>
  </>}
 </section>;
}

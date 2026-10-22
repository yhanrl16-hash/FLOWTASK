import React,{useMemo,useState} from 'react';
import type {ProcessTask} from '../types';
import {PROCESS_KINDS,VARIABLES,loadAdvancedSettings,renderConfiguredTemplate} from '../services/advancedSettings';

export const CommentGeneratorView:React.FC<{tasks:ProcessTask[]}>=({tasks})=>{
 const [taskId,setTaskId]=useState('');
 const [kind,setKind]=useState<'process'|'payment'>('process');
 const [custom,setCustom]=useState('');
 const [message,setMessage]=useState('');
 const [templateMode,setTemplateMode]=useState(false);
 const selected=tasks.find(t=>t.id===taskId);
 const settings=useMemo(()=>loadAdvancedSettings(),[taskId,kind]);
 const template=selected?settings.templates[selected.category]?.[kind]||'':'';
 const generated=selected?(custom.trim()?renderConfiguredTemplate(custom,selected,settings):template?renderConfiguredTemplate(template,selected,settings):''): '';
 const fallback=selected?`PROCESSO: ${selected.processNumber}\nCLIENTE: ${selected.clientName}\nTIPO: ${selected.category}\nQUADRA: ${selected.quadra||'-'}  LOTE: ${selected.lote||'-'}\nLOTEAMENTO: ${selected.loteamento||'-'}\nRESPONSÁVEL: ${selected.currentAssignee||'-'}\nPROCESSO ENCAMINHADO PARA CONFERÊNCIA E APROVAÇÃO.`:'';
 const output=generated||fallback;
 const insert=(key:string)=>setCustom(old=>old+`[${key}]`);
 return <div className="max-w-5xl space-y-5 pb-12">
  <header><h1 className="text-2xl font-bold text-slate-900">Gerador de Comentários</h1><p className="mt-1 text-sm text-slate-600">Crie comentários para processos e pagamentos usando os dados cadastrados. Nenhum comentário é gravado automaticamente no processo.</p></header>
  <section className="rounded-xl border bg-white p-5 space-y-4">
   <div className="grid gap-3 md:grid-cols-2">
    <label className="text-sm font-semibold">Processo<select className="mt-1 block w-full rounded-lg border p-2" value={taskId} onChange={e=>{setTaskId(e.target.value);setCustom('');setTemplateMode(false);}}><option value="">Selecione um processo</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.processNumber} — {t.clientName}</option>)}</select></label>
    <label className="text-sm font-semibold">Comentário<select className="mt-1 block w-full rounded-lg border p-2" value={kind} onChange={e=>{setKind(e.target.value as 'process'|'payment');setCustom('');setTemplateMode(false);}}><option value="process">Comentário do processo</option><option value="payment">Comentário de pagamento</option></select></label>
   </div>
   {selected&&<div className="rounded-lg bg-indigo-50 p-3 text-sm"><strong>{selected.category}</strong><p>{selected.clientName} · {selected.enterprise||selected.loteamento||'Empreendimento não informado'}</p></div>}
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={templateMode} onChange={e=>{setTemplateMode(e.target.checked);if(e.target.checked&&!custom)setCustom(template);}}/>Personalizar texto e inserir variáveis</label>
   {templateMode&&<div className="space-y-3">
    <textarea className="min-h-36 w-full rounded-lg border p-3 font-mono text-sm" value={custom} onChange={e=>setCustom(e.target.value)} placeholder="Ex.: Processo [processNumber] referente ao cliente [clientName]"/>
    <div className="flex flex-wrap gap-2">{VARIABLES.map(v=><button key={v.key} type="button" onClick={()=>insert(v.key)} className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs text-indigo-700">+ {v.label}</button>)}</div>
   </div>}
   <div><h2 className="mb-2 font-semibold">Prévia do comentário</h2><textarea readOnly value={output} rows={11} className="w-full rounded-lg border bg-slate-50 p-3 text-sm" placeholder="Selecione um processo para gerar o comentário."/></div>
   <div className="flex flex-wrap gap-2"><button type="button" disabled={!selected} onClick={async()=>{try{await navigator.clipboard.writeText(output);setMessage('Comentário copiado.');}catch{setMessage('Não foi possível copiar automaticamente. Selecione o texto da prévia.');}}} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Copiar comentário</button><button type="button" onClick={()=>{setCustom('');setTemplateMode(false);setMessage('');}} className="rounded-lg border px-4 py-2 text-sm">Restaurar modelo</button></div>
   {message&&<p role="status" className="text-sm text-slate-600">{message}</p>}
   <p className="text-xs text-slate-500">Os modelos oficiais são configurados em Configurações gerais. Esta ferramenta respeita os dados existentes e não altera cálculos, permissões ou registros.</p>
  </section>
 </div>;
};

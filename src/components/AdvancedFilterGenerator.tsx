import React,{useState} from 'react';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {loadAdvancedSettings} from '../services/advancedSettings';
import {DEFAULT_FILTER_PATTERNS,buildAdvancedFilter} from '../utils/advancedFilter';
import {SearchableSelect} from './SearchableSelect';
export function AdvancedFilterGenerator({userId}:{userId:string}){
 const [patterns]=useState(()=>loadAdvancedSettings().queryPatterns||DEFAULT_FILTER_PATTERNS);
 const [patternId,setPatternId]=useSessionDraftState(userId,'advanced-filter','patternId',patterns[0]?.id||'');
 const [input,setInput]=useSessionDraftState(userId,'advanced-filter','values','');
 const [message,setMessage]=useState('');
 const selected=patterns.find(p=>p.id===patternId)||patterns[0];
 let text='',error='',count=0;
 try{if(selected){const result=buildAdvancedFilter(input,selected);text=result.text;count=result.count;}else error='Cadastre um padrão nas configurações.';}catch(e){error=e instanceof Error?e.message:String(e);}
 return <section aria-label="Gerador de parâmetros para filtro avançado" className="space-y-3 rounded-xl border border-indigo-200 p-4">
  <h2 className="font-bold text-indigo-900">Parâmetros de consulta — filtro avançado</h2>
  <label className="block text-sm">Padrão<SearchableSelect aria-label="Padrão do filtro avançado" value={selected?.id||''} onChange={e=>{setPatternId(e.target.value);setMessage('');}} className="mt-1 w-full rounded border p-2">{patterns.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</SearchableSelect></label>
  <label className="block text-sm">Valores para consultar<textarea aria-label="Valores do filtro avançado" value={input} onChange={e=>{setInput(e.target.value);setMessage('');}} placeholder={'16777, 16780 A 16784'} rows={5} className="mt-1 w-full rounded border p-2 font-mono text-sm"/></label>
  <p className="text-xs text-slate-600">Use os valores do sistema consultado. O identificador PROC não é convertido automaticamente. Valores repetidos são incluídos uma vez. Configure campos e modelos em Configurações → Cálculos e textos.</p>
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  <pre className="whitespace-pre-wrap break-words rounded bg-slate-950 p-3 text-xs text-emerald-200">{text||'Informe os valores para gerar o filtro.'}</pre>
  <div className="flex items-center gap-3"><button type="button" onClick={async()=>{if(!text.trim()){setMessage(error||'Ainda não há filtro gerado para copiar.');return;}try{await navigator.clipboard.writeText(text);setMessage('Filtro copiado.');}catch{setMessage('Selecione o texto da prévia para copiar.');}}} className="rounded bg-indigo-700 px-3 py-2 text-sm text-white disabled:opacity-40">Copiar filtro</button><span className="text-xs">{count} valor(es). Apenas gera o texto; nenhuma consulta é executada.</span></div>
  {message&&<p role="status" className="text-sm">{message}</p>}
 </section>;
}

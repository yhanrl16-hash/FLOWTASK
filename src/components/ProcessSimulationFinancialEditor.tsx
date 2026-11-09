import React,{useEffect,useState} from 'react';
import type {ProcessTask} from '../types';
import {buildFinancialSummary} from '../utils/financialSummary';
import {simulationValueSources,type SimulationValueSource,type SimulationNewItem} from '../utils/simulationValueSources';

type Props={
 task:ProcessTask;
 canEdit:boolean;
 commentModel?:string;
 onSaveSourceValue?:(taskId:string,sourceId:string,amount:number,expectedAmount:number)=>boolean;
 onAddSourceItem?:(taskId:string,item:SimulationNewItem)=>boolean;
 onNavigateToSource?:(task:ProcessTask,tab:'distrato'|'admin')=>void;
};
const format=(n:number)=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const decimal=(text:string)=>{
 const trimmed=text.trim().replace(/\s/g,'');
 if(!/^\d+(?:[,.]\d{1,2})?$/.test(trimmed))throw new Error('Use valor positivo com até duas casas decimais.');
 const v=Number(trimmed.replace(',','.'));
 if(!Number.isFinite(v)||v>1e9)throw new Error('Valor inválido ou superior ao limite.');
 return v;
};
function SourceRow({source,task,canEdit,onSave,onNavigate}:{
 source:SimulationValueSource;task:ProcessTask;canEdit:boolean;
 onSave?:Props['onSaveSourceValue'];onNavigate?:Props['onNavigateToSource'];
}){
 const [draft,setDraft]=useState(String(source.amount.toFixed(2)));
 const [error,setError]=useState('');
 const [saved,setSaved]=useState(false);
 useEffect(()=>{setDraft(source.amount.toFixed(2));setSaved(false);setError('');},[source.id,source.amount,task.id]);
 const changed=draft!==source.amount.toFixed(2);
 const save=()=>{
  if(!onSave||!canEdit)return;
  try{
   const amount=decimal(draft);
   if(source.unit==='%'&&amount>100)throw new Error('Percentual acima de 100%.');
   if(!onSave(task.id,source.id,amount,source.amount)){
    setError('O lançamento foi alterado em outro lugar ou não pôde ser salvo. Atualize e tente novamente.');
    return;
   }
   setError('');setSaved(true);
  }catch(e){setError(e instanceof Error?e.message:'Valor inválido.');}
 };
 const tab=source.section==='Distrato'?'distrato':'admin';
 return <div className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-slate-300 bg-white p-3">
  <div className="flex items-start justify-between gap-2">
   <label htmlFor={'sim-money-'+source.id} className="text-xs font-bold text-slate-800">{source.label}</label>
   {onNavigate&&<button type="button" onClick={()=>onNavigate(task,tab)}
     title={'Abrir campo de origem: '+source.origin}
     className="cursor-pointer rounded px-1 text-[11px] font-semibold text-indigo-700 no-underline hover:bg-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">
     {source.section}
    </button>}
  </div>
  <div className="flex items-center gap-2">
   <input id={'sim-money-'+source.id} aria-label={source.label+' na simulação'} type="number" min="0" step="0.01"
    disabled={!canEdit||!onSave} value={draft} onChange={e=>{setDraft(e.target.value);setSaved(false);setError('');}}
    onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();save();}}}
    className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 disabled:opacity-70"/>
   <span className="text-xs font-semibold text-slate-700">{source.unit||'R$'}</span>
   <button type="button" onClick={save} disabled={!canEdit||!changed||!onSave}
    className="cursor-pointer rounded bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-35">
    Salvar
   </button>
  </div>
  {saved&&<span role="status" className="text-xs text-emerald-800">Alteração registrada no processo. A confirmação da nuvem é acompanhada pelo status de sincronização.</span>}
  {error&&<span role="alert" className="text-xs font-semibold text-rose-800">{error}</span>}
 </div>;
}
export function ProcessSimulationFinancialEditor({task,canEdit,commentModel,onSaveSourceValue,onAddSourceItem,onNavigateToSource}:Props){
 const allFields=simulationValueSources(task);
 // A simulação sempre consulta os lançamentos originais do processo.
 const relevant=(source:SimulationValueSource)=>{
  if(!commentModel)return true;
  const id=source.id.toLowerCase();
  const tax=id.includes('iptu')||id.includes('wastefee')||id.includes('lixo');
  const cost=id.includes('cost')||id.includes('custa')||id.includes('cartorio')||id.includes('inspection');
  if(commentModel==='taxes'||commentModel==='taxes_history')return tax;
  if(commentModel==='all_history'||commentModel==='sentence_history')return false;
  if(commentModel==='payment'||commentModel==='sentence_payment')return false;
  if(['unilateral_without','refund_without','amort_without'].includes(commentModel))return !tax&&!cost;
  if(['unilateral_with','refund_with','amort_with'].includes(commentModel))return tax||cost||id.includes('refund')||id.includes('retention');
  return true;
 };
 const fields=allFields.filter(source=>relevant(source)&&(!commentModel||source.amount!==0));
 const summary=buildFinancialSummary(task);
 const [type,setType]=useState<SimulationNewItem['kind']>('cost');
 const [description,setDescription]=useState('');
 const [period,setPeriod]=useState('');
 const [year,setYear]=useState('');
 const [amount,setAmount]=useState('');
 const [discount,setDiscount]=useState(true);
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const add=()=>{
  if(!onAddSourceItem||!canEdit)return;
  try{
   const value=decimal(amount);
   if(value<=0)throw new Error('Informe um valor maior que zero.');
   const parsedYear=year.trim()?Number(year):undefined;
   const result=onAddSourceItem(task.id,{kind:type,description,period,amount:value,year:parsedYear,discountFromRefund:discount});
   if(!result){setError('Não foi possível registrar o lançamento no processo. Confira permissões e sincronização.');return;}
   setDescription('');setPeriod('');setYear('');setAmount('');setError('');
   setMessage('Lançamento registrado na origem. A confirmação da nuvem ocorre pela sincronização do processo.');
  }catch(e){setError(e instanceof Error?e.message:'Lançamento inválido.');}
 };
 return <section aria-label="Valores vinculados à origem financeira do processo" className="space-y-4 rounded-xl border border-indigo-300 bg-white p-4">
  <header className="flex flex-wrap items-center justify-between gap-3">
   <div><h2 className="text-base font-extrabold text-indigo-950">Valores da Simulação — dados do processo</h2>
    <p className="mt-1 text-xs text-slate-700">A prévia utiliza somente os dados cadastrados no processo. Para o comentário selecionado, aparecem apenas os valores pertinentes e não zerados; nenhuma cópia financeira é criada.</p></div>
   <div className="rounded-lg bg-emerald-50 px-4 py-2 text-right text-xs font-bold text-emerald-950">
    <span className="block">Restituição calculada (somente leitura)</span>
    <strong className="text-lg">R$ {format(summary.provisioned)}</strong>
   </div>
  </header>
  {!canEdit&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-xs font-bold text-amber-900">Edição financeira exige autorização. Os valores abaixo são apenas para consulta.</p>}
  {fields.length===0?<p className="text-sm text-slate-600">Não há lançamentos financeiros pertinentes a este comentário.</p>:
   <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{fields.map(source=>
    <SourceRow key={source.id} source={source} task={task} canEdit={canEdit} onSave={onSaveSourceValue} onNavigate={onNavigateToSource}/>
   )}</div>}
  {task.adminCancellationData&&<details className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
   <summary className="cursor-pointer text-xs font-extrabold text-indigo-950">Adicionar IPTU, custa ou receita ao próprio processo</summary>
   <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
    <label className="text-xs font-semibold text-slate-800">Tipo
     <select value={type} onChange={e=>setType(e.target.value as SimulationNewItem['kind'])} className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-sm">
      <option value="cost">Custa</option><option value="iptu">IPTU por exercício</option><option value="additional">Outra receita</option>
     </select>
    </label>
    <label className="text-xs font-semibold text-slate-800">Descrição
     <input value={description} onChange={e=>setDescription(e.target.value)} maxLength={140} placeholder="Ex.: Taxa de cartório" className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-sm"/>
    </label>
    <label className="text-xs font-semibold text-slate-800">Valor (R$)
     <input value={amount} inputMode="decimal" onChange={e=>setAmount(e.target.value)} placeholder="0,00" className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-sm"/>
    </label>
    <label className="text-xs font-semibold text-slate-800">Período
     <input value={period} onChange={e=>setPeriod(e.target.value)} placeholder="Ex.: 2026" className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-sm"/>
    </label>
    <label className="text-xs font-semibold text-slate-800">Exercício (opcional)
     <input type="number" min="1900" max="2200" value={year} onChange={e=>setYear(e.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-sm"/>
    </label>
    {type==='additional'&&<label className="flex items-center gap-2 text-xs font-semibold text-slate-800"><input type="checkbox" checked={discount} onChange={e=>setDiscount(e.target.checked)}/>Descontar da restituição</label>}
   </div>
   <button type="button" disabled={!canEdit||!onAddSourceItem} onClick={add} className="mt-3 rounded bg-indigo-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-40">Adicionar na origem do processo</button>
   {message&&<p role="status" className="mt-2 text-xs font-semibold text-emerald-800">{message}</p>}
   {error&&<p role="alert" className="mt-2 text-xs font-semibold text-rose-800">{error}</p>}
  </details>}
 </section>;
}

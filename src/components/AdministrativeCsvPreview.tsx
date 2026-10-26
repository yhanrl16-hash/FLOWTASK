import React,{useState} from 'react';
import type {ProcessTask,Stage,User} from '../types';
import {associatedCsvTask,csvDuplicateKeys,csvMoney,csvHeaderKey,type AdministrativeCsvPreview as Preview,type CsvAmountMeaning} from '../utils/administrativeCsv';
import {getAdministrativeRefund} from '../utils/refundDeductions';
const brl=(n:number)=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
type Props={preview:Preview;stages:Stage[];actor:User;existing:ProcessTask[];onImport:(tasks:ProcessTask[])=>Promise<number>;onCancel:()=>void};
export function AdministrativeCsvPreview({preview,stages,actor,existing,onImport,onCancel}:Props){
 const [meaning,setMeaning]=useState<CsvAmountMeaning|''>('');
 const [stageId,setStageId]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState<number|null>(null);
 const stage=stages.find(s=>s.id===stageId&&!s.isFinal&&!s.isCanceled&&!s.isPaymentStage&&!s.isApprovalStage);
 const tasks=meaning&&stage?preview.rows.map(row=>associatedCsvTask(row,preview.headers,stage,actor,meaning)):[];
 const duplicates=csvDuplicateKeys(tasks,existing);
 const negative=tasks.filter(task=>getAdministrativeRefund(task).finalAmount<0);
 const submit=async()=>{
  if(busy||done!==null||!stage||!meaning||!tasks.length||duplicates.length||negative.length)return;
  setBusy(true);setError('');
  try{setDone(await onImport(tasks));}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 return <section aria-label="Prévia de associação do CSV administrativo" className="space-y-3 rounded-xl border border-blue-200 bg-white p-4">
  <h3 className="font-bold text-blue-950">Associação do CSV administrativo</h3>
  <p className="text-sm text-slate-700">{preview.rows.length} registro(s). Confira as associações antes de adicionar novos processos.</p>
  <p className="text-xs text-slate-600">Datas, usuários, status e insumos externos ficam nos dados originais em Dados do cliente. A importação não registra aprovações nem pagamentos. O histórico do FLOWTASK começa na importação.</p>
  <label className="block text-sm font-semibold">O que representa “VALOR DO DISTRATO”?<select aria-label="Significado do valor do distrato" disabled={busy||done!==null} value={meaning} onChange={e=>setMeaning(e.target.value as CsvAmountMeaning|'')} className="mt-1 block w-full rounded border p-2"><option value="">Selecione para conferir o financeiro</option><option value="beforeCharges">Base a restituir antes de IPTU e custas</option><option value="finalRefund">Saldo final do cliente, já descontados IPTU e custas</option></select></label>
  <label className="block text-sm font-semibold">Etapa de entrada no FLOWTASK<select aria-label="Etapa de entrada da importação" disabled={busy||done!==null} value={stageId} onChange={e=>setStageId(e.target.value)} className="mt-1 block w-full rounded border p-2"><option value="">Selecione a etapa para estes registros</option>{stages.filter(s=>!s.isFinal&&!s.isCanceled&&!s.isPaymentStage&&!s.isApprovalStage).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
  <details><summary className="cursor-pointer text-sm font-semibold text-blue-800">Ver associação de todas as colunas ({preview.associations.length})</summary><div className="max-h-64 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">Coluna do CSV</th><th className="p-2">Campo no FLOWTASK</th></tr></thead><tbody>{preview.associations.map((item,i)=><tr key={i} className="border-t"><td className="p-2">{item.header}</td><td className="p-2">{item.destination}</td></tr>)}</tbody></table></div></details>
  <div className="max-h-96 space-y-2 overflow-auto">{preview.rows.map((row,index)=>{
   const get=(name:string)=>row.values[csvHeaderKey(name)]||'',task=tasks[index];
   const reported=csvMoney(get('VALOR A SER PROVISIONADO'),'Provisionado'),refund=task?getAdministrativeRefund(task):null;
   const reportedCosts=csvMoney(get('VALOR DAS CUSTAS'),'Custas');
   const costs=refund?Math.round((refund.chargesGross-(task.adminCancellationData?.iptuPendingAmount||0))*100)/100:null;
   return <article key={row.key} className="rounded border border-slate-200 p-3 text-xs">
    <p className="font-bold">Linha {row.line}: {row.key} · {get('NOME DO CLIENTE')} · Venda {get('VENDA')}</p>
    <p>{row.category} · {get('LOTEAMENTO')} · {get('IDENTIFICADOR')}</p>
    <p>Valor do distrato: {get('VALOR DO DISTRATO')} · IPTU: {get('IPTU EM ABERTO (CLIENTE)')||'não informado'} · Exercícios: {get('ANO REF. IPTU')||'não informado'}</p>
    {refund&&<p className="mt-1 font-semibold">Base: {brl(refund.base)} · IPTU/custas: {brl(refund.chargesGross)} · Provisionado calculado: {brl(refund.finalAmount)}</p>}
    {reported!==undefined&&refund&&Math.round(reported*100)!==Math.round(refund.finalAmount*100)&&<p className="mt-1 text-amber-900">Conferir: provisionado original {brl(reported)} difere do calculado {brl(refund.finalAmount)}. O original será preservado; o financeiro usará o calculado.</p>}
    {reportedCosts!==undefined&&costs!==null&&Math.round(reportedCosts*100)!==Math.round(costs*100)&&<p className="text-amber-900">Conferir: custas totais originais {brl(reportedCosts)} diferem das custas detalhadas {brl(costs)}. O total original não será somado novamente.</p>}
    <ul className="mt-1 list-disc pl-4 text-amber-900">{row.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul>
   </article>;
  })}</div>
  {!!duplicates.length&&<p role="alert" className="text-sm text-red-700">Chaves já existentes: {duplicates.join(', ')}. Nenhum processo será substituído. Remova essas linhas do CSV.</p>}
  {!!negative.length&&<p role="alert" className="text-sm text-red-700">Há saldo negativo. Confira o significado do valor do distrato e os valores antes de importar.</p>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  {done!==null?<p role="status" className="font-semibold text-emerald-800">{done} processo(s) adicionados à base compartilhada.</p>:<div className="flex gap-2"><button type="button" onClick={submit} disabled={busy||!meaning||!stage||!!duplicates.length||!!negative.length} className="rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?'Importando…':'Confirmar associação e importar'}</button><button type="button" onClick={onCancel} disabled={busy} className="rounded border px-3 py-2 text-sm">Cancelar prévia</button></div>}
 </section>;
}

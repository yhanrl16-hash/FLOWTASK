import {SearchableSelect} from './SearchableSelect';
import React,{useState} from 'react';
import type {ProcessTask,Stage,User} from '../types';
import {withAdministrativeCsvProvenance,associatedCsvTask,csvDuplicateKeys,csvRepeatedWorkSaleKeys,csvWorkSaleIdentity,csvNumericValue,csvHeaderKey,csvImportRowErrors,isJudicialAgreementCsv,type CsvImportCategory,type AdministrativeCsvPreview as Preview,type CsvAmountMeaning} from '../utils/administrativeCsv';
import {getAdministrativeRefund} from '../utils/refundDeductions';
import {csvStageLabel,csvStageLabelKey,detectCsvStageColumn,resolveCsvStageLabel,resolveCsvRowStage} from '../utils/csvStageMapping';
import {findDuplicateProcesses,findSimilarProcesses} from '../utils/processDuplicateGuard';
const brl=(n:number)=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
type Props={preview:Preview;stages:Stage[];actor:User;existing:ProcessTask[];onImport:(tasks:ProcessTask[])=>Promise<number>;onCancel:()=>void;categoryOverride?:CsvImportCategory|null;stageColumnIndex?:number|null};
export function AdministrativeCsvPreview({preview,stages,actor,existing,onImport,onCancel,categoryOverride=null,stageColumnIndex}:Props){
 const judicial=isJudicialAgreementCsv(preview.headers);
 const [meaning,setMeaning]=useState<CsvAmountMeaning>('sourceValues');
 // Cada linha deve preservar a própria etapa do CSV. Não aplicar a etapa
 // inicial ou uma escolha global a processos que já possuem estado na planilha.
 const stageColumn=stageColumnIndex===undefined
  ?detectCsvStageColumn(preview.headers,preview.rows.map(row=>row.raw)):stageColumnIndex;
 const [stageOverrides,setStageOverrides]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[imported,setImported]=useState<number[]>([]);
 const stageForRow=(row:Preview['rows'][number]):Stage|undefined=>
  resolveCsvRowStage(row.raw,stageColumn,stages,stageOverrides)||undefined;
 // A prévia é uma lista de novos registros: elimina correspondências fortes
 // com a base e repetições dentro do próprio CSV, mantendo a primeira linha válida.
 const conversionErrors:string[]=[];
 const alreadyImported=new Set(imported);
 const candidates=new Map<number,ProcessTask>();
 const pendingRows:Preview['rows']=[];
 const skippedDuplicates=new Set<number>();
 const similarityWarnings:string[]=[];
 const importedKeys=new Set(preview.rows.filter(row=>alreadyImported.has(row.line)).map(row=>csvHeaderKey(row.key)));
 const existingKeys=new Set(existing.flatMap(task=>[task.csvImport?.key,task.processNumber]
  .filter((key):key is string=>Boolean(key)).map(csvHeaderKey)));
 const keyCounts=new Map<string,number>();
 for(const row of preview.rows){
  if(alreadyImported.has(row.line))continue;
  const key=csvHeaderKey(row.key);
  if(key)keyCounts.set(key,(keyCounts.get(key)||0)+1);
  if(csvImportRowErrors(row,categoryOverride).length){pendingRows.push(row);continue;}
  // A etapa provisória só permite comparar identidades, jamais salvar.
  const stage=stageForRow(row)||stages[0];
  if(!stage){pendingRows.push(row);continue;}
  try{candidates.set(row.line,withAdministrativeCsvProvenance(
   associatedCsvTask(row,preview.headers,stage,actor,meaning,undefined,categoryOverride),preview,row));}
  catch(e){conversionErrors.push((e as Error).message);pendingRows.push(row);}
 }
 const saleCounts=new Map<string,number>();
 for(const task of candidates.values()){
  const sale=csvWorkSaleIdentity(task);
  if(sale)saleCounts.set(sale,(saleCounts.get(sale)||0)+1);
 }
 const repeatedSales=new Set(csvRepeatedWorkSaleKeys([...candidates.values()]));
 const accepted:ProcessTask[]=[];
 const includedRows:Preview['rows']=[];
 for(const row of preview.rows){
  if(alreadyImported.has(row.line))continue;
  const key=csvHeaderKey(row.key),task=candidates.get(row.line);
  if(key&&(existingKeys.has(key)||importedKeys.has(key)||(keyCounts.get(key)||0)>1)){
   skippedDuplicates.add(row.line);continue;
  }
  if(!task)continue;
  const sale=csvWorkSaleIdentity(task);
  if((sale&&(saleCounts.get(sale)||0)>1)||repeatedSales.has(task.processNumber)||
     csvDuplicateKeys([task],existing).length||findDuplicateProcesses(task,existing,stages).length){
   skippedDuplicates.add(row.line);continue;
  }
  const similar=findSimilarProcesses(task,existing,stages)
   .filter(match=>!match.requiresBlock).slice(0,2);
  if(similar.length)similarityWarnings.push('Linha '+row.line+': conferir possível semelhança com '+similar.map(match=>match.task.processNumber).join(', '));
  accepted.push(task);includedRows.push(row);
 }
 const visibleRows=[...includedRows,...pendingRows.filter(row=>!skippedDuplicates.has(row.line))]
  .sort((a,b)=>a.line-b.line);
 const selected=includedRows.filter(row=>Boolean(stageForRow(row)));
 const unresolvedRows=includedRows.filter(row=>!stageForRow(row));
 const stageLabels=[...new Map(visibleRows.map(row=>{
  const label=csvStageLabel(row.raw,stageColumn);
  return [csvStageLabelKey(label),label] as const;
 })).entries()];
 const tasks=accepted.filter(task=>selected.some(row=>row.line===task.csvImport?.line));
 const ready=tasks;
 const negative=meaning==='sourceValues'?[]:ready.filter(task=>getAdministrativeRefund(task).finalAmount<0);
 const batch=ready;
 const submit=async()=>{
  if(busy||stageColumn===null||!batch.length||negative.length)return;
  setBusy(true);setError('');
  try{const created=await onImport(batch);if(created!==batch.length)throw Error(`Importação parcial: ${created} de ${batch.length} registros informados como salvos. Confira antes de repetir.`);setImported(previous=>[...previous,...batch.map(t=>t.csvImport!.line!)]);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 const downloadReview=()=>{
  const rows=[['Linha','Pendências',...preview.headers],...visibleRows.map(r=>[String(r.line),[
    ...csvImportRowErrors(r,categoryOverride),
    ...(stageForRow(r)?[]:['Etapa do CSV não associada a uma etapa do FLOWTASK.']),
    ...r.warnings
   ].join(' | '),...r.raw])];
  const csv=rows.map(r=>r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='flowtask-revisao-importacao.csv';a.click();URL.revokeObjectURL(url);
 };
 return <section aria-label="Prévia de associação do CSV administrativo" className="space-y-3 rounded-xl border border-blue-200 bg-white p-4">
  <h3 className="font-bold text-blue-950">Associação do CSV administrativo</h3>
  <p className="text-xs text-slate-600">O número PROC do ano e sua sequência serão reservados ao confirmar no Firestore. A chave do CSV permanece como referência externa.</p>
  <p className="text-sm">Cabeçalho identificado na linha {preview.headerLine}. {preview.rows.length} registro(s) analisado(s). {skippedDuplicates.size} repetido(s) excluído(s) da lista; {visibleRows.length} ainda não cadastrado(s), sendo {ready.length} pronto(s) para inclusão. {preview.skippedLines.length} linha(s) vazia(s) ignorada(s).</p>
  {!!preview.preamble.length&&<p className="text-xs text-slate-600">As instruções anteriores ao cabeçalho são preservadas como referência, sem criar processos nem alterar prazos ou responsáveis.</p>}
  <p className="text-xs text-slate-600">Somente dados disponíveis são aproveitados. Dados ausentes ou inválidos ficam pendentes. Não são criados pagamentos, aprovações, parcelas ou datas externas que não constem do arquivo.</p>
  {judicial?<p className="text-xs font-semibold">Acordo Jurídico: valores, percentuais, parcelas e datas serão preservados como dados originais, sem gerar cálculos, pagamentos ou aprovações automaticamente.</p>:<label className="block text-sm font-semibold">Tratamento dos valores<SearchableSelect aria-label="Significado do valor do distrato" disabled={busy} value={meaning} onChange={e=>setMeaning(e.target.value as CsvAmountMeaning)} className="mt-1 block w-full rounded border p-2"><option value="sourceValues">Preservar os valores do arquivo, sem recalcular</option><option value="beforeCharges">Recalcular: valor do distrato é base antes de IPTU/custas</option><option value="finalRefund">Recalcular: valor do distrato é saldo final</option></SearchableSelect></label>}
  <section className="space-y-2 rounded-lg border border-indigo-300 bg-indigo-50 p-3" aria-label="Etapas de cada linha do CSV">
   <h4 className="text-sm font-bold text-indigo-950">Etapa atual informada na planilha</h4>
   {stageColumn===null?(
    <p role="alert" className="text-xs font-bold text-rose-900">
     Coluna de etapa não identificada. Selecione no mapeamento acima a coluna do CSV que contém a etapa antes de importar.
    </p>
   ):(
    <>
     <p className="text-xs text-indigo-900">Coluna utilizada: {preview.headers[stageColumn]||'Coluna '+(stageColumn+1)}. Cada linha entra na etapa indicada no próprio CSV. Valores sem correspondência exata exigem associação manual.</p>
     {stageLabels.map(([key,value])=>{
      const recognized=resolveCsvStageLabel(value,stages);
      const chosen=stageOverrides[key]??recognized?.id??'';
      return <label key={key} className={`block rounded-lg border p-2 text-xs ${chosen?'border-emerald-300 bg-white':'border-amber-400 bg-amber-50'}`}>
       <span className="block font-semibold text-slate-900">
        Etapa no CSV: {value||'Sem etapa nesta linha'}
        {recognized&&stageOverrides[key]===undefined?' (identificada automaticamente)':''}
       </span>
       <SearchableSelect aria-label={`Etapa FLOWTASK correspondente a ${value||'valor vazio'}`}
        disabled={busy} value={chosen} onChange={event=>setStageOverrides(previous=>({...previous,[key]:event.target.value}))}
        className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-slate-900">
        <option value="">Selecione a etapa correspondente no FLOWTASK</option>
        {stages.map(stage=><option key={stage.id} value={stage.id}>{stage.name}</option>)}
       </SearchableSelect>
      </label>;
     })}
     {!!unresolvedRows.length&&<p role="alert" className="text-xs font-bold text-amber-950">
      {unresolvedRows.length} linha(s) ainda sem etapa correspondente. Selecione a etapa adequada para importar essas linhas. As linhas já associadas podem ser incluídas agora.
     </p>}
    </>
   )}
  </section>
  <details><summary className="cursor-pointer text-sm font-semibold text-blue-800">Ver associação de todas as colunas ({preview.associations.length})</summary><div className="max-h-64 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">Coluna do CSV</th><th className="p-2">Campo no FLOWTASK</th></tr></thead><tbody>{preview.associations.map((item,i)=><tr key={i} className="border-t"><td className="p-2">{item.header}</td><td className="p-2">{item.destination}</td></tr>)}</tbody></table></div></details>
  <div className="max-h-96 space-y-2 overflow-auto">{visibleRows.slice(0,200).map(row=>{
   const get=(name:string)=>row.values[csvHeaderKey(name)]||'',task=tasks.find(t=>t.csvImport?.line===row.line),refund=task&&!judicial?getAdministrativeRefund(task):null;
   const effectiveErrors=csvImportRowErrors(row,categoryOverride);
   return <article key={row.line} className="rounded border p-3 text-xs"><p className="font-bold">Linha {row.line}: {row.key||'Sem chave'} · {get('NOME DO CLIENTE')||'Cliente não informado'} · Venda {get('VENDA')||'não informada'}</p><p>{get(judicial?'Tipo de Acordo':'TIPO DO DISTRATO')||'Tipo não informado'} · {get('LOTEAMENTO')} · {get('IDENTIFICADOR')}</p>
    <p className="font-semibold text-indigo-900">Categoria de destino: {categoryOverride||row.category||'Não identificada'}</p>
    <p className={`font-semibold ${stageForRow(row)?'text-emerald-900':'text-amber-900'}`}>
     Etapa da planilha: {csvStageLabel(row.raw,stageColumn)||'não informada'} · Etapa no FLOWTASK: {stageForRow(row)?.name||'Seleção necessária'}
    </p>
    {categoryOverride&&categoryOverride!==row.category&&<p className="text-amber-800">Categoria do arquivo: {row.category||'não identificada'}. Original preservado.</p>}
    {judicial?<p>Pago nominal: {get('Valor pago nominal')||'não informado'} · Restituído: {get('Valor Restituído')||'não informado'} · Honorários: {get('Valor Honorários Advocatícios')||'não informado'} · Desconto IPTU: {get('Valor desconto - IPTU')||'não informado'}</p>:<p>Distrato: {get('VALOR DO DISTRATO')||'não informado'} · IPTU: {get('IPTU EM ABERTO (CLIENTE)')||'não informado'} · Custas: {get('VALOR DAS CUSTAS')||'não informado'} · Provisionado: {get('VALOR A SER PROVISIONADO')||'não informado'}</p>}
    {refund&&meaning!=='sourceValues'&&<p>Provisionado recalculado: {brl(refund.finalAmount)}</p>}
    {imported.includes(row.line)&&<p className="font-bold text-emerald-800">Importado.</p>}
    {!!effectiveErrors.length&&<ul className="list-disc pl-4 text-red-800">{effectiveErrors.map((message,i)=><li key={i}>{message}</li>)}</ul>}
    <ul className="list-disc pl-4 text-amber-900">{row.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul>
   </article>;
  })}</div>
  {visibleRows.length>200&&<p className="text-xs text-slate-600">Exibindo as primeiras 200 linhas na prévia; as demais seguem disponíveis nos lotes e no CSV de pendências.</p>}
  {!!skippedDuplicates.size&&<p role="status" className="text-xs font-semibold text-emerald-900">{skippedDuplicates.size} processo(s) repetido(s) identificado(s) e omitido(s) automaticamente. Nenhum registro existente será sobrescrito.</p>}
  {!!similarityWarnings.length&&<details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"><summary className="cursor-pointer font-bold">Conferir possíveis semelhanças ({similarityWarnings.length})</summary><ul className="mt-2 list-disc pl-4">{similarityWarnings.map((message,index)=><li key={index}>{message}</li>)}</ul></details>}
  {!visibleRows.length&&<p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">Nenhum processo novo encontrado neste CSV.</p>}
  {!!conversionErrors.length&&<p role="alert" className="text-xs text-red-700">{conversionErrors.join(' ')}</p>}
  {!!negative.length&&<p role="alert" className="text-xs text-red-700">Há saldo recalculado negativo. Use preservar valores do arquivo ou confira os lançamentos.</p>}
  {!!imported.length&&<p role="status" className="font-semibold text-emerald-800">{imported.length} processo(s) adicionados à base compartilhada.</p>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  {ready.length>0&&<p className="text-xs">Todos os {ready.length} registros prontos serão enviados em uma única confirmação, um processo por linha. Registros com erros, duplicidades ou etapa não definida não serão cadastrados nesta confirmação.</p>}
  <div className="flex flex-wrap gap-2"><button type="button" onClick={submit} disabled={busy||stageColumn===null||!batch.length||!!negative.length} className="rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?'Importando…':`Confirmar associação e importar (${batch.length})`}</button><button type="button" onClick={downloadReview} disabled={busy} className="rounded border px-3 py-2 text-sm">Baixar pendências CSV</button><button type="button" onClick={onCancel} disabled={busy} className="rounded border px-3 py-2 text-sm">Fechar prévia</button></div>
 </section>;
}

import {SearchableSelect} from './SearchableSelect';
import React,{useState} from 'react';
import type {ProcessTask,Stage,User} from '../types';
import {withAdministrativeCsvProvenance,associatedCsvTask,csvDuplicateKeys,csvRepeatedWorkSaleKeys,csvNumericValue,csvHeaderKey,csvImportRowErrors,type CsvImportCategory,type AdministrativeCsvPreview as Preview,type CsvAmountMeaning} from '../utils/administrativeCsv';
import {getAdministrativeRefund} from '../utils/refundDeductions';
import {csvStageLabel,csvStageLabelKey,detectCsvStageColumn,resolveCsvStageLabel} from '../utils/csvStageMapping';
import {importedDuplicateReview} from '../utils/processDuplicateReview';
const brl=(n:number)=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
type Props={preview:Preview;stages:Stage[];actor:User;existing:ProcessTask[];onImport:(tasks:ProcessTask[])=>Promise<number>;onCancel:()=>void;categoryOverride?:CsvImportCategory|null;stageColumnIndex?:number|null};
export function AdministrativeCsvPreview({preview,stages,actor,existing,onImport,onCancel,categoryOverride=null,stageColumnIndex}:Props){
 const [meaning,setMeaning]=useState<CsvAmountMeaning>('sourceValues');
 // Cada linha deve preservar a própria etapa do CSV. Não aplicar a etapa
 // inicial ou uma escolha global a processos que já possuem estado na planilha.
 const stageColumn=stageColumnIndex===undefined
  ?detectCsvStageColumn(preview.headers,preview.rows.map(row=>row.raw)):stageColumnIndex;
 const [stageOverrides,setStageOverrides]=useState<Record<string,string>>({});
 const [choices,setChoices]=useState<Record<string,number>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[imported,setImported]=useState<number[]>([]);
 const stageForRow=(row:Preview['rows'][number]):Stage|undefined=>{
  if(stageColumn===null)return undefined;
  const stageText=csvStageLabel(row.raw,stageColumn);
  const override=stageOverrides[csvStageLabelKey(stageText)];
  return override!==undefined?stages.find(stage=>stage.id===override):
   resolveCsvStageLabel(stageText,stages)||undefined;
 };
 const groups=new Map<string,typeof preview.rows>();
 for(const row of preview.rows){const key=csvHeaderKey(row.key);groups.set(key,[...(groups.get(key)||[]),row]);}
 const selected=preview.rows.filter(row=>!csvImportRowErrors(row,categoryOverride).length&&!imported.includes(row.line)&&((groups.get(csvHeaderKey(row.key))?.length||0)===1||choices[csvHeaderKey(row.key)]===row.line));
 const conversionErrors:string[]=[];
 const unresolvedRows=selected.filter(row=>!stageForRow(row));
 const stageLabels=[...new Map(preview.rows.filter(row=>!imported.includes(row.line))
  .map(row=>{const label=csvStageLabel(row.raw,stageColumn);
   return [csvStageLabelKey(label),label] as const;})).entries()];
 const tasks=selected.flatMap(row=>{
  const stage=stageForRow(row);
  if(!stage)return [];
  try{return [withAdministrativeCsvProvenance(associatedCsvTask(row,preview.headers,stage,actor,meaning,undefined,categoryOverride),preview,row)];
  }catch(e){conversionErrors.push((e as Error).message);return [];}
 });
 const duplicates=new Set(csvDuplicateKeys(tasks,existing));
 const repeatedWorkSales=new Set(csvRepeatedWorkSaleKeys(tasks));
 const duplicateReview=importedDuplicateReview(tasks,existing);
 const ready=tasks.filter(task=>!duplicates.has(task.processNumber)&&!repeatedWorkSales.has(task.processNumber)&&!duplicateReview.blockedIds.has(task.id));
 const negative=meaning==='sourceValues'?[]:ready.filter(task=>getAdministrativeRefund(task).finalAmount<0);
 const batch=ready.slice(0,100);
 const submit=async()=>{
  if(busy||stageColumn===null||unresolvedRows.length||!batch.length||negative.length)return;
  setBusy(true);setError('');
  try{const created=await onImport(batch);if(created!==batch.length)throw Error(`Importação parcial: ${created} de ${batch.length} registros informados como salvos. Confira antes de repetir.`);setImported(previous=>[...previous,...batch.map(t=>t.csvImport!.line!)]);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 const downloadReview=()=>{
  const rows=[['Linha','Pendências',...preview.headers],...preview.rows.filter(r=>!imported.includes(r.line)).map(r=>[String(r.line),[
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
  <p className="text-sm">Cabeçalho identificado na linha {preview.headerLine}. {preview.rows.length} registro(s), {preview.skippedLines.length} linha(s) de modelo vazias ignoradas. {ready.length} pronto(s) para inclusão.</p>
  {!!preview.preamble.length&&<p className="text-xs text-slate-600">As instruções anteriores ao cabeçalho são preservadas como referência, sem criar processos nem alterar prazos ou responsáveis.</p>}
  <p className="text-xs text-slate-600">Somente dados disponíveis são aproveitados. Dados ausentes ou inválidos ficam pendentes. Não são criados pagamentos, aprovações, parcelas ou datas externas que não constem do arquivo.</p>
  <label className="block text-sm font-semibold">Tratamento dos valores<SearchableSelect aria-label="Significado do valor do distrato" disabled={busy} value={meaning} onChange={e=>setMeaning(e.target.value as CsvAmountMeaning)} className="mt-1 block w-full rounded border p-2"><option value="sourceValues">Preservar os valores do arquivo, sem recalcular</option><option value="beforeCharges">Recalcular: valor do distrato é base antes de IPTU/custas</option><option value="finalRefund">Recalcular: valor do distrato é saldo final</option></SearchableSelect></label>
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
      {unresolvedRows.length} linha(s) ainda sem etapa correspondente. Selecione a etapa adequada para cada valor do CSV antes de importar.
     </p>}
    </>
   )}
  </section>
  {[...groups].filter(([,rows])=>rows.length>1).map(([key,rows])=><label key={key} className="block rounded border border-amber-200 bg-amber-50 p-2 text-xs">Chave repetida {rows[0].key}: escolha uma ocorrência (as outras ficam preservadas como referência)<SearchableSelect aria-label={`Ocorrência da chave ${rows[0].key}`} value={choices[key]||''} disabled={busy} onChange={e=>setChoices(previous=>({...previous,[key]:Number(e.target.value)}))} className="mt-1 block w-full rounded border p-2"><option value="">Não importar este grupo por enquanto</option>{rows.map(row=><option key={row.line} value={row.line} disabled={!!csvImportRowErrors(row,categoryOverride).length}>Linha {row.line} — {row.values[csvHeaderKey('NOME DO CLIENTE')]||'Cliente não informado'} — Provisionado: {row.values[csvHeaderKey('VALOR A SER PROVISIONADO')]||'não informado'}{csvImportRowErrors(row,categoryOverride).length?' — pendente':''}</option>)}</SearchableSelect></label>)}
  <details><summary className="cursor-pointer text-sm font-semibold text-blue-800">Ver associação de todas as colunas ({preview.associations.length})</summary><div className="max-h-64 overflow-auto"><table className="w-full text-left text-xs"><thead><tr><th className="p-2">Coluna do CSV</th><th className="p-2">Campo no FLOWTASK</th></tr></thead><tbody>{preview.associations.map((item,i)=><tr key={i} className="border-t"><td className="p-2">{item.header}</td><td className="p-2">{item.destination}</td></tr>)}</tbody></table></div></details>
  <div className="max-h-96 space-y-2 overflow-auto">{preview.rows.slice(0,200).map(row=>{
   const get=(name:string)=>row.values[csvHeaderKey(name)]||'',task=tasks.find(t=>t.csvImport?.line===row.line),refund=task?getAdministrativeRefund(task):null;
   const effectiveErrors=csvImportRowErrors(row,categoryOverride);
   return <article key={row.line} className="rounded border p-3 text-xs"><p className="font-bold">Linha {row.line}: {row.key||'Sem chave'} · {get('NOME DO CLIENTE')||'Cliente não informado'} · Venda {get('VENDA')||'não informada'}</p><p>{get('TIPO DO DISTRATO')||'Tipo não informado'} · {get('LOTEAMENTO')} · {get('IDENTIFICADOR')}</p>
    <p className="font-semibold text-indigo-900">Categoria de destino: {categoryOverride||row.category||'Não identificada'}</p>
    <p className={`font-semibold ${stageForRow(row)?'text-emerald-900':'text-amber-900'}`}>
     Etapa da planilha: {csvStageLabel(row.raw,stageColumn)||'não informada'} · Etapa no FLOWTASK: {stageForRow(row)?.name||'Seleção necessária'}
    </p>
    {categoryOverride&&categoryOverride!==row.category&&<p className="text-amber-800">Categoria do arquivo: {row.category||'não identificada'}. Original preservado.</p>}
    <p>Distrato: {get('VALOR DO DISTRATO')||'não informado'} · IPTU: {get('IPTU EM ABERTO (CLIENTE)')||'não informado'} · Custas: {get('VALOR DAS CUSTAS')||'não informado'} · Provisionado: {get('VALOR A SER PROVISIONADO')||'não informado'}</p>
    {refund&&meaning!=='sourceValues'&&<p>Provisionado recalculado: {brl(refund.finalAmount)}</p>}
    {imported.includes(row.line)&&<p className="font-bold text-emerald-800">Importado.</p>}
    {!!effectiveErrors.length&&<ul className="list-disc pl-4 text-red-800">{effectiveErrors.map((message,i)=><li key={i}>{message}</li>)}</ul>}
    <ul className="list-disc pl-4 text-amber-900">{row.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul>
   </article>;
  })}</div>
  {preview.rows.length>200&&<p className="text-xs text-slate-600">Exibindo as primeiras 200 linhas na prévia; as demais seguem disponíveis nos lotes e no CSV de pendências.</p>}
  {!!duplicates.size&&<p role="status" className="text-xs text-amber-900">Já existentes, preservados: {[...duplicates].join(', ')}. As demais chaves podem ser importadas.</p>}
  {!!repeatedWorkSales.size&&<p role="alert" className="text-xs font-semibold text-amber-900">Obra + Venda repetidas no arquivo: {[...repeatedWorkSales].join(', ')}. Nenhuma dessas linhas será importada. Revise as ocorrências antes de continuar.</p>}
  {!!duplicateReview.details.length&&<details className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"><summary className="cursor-pointer font-bold">Conferir processos possivelmente repetidos ({duplicateReview.details.length})</summary><ul className="mt-2 list-disc space-y-1 pl-4">{duplicateReview.details.map((detail,i)=><li key={i}>{detail}</li>)}</ul><p className="mt-2">Essas ocorrências foram bloqueadas nesta importação. Confira a Obra, Venda e os registros existentes antes de corrigir a origem.</p></details>}
  {!!conversionErrors.length&&<p role="alert" className="text-xs text-red-700">{conversionErrors.join(' ')}</p>}
  {!!negative.length&&<p role="alert" className="text-xs text-red-700">Há saldo recalculado negativo. Use preservar valores do arquivo ou confira os lançamentos.</p>}
  {!!imported.length&&<p role="status" className="font-semibold text-emerald-800">{imported.length} processo(s) adicionados à base compartilhada.</p>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  {ready.length>100&&<p className="text-xs">Até 100 por confirmação. Os demais continuam na prévia para o próximo lote.</p>}
  <div className="flex flex-wrap gap-2"><button type="button" onClick={submit} disabled={busy||stageColumn===null||!!unresolvedRows.length||!batch.length||!!negative.length} className="rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">{busy?'Importando…':`Confirmar associação e importar (${batch.length})`}</button><button type="button" onClick={downloadReview} disabled={busy} className="rounded border px-3 py-2 text-sm">Baixar pendências CSV</button><button type="button" onClick={onCancel} disabled={busy} className="rounded border px-3 py-2 text-sm">Fechar prévia</button></div>
 </section>;
}

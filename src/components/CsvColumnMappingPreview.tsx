import {SearchableSelect} from './SearchableSelect';
import {AdministrativeCsvPreview} from './AdministrativeCsvPreview';
import React,{useMemo,useState} from 'react';
import {detectCsvStageColumn} from '../utils/csvStageMapping';
import type {ProcessTask,Stage,User} from '../types';
import {
 csvAssociationsForHeaders,isJudicialAgreementCsv,csvHeaderKey,readAdministrativeCsv,repairCsvText,
 csvHeaderCandidates,suggestCsvHeaderLine,defaultCsvColumnMapping,inspectAdministrativeCsv,
 type CsvColumnMapping,type CsvImportCategory,
} from '../utils/administrativeCsv';

type Props={
 text:string;
 separator:'auto'|','|';';
 stages:Stage[];
 actor:User;
 existing:ProcessTask[];
 onImport:(tasks:ProcessTask[])=>Promise<number>;
 onCancel:()=>void;
};

/** Mapeamento explícito do arquivo recebido, antes de criar qualquer processo. */
export function CsvColumnMappingPreview({text,separator,stages,actor,existing,onImport,onCancel}:Props){
 const rows=useMemo(()=>readAdministrativeCsv(text,separator),[text,separator]);
 const initialLine=useMemo(()=>suggestCsvHeaderLine(rows),[rows]);
 const [selection,setSelection]=useState<{line:number;mapping:CsvColumnMapping;stageColumn:number|null}>(()=>({
  line:initialLine,
  mapping:defaultCsvColumnMapping(rows[initialLine-1]||[]),
  stageColumn:detectCsvStageColumn(rows[initialLine-1]||[],rows.slice(initialLine))
 }));
 const [category,setCategory]=useState<'auto'|CsvImportCategory>('auto');
 const [locked,setLocked]=useState(false),[importing,setImporting]=useState(false);
 const headers=rows[selection.line-1]||[];
 const judicial=isJudicialAgreementCsv(headers);
 const associations=csvAssociationsForHeaders(headers);
 const headerOptions=csvHeaderCandidates(rows);
 const associated=Object.keys(selection.mapping).length;
 const effectiveCategory=judicial||category==='auto'?null:category;
 const state=useMemo(()=>{
  try{return {preview:inspectAdministrativeCsv(text,separator,{headerLine:selection.line,mapping:selection.mapping}),error:''};}
  catch(error){return {preview:null,error:error instanceof Error?error.message:String(error)};}
 },[text,separator,selection]);
 const resetMapping=()=>setSelection(current=>({...current,mapping:defaultCsvColumnMapping(headers),stageColumn:detectCsvStageColumn(headers,rows.slice(current.line))}));
 const importMapped=async(tasks:ProcessTask[])=>{
  setImporting(true);
  try{
   const count=await onImport(tasks);
   if(count>0)setLocked(true);
   return count;
  }finally{setImporting(false);}
 };
 const key=String(selection.line)+'|'+category+'|'+String(selection.stageColumn)+'|'+Object.entries(selection.mapping).sort(([a],[b])=>a.localeCompare(b)).map(([field,index])=>field+':'+index).join('|');
 return <section aria-label="Relacionar colunas do CSV aos campos do FLOWTASK" className="space-y-4 rounded-xl border border-indigo-200 bg-white p-4">
  <header>
   <h3 className="font-bold text-indigo-950">Relacionar colunas da planilha ao FLOWTASK</h3>
   <p className="mt-1 text-xs text-slate-600">Primeira coluna: campo de destino no FLOWTASK. Segunda coluna: escolha o título detectado no CSV enviado. Colunas sem relação permanecem no arquivo original. Nenhum processo é alterado antes da confirmação.</p>
  </header>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="block text-sm font-semibold">Linha que contém os cabeçalhos
    <SearchableSelect aria-label="Linha de cabeçalhos do CSV" className="mt-1 w-full rounded border p-2" disabled={locked||importing} value={selection.line} onChange={event=>{
     const line=Number(event.target.value);
     setSelection({line,mapping:defaultCsvColumnMapping(rows[line-1]||[]),
      stageColumn:detectCsvStageColumn(rows[line-1]||[],rows.slice(line))});
    }}>
     {headerOptions.map(line=><option key={line} value={line}>Linha {line}: {(rows[line-1]||[]).filter(Boolean).slice(0,3).map(repairCsvText).join(' · ').slice(0,110)}</option>)}
    </SearchableSelect>
   </label>
   {judicial?<p className="text-sm font-semibold">Categoria dos processos importados: Acordo Jurídico (modelo exclusivo)</p>:<label className="block text-sm font-semibold">Categoria dos processos importados
    <SearchableSelect aria-label="Categoria de destino do CSV" className="mt-1 w-full rounded border p-2" disabled={locked||importing} value={category} onChange={event=>setCategory(event.target.value as typeof category)}>
     <option value="auto">Usar categoria informada no CSV</option>
     <option value="Distrato Unilateral">Distrato Unilateral</option>
     <option value="Distrato Bilateral">Distrato Bilateral</option>
    </SearchableSelect>
   </label>}
  </div>
  <p className="text-xs text-slate-600">Arquivo: {headers.length} coluna(s) identificada(s). {associated} campo(s) associados automaticamente ou manualmente. {effectiveCategory?'A categoria escolhida será aplicada a todos os registros importados.':'Sem categoria manual, o tipo precisa estar identificado no arquivo.'}</p>
  <div className={`space-y-2 rounded-lg border p-3 ${selection.stageColumn===null?'border-amber-400 bg-amber-50':'border-emerald-300 bg-emerald-50'}`}>
   <label className="block text-sm font-bold text-slate-900">
    Coluna que contém a etapa atual do processo no CSV *
    <SearchableSelect aria-label="Coluna do CSV com a etapa do processo" className="mt-1 w-full rounded border border-slate-300 bg-white p-2 text-slate-900"
     disabled={locked||importing} value={selection.stageColumn===null?'':String(selection.stageColumn)}
     onChange={event=>setSelection(previous=>({...previous,stageColumn:event.target.value===''?null:Number(event.target.value)}))}>
     <option value="">Selecione a coluna que informa a etapa</option>
     {headers.map((header,index)=><option key={index} value={index}>{index+1}. {repairCsvText(header)||'Coluna sem título'}</option>)}
    </SearchableSelect>
   </label>
   {selection.stageColumn===null?(
    <p role="alert" className="text-xs font-bold text-amber-950">
     Não foi possível identificar com segurança a coluna da etapa. Selecione acima a coluna correspondente da planilha para habilitar a importação.
    </p>
   ):(
    <p role="status" className="text-xs font-semibold text-emerald-950">
     Etapa obtida da coluna {selection.stageColumn+1}: {repairCsvText(headers[selection.stageColumn])||'Sem título'}.
     Cada linha será vinculada à sua própria etapa. Valores desconhecidos devem ser associados a uma etapa do FLOWTASK na prévia.
    </p>
   )}
  </div>
  {locked&&<p role="status" className="text-xs font-semibold text-emerald-800">Já houve importação com esta associação. Para evitar inconsistências nos lotes, a escolha foi bloqueada; envie o arquivo novamente para criar outra associação.</p>}
  <div className="max-h-80 overflow-auto rounded-lg border border-slate-300">
   <table className="w-full table-fixed text-left text-xs">
    <thead className="sticky top-0 bg-slate-900 text-white"><tr><th className="w-1/2 p-2">Campo FLOWTASK</th><th className="w-1/2 p-2">Coluna da planilha enviada</th></tr></thead>
    <tbody>{associations.map(([label,destination])=>{
     const field=csvHeaderKey(label),selected=selection.mapping[field];
     return <tr key={field} className="border-t border-slate-200 align-top">
      <td className="p-2"><strong className="text-slate-900">{label}</strong><span className="mt-1 block text-slate-500">{destination}</span></td>
      <td className="p-2">
       <SearchableSelect aria-label={'Coluna do CSV para '+label} className="w-full min-w-0 rounded border border-slate-300 bg-white p-2 text-slate-900" value={selected===undefined?'':String(selected)} disabled={locked||importing} onChange={event=>{
        const value=event.target.value;
        setSelection(current=>{
         const mapping={...current.mapping};
         if(value==='')delete mapping[field];else mapping[field]=Number(value);
         return {...current,mapping};
        });
       }}>
        <option value="">Não associar</option>
        {headers.map((header,index)=><option key={index} value={index}>{index+1}. {repairCsvText(header)||'Coluna sem título'}</option>)}
       </SearchableSelect>
      </td>
     </tr>;
    })}</tbody>
   </table>
  </div>
  <button type="button" disabled={locked||importing} onClick={resetMapping} className="rounded border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40">Restaurar associações automáticas</button>
  {state.error&&<p role="alert" className="text-sm font-semibold text-red-700">{state.error}</p>}
  {state.preview&&<AdministrativeCsvPreview key={key} preview={state.preview} stages={stages} actor={actor} existing={existing} onImport={importMapped} onCancel={onCancel} categoryOverride={effectiveCategory} stageColumnIndex={selection.stageColumn}/>}
 </section>;
}

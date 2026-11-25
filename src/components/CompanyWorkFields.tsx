import {SearchableSelect} from './SearchableSelect';
import React from 'react';
import {canonicalCompanyLoteamento,companyKey,findCompanyWork,findCompanyWorkByLoteamento,getCompanyWorks,lookupWorkCode} from '../services/companyWorks';
import type {CompanyWork} from '../services/companyWorks';
import {useFormCatalog} from './ConfiguredProcessFields';
import {formatCpfCnpj} from '../utils/cpfCnpj';
import {LoteamentoSelect} from './LoteamentoSelect';
import {getLoteamentoOptions} from '../services/formCatalog';

type SelectProps={kind:'company'|'workCode';value:string;onChange:(value:string)=>void;className?:string;ariaLabel?:string};
export function CompanyWorkSelect({kind,value,onChange,className,ariaLabel}:SelectProps){
 const catalog=useFormCatalog();
 const key=kind==='company'?'companySpe':'enterprise';
 void catalog; // Subscribe to updated catalog in this component.
 const rows=getCompanyWorks().map(row=>({value:row[kind],label:kind==='company'?`${row.company} — ${row.city}/${row.uf} · ${row.workCode}`:`${row.workCode} — ${row.city}/${row.uf} · ${row.loteamento||row.company}`}));
 const values=new Set(rows.map(row=>row.value));
 // Legacy free-text options have no municipality and are not advertised as configured works.
 if(value&&!values.has(value))rows.unshift({value,label:`${value} (valor existente/importado)`});
 return <SearchableSelect data-collab-field={key} aria-label={ariaLabel||(kind==='company'?'Empresa / SPE':'Obra / Empreendimento')} value={value} onChange={e=>onChange(e.target.value)} className={className||'w-full rounded-lg border border-slate-300 bg-white p-2 text-xs'}>
  <option value="">{kind==='company'?'Selecione a empresa (opcional)':'Selecione a obra (opcional)'}</option>
  {rows.map(row=><option key={row.value} value={row.value}>{row.label}</option>)}
 </SearchableSelect>;
}
/** Identifies an associated obra code from a configured lot name, e.g. JARDIM EUROPA (P4). */
export function workForLoteamento(name:string):CompanyWork|undefined {
 return findCompanyWorkByLoteamento(name);
}
export function loteamentoForWork(code:string, options:string[]=getLoteamentoOptions()):string|undefined {
 const row=findCompanyWork(code,'workCode');
 if(!row)return undefined;
 return options.find(name=>companyKey(canonicalCompanyLoteamento(name))===companyKey(row.loteamento||''));
}
export function CompanyWorkFields({company,work,loteamento,onLoteamentoChange,onCompanyChange,onWorkChange,onSelect,onCorrect}:{company:string;work:string;loteamento:string;onLoteamentoChange:(value:string)=>void;onCompanyChange:(value:string)=>void;onWorkChange:(value:string)=>void;onSelect:(row:CompanyWork)=>void;onCorrect?:(row:CompanyWork)=>void}){
 const selected=findCompanyWork(company,'company');
 const workCode=lookupWorkCode(work);
 const lotWork=workForLoteamento(loteamento||work);
 const canCorrect=Boolean(lotWork&&(lotWork.workCode!==work||lotWork.company!==company||lotWork.loteamento!==loteamento||onCorrect));
 // Conferir vínculos cadastrados, sem mudar automaticamente valores históricos.
 const mismatch=Boolean(selected&&workCode&&companyKey(selected.workCode.replace(/[^A-Z0-9]/gi,''))!==companyKey(workCode)); 
 const displayLoteamento=loteamento||'';
 const chooseLoteamento=(value:string)=>{
   const row=workForLoteamento(value);
   onLoteamentoChange(row?.loteamento||value);
   if(row)onSelect(row);
   // Preserve existing code/empresa for custom loteamentos that lack a verified mapping.
 };
 const chooseCompany=(value:string)=>{
   const row=findCompanyWork(value,'company');
   if(row){
     onSelect(row);
     const lot=loteamentoForWork(row.workCode);
     if(lot)onLoteamentoChange(lot);
   }else onCompanyChange(value);
 };
 return <div className="space-y-2">
  <label className="block text-[11px] font-bold text-slate-700">Obra / Empreendimento
   <LoteamentoSelect value={displayLoteamento} ariaLabel="Obra / Empreendimento — loteamento" onChange={chooseLoteamento} className="ft-dark-entity-select w-full rounded-lg border border-slate-500 bg-slate-900 p-2 text-xs text-white"/>
  </label>
  <label className="block text-[11px] font-bold text-slate-700">Empresa / SPE
   <CompanyWorkSelect kind="company" value={company} onChange={chooseCompany} className="ft-dark-entity-select w-full rounded-lg border border-slate-500 bg-slate-900 p-2 text-xs text-white"/>
  </label>
  <div className="space-y-1">
   <button type="button" disabled={!canCorrect} onClick={()=>{
    if(!lotWork)return;
    chooseLoteamento(loteamento||work);
    onCorrect?.(lotWork);
   }}
    className="rounded border border-indigo-400 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-950 disabled:cursor-not-allowed disabled:opacity-60">
    Corrigir automaticamente pelo loteamento
   </button>
   <p className="text-[11px] text-slate-600" role="status">
    {lotWork
      ? canCorrect
        ? `Vínculo encontrado: ${lotWork.workCode} — ${lotWork.company}. Aplique a correção e salve o processo.`
        : 'Loteamento, obra e SPE já estão de acordo com o catálogo.'
      : 'Selecione um loteamento vinculado a uma obra em Configurações gerais para habilitar a correção.'}
   </p>
  </div>
  {mismatch&&!canCorrect&&<p role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-xs font-semibold text-amber-950">
    A Obra informada ({work}) não corresponde à SPE selecionada ({company}). Confira o vínculo antes de salvar; os valores não serão trocados automaticamente.
  </p>}
  {selected&&<p className="text-[11px] text-slate-600">{selected.city}/{selected.uf} · {selected.loteamento} · Cód. empresa: {selected.companyCode} · Cód. obra: {selected.workCode} · CNPJ: {formatCpfCnpj(selected.cnpj,'cnpj')}</p>}
 </div>;
}

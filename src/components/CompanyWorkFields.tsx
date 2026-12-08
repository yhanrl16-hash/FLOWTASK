import {SearchableSelect} from './SearchableSelect';
import React from 'react';
import {canonicalCompanyLoteamento,companyKey,findCompanyWork,findCompanyWorkByLoteamento,getCompanyWorks,lookupWorkCode,isCommissionWork,isCommissionCompany,companyWorkSelectionValue,resolveCompanyWorkSelection} from '../services/companyWorks';
import type {CompanyWork} from '../services/companyWorks';
import {useFormCatalog} from './ConfiguredProcessFields';
import {formatCpfCnpj} from '../utils/cpfCnpj';
import {LoteamentoSelect} from './LoteamentoSelect';
import {getLoteamentoOptions} from '../services/formCatalog';

type SelectProps={kind:'company'|'workCode';value:string;onChange:(value:string)=>void;className?:string;ariaLabel?:string;workCode?:string};
export function CompanyWorkSelect({kind,value,onChange,className,ariaLabel,workCode}:SelectProps){
 const catalog=useFormCatalog();
 const key=kind==='company'?'companySpe':'enterprise';
 void catalog; // Subscribe to updated catalog in this component.
 const catalogRows=getCompanyWorks();
 const linked=workCode?findCompanyWork(workCode,'workCode',catalogRows):undefined;
 const selectedValue=kind==='company'&&linked&&isCommissionWork(linked)&&isCommissionCompany(value)?companyWorkSelectionValue(linked):value;
 const rows=catalogRows.map(row=>({value:kind==='company'?companyWorkSelectionValue(row):row.workCode,label:kind==='company'?`${row.company} — ${row.city}/${row.uf} · ${row.workCode}${isCommissionWork(row)?' · COMISSÃO · '+row.cnpj:''}`:`${row.officialWorkCode||row.workCode} — ${row.city}/${row.uf} · ${row.workName||row.loteamento||row.company}${isCommissionWork(row)?' · COMISSÃO':''}`}));
 const values=new Set(rows.map(row=>row.value));
 // Legacy free-text options have no municipality and are not advertised as configured works.
 if(selectedValue&&!values.has(selectedValue))rows.unshift({value:selectedValue,label:`${value} (valor existente/importado)`});
 return <SearchableSelect data-collab-field={key} aria-label={ariaLabel||(kind==='company'?'Empresa / SPE':'Obra / Empreendimento')} value={selectedValue} onChange={e=>onChange(e.target.value)} className={className||'w-full rounded-lg border border-slate-300 bg-white p-2 text-xs'}>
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
 const byCode=findCompanyWork(work,'workCode');
 const selected=byCode&&companyKey(byCode.company)===companyKey(company)?byCode:findCompanyWork(company,'company');
 const commission=Boolean(selected&&isCommissionWork(selected));
 const workCode=lookupWorkCode(work);
 const lotWork=workForLoteamento(loteamento||work);
 const canCorrect=Boolean(!commission&&lotWork&&(lotWork.workCode!==work||lotWork.company!==company||lotWork.loteamento!==loteamento||onCorrect));
 // Conferir vínculos cadastrados, sem mudar automaticamente valores históricos.
 const mismatch=Boolean(selected&&workCode&&companyKey(selected.workCode.replace(/[^A-Z0-9]/gi,''))!==companyKey(workCode)); 
 const displayLoteamento=loteamento||'';
 const chooseLoteamento=(value:string)=>{
   const row=workForLoteamento(value);
   onLoteamentoChange(row?.loteamento||value);
   if(row&&!commission)onSelect(row);
   // Preserve existing code/empresa for custom loteamentos that lack a verified mapping.
 };
 const chooseCompany=(value:string)=>{
   const row=resolveCompanyWorkSelection(value);
   if(row){
     onSelect(row);
     const lot=isCommissionWork(row)?undefined:loteamentoForWork(row.workCode);
     if(lot)onLoteamentoChange(lot);
   }else onCompanyChange(value);
 };
 return <div className="space-y-2">
  <label className="block text-[11px] font-bold text-slate-700">Obra / Empreendimento
   <LoteamentoSelect value={displayLoteamento} ariaLabel="Obra / Empreendimento — loteamento" onChange={chooseLoteamento} className="ft-dark-entity-select w-full rounded-lg border border-slate-500 bg-slate-900 p-2 text-xs text-white"/>
  </label>
  <label className="block text-[11px] font-bold text-slate-700">Empresa / SPE
   <CompanyWorkSelect kind="company" value={company} workCode={work} onChange={chooseCompany} className="ft-dark-entity-select w-full rounded-lg border border-slate-500 bg-slate-900 p-2 text-xs text-white"/>
  </label>
  {commission&&selected&&<p className="rounded border border-violet-400 bg-violet-100 p-2 text-xs font-bold text-violet-950" data-sale-type="commission">VENDA DE COMISSÃO · {selected.workCode} — {selected.workName||selected.city}</p>}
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
    {commission?'Obra de comissão identificada. O loteamento físico permanece independente.':lotWork
      ? canCorrect
        ? `Vínculo encontrado: ${lotWork.workCode} — ${lotWork.company}. Aplique a correção e salve o processo.`
        : 'Loteamento, obra e SPE já estão de acordo com o catálogo.'
      : 'Selecione um loteamento vinculado a uma obra em Configurações gerais para habilitar a correção.'}
   </p>
  </div>
  {mismatch&&!canCorrect&&<p role="alert" className="rounded-lg border border-amber-400 bg-amber-50 p-2 text-xs font-semibold text-amber-950">
    A Obra informada ({work}) não corresponde à SPE selecionada ({company}). Confira o vínculo antes de salvar; os valores não serão trocados automaticamente.
  </p>}
  {selected&&<p className="text-[11px] text-slate-600">{selected.city}/{selected.uf} · {selected.loteamento} · Cód. empresa: {selected.companyCode||'Não informado'} · Cód. obra: {selected.officialWorkCode||selected.workCode} · CNPJ: {formatCpfCnpj(selected.cnpj,'cnpj')}</p>}
 </div>;
}

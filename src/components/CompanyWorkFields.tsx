import {SearchableSelect} from './SearchableSelect';
import React from 'react';
import {COMPANY_WORKS,findCompanyWork} from '../services/companyWorks';
import type {CompanyWork} from '../services/companyWorks';
import {useFormCatalog} from './ConfiguredProcessFields';
import {formatCpfCnpj} from '../utils/cpfCnpj';

type SelectProps={kind:'company'|'workCode';value:string;onChange:(value:string)=>void;className?:string;ariaLabel?:string};
export function CompanyWorkSelect({kind,value,onChange,className,ariaLabel}:SelectProps){
 const catalog=useFormCatalog();
 const key=kind==='company'?'companySpe':'enterprise';
 const rows=COMPANY_WORKS.map(row=>({value:row[kind],label:kind==='company'?`${row.company} — ${row.city} · ${row.workCode}`:`${row.workCode} — ${row.city} · ${row.company}`}));
 const values=new Set(rows.map(row=>row.value));
 for(const option of catalog.options[key]||[])if(option&&!values.has(option)){rows.push({value:option,label:option});values.add(option);}
 if(value&&!values.has(value))rows.unshift({value,label:`${value} (valor existente/importado)`});
 return <SearchableSelect data-collab-field={key} aria-label={ariaLabel||(kind==='company'?'Empresa / SPE':'Obra / Empreendimento')} value={value} onChange={e=>onChange(e.target.value)} className={className||'w-full rounded-lg border border-slate-300 bg-white p-2 text-xs'}>
  <option value="">{kind==='company'?'Selecione a empresa (opcional)':'Selecione a obra (opcional)'}</option>
  {rows.map(row=><option key={row.value} value={row.value}>{row.label}</option>)}
 </SearchableSelect>;
}
export function CompanyWorkFields({company,work,onCompanyChange,onWorkChange,onSelect}:{company:string;work:string;onCompanyChange:(value:string)=>void;onWorkChange:(value:string)=>void;onSelect:(row:CompanyWork)=>void}){
 const selected=findCompanyWork(company,'company');
 return <div className="space-y-2">
  <label className="block text-[11px] font-bold text-slate-700">Obra / Empreendimento<CompanyWorkSelect kind="workCode" value={work} onChange={value=>{const row=findCompanyWork(value,'workCode');if(row)onSelect(row);else onWorkChange(value);}}/></label>
  <label className="block text-[11px] font-bold text-slate-700">Empresa / SPE<CompanyWorkSelect kind="company" value={company} onChange={value=>{const row=findCompanyWork(value,'company');if(row)onSelect(row);else onCompanyChange(value);}}/></label>
  {selected&&<p className="text-[11px] text-slate-600">{selected.city} · Cód. empresa: {selected.companyCode} · Cód. obra: {selected.workCode} · CNPJ: {formatCpfCnpj(selected.cnpj,'cnpj')}</p>}
 </div>;
}

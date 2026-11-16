import React,{useEffect,useState} from 'react';
import {Check,Pencil,X} from 'lucide-react';
import {repairTextEncoding} from '../utils/textEncoding';
import {getUniqueProcessCustomFields} from '../utils/processCustomFieldDeduplication';
import {getCompanyWorks,COMPANY_WORKS_UPDATED_EVENT} from '../services/companyWorks';
import type {CompanyWork} from '../services/companyWorks';
type Props={fields?:Record<string,string>;labels?:Record<string,string>;processType:string;hideSummaryFields?:boolean;onSaveField?:(key:string,previousValue:string,nextValue:string)=>boolean;onOpenEdit?:()=>void};
const protectedPattern=/^(?:VENDA|N[ÚU]MERO DA VENDA|CHAVE|C[ÓO]D(?:IGO)?[. ]*(?:OBRA|EMPRESA|CLIENTE)|CNPJ DA EMPRESA|CPF|CNPJ|VALOR|IPTU|LIXO|CIP|PROVISIONADO|RETEN[ÇC][ÃA]O)/i;
type CatalogField='company'|'companyCode'|'workCode'|'city'|'loteamento';
const norm=(s:string)=>repairTextEncoding(s).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
function catalogField(label:string):CatalogField|null{
 const n=norm(label);
 if(/^EMPRESA$|^EMPRESA\s*\/\s*SPE$|^SPE\s*\/\s*INCORPORADORA$/.test(n))return 'company';
 if(/^C[OÓ]D(?:IGO)?\.?\s*EMPRESA(?:2)?$/.test(n))return 'companyCode';
 if(/^C[OÓ]D(?:IGO)?\.?\s*OBRA$|^OBRA$/.test(n))return 'workCode';
 if(/^CIDADE\s+DA\s+OBRA$|^MUNICIPIO\s+DA\s+OBRA$/.test(n))return 'city';
 if(/^LOTEAMENTO\s+CADASTRADO$/.test(n))return 'loteamento';
 return null;
}
const optionsFor=(kind:CatalogField,rows:CompanyWork[])=>[...new Set(rows.map(row=>row[kind]||'').map(v=>v.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
export function ProcessCustomFields({fields,labels,processType,hideSummaryFields=false,onSaveField,onOpenEdit}:Props){
 const [editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState(''),[previous,setPrevious]=useState(''),[error,setError]=useState('');
 const [companyWorks,setCompanyWorks]=useState<CompanyWork[]>(getCompanyWorks);
 useEffect(()=>{const refresh=()=>setCompanyWorks(getCompanyWorks());window.addEventListener(COMPANY_WORKS_UPDATED_EVENT,refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener(COMPANY_WORKS_UPDATED_EVENT,refresh);window.removeEventListener('storage',refresh);};},[]);
 if(!fields||!Object.keys(fields).length)return null;
 const cancel=()=>{setEditing(null);setDraft('');setPrevious('');setError('');};
 const startEdit=(key:string)=>{const label=repairTextEncoding(labels?.[key]||key).trim();if(!onSaveField||(!catalogField(label)&&protectedPattern.test(label))){onOpenEdit?.();return;}setEditing(key);setDraft(fields[key]||'');setPrevious(fields[key]||'');setError('');};
 const editControl=(key:string)=>{
  const label=repairTextEncoding(labels?.[key]||key).trim(),kind=catalogField(label),opts=kind?optionsFor(kind,companyWorks):[];
  if(editing!==key)return null;
  return <div className="mt-2 space-y-2">
   {kind?<select aria-label={'Novo valor de '+label} autoFocus className="w-full rounded-md border border-slate-400 bg-white p-2 text-xs text-slate-950" value={draft} onChange={e=>setDraft(e.target.value)}><option value="">Não informado</option>{draft&&!opts.includes(draft)&&<option value={draft}>{draft} (valor atual fora do cadastro)</option>}{opts.map(v=><option key={v} value={v}>{v}</option>)}</select>:<textarea aria-label={'Novo valor de '+label} autoFocus rows={2} maxLength={4000} className="w-full resize-y rounded-md border border-slate-400 bg-white p-2 text-xs text-slate-950" value={draft} onChange={e=>setDraft(e.target.value)}/>}
   {error&&<p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
   <div className="flex gap-2"><button type="button" onClick={()=>{if(!onSaveField)return;if((fields[key]||'')!==previous){setError('O valor mudou em outra sessão. Atualize a tela antes de salvar.');return;}if(onSaveField(key,previous,draft))cancel();else setError('Não foi possível salvar. Confira permissões e sincronização.');}} className="inline-flex items-center gap-1 rounded bg-indigo-700 px-2 py-1 font-bold text-white"><Check size={13}/> Salvar</button><button type="button" onClick={cancel} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 font-semibold"><X size={13}/> Cancelar</button></div>
  </div>;
 };
 const entries=getUniqueProcessCustomFields(fields,labels,hideSummaryFields).map(({key,value})=>[key,value] as [string,string]);
 const quadra=entries.find(([key])=>/IDENTIFICADOR.*QUADRA|QUADRA.*IDENTIFICADOR/i.test(norm(labels?.[key]||key)));
 const lote=entries.find(([key])=>/IDENTIFICADOR.*LOTE|LOTE.*IDENTIFICADOR/i.test(norm(labels?.[key]||key)));
 const combinedKeys=new Set([quadra?.[0],lote?.[0]].filter(Boolean) as string[]);
 const renderField=(key:string,value:string)=>{
  const label=repairTextEncoding(labels?.[key]||key).trim(),kind=catalogField(label),protectedField=!kind&&protectedPattern.test(label);
  return <div key={key} className="min-w-0">
   <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</span>{(onSaveField||onOpenEdit)&&<button type="button" aria-label={'Editar campo '+label} title={protectedField?'Abrir edição completa para validar o campo':kind?'Selecionar opção do cadastro interno':'Editar este campo'} onClick={()=>startEdit(key)} className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-indigo-700"><Pencil className="h-3.5 w-3.5"/></button>}</div>
   <strong className="mt-1 block break-words whitespace-pre-wrap text-sm font-semibold text-slate-900">{repairTextEncoding(value)||'Não informado'}</strong>{editControl(key)}
  </div>;
 };
 return <section className="space-y-4" aria-label={'Todos os campos adicionais do cadastro: '+repairTextEncoding(processType)}>
  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">Informações Específicas do Tipo de Processo ({repairTextEncoding(processType)})</h4>
  <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
   {quadra&&lote&&<div className="min-w-0">
    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Identificação do imóvel</span>
    <strong className="mt-1 block break-words text-sm font-semibold text-slate-900">QUADRA {quadra[1]||'—'} E LOTE {lote[1]||'—'}</strong>
    <div className="mt-2 flex flex-wrap gap-3 text-[11px]"><button type="button" onClick={()=>startEdit(quadra[0])} className="font-semibold text-indigo-700 hover:underline">Editar quadra</button><button type="button" onClick={()=>startEdit(lote[0])} className="font-semibold text-indigo-700 hover:underline">Editar lote</button></div>
    {editControl(quadra[0])}{editControl(lote[0])}
   </div>}
   {entries.filter(([key])=>!combinedKeys.has(key)).map(([key,value])=>renderField(key,value))}
  </div>
 </section>;
}

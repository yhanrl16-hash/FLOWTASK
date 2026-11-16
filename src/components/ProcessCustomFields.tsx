import React,{useEffect,useState} from 'react';
import {Check,Pencil,X} from 'lucide-react';
import {repairTextEncoding} from '../utils/textEncoding';
import {getCompanyWorks,COMPANY_WORKS_UPDATED_EVENT} from '../services/companyWorks';
import type {CompanyWork} from '../services/companyWorks';

type Props={
 fields?:Record<string,string>;
 labels?:Record<string,string>;
 processType:string;
 /** A mesma ação autorizada de gravação do ProcessTask, com auditoria. */
 onSaveField?:(key:string,previousValue:string,nextValue:string)=>boolean;
 onOpenEdit?:()=>void;
};
const identityOrMoney=/^(?:VENDA|N[ÚU]MERO DA VENDA|CHAVE|C[ÓO]D(?:IGO)?[. ]*(?:OBRA|EMPRESA|CLIENTE)|CNPJ DA EMPRESA|CPF|CNPJ|VALOR|IPTU|LIXO|CIP|PROVISIONADO|RETEN[ÇC][ÃA]O)/i;
type CatalogField='company'|'companyCode'|'workCode'|'city'|'loteamento';
function catalogField(label:string):CatalogField|null{
 const normalized=repairTextEncoding(label).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 if(/^EMPRESA$|^EMPRESA\s*\/\s*SPE$|^SPE\s*\/\s*INCORPORADORA$/.test(normalized))return 'company';
 if(/^C[OÓ]D(?:IGO)?\.?\s*EMPRESA(?:2)?$/.test(normalized))return 'companyCode';
 if(/^C[OÓ]D(?:IGO)?\.?\s*OBRA$|^OBRA$/.test(normalized))return 'workCode';
 if(/^CIDADE\s+DA\s+OBRA$|^MUNICIPIO\s+DA\s+OBRA$/.test(normalized))return 'city';
 if(/^LOTEAMENTO\s+CADASTRADO$/.test(normalized))return 'loteamento';
 return null;
}
function catalogOptions(kind:CatalogField,rows:CompanyWork[]):string[]{
 const values=rows.map(row=>row[kind]||'').map(value=>value.trim()).filter(Boolean);
 return [...new Set(values)].sort((a,b)=>a.localeCompare(b,'pt-BR'));
}
/** Mostra os campos originais do cadastro. Dados financeiros e identificadores sensíveis
 * continuam protegidos; campos vinculados ao catálogo interno usam seleção controlada.
 */
export function ProcessCustomFields({fields,labels,processType,onSaveField,onOpenEdit}:Props){
 const [editing,setEditing]=useState<string|null>(null);
 const [draft,setDraft]=useState('');
 const [error,setError]=useState('');
 const [companyWorks,setCompanyWorks]=useState<CompanyWork[]>(getCompanyWorks);
 useEffect(()=>{
  const refresh=()=>setCompanyWorks(getCompanyWorks());
  window.addEventListener(COMPANY_WORKS_UPDATED_EVENT,refresh);
  window.addEventListener('storage',refresh);
  return()=>{window.removeEventListener(COMPANY_WORKS_UPDATED_EVENT,refresh);window.removeEventListener('storage',refresh);};
 },[]);
 if(!fields||!Object.keys(fields).length)return null;
 const cancel=()=>{setEditing(null);setDraft('');setError('');};
 return <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Informações Específicas do Tipo de Processo ({repairTextEncoding(processType)})</h3>
  <p className="text-xs text-slate-600">Edite cada campo pelo lápis. Empresa, códigos, cidade da obra e loteamento cadastrado utilizam as opções do cadastro interno do FLOWTASK. Valores financeiros e documentos permanecem sujeitos à conferência no editor completo.</p>
  <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 xl:grid-cols-3">{Object.entries(fields).map(([key,value])=>{
   const label=repairTextEncoding(labels?.[key]||key).trim();
   const fieldType=catalogField(label);
   const options=fieldType?catalogOptions(fieldType,companyWorks):[];
   const protectedField=!fieldType&&identityOrMoney.test(label);
   const isEditing=editing===key;
   return <div key={key} className="min-w-0 rounded-lg border border-slate-300 bg-slate-50 p-3 text-slate-900">
    <div className="flex items-start justify-between gap-2">
     <span className="min-w-0 break-words font-semibold text-slate-700">{label}:</span>
     {(onSaveField||onOpenEdit)&&<button type="button" aria-label={'Editar campo '+label}
       title={protectedField?'Abrir edição completa para validar o campo':fieldType?'Selecionar opção do cadastro interno':'Editar este campo'}
       className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-400 bg-white text-slate-900 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
       onClick={()=>{
        if(protectedField){onOpenEdit?.();return;}
        if(!onSaveField){onOpenEdit?.();return;}
        setEditing(key);setDraft(value);setError('');
       }}><Pencil className="h-3.5 w-3.5" aria-hidden="true"/></button>}
    </div>
    {isEditing?<div className="mt-2 space-y-2">
      {fieldType?<select aria-label={'Novo valor de '+label} autoFocus
       className="w-full rounded-md border border-slate-400 bg-white p-2 text-xs text-slate-950"
       value={draft} onChange={e=>setDraft(e.target.value)}>
       <option value="">Não informado</option>
       {draft&&!options.includes(draft)&&<option value={draft}>{draft} (valor atual fora do cadastro)</option>}
       {options.map(option=><option key={option} value={option}>{option}</option>)}
      </select>:<textarea aria-label={'Novo valor de '+label} autoFocus rows={2} maxLength={4000}
       className="w-full resize-y rounded-md border border-slate-400 bg-white p-2 text-xs text-slate-950"
       value={draft} onChange={e=>setDraft(e.target.value)}/>}
      {fieldType&&<p className="text-[11px] text-slate-500">Opções carregadas do cadastro de empresas e obras do FLOWTASK.</p>}
      {error&&<p role="alert" className="text-xs font-semibold text-rose-800">{error}</p>}
      <div className="flex flex-wrap gap-2">
       <button type="button" onClick={()=>{
        if(!onSaveField)return;
        if(fields[key]!==value){setError('O valor mudou em outra sessão. Atualize a tela antes de salvar.');return;}
        if(onSaveField(key,value,draft))cancel();
        else setError('Não foi possível salvar. Confira permissões, alterações concorrentes e a sincronização.');
       }} className="inline-flex items-center gap-1 rounded bg-indigo-700 px-2 py-1 font-bold text-white"><Check size={13}/> Salvar</button>
       <button type="button" onClick={cancel} className="inline-flex items-center gap-1 rounded border border-slate-400 px-2 py-1 font-semibold text-slate-900"><X size={13}/> Cancelar</button>
      </div>
     </div>
     :<div className="mt-1 break-words whitespace-pre-wrap font-bold text-slate-950">{repairTextEncoding(value)||'Não informado'}</div>}
   </div>;
  })}</div>
 </div>;
}

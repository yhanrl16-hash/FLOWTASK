import React,{useState} from 'react';
import {getCompanyWorks,saveCompanyWorks,resetCompanyWorks,companyKey,isCommissionWork} from '../services/companyWorks';
import type {CompanyWork} from '../services/companyWorks';
import {MUNICIPAL_PREFEITURAS} from '../utils/municipalTransferFee';

const field='mt-1 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900';
const blank=():CompanyWork=>({loteamento:'',workCode:'',city:'',uf:'TO',company:'',companyCode:'',cnpj:''});
/** Central de cadastro compartilhado pelo formulário, importador e geradores. */
export function CompanyWorksSettings({isAdmin}:{isAdmin:boolean}){
 const [rows,setRows]=useState<CompanyWork[]>(getCompanyWorks);
 const [notice,setNotice]=useState('');
 const [query,setQuery]=useState('');
 const [expanded,setExpanded]=useState<string|null>(null);
 const patch=(index:number,key:keyof CompanyWork,value:string)=>{
  setRows(prev=>prev.map((item,i)=>i===index?{...item,[key]:value}:item));
  setNotice('');
 };
 const save=()=>{
  try{
   saveCompanyWorks(rows);
   setNotice('Cadastro de empreendimentos atualizado neste navegador. Os seletores e os geradores usarão este catálogo.');
  }catch(error){setNotice(error instanceof Error?error.message:'Não foi possível salvar o cadastro.');}
 };
 const restore=()=>{
  if(!window.confirm('Restaurar as obras de referência? As alterações desta configuração local serão descartadas.'))return;
  try{
   resetCompanyWorks();
   setRows(getCompanyWorks());
   setNotice('Obras de referência restauradas neste navegador.');
  }catch(error){setNotice(error instanceof Error?error.message:'Não foi possível restaurar.');}
 };
 const visible=rows.map((row,index)=>({...row,index})).filter(row=>
  [row.loteamento,row.workCode,row.company,row.city,row.uf].some(value=>companyKey(value||'').includes(companyKey(query))));
 return <section aria-label="Cadastro central de empreendimentos e municípios" className="space-y-4 rounded-xl border border-blue-200 bg-white p-4">
  <div>
   <h2 className="text-lg font-bold text-blue-950">Cadastro de empreendimentos — município e obra</h2>
   <p className="mt-1 text-xs leading-5 text-slate-700">
    Fonte única para os seletores de obra/loteamento, dados da empresa e os Geradores de Comentários.
    Edite nome oficial, código da obra, município, UF e empresa/SPE.
    Não reescreve processos históricos. As alterações ficam neste navegador e não são sincronizadas automaticamente pelo Firestore.
   </p>
  </div>
  <input aria-label="Pesquisar obra nas configurações" className={field} placeholder="Pesquisar por loteamento, cidade, código ou empresa"
   value={query} onChange={event=>setQuery(event.target.value)}/>
  <datalist id="flowtask-company-cities">
   {MUNICIPAL_PREFEITURAS.map(row=><option key={row.codigo} value={row.cidade}/>)}
  </datalist>
  <fieldset disabled={!isAdmin} className="space-y-3 disabled:opacity-60">
   <div className="max-h-[32rem] space-y-2 overflow-y-auto">
    {visible.map(row=><article key={row.index} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
     <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" className="text-left text-sm font-bold text-indigo-800" aria-expanded={expanded===String(row.index)}
       onClick={()=>setExpanded(current=>current===String(row.index)?null:String(row.index))}>
       {row.workName||row.loteamento||'Novo empreendimento'} · {row.city||'Município não informado'} / {row.uf||'UF'} · {row.officialWorkCode||row.workCode||'sem código'}{isCommissionWork(row)?' · VENDA DE COMISSÃO':''}
      </button>
      <button type="button" className="rounded border border-rose-300 px-2 py-1 text-xs font-bold text-rose-800"
       onClick={()=>{setRows(previous=>previous.filter((_,i)=>i!==row.index));setNotice('Empreendimento removido da edição. Salve para confirmar.');setExpanded(null);}}>
       Remover do catálogo
      </button>
     </div>
     {expanded===String(row.index)&&<div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-xs font-semibold text-slate-800">Nome oficial do loteamento
       <input aria-label={'Nome do loteamento '+row.index} value={row.loteamento||''} onChange={e=>patch(row.index,'loteamento',e.target.value)} placeholder="LAGUNA II (ITAGY)" className={field}/>
      </label>
      <label className="text-xs font-semibold text-slate-800">Descrição oficial da obra
       <input value={row.workName||''} onChange={e=>patch(row.index,'workName',e.target.value)} className={field}/>
      </label>
      <label className="text-xs font-semibold text-slate-800">Código da obra *
       <input aria-label={'Código da obra '+row.index} value={row.workCode} onChange={e=>patch(row.index,'workCode',e.target.value)} placeholder="ITAGY" className={field}/>
      </label>
      <label className="text-xs font-semibold text-slate-800">Município *
       <input list="flowtask-company-cities" aria-label={'Município da obra '+row.index} value={row.city}
        onChange={e=>patch(row.index,'city',e.target.value)} placeholder="Porto Nacional" className={field}/>
      </label>
      <label className="text-xs font-semibold text-slate-800">UF *
       <input aria-label={'UF da obra '+row.index} maxLength={2} value={row.uf||''}
        onChange={e=>patch(row.index,'uf',e.target.value.toUpperCase())} placeholder="TO" className={field}/>
      </label>
      <label className="text-xs font-semibold text-slate-800">Empresa / SPE *
       <input aria-label={'Empresa SPE '+row.index} value={row.company}
        onChange={e=>patch(row.index,'company',e.target.value)} className={field}/>
      </label>
      <label className="text-xs font-semibold text-slate-800">Código da empresa {isCommissionWork(row)?'(não informado no cadastro de referência)':'*'}
       <input aria-label={'Código da empresa '+row.index} value={row.companyCode}
        onChange={e=>patch(row.index,'companyCode',e.target.value)} className={field}/>
      </label>
      <label className="text-xs font-semibold text-slate-800 sm:col-span-2">CNPJ da empresa (somente dígitos)
       <input aria-label={'CNPJ da empresa '+row.index} value={row.cnpj}
        onChange={e=>patch(row.index,'cnpj',e.target.value.replace(/\D/g,''))} className={field}/>
      </label>
     </div>}
    </article>)}
    {!visible.length&&<p className="p-3 text-xs text-slate-600">Nenhum empreendimento corresponde à pesquisa.</p>}
   </div>
   <div className="flex flex-wrap gap-2">
    <button type="button" className="rounded-lg border border-blue-500 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-900"
     onClick={()=>{setRows(current=>[...current,blank()]);setQuery('');setExpanded(String(rows.length));setNotice('Preencha os dados e salve o cadastro.');}}>
     + Cadastrar empreendimento
    </button>
    <button type="button" onClick={save} className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-600">
     Salvar empreendimentos e municípios
    </button>
    <button type="button" onClick={restore} className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100">
     Restaurar catálogo inicial
    </button>
   </div>
  </fieldset>
  {notice&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-xs font-semibold text-blue-900">{notice}</p>}
  <p className="text-xs text-slate-600">Cadastros atuais: {rows.length}. Use nomes com código entre parênteses, por exemplo LAGUNA II (ITAGY), para distinguir empreendimentos.</p>
 </section>;
}

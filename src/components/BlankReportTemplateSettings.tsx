import {SearchableSelect} from './SearchableSelect';
import React,{useState} from 'react';
import {FileDown,FileText,ShieldCheck} from 'lucide-react';
import {
  BLANK_REPORT_CATEGORIES,BLANK_REPORT_TYPES,exportBlankReportPdf,
} from '../utils/blankReportTemplate';
import type {BlankReportCategory,BlankReportType} from '../utils/blankReportTemplate';

/** Pure client-side blank forms: no Firestore/Sheets reads and no saved tasks. */
export function BlankReportTemplateSettings(){
 const [reportType,setReportType]=useState<BlankReportType>('completo');
 const [category,setCategory]=useState<BlankReportCategory>('geral');
 const [notice,setNotice]=useState('');
 const [loading,setLoading]=useState(false);
 const exportNow=()=>{
  if(loading)return;
  setLoading(true);
  setNotice('');
  try{
   exportBlankReportPdf(reportType,category);
   setNotice('Modelo PDF preparado para download. Se o navegador não baixar automaticamente, use o aviso de arquivo gerado no FLOWTASK.');
  }catch(error){
   console.error('Falha ao gerar modelo de relatório vazio',error);
   setNotice('Não foi possível gerar o PDF em branco. Atualize a página e tente novamente.');
  }finally{setLoading(false);}
 };
 return <section className="mx-auto max-w-5xl space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
  <header className="flex items-start gap-3">
   <div className="rounded-xl bg-indigo-50 p-2 text-indigo-700"><FileText aria-hidden="true" className="h-6 w-6"/></div>
   <div>
    <h2 className="text-xl font-bold text-slate-900">Modelos de relatórios em branco</h2>
    <p className="mt-1 text-sm leading-6 text-slate-600">Exporte formulários padronizados do FLOWTASK para impressão ou preenchimento manual, sem selecionar processo e sem utilizar dados de clientes.</p>
   </div>
  </header>
  <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
   <label className="text-sm font-semibold text-slate-700">
    Modelo do relatório
    <SearchableSelect aria-label="Modelo de relatório em branco" value={reportType} onChange={event=>{setReportType(event.target.value as BlankReportType);setNotice('');}}
      className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal focus:border-indigo-600 focus:outline-none">
     {BLANK_REPORT_TYPES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </SearchableSelect>
   </label>
   <label className="text-sm font-semibold text-slate-700">
    Tipo de processo
    <SearchableSelect aria-label="Tipo de processo do modelo em branco" value={category} onChange={event=>{setCategory(event.target.value as BlankReportCategory);setNotice('');}}
      className="mt-2 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal focus:border-indigo-600 focus:outline-none">
     {BLANK_REPORT_CATEGORIES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </SearchableSelect>
   </label>
  </div>
  <div className="space-y-3">
   <p className="text-sm text-slate-600">{BLANK_REPORT_TYPES.find(item=>item.id===reportType)?.description}</p>
   <div className="flex flex-wrap items-center gap-3">
    <button type="button" onClick={exportNow} disabled={loading}
     className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-700 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50">
     <FileDown className="h-4 w-4" aria-hidden="true"/>{loading?'Gerando PDF...':'Exportar modelo vazio (PDF)'}
    </button>
    <span className="inline-flex items-center gap-1.5 text-xs text-emerald-800">
     <ShieldCheck className="h-4 w-4" aria-hidden="true"/> Sem dados reais ou demonstrativos
    </span>
   </div>
   {notice&&<p role="status" className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">{notice}</p>}
  </div>
  <p className="border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
   O PDF mantém a organização dos relatórios do FLOWTASK: identificação, memória financeira, receitas e custas, subtotais, IPTU, pagamentos individuais do IPTU e custas, provisionado e conferência. Os espaços ficam em branco. O arquivo não modifica processos nem as configurações financeiras do sistema.
  </p>
 </section>;
}

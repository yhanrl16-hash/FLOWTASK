import {SearchableSelect} from './SearchableSelect';
import React,{useState} from 'react';
import {FileDown,FileText,ShieldCheck} from 'lucide-react';
import {
  BLANK_REPORT_CATEGORIES,BLANK_REPORT_TYPES,exportBlankReportPdf,
} from '../utils/blankReportTemplate';
import type {BlankReportCategory,BlankReportType} from '../utils/blankReportTemplate';
import {REPORT_MODEL_TITLES,REPORT_MODEL_GROUPS,type ReportModelGroup,readReportModel,saveReportModel,resetReportModel,normalizeReportModel,type ReportModel} from '../utils/reportModelPreferences';

/** Pure client-side blank forms: no Firestore/Sheets reads and no saved tasks. */
export function BlankReportTemplateSettings({initialGroup='general',modelsOnly=false}:{initialGroup?:ReportModelGroup;modelsOnly?:boolean}={}){
 const initialTitle=REPORT_MODEL_GROUPS.find(g=>g.id===initialGroup)?.titles[0]??REPORT_MODEL_TITLES[0];
 const [modelGroup,setModelGroup]=useState<ReportModelGroup>(initialGroup);
 const [modelTitle,setModelTitle]=useState<string>(initialTitle);
 const [model,setModel]=useState<ReportModel>(()=>readReportModel(initialTitle));
 const [modelNotice,setModelNotice]=useState('');
 const setModelField=<K extends keyof ReportModel,>(key:K,value:ReportModel[K])=>{setModel(previous=>({...previous,[key]:value}));setModelNotice('Alterações ainda não salvas.');};
 const chooseModel=(title:string)=>{setModelTitle(title);setModel(readReportModel(title));setModelNotice('');};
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
    <h2 className="text-xl font-bold text-slate-900">Editor de modelos de relatórios</h2>
    <p className="mt-1 text-sm leading-6 text-slate-600">Personalize separadamente os cabeçalhos e tabelas dos relatórios institucionais e exporte formulários em branco. Os dados, colunas obrigatórias e regras de cálculo são preservados.</p>
   </div>
  </header>
  <section aria-label="Personalizar modelo de relatório" className="space-y-4 rounded-xl border border-slate-300 bg-white p-4 text-slate-900">
   <nav aria-label="Categorias de modelos de relatórios" className="grid grid-cols-2 gap-2 md:grid-cols-4">{REPORT_MODEL_GROUPS.map(group=><button key={group.id} type="button" aria-pressed={modelGroup===group.id} onClick={()=>{if(modelGroup!==group.id){if(modelNotice==='Alterações ainda não salvas.'&&!window.confirm('Descartar as alterações não salvas deste modelo?'))return;setModelGroup(group.id);chooseModel(group.titles[0]);}}} className={'rounded-lg border p-2 text-left text-sm font-semibold '+(modelGroup===group.id?'border-indigo-500 bg-indigo-700 text-white':'border-slate-400')}><span>{group.label}</span><small className="block">{group.titles.length} modelos</small></button>)}</nav>
   <label className="block text-sm font-semibold">Relatório a personalizar
    <SearchableSelect aria-label="Selecionar relatório para editar" value={modelTitle} onChange={e=>{if(modelNotice==='Alterações ainda não salvas.'&&!window.confirm('Descartar as alterações não salvas deste modelo?'))return;chooseModel(e.target.value);}} className="mt-2 block w-full rounded-lg border p-2">
     {REPORT_MODEL_GROUPS.find(group=>group.id===modelGroup)?.titles.map(title=><option key={title} value={title}>{title}</option>)}
    </SearchableSelect>
   </label>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm font-semibold">Nome da organização<input value={model.organization} maxLength={44} onChange={e=>setModelField('organization',e.target.value)} className="mt-1 block w-full rounded border p-2"/></label>
    <label className="text-sm font-semibold">Subtítulo institucional<input value={model.subtitle} maxLength={65} onChange={e=>setModelField('subtitle',e.target.value)} className="mt-1 block w-full rounded border p-2"/></label>
    <label className="text-sm font-semibold sm:col-span-2">Título do relatório<input value={model.title} maxLength={110} onChange={e=>setModelField('title',e.target.value)} className="mt-1 block w-full rounded border p-2"/></label>
    <label className="text-sm font-semibold">Cor institucional<input type="color" value={model.accent} onChange={e=>setModelField('accent',e.target.value)} className="mt-1 block h-10 w-full rounded border p-1"/></label>
    <label className="text-sm font-semibold">Tamanho do nome da organização (pt)<input type="number" min={11} max={18} value={model.organizationSize} onChange={e=>setModelField('organizationSize',Number(e.target.value))} className="mt-1 block w-full rounded border p-2"/></label>
    <label className="text-sm font-semibold">Tamanho do título (pt)<input type="number" min={9} max={14} value={model.titleSize} onChange={e=>setModelField('titleSize',Number(e.target.value))} className="mt-1 block w-full rounded border p-2"/></label>
    <label className="text-sm font-semibold">Fonte das tabelas (pt)<select value={model.tableFontSize??''} onChange={e=>setModelField('tableFontSize',e.target.value===''?null:Number(e.target.value))} className="mt-1 block w-full rounded border p-2"><option value="">Original do relatório</option>{[6,7,7.5,8,8.5,9].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
    <label className="text-sm font-semibold">Espaçamento das células (mm)<select value={model.tablePadding??''} onChange={e=>setModelField('tablePadding',e.target.value===''?null:Number(e.target.value))} className="mt-1 block w-full rounded border p-2"><option value="">Original do relatório</option>{[.7,1,1.5,2,2.5,3].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
   </div>
   <div className="space-y-2 rounded-lg border border-slate-300 bg-slate-50 p-4 text-center" aria-label="Prévia do cabeçalho do relatório">
    <p className="text-xs font-semibold text-slate-500">Prévia do cabeçalho — sem dados de processos</p>
    <div className="rounded border bg-white p-4 text-slate-900">
     <p className="break-words font-bold" style={{color:model.accent,fontSize:model.organizationSize+'pt'}}>{model.organization}</p>
     <p className="break-words text-xs text-slate-600">{model.subtitle}</p>
     <hr className="my-3 border-slate-300"/>
     <p className="break-words font-bold" style={{fontSize:model.titleSize+'pt'}}>{model.title}</p>
    </div>
   </div>
   <div className="flex flex-wrap gap-2">
    <button type="button" onClick={()=>{const next=normalizeReportModel(model,modelTitle);setModel(next);setModelNotice(saveReportModel(modelTitle,next)?'Modelo salvo neste navegador. Os próximos PDFs usarão este cabeçalho.':'Não foi possível salvar o modelo.');}} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white">Salvar modelo</button>
    <button type="button" onClick={()=>{if(!resetReportModel(modelTitle)){setModelNotice('Não foi possível restaurar o modelo.');return;}setModel(readReportModel(modelTitle));setModelNotice('Modelo padrão restaurado.');}} className="rounded-lg border px-4 py-2 text-sm font-semibold">Restaurar padrão</button>
   </div>
   {modelNotice&&<p role="status" className="text-xs text-slate-700">{modelNotice}</p>}
   <p className="text-xs text-slate-600">Preferências locais por modelo. A edição desta versão altera o cabeçalho e a apresentação das tabelas dos PDFs institucionais; não altera assinaturas, totalizadores, campos ou ordem das colunas.</p>
  </section>
  {!modelsOnly&&<>
  <h3 className="text-lg font-bold text-slate-900">Formulários em branco</h3>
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
  </>}
 </section>;
}

import React from 'react';
import {SearchableSelect} from './SearchableSelect';
import type {ProcessTask} from '../types';
import {flowTaxSources,stableComposition,type FlowTaxDraft,type FlowTaxComposition,type FlowTaxCostDraft} from '../utils/flowTaxComposition';
import {FlowTaxCostComposition,SavedFlowTaxComposition} from './FlowTaxCostComposition';
type SaveFlowTax=(task:ProcessTask,draft:FlowTaxDraft,signature:string)=>Promise<FlowTaxComposition|null>;
import {taxViewRows,taxTotals,taxReady,taxGroups,taxRowIssues,taxDiagnostic,taxSourceSignature,type TaxOverrides,type TaxViewRow} from '../utils/flowTaxModel';
import {formatBRL} from '../utils/processCalculations';
import {downloadExport,downloadPdf} from '../utils/exportDownload';
import {APP_VERSION} from '../services/releaseNotes';
import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import './FlowTax.css';
const money=(cents:number|null)=>cents===null?'—':formatBRL(cents/100);
const csvCell=(v:unknown)=>'"'+String(v??'').replace(/^[\s\uFEFF]*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';
function TaxDetails({task,userId,baseReady,onSave}:{task:ProcessTask;userId:string;baseReady?:boolean;onSave?:SaveFlowTax}){
 const source=flowTaxSources(task);
 const {rows,warnings}=source;
 const initial=task.flowTaxComposition?.sourceSignature===source.signature?task.flowTaxComposition:undefined;
 const [overrides,setOverrides]=React.useState<TaxOverrides>(()=>initial?.taxOverrides||{});
 const [costs,setCosts]=React.useState<FlowTaxCostDraft[]>(()=>initial?.costs||source.costs);
 const [expected,setExpected]=React.useState(()=>({signature:source.signature,task}));
 const [saving,setSaving]=React.useState(false);
 const changedSource=expected.signature!==source.signature||stableComposition(expected.task.flowTaxComposition)!==stableComposition(task.flowTaxComposition);
 const staleSaved=Boolean(task.flowTaxComposition&&task.flowTaxComposition.sourceSignature!==source.signature);
 const [tab,setTab]=React.useState<'composition'|'entries'|'review'|'history'>('composition');
 const [year,setYear]=React.useState('all');
 const [status,setStatus]=React.useState('');
 const [expanded,setExpanded]=React.useState<string[]>([]);
 const [query,setQuery]=React.useState(''),[onlyIssues,setOnlyIssues]=React.useState(false),[presentation,setPresentation]=React.useState<'summary'|'detail'>('summary');
 const [detailId,setDetailId]=React.useState<string|null>(null);
 const parameters={saleDate:task.adminCancellationData?.saleDate??null,calculationDate:task.adminCancellationData?.calculationDate??null,divisor:task.adminCancellationData?.iptuYearDivisor??360};
 const signature=taxSourceSignature(rows,warnings,parameters);
 // Session-only snapshots; never persist financial drafts to shared process data.
 const [history,setHistory]=React.useState<{id:number;date:string;signature:string;overrides:TaxOverrides}[]>([]);
 const data=taxViewRows(rows,overrides), totals=taxTotals(data), groups=taxGroups(data);
 const valid=taxReady(data,warnings)&&baseReady!==false;
 const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
 const visibleGroups=taxGroups(data.filter(row=>(year==='all'||String(row.year??'Não identificado')===year)&&(!onlyIssues||!row.valid)&&normalize([row.revenue,row.year??'',...row.periods].join(' ')).includes(normalize(query.trim()))));
 const selectedRow=data.find(r=>r.id===detailId);
 const rowEditor=(row:TaxViewRow,key:'bill'|'client')=><input type="number" min="0" step="0.01" aria-label={row.revenue+' '+row.year+(key==='bill'?' boleto integral':' cliente sem taxa')} className="ft-tax-input ft-tax-cell-input" disabled={saving} value={overrides[row.id]?.[key]??((key==='bill'?row.billCents:row.clientCents)/100).toFixed(2)} onChange={e=>edit(row.id,key,e.target.value)}/>;
 const edit=(id:string,key:'bill'|'client',value:string)=>{setOverrides(old=>({...old,[id]:{...old[id],[key]:value}}));setStatus('');};
 const textFor=(side:'client'|'company')=>data.filter(row=>(row[side]??0)>0).map(row=>row.revenue+' ('+row.year+'): '+money(row[side])).concat('TOTAL: '+money(totals[side])).join('\n');
 const restore=()=>{
  const saved=task.flowTaxComposition?.sourceSignature===source.signature?task.flowTaxComposition:undefined;
  setOverrides(saved?.taxOverrides||{});setCosts(saved?.costs||source.costs);setExpected({signature:source.signature,task});setStatus('Dados atuais do processo restaurados.');
 };
 const importComposition=async()=>{
  if(!onSave||saving||baseReady===false||changedSource)return;
  setSaving(true);setStatus('');
  try{
   const confirmed=await onSave(expected.task,{overrides,costs},expected.signature);
   if(!confirmed)throw Error('A importação ainda não foi confirmada no servidor.');
   setExpected({signature:source.signature,task:{...task,flowTaxComposition:confirmed}});
   setOverrides(confirmed.taxOverrides);setCosts(confirmed.costs);
   setStatus('Composição de tributos e custas importada e confirmada no processo.');
  }catch(error){setStatus(error instanceof Error?error.message:'Não foi possível importar a composição.');}
  finally{setSaving(false);}
 };
 const run=async(action:()=>void|Promise<void>)=>{try{await action();}catch(e){setStatus(e instanceof Error?e.message:'Não foi possível concluir a operação.');}};
 const downloadLog=()=>{const report=taxDiagnostic(data,warnings,parameters,overrides,{tab,year},APP_VERSION);downloadExport(new Blob([JSON.stringify({...report,baseReady:baseReady??null,visualFilters:{presentation,queryPresent:!!query.trim(),onlyIssues,expanded,visibleYears:visibleGroups.map(g=>g.year),visibleRowCount:visibleGroups.reduce((n,g)=>n+g.items.length,0)}},null,2)],{type:'application/json'}),'FLOWTAX_diagnostico.json');setStatus('Diagnóstico preparado. Revise antes de compartilhar.');};
 const exportRows=()=>data.map(r=>[r.year??'',r.revenue,money(r.sourceCents),money(r.bill),money(r.client),money(r.company),r.adjusted?'Ajuste local':'Origem']);
 const exportHeader=['Exercício','Receita','Base','Boleto integral','Cliente','Empresa','Origem'];
 const exportCsv=()=>{if(!valid)return;const body=[exportHeader,...exportRows(),['TOTAL','', '',money(totals.bill),money(totals.client),money(totals.company),'']].map(r=>r.map(csvCell).join(';')).join('\r\n');downloadExport(new Blob(['\uFEFF'+body],{type:'text/csv;charset=utf-8'}),'FLOWTAX_composicao.csv');};
 const exportPdf=()=>{if(!valid)return;const doc=new jsPDF({orientation:'landscape'});doc.setFontSize(18);doc.text('FLOWTASK | FLOWTAX',14,16);doc.setFontSize(12);doc.text('RELATÓRIO DE COMPOSIÇÃO TRIBUTÁRIA — SIMULAÇÃO',14,25);doc.setFontSize(9);doc.text('Processo: '+String(task.processNumber||'Não informado')+' | Emissão: '+new Date().toLocaleDateString('pt-BR'),14,32);doc.text('Sem taxa administrativa. Não comprova quitação. Todos os exercícios.',14,38);autoTable(doc,{startY:43,head:[exportHeader],body:exportRows(),foot:[['TOTAL','','',money(totals.bill),money(totals.client),money(totals.company),'']],styles:{fontSize:9},headStyles:{fillColor:[21,51,72]},footStyles:{fillColor:[21,51,72]}});downloadPdf(doc,'FLOWTAX_composicao.pdf');};
 const tabs=[['composition','Composição'],['entries','Lançamentos'],['review','Conferência'],['history','Cenários']] as const;
 return <div className="space-y-3">
  <div className="ft-tax-panel p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><strong>{task.processNumber} — {task.clientName||task.taskName}</strong><p className="text-xs">QD {task.quadra||'—'} · LT {task.lote||'—'} · {task.loteamento||'—'}</p></div><span className={valid?'ft-tax-good':'ft-tax-warn'}>{valid?'Conciliado':'Conferência pendente'}</span></div><div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs"><span>Venda: <strong>{parameters.saleDate||'Não informada'}</strong></span><span>Cálculo: <strong>{parameters.calculationDate||'Não informada'}</strong></span><span>Divisor: <strong>{parameters.divisor} dias</strong></span></div></div>
  {baseReady===false&&<p role="alert" className="ft-tax-warn">Base compartilhada ainda não confirmada. Exportação, cópia e importação bloqueadas.</p>}
  {warnings.map(w=><p key={w} role="status" className="ft-tax-warn">{w}</p>)}
  <div className="grid gap-2 sm:grid-cols-3">{(['bill','client','company'] as const).map((key,i)=><div key={key} className={'ft-tax-panel p-3 ft-tax-'+key}><p className="text-xs">{['Total dos boletos','Cliente (sem taxa administrativa)','Empresa'][i]}</p><strong className="text-xl tabular-nums">{money(totals[key])}</strong></div>)}</div>
  {valid&&totals.bill!==null&&totals.bill>0&&totals.client!==null&&totals.company!==null&&<div><div className="flex justify-between text-xs"><span className="ft-tax-client">Cliente {(100*totals.client/totals.bill).toFixed(2)}%</span><span className="ft-tax-company">Empresa {(100*totals.company/totals.bill).toFixed(2)}%</span></div><div className="flex h-3 overflow-hidden rounded-full" aria-label="Distribuição das responsabilidades"><span className="bg-blue-500" style={{width:100*totals.client/totals.bill+'%'}}/><span className="bg-emerald-500 flex-1"/></div></div>}
  <div className="flex flex-wrap gap-2" role="group" aria-label="Ferramentas FlowTax">{tabs.map(([key,label])=><button key={key} type="button" aria-pressed={tab===key} className="ft-tax-action ft-tax-tab" data-tax-tab={key} onClick={()=>setTab(key)}>{label}</button>)}<button type="button" className="ft-tax-action ml-auto" onClick={()=>void run(downloadLog)}>Baixar diagnóstico JSON</button></div>
  {changedSource&&<p role="alert" className="ft-tax-warn text-sm">O processo mudou após abrir esta composição. Seus ajustes foram preservados. <button type="button" className="ft-tax-action" onClick={restore} disabled={saving}>Recarregar dados atuais</button></p>}
  {staleSaved&&<div className="ft-tax-warn text-xs">A composição anteriormente importada possui uma origem diferente da atual. Confira antes de importar novamente.{task.flowTaxComposition&&<SavedFlowTaxComposition composition={task.flowTaxComposition}/>}</div>}
  {tab==='composition'&&<><section className="ft-tax-panel ft-tax-matrix-panel p-3 space-y-2">
   <h3 className="font-bold">Composição de tributos</h3>
   <div className="ft-tax-toolbar"><label className="text-xs">Exercício <select value={year} onChange={e=>{setYear(e.target.value);setDetailId(null);}} className="ft-tax-input"><option value="all">Todos</option>{groups.map(g=><option key={g.year}>{g.year}</option>)}</select></label><input type="search" aria-label="Pesquisar receita" placeholder="Pesquisar IPTU, lixo, CIP..." className="ft-tax-input ft-tax-search" value={query} onChange={e=>{setQuery(e.target.value);setDetailId(null);}}/><label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={onlyIssues} onChange={e=>{setOnlyIssues(e.target.checked);setDetailId(null);}}/> Apenas divergências</label><button type="button" className="ft-tax-action" aria-pressed={presentation==='summary'} onClick={()=>setPresentation('summary')}>Por exercício</button><button type="button" className="ft-tax-action" aria-pressed={presentation==='detail'} onClick={()=>setPresentation('detail')}>Por receita</button><button type="button" className="ft-tax-action" onClick={restore} disabled={saving}>Recarregar dados do processo</button></div>
   <p className="text-xs">{visibleGroups.length} exercício(s) · {visibleGroups.reduce((n,g)=>n+g.items.length,0)} receita(s) exibida(s). Os totais gerais e lançamentos consideram todos os exercícios.</p>
   {presentation==='summary'&&<div className="flex gap-2 text-xs"><button type="button" className="ft-tax-action" onClick={()=>setExpanded(visibleGroups.map(g=>g.year))}>Expandir todos</button><button type="button" className="ft-tax-action" onClick={()=>setExpanded([])}>Recolher todos</button></div>}
   <div className="ft-tax-matrix-scroll"><table className="ft-tax-matrix" aria-label="Composição por exercício e receita"><thead><tr>{['Exercício / Receita','Base','Boleto integral','Cliente','Empresa','Conferência'].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody>
   {visibleGroups.map(g=><React.Fragment key={g.year}>{presentation==='summary'&&<tr className="ft-tax-year-row"><th scope="row"><button type="button" aria-expanded={expanded.includes(g.year)} className="ft-tax-year-button" onClick={()=>setExpanded(old=>old.includes(g.year)?old.filter(y=>y!==g.year):[...old,g.year])}>{expanded.includes(g.year)?'▾':'▸'} {g.year} <small>({g.items.length})</small></button></th><td>{money(g.items.reduce((n,r)=>n+r.sourceCents,0))}</td><td>{money(g.totals.bill)}</td><td>{money(g.totals.client)}</td><td>{money(g.totals.company)}</td><td>{g.items.every(r=>r.valid)?'OK':g.items.filter(r=>!r.valid).length+' pendente(s)'}</td></tr>}
   {(presentation==='detail'||expanded.includes(g.year))&&g.items.map(row=><tr key={row.id} className={detailId===row.id?'ft-tax-selected-row':''}><th scope="row"><button type="button" aria-expanded={detailId===row.id} className="ft-tax-revenue-button" onClick={()=>setDetailId(old=>old===row.id?null:row.id)}>{presentation==='detail'?g.year+' · ':''}{row.revenue} <span aria-hidden="true">↗</span></button>{row.adjusted&&<small className="block">Ajuste local</small>}</th><td>{money(row.sourceCents)}</td><td>{rowEditor(row,'bill')}</td><td>{rowEditor(row,'client')}</td><td className="font-bold">{row.valid?money(row.company):'Revisar'}</td><td><span className={row.valid?'ft-tax-good':'ft-tax-warn'}>{row.valid?'OK':'Revisar'}</span></td></tr>)}</React.Fragment>)}
   {!visibleGroups.length&&<tr><td colSpan={6}>Nenhuma receita nesta seleção.</td></tr>}</tbody><tfoot><tr><th scope="row">Total geral</th><td>{money(data.length?data.reduce((n,r)=>n+r.sourceCents,0):null)}</td><td>{money(totals.bill)}</td><td>{money(totals.client)}</td><td>{money(totals.company)}</td><td>{valid?'Conciliado':'Revisar'}</td></tr></tfoot></table></div>
   {selectedRow&&<section className="ft-tax-panel ft-tax-inspector p-3 space-y-2" aria-label="Memória de cálculo"><div className="flex items-center justify-between gap-2"><strong>{selectedRow.revenue} · {selectedRow.year??'Sem exercício'} — Memória de cálculo</strong><button type="button" className="ft-tax-action" onClick={()=>setDetailId(null)}>Fechar ×</button></div><div className="grid gap-2 sm:grid-cols-3 text-xs"><span>Base: <strong>{money(selectedRow.sourceCents)}</strong></span><span>Boleto original: <strong>{money(selectedRow.billCents)}</strong></span><span>Cliente original: <strong>{money(selectedRow.clientCents)}</strong></span></div><p className="text-xs">Empresa = boleto integral − cliente = {money(selectedRow.bill)} − {money(selectedRow.client)} = {money(selectedRow.company)}. Taxa administrativa excluída.</p><p className="text-xs">Períodos: {selectedRow.periods.join(', ')||'Não informados'}</p>{selectedRow.trace?.map(t=><p className="text-xs" key={t.ordinal}>Origem #{t.ordinal}: {money(t.sourceCents)} → {money(t.clientCents)} · {t.outsideClientResponsibility?'Fora da responsabilidade do cliente':t.future?'Exercício futuro':t.proportional?'Fração '+t.fraction.toFixed(6):'Integral'} · {t.confirmed?'Referência confirmada':'Referência pendente'}</p>)}{!selectedRow.valid&&<p className="ft-tax-warn text-xs">{taxRowIssues(selectedRow).join(' ')}</p>}</section>}
  </section>
  <FlowTaxCostComposition costs={costs} onChange={setCosts} disabled={saving}/>
  </>}
  <section className="ft-tax-panel p-3 space-y-2" aria-label="Importação da composição para o processo">
   <p className="text-sm font-bold">Importar composição para o processo selecionado</p>
   <p className="text-xs">Salva integral, cliente, empresa, ajustes tributários e todas as custas preenchidas em um único demonstrativo do processo. Não altera o cálculo contratual nem cria pagamentos. Divergências de conferência permanecem identificadas.</p>
   <button type="button" className="ft-tax-action ft-tax-import" disabled={!onSave||saving||changedSource||baseReady===false||(!rows.length&&!costs.length)} onClick={()=>void importComposition()}>{saving?'Confirmando no servidor…':'Salvar / importar para este processo'}</button>
   {task.flowTaxComposition&&!staleSaved&&<p className="text-xs">Última importação: {new Date(task.flowTaxComposition.savedAt).toLocaleString('pt-BR')}</p>}
   {!onSave&&<p className="text-xs">Sem permissão para importar.</p>}
  </section>
  {tab==='entries'&&<div className="space-y-3"><p className="text-xs">Lançamentos de todos os exercícios. Nenhum pagamento será gravado.</p><div className="grid gap-3 md:grid-cols-2">{(['client','company'] as const).map(side=><section key={side} className="ft-tax-panel p-3 space-y-2"><h3 className={'font-bold ft-tax-'+side}>{side==='client'?'Responsabilidade do cliente':'Responsabilidade da empresa'}</h3><textarea className="ft-tax-input w-full rounded border p-2 text-xs" aria-label={'Lançamentos '+side} readOnly value={valid?textFor(side):'Concilie todas as receitas antes de copiar.'} rows={Math.min(12,data.length+2)}/><button type="button" disabled={!valid} className="ft-tax-action" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(textFor(side));setStatus('Valores copiados.');})}>Copiar lançamento</button></section>)}</div><div className="flex gap-2 flex-wrap"><button disabled={!valid} type="button" className="ft-tax-action" onClick={()=>void run(exportPdf)}>Relatório PDF</button><button disabled={!valid} type="button" className="ft-tax-action" onClick={()=>void run(exportCsv)}>Planilha CSV</button></div></div>}
  {tab==='review'&&<section className="ft-tax-panel p-3 space-y-2"><h3 className="font-bold">Conferência das receitas</h3>{data.map(r=><div key={r.id} className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"><strong>{r.revenue} · {r.year??'Sem exercício'}</strong><span className={r.valid?'ft-tax-good':'ft-tax-warn'}>{r.valid?'Conciliação aritmética válida':taxRowIssues(r).join(' ')}</span></div>)}<p className="text-xs">Conciliação não confirma responsabilidade jurídica ou quitação.</p></section>}
  {tab==='history'&&<section className="ft-tax-panel p-3 space-y-2"><h3 className="font-bold">Cenários de conferência</h3><p className="text-xs">Cenários mantidos nesta sessão, para o processo selecionado. Não gravam dados no Firestore.</p><button type="button" className="ft-tax-action" disabled={!rows.length} onClick={()=>{setHistory(old=>[{id:Date.now(),date:new Date().toLocaleString('pt-BR'),signature,overrides:structuredClone(overrides)},...old].slice(0,20));setStatus('Cenário guardado nesta sessão.');}}>Guardar cenário atual</button>{history.map(h=><div key={h.id} className="flex flex-wrap gap-2 items-center border-b py-2"><span className="flex-1 text-xs">{h.date} · {Object.keys(h.overrides).length} ajustes</span><button type="button" className="ft-tax-action" disabled={h.signature!==signature} onClick={()=>{setOverrides(structuredClone(h.overrides));setTab('composition');}}>Restaurar</button><button type="button" className="ft-tax-action" onClick={()=>setHistory(old=>old.filter(x=>x.id!==h.id))}>Excluir</button>{h.signature!==signature&&<span className="ft-tax-warn text-xs">Origem alterada</span>}</div>)}</section>}
  {status&&<p role="status" className="text-sm">{status}</p>}
 </div>;
}
export function TaxResponsibilitySimulation({tasks,userId,baseReady,onSave}:{tasks:ProcessTask[];userId:string;baseReady?:boolean;onSave?:SaveFlowTax}){
 const [taskId,setTaskId]=React.useState('');
 const task=tasks.find(item=>item.id===taskId);
 return <section className="ft-flowtax space-y-3 rounded-xl border p-4">
  <header><h2 className="text-lg font-bold text-slate-900">FlowTax — Composição de tributos e custas</h2><p className="text-sm text-slate-600">Confira IPTU, lixo, CIP, honorários por exercício e custas administrativas. Importe a composição para o processo selecionado. A taxa administrativa não compõe o boleto.</p></header>
  <label className="block text-sm font-semibold">Processo<SearchableSelect aria-label="Processo para composição tributária" value={taskId} onChange={e=>setTaskId(e.target.value)} className="mt-1 block w-full rounded border border-slate-300 bg-transparent p-2 text-sm"><option value="">Selecione um processo</option>{tasks.map(item=><option key={item.id} value={item.id}>{item.processNumber} — {item.clientName} — {item.quadra}/{item.lote} — {item.loteamento}</option>)}</SearchableSelect></label>
  <p className="text-xs text-slate-600">Confira o integral de cada boleto atualizado. A parcela da empresa é a diferença entre o integral e o proporcional do cliente. Os ajustes ficam em rascunho até a importação explícita; não alteram o distrato nem gravam pagamentos.</p>
  {!task&&<section className="ft-tax-panel p-3"><h3 className="font-bold">Composição de custas</h3><p className="text-xs">Selecione um processo para carregar tributos e custas e editar o demonstrativo.</p></section>}
  {task&&<TaxDetails key={userId+':'+task.id} task={task} userId={userId} baseReady={baseReady} onSave={onSave}/>}
 </section>;
}

/** Read-only, privacy-minimized evidence from the rendered UI, not a second calculation.
 * No text inputs, free text, customer identifiers, URLs or raw HTML are copied. */
export const EDITOR_CAPTURE_LIMIT=500;
const normalized=(s:string)=>s.replace(/\s+/g,' ').trim();
const allowedColumns=new Set(['valor','valor original','saldo a vincular','saldo disponível para vincular','valor pago','valor previsto','total','quantidade','percentual','percentagem','parcela','data de pagamento','data efetiva','vencimento','data prevista','situação','status','prazo','saldo','diferença','retenção','provisionado','iptu','custas','tempo','duração']);
const allowedLabels=['Processos cadastrados','Em andamento','Em etapa final','Vencidos','Saúde do SLA','No prazo','Total cadastrado','Valor original','Pago (baixas)','Dos quais, por data','Aguardando','Saldo disponível para vincular','Excedente','Provisionado','Valor do distrato','Valor a receber','Total pago','Retenção','Custas','IPTU','Hoje','Próximos no mês','Eventos no mês','Parcelas vencidas sem baixa','Processos ativos','Processos concluídos','Taxa de retrabalho','Índice de retrabalho','Total de processos','Total de registros'];
const labels=new Set(allowedLabels.map(s=>s.toLocaleLowerCase('pt-BR')));
const amount=/^(?:-?R\$\s*-?\d{1,3}(?:\.\d{3})*,\d{2}|-?R\$\s*-?\d+,\d{2})$/;
const percent=/^-?\d{1,3}(?:[.,]\d{1,4})?\s*%$/;
const number=/^-?\d{1,9}(?:\.\d{3})*(?:,\d{1,4})?$/;
const date=/^\d{2}\/\d{2}\/\d{4}(?: \d{2}:\d{2}(?::\d{2})?)?$/;
const statuses=new Set(['Programado','Pago','Cancelado','Dados pendentes','Confirmado automaticamente por data','Vencido','Vencida','Pendente','Concluído','Finalizado','Aprovado','Não informado','Sim','Não','—','-']);
export function safeRenderedValue(raw:string,kind:'money-percent'|'metric'|'table'='money-percent'):string|null{
 const s=normalized(raw);
 if(s.length>48)return null;
 if(amount.test(s)||percent.test(s))return s;
 if(kind!=='money-percent'&&(s==='—'||number.test(s)||statuses.has(s)))return s;
 if(kind==='table'&&(date.test(s)||/^\d{1,3}\/\d{1,3}$/.test(s)))return s;
 return null;
}
function rendered(el:Element){
 if(el.closest('[hidden],[aria-hidden="true"],[data-editor-log-exclude],script,style'))return false;
 if(!el.getClientRects().length)return false;
 for(let p:Element|null=el;p;p=p.parentElement){const style=getComputedStyle(p);if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse')return false;}
 return true;
}
const text=(el:Element)=>normalized((el as HTMLElement).innerText||'');
const safeKey=(s:string|undefined)=>s&&/^[a-zA-Z0-9_/-]{1,90}$/.test(s)?s:undefined;
export function captureEditorScreen(root:Element|null|undefined,scope:string){
 if(!root)return {scope,status:'not-mounted' as const,reason:'Tela não disponível; não inferir valores de outra aba.'};
 const metrics:{label:string|null;displayed:string;windowId?:string;ordinal:number}[]=[];
 const tables:{index:number;rows:{index:number;cells:{column:number;label:string;displayed:string}[];state?:string}[];totalRenderedRows:number;omittedRows:number}[]=[];
 let metricCandidates=0,rowBudget=EDITOR_CAPTURE_LIMIT,tableIndex=0;
 for(const el of root.querySelectorAll('strong,b,output,span,td,div,p,small')){
  if(el.children.length||el.closest('table')||!rendered(el))continue;
  const value=text(el),parent=el.parentElement;
  const sibling=parent?Array.from(parent.children).find(c=>c!==el&&labels.has(text(c).toLocaleLowerCase('pt-BR'))):undefined;
  const label=sibling?text(sibling):null;
  const display=safeRenderedValue(value,label?'metric':'money-percent');
  if(display===null)continue;
  metricCandidates++;
  if(metrics.length<EDITOR_CAPTURE_LIMIT)metrics.push({label,displayed:display,windowId:safeKey(el.closest<HTMLElement>('[data-dashboard-window]')?.dataset.dashboardWindow),ordinal:metricCandidates});
 }
 for(const table of root.querySelectorAll('table')){
  if(!rendered(table))continue;tableIndex++;
  const headers=Array.from(table.querySelectorAll('thead tr:last-child th')).map(h=>text(h).toLocaleLowerCase('pt-BR'));
  const rows=Array.from(table.querySelectorAll('tbody tr')).filter(rendered);
  if(!headers.some(h=>allowedColumns.has(h)))continue;
  const selected=rows.slice(0,rowBudget);rowBudget-=selected.length;
  tables.push({index:tableIndex,totalRenderedRows:rows.length,omittedRows:rows.length-selected.length,rows:selected.map((row,i)=>({index:i+1,state:safeKey((row as HTMLElement).dataset.paymentRowState),cells:Array.from(row.querySelectorAll(':scope > td')).flatMap((cell,column)=>{
   const label=headers[column];if(!allowedColumns.has(label)||!rendered(cell))return [];
   // Dates, amounts and states only. Never copy identifier columns or free text.
   const raw=text(cell);
   const displayed=label==='situação'||label==='status'?(statuses.has(raw)?raw:null):['data de pagamento','data efetiva','vencimento','data prevista'].includes(label)?(date.test(raw)||raw==='—'||raw==='-'?raw:null):safeRenderedValue(raw,'table');return displayed===null?[]:[{column:column+1,label,displayed}];
  })}))});
 }
 const filters=Array.from(root.querySelectorAll('select,input[type=checkbox],input[type=radio],button[aria-pressed]')).filter(rendered).slice(0,200).map((el,i)=>{
  if(el instanceof HTMLSelectElement)return {ordinal:i+1,type:'select',selectedIndex:el.selectedIndex,options:el.options.length};
  if(el instanceof HTMLInputElement)return {ordinal:i+1,type:el.type,checked:el.checked};
  return {ordinal:i+1,type:'toggle',pressed:el.getAttribute('aria-pressed')==='true'};
 });
 return {scope,status:'captured' as const,source:'DOM renderizado no momento do download; inclui conteúdo rolável montado, não páginas não montadas',metrics,tables,filters,limits:{metricCandidates,metricsOmitted:metricCandidates-metrics.length,tableRowLimit:EDITOR_CAPTURE_LIMIT,filterLimit:200},privacy:'Somente valores de formato permitido e rótulos fixos; nomes, identificadores e texto livre omitidos. Colunas não reconhecidas não são copiadas.'};
}
export const EDITOR_REPRODUCTION_GUIDE=[
 'Identifique versão, aba, filtros e confirmação da base antes de comparar.',
 'Compare evidência renderizada com valores de origem e resultados recalculados; divergência não prova qual regra está errada.',
 'Não tratar ausência, campos omitidos ou dados não capturados como zero.',
 'Reproduza com dados sintéticos e corrija a função compartilhada, sem fixar números reais ou alterar os registros para ajustar a tela.',
 'Execute consistência, TypeScript, testes e build; confirme CI e publicação separadamente.'
];
export function safeEditorScreen(scope:string){
 if(typeof document==='undefined')return captureEditorScreen(null,scope);
 const root=scope.startsWith('process/')?document.getElementById('flowtask-process-active-panel'):scope.startsWith('settings/')?document.getElementById('flowtask-parameter-panel'):document.querySelector('[data-editor-screen-root]');
 return captureEditorScreen(root,scope);
}

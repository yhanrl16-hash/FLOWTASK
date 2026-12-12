import type {jsPDF} from 'jspdf';
import type {ProcessTask,Stage} from '../types';
import {reportAutoTable as autoTable} from './reportModelTable';
import {readReportModel,reportModelRGB} from './reportModelPreferences';
import {buildFinancialSummary} from './financialSummary';
import {calculateDistratoTotals,formatBRL} from './processCalculations';
import {distratoPaidDistribution} from './distratoPaidDistribution';
import {getProcessChecklist} from './processChecklist';
import {hasCorrectionRework} from './dashboardMetrics';
import {operationalPaymentStatus,paymentDisplayTotals} from './paymentEntries';
import {processPaymentSources} from './processPaymentSources';
import {taskSaleNumber,taskNameLoteamento} from './processIdentity';
import {formatDateTime,isTaskCanceled,isTaskCompletedOrFinal} from './sla';

const title='RELATÓRIO COMPLETO DO PROCESSO';
const m=14;
const display=(v:unknown)=>typeof v==='string'&&v.trim()?v.trim():'Não informado';
const money=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?formatBRL(v):'Não informado';
const day=(v?:string)=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):display(v);
const date=(v?:string)=>v&&Number.isFinite(Date.parse(v))?formatDateTime(v):'Não informado';
const cents=(v:number)=>Math.round(v*100);
const actualAmount=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n);
const accent=()=>reportModelRGB(readReportModel(title).accent);
const end=(doc:jsPDF)=>(doc as any).lastAutoTable.finalY+2.5;
const room=(doc:jsPDF,y:number,height=24)=>{if(y+height>doc.internal.pageSize.getHeight()-19){doc.addPage();return 20;}return y;};
function heading(doc:jsPDF,y:number,label:string){
 y=room(doc,y);
 doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(...accent());
 doc.text(label,m,y);doc.setDrawColor(203,213,225);doc.setLineWidth(.18);
 doc.line(m,y+2,doc.internal.pageSize.getWidth()-m,y+2);
 return y+4;
}
function table(doc:jsPDF,y:number,headers:string[],rows:string[][]){
 autoTable(doc,{startY:y,head:[headers],body:rows,theme:'plain',headStyles:{fillColor:[241,245,249],textColor:[15,23,42],fontStyle:'bold'},styles:{fontSize:7.5,cellPadding:0.9,overflow:'linebreak',lineColor:[226,232,240],lineWidth:{bottom:.1}},margin:{left:m,right:m,top:20,bottom:19},rowPageBreak:'avoid',showHead:'everyPage'});
 return end(doc);
}
export function executiveStatus(task:ProcessTask,stages:Stage[]){
 if(isTaskCanceled(task.currentStageId,stages))return 'Processo cancelado';
 if(task.isArchived)return 'Arquivado';
 if(isTaskCompletedOrFinal(task.currentStageId,stages)||task.completionRegistration?.stageId===task.currentStageId&&task.completionRegistration?.registeredAt)return 'Processo finalizado';
 return stages.find(s=>s.id===task.currentStageId)?.name||'Etapa não informada';
}
export function executiveHistory(task:ProcessTask){
 const rows:{label:string;at:string;actor:string;details:string}[]=[];
 if(task.openedAt)rows.push({label:'Cadastro',at:task.openedAt,actor:'',details:''});
 for(const h of task.history||[])rows.push({label:h.newStageName||'Movimentação',at:h.timestamp,actor:h.user,details:[h.previousStageName?'De: '+h.previousStageName:'',h.reason].filter(Boolean).join(' | ')});
 if(task.approvalForwardedAt)rows.push({label:'Encaminhamento para aprovação',at:task.approvalForwardedAt,actor:task.approvalForwardedBy||'',details:'Data efetiva registrada'});
 if(task.approvalEffectiveRegistration?.approvedAt)rows.push({label:'Aprovação efetiva',at:task.approvalEffectiveRegistration.approvedAt,actor:task.approvalEffectiveRegistration.registeredBy,details:'Responsável pelo registro'});
 if(task.completionRegistration?.registeredAt)rows.push({label:'Registro de finalização',at:task.completionRegistration.registeredAt,actor:task.completionRegistration.registeredBy,details:''});
 return rows.sort((a,b)=>(Date.parse(a.at)||Infinity)-(Date.parse(b.at)||Infinity));
}
/** Executive display only. No persistence, invented dates, or alternative financial formula. */
export function executiveDistribution(task:ProcessTask){
 const d=task.distratoData;
 if(task.category==='Acordo Jurídico'||!d||![d.totalPaidAmount,d.calculatedRetentionAmount,d.outstandingIptuAmount,d.outstandingSaleCostsAmount,d.totalToReceive].every(actualAmount))return undefined;
 const s=buildFinancialSummary(task);
 if(s.importedFinancials)return undefined;
 const totals=calculateDistratoTotals(d);
 if(cents(totals.totalPaidAmount)!==cents(d.totalPaidAmount)||cents(totals.calculatedRetentionAmount)!==cents(d.calculatedRetentionAmount)||cents(totals.totalToReceive)!==cents(d.totalToReceive)||cents(s.provisioned)!==cents(totals.totalToReceive))return undefined;
 const model=distratoPaidDistribution(totals,d.outstandingIptuAmount!,d.outstandingSaleCostsAmount!,s.bilateralRetention?s.fruition:undefined);
 return model.status==='ready'?model:undefined;
}
export function appendExecutiveSummary(doc:jsPDF,task:ProcessTask,stages:Stage[],startY:number,now:Date){
 let y=heading(doc,startY,'FICHA EXECUTIVA DE CONTROLE PROCESSUAL | EPR');
 const w=doc.internal.pageSize.getWidth()-2*m;
 const s=buildFinancialSummary(task);
 y=table(doc,y,['Processo cadastrado','Categoria','Situação atual'],[[display(task.processNumber),display(task.category),executiveStatus(task,stages)]]);
 y=table(doc,y,['Titular','ID cliente','Venda'],[[display(task.clientName),display(task.clientId),display(taskSaleNumber(task))]]);
 y=table(doc,y,['Obra / loteamento','Identificador','Cadastro'],[[[task.enterprise,taskNameLoteamento(task)].filter(Boolean).join(' / ')||'Não informado',[task.quadra&&'QD '+task.quadra,task.lote&&'LT '+task.lote,task.sublote].filter(Boolean).join(' / ')||'Não informado',date(task.openedAt)]]);
 const imported=s.importedFinancials;
 const hasFinancial=Boolean(task.distratoData||task.agreementData||task.adminCancellationData);
 const cards: [string,string][] = imported?
 [['Distrato informado (CSV)',money(imported.distrato)],['Custas informadas (CSV)',money(imported.costs)],['Provisionado informado (CSV)',actualAmount(imported.provisioned)?money(imported.provisioned):display(imported.provisionedStatus)],['Provisionado final',imported.provisioned===undefined?'Não informado':money(s.provisioned)]]:
 [['Total pago',task.distratoData?money(s.totalPaid):'Não informado'],['Retenção',task.distratoData?money(s.retained):'Não informado'],['Base disponível',hasFinancial?money(s.base):'Não informado'],['Provisionado — valor a devolver',hasFinancial?money(s.provisioned):'Não informado']];
 const gap=2;
 const cw=(w-gap)/2;
 // Fit content rather than reserving fixed tall cards. Measure both columns first.
 for(let i=0;i<cards.length;i+=2){
  const row=cards.slice(i,i+2).map(([label,value])=>{
   doc.setFont('helvetica','normal');doc.setFontSize(7);
   const labels=doc.splitTextToSize(label,cw-5) as string[];
   doc.setFont('helvetica','bold');doc.setFontSize(11);
   const values=doc.splitTextToSize(value,cw-5) as string[];
   const valueY=3.5+(labels.length-1)*3+4.5;
   return {labels,values,valueY,height:Math.max(12,valueY+(values.length-1)*4.5+2.5)};
  });
  const height=Math.max(...row.map(card=>card.height));
  y=room(doc,y,height);
  row.forEach((card,column)=>{
   const x=m+column*(cw+gap);
   doc.setFillColor(248,250,252);doc.setDrawColor(226,232,240);doc.roundedRect(x,y,cw,height,1.3,1.3,'FD');
   doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(71,85,105);
   card.labels.forEach((line,j)=>doc.text(line,x+2.5,y+3.5+j*3));
   doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(15,23,42);
   card.values.forEach((line,j)=>doc.text(line,x+2.5,y+card.valueY+j*4.5));
  });
  y+=height+gap;
 }
 y+=1;
 const distribution=executiveDistribution(task);
 if(distribution){
  y=heading(doc,y,'DEMONSTRATIVO — DISTRIBUIÇÃO DO VALOR PAGO');
  y=room(doc,y,15);
  for(const row of distribution.rows){if(row.width>0){doc.setFillColor(...reportModelRGB(row.color));doc.rect(m+w*row.start/100,y,w*row.width/100,4,'F');}}
  if(distribution.baseMarker!==null){doc.setDrawColor(255,255,255);doc.setLineWidth(.5);const x=m+w*distribution.baseMarker/100;doc.line(x,y,x,y+4);}
  y=table(doc,y+6,['Composição','Valor','% sobre total pago'],distribution.rows.map(row=>[row.label,money(row.amount),row.percentage===null?'—':row.percentage.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%']));
  if(distribution.excess>0){y=room(doc,y,12);doc.setFontSize(8);doc.setTextColor(146,64,14);doc.text('Saldo devedor para análise: '+money(distribution.excess),m,y);y+=5;}
 }
 const checks=getProcessChecklist(task);
 const recorded=checks.filter(row=>row.status==='Conferido'||row.status==='Pendente');
 const confirmed=recorded.filter(row=>row.status==='Conferido').length;
 const pending=Array.isArray(task.pendings)?String(task.pendings.filter(p=>p.status==='pendente'||p.status==='em_andamento').length):'Não informado';
 y=heading(doc,y,'INDICADORES OPERACIONAIS');
 y=table(doc,y,['Conferência registrada','Pendências abertas','Retrabalho registrado','Responsável atual'],[[recorded.length?confirmed+' / '+recorded.length+' itens':'Sem itens aferidos',pending,hasCorrectionRework(task,stages,now)?'Sim':(task.history?.length||task.timers?.length?'Não identificado':'Sem histórico'),display(task.currentAssignee)]]);
 const entries=task.paymentEntries||[];
 if(entries.length){
  const totals=paymentDisplayTotals(entries,now);
  y=table(doc,y,['Liquidado registrado','Baixa automática por data','Aguardando'],[[money(totals.settledCents/100),money(totals.confirmedByDateCents/100),money(totals.awaitingCents/100)]]);
 }
 return y;
}
export function appendExecutivePayments(doc:jsPDF,task:ProcessTask,startY:number,now:Date){
 let y=heading(doc,startY,'CONTROLE FINANCEIRO — REGISTROS DE PAGAMENTO');
 const entries=task.paymentEntries||[];
 if(entries.length)y=table(doc,y,['Parcela / finalidade','Processo de pgto.','Prevista / efetiva','Valor','Situação'],entries.map(e=>[[e.parcel,e.purpose].filter(Boolean).join(' / '),display(e.processNumber),[day(e.plannedDate),e.paidDate?'Efetiva: '+day(e.paidDate):''].filter(Boolean).join(' | '),Number.isSafeInteger(e.amountCents)?money(e.amountCents/100):'Não informado',operationalPaymentStatus(e,now)]));
 else y=table(doc,y,['Situação'],[['Nenhum registro de pagamento cadastrado']]);
 const planned=processPaymentSources(task).filter(p=>!entries.some(e=>e.sourceId===p.id));
 if(planned.length){
  y=heading(doc,y,'PARCELAS DE ORIGEM SEM REGISTRO VINCULADO — NÃO COMPROVAM PAGAMENTO');
  y=table(doc,y,['Parcela / finalidade','Referência','Vencimento','Valor previsto'],planned.map(p=>[p.parcel+' / '+p.purpose,display(p.processNumber),day(p.dueDate),money(p.amountCents/100)]));
 }
 return y;
}
export function appendExecutiveHistory(doc:jsPDF,task:ProcessTask,startY:number){
 let y=heading(doc,startY,'TRAMITAÇÃO ADMINISTRATIVA — HISTÓRICO REGISTRADO');
 const rows=executiveHistory(task);
 const recent=rows.filter(h=>Number.isFinite(Date.parse(h.at))).slice(-4);
 if(recent.length){
  y=room(doc,y,31);
  const w=doc.internal.pageSize.getWidth()-2*m, step=w/recent.length;
  const center=(i:number)=>m+step*(i+.5);
  doc.setDrawColor(148,163,184);doc.setLineWidth(.4);
  if(recent.length>1)doc.line(center(0),y+2,center(recent.length-1),y+2);
  recent.forEach((h,i)=>{
   const x=center(i);
   doc.setFillColor(...accent());doc.circle(x,y+2,1.7,'F');
   doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(15,23,42);
   const lines=doc.splitTextToSize(h.label,step-4) as string[];
   const short=lines.length>3?[...lines.slice(0,2),'Ver histórico']:lines;
   doc.text(short,x,y+7,{align:'center'});
   doc.setFont('helvetica','normal');doc.setTextColor(71,85,105);
   doc.text(date(h.at),x,y+20,{align:'center'});
  });
  y+=25;
 }
 return table(doc,y,['Movimentação','Data e hora','Responsável / registrador','Detalhes'],rows.length?rows.map(h=>[h.label,date(h.at),display(h.actor),h.details]):[['Nenhuma movimentação registrada','','','']]);
}

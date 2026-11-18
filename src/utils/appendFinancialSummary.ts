import type {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import {buildFinancialSummary,FinancialSummarySource} from './financialSummary';
import {formatBRL} from './processCalculations';
import {resolvePaymentAllocations} from './paymentAllocations';

/** Concise final totals: itemized entries already belong to the detailed financial tables. */
export function appendFinancialSummary(doc:jsPDF,source:FinancialSummarySource,y:number):number{
 const s=buildFinancialSummary(source);
 if(s.importedFinancials){
  const original=s.importedFinancials;
  if(y>doc.internal.pageSize.getHeight()-60){doc.addPage();y=20;}
  doc.setFontSize(11);doc.text('Valores informados no CSV — sem recálculo',14,y);
  autoTable(doc,{startY:y+5,head:[['Campo','Valor informado']],body:[['Valor do distrato',original.distrato===undefined?'Não informado':formatBRL(original.distrato)],['Total das custas',original.costs===undefined?'Não informado':formatBRL(original.costs)],['Provisionado informado (original CSV)',original.provisioned===undefined?(original.provisionedStatus||'Não informado'):formatBRL(original.provisioned)],['Provisionado final (mínimo zero)',original.provisioned===undefined?'Não informado':formatBRL(s.provisioned)]],theme:'grid',styles:{fontSize:8,cellPadding:0.9},margin:{left:14,right:14}});
  return (doc as any).lastAutoTable.finalY+4;
 }
 const allocations=resolvePaymentAllocations(source);
 const rows:string[][]=[];
 const push=(label:string,amount:number,detail='')=>rows.push([label,detail,formatBRL(amount)]);
 // Always preserve the reconciliation values, including legitimately calculated zero totals.
 rows.push(['BASE DISPONÍVEL PARA RESTITUIÇÃO','Antes de novos abatimentos',formatBRL(s.base)]);
 if(s.recordedTotal!==0)push('Total das receitas e custas registradas',s.recordedTotal);
 if(s.chargesAlreadyIncluded!==0)push('Débitos já considerados na base',s.chargesAlreadyIncluded,'Não descontar novamente');
 if(s.deductionsTotal!==0)push('TOTAL A DESCONTAR',s.deductionsTotal);
 const details=[
  s.finalDueDate ? 'Venc.: '+s.finalDueDate.split('-').reverse().join('/') : '',
  allocations.provisioned?.paymentDate ? 'Pagamento: '+allocations.provisioned.paymentDate.split('-').reverse().join('/') : '',
  allocations.provisioned?.paymentProcessNumber?.trim() ? 'Processo: '+allocations.provisioned.paymentProcessNumber.trim() : ''
 ].filter(Boolean).join(' | ');
 for(const entry of [{id:'iptu' as const,label:'IPTU'},{id:'costs' as const,label:'Custas'}]){
  const record=allocations[entry.id];
  const fields=[
   record?.paymentDate?'Data: '+record.paymentDate.split('-').reverse().join('/'): '',
   record?.paymentProcessNumber?.trim()?'Processo: '+record.paymentProcessNumber.trim(): ''
  ].filter(Boolean);
  if(fields.length)rows.push(['Pagamento de '+entry.label,fields.join(' | '),'']);
 }
 if(y>doc.internal.pageSize.getHeight()-65){doc.addPage();y=20;}
 doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(21,53,95);
 doc.text('Resumo final — conciliação e Provisionado',14,y);y+=5;
 autoTable(doc,{
  startY:y,head:[['Composição','Tratamento','Valor']],body:rows,
  foot:[['PROVISIONADO — VALOR A DEVOLVER',details,formatBRL(s.provisioned)]],
  showFoot:'lastPage',theme:'grid',styles:{fontSize:8,cellPadding:0.9},
  headStyles:{fillColor:[21,53,95]},
  footStyles:{fillColor:[209,250,229],textColor:[6,95,70],fontStyle:'bold'},
  margin:{left:14,right:14,bottom:18},columnStyles:{0:{cellWidth:68},1:{cellWidth:82},2:{halign:'right'}}
 });
 return (doc as any).lastAutoTable.finalY+4;
}

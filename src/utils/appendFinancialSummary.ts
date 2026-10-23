import type {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import {buildFinancialSummary,FinancialSummarySource} from './financialSummary';
import {formatBRL} from './processCalculations';
import {resolvePaymentAllocations} from './paymentAllocations';
export function appendFinancialSummary(doc:jsPDF,source:FinancialSummarySource,y:number):number {
 const s=buildFinancialSummary(source);
 const paymentAllocations=resolvePaymentAllocations(source);
 const paymentText=(key:'iptu'|'costs'|'provisioned')=>{
  const row=paymentAllocations[key];
  const date=row?.paymentDate?row.paymentDate.split('-').reverse().join('/'):'Não informada';
  const process=row?.paymentProcessNumber?.trim()||'Não informado';
  return `Pagamento: ${date} | Processo: ${process}`;
 };
 if(y>doc.internal.pageSize.getHeight()-65){doc.addPage();y=20;}
 doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(21,53,95);doc.text('Resumo final de receitas e Provisionado',14,y);y+=5;
 const rows:string[][]=[...s.payments.map(p=>[p.label,'Composição do valor pago',formatBRL(p.amount)]),['TOTAL PAGO','',formatBRL(s.totalPaid)],['Retenção',`${s.retentionPercentage}%`,formatBRL(s.retained)],['Base do distrato','Antes dos abatimentos finais',formatBRL(s.base)]];
 for(const group of s.revenueGroups){for(const item of group.items)rows.push([item.label,`${item.period} | ${item.deduct?'Descontar da restituição':'Somente registro'}`,formatBRL(item.amount)]);rows.push(['Subtotal: '+group.label,'',formatBRL(group.amount)]);}
 rows.push(['Total de receitas registradas','Descontos detalhados abaixo',formatBRL(s.recordedTotal)]);
 for(const item of s.allocationRows.slice(0,2))rows.push([`${item.number}ª parcela — ${item.label}`,paymentText(item.number===1?'iptu':'costs'),formatBRL(item.amount)]);
 if(s.chargesAlreadyIncluded)rows.push(['Já abatido na base','Não descontar novamente',formatBRL(-s.chargesAlreadyIncluded)]);
 for(const item of s.installments)rows.push([(item.includedInCharges?'Já incluída no IPTU/custas: ':'A descontar: ')+(item.installment||'Parcela'),item.dueDate?item.dueDate.split('-').reverse().join('/'):'Vencimento não informado',formatBRL(item.amount)]);
 rows.push(['Outras receitas marcadas','A descontar',formatBRL(s.discountedRevenueTotal)],['TOTAL A DESCONTAR','',formatBRL(s.deductionsTotal)]);
 autoTable(doc,{startY:y,head:[['Receita / composição','Período / tratamento','Valor']],body:rows,foot:[['ÚLTIMA PARCELA — PROVISIONADO DO CLIENTE',[s.finalDueDate?`Venc.: ${s.finalDueDate.split('-').reverse().join('/')}`:'Vencimento não informado',paymentText('provisioned')].join(' | '),formatBRL(s.provisioned)]],showFoot:'lastPage',theme:'grid',styles:{fontSize:8,cellPadding:2},headStyles:{fillColor:[21,53,95]},footStyles:{fillColor:s.provisioned<0?[255,228,230]:[209,250,229],textColor:s.provisioned<0?[159,18,57]:[6,95,70],fontStyle:'bold'},margin:{left:14,right:14,bottom:18},columnStyles:{0:{cellWidth:68},1:{cellWidth:82},2:{halign:'right'}}});
 return (doc as any).lastAutoTable.finalY+8;
}

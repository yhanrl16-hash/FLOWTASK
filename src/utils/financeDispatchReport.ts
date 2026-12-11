import {jsPDF} from 'jspdf';
import {allowsFinanceArchiveProtocol} from './documentMedium';
import {reportAutoTable as autoTable} from './reportModelTable';
import type {ProcessTask,Stage} from '../types';
import {financeDispatchPaymentState,financeDispatchBuckets,financeRemittances} from './financeDispatch';
import {drawInstitutionalHeading,institutionalTableStyles,drawInstitutionalFooter,drawInstitutionalSignatures} from './institutionalReport';
import {downloadPdf} from './exportDownload';
import {currentRemittanceDay,validRecordedDelivery} from './processRemittance';
import {archiveReportIdentifier,archiveReportLoteamento,type ArchiveReportSigner} from './archiveReport';

export function createFinanceDispatchPdf(tasks:ProcessTask[],stages:Stage[],options:{sent?:boolean;issuedAt?:Date;sender?:ArchiveReportSigner;receiver?:ArchiveReportSigner;batchId?:string}={}){
 const {sent=false,issuedAt=new Date(),sender,receiver,batchId}=options;
 const rows=financeDispatchBuckets(tasks,stages)[sent?'sent':'pending'].filter(task=>allowsFinanceArchiveProtocol(task)&&(!batchId||financeRemittances(task).some(row=>row.batchId===batchId)));
 if(!rows.length)throw Error('Não há processos para incluir no relatório do Financeiro.');
 const paymentRows=rows.map(task=>({task,payment:financeDispatchPaymentState(task)}));
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
 const h=doc.internal.pageSize.getHeight();
 const title=sent?'RELATÓRIO DE PROCESSOS ENCAMINHADOS AO FINANCEIRO':'RELATÓRIO DE PROCESSOS PENDENTES DE ENVIO AO FINANCEIRO';
 const batches=[...new Set(rows.flatMap(task=>financeRemittances(task).map(row=>row.batchId)))];
 const protocol=sent?(batchId||(batches.length===1?batches[0]:'Consultar remessas individuais')):undefined;
 const y=drawInstitutionalHeading(doc,title,{origin:'Distratos',destination:'Departamento Financeiro',issuedAt,protocol},sent?['Consulte a remessa original no histórico.']:[]);
 // Mesma identificação cadastral do relatório do Arquivo, preservando
 // zeros à esquerda e evitando duplicar o código da obra no loteamento.
 const widths=[12,49,23,36,30,32];
 autoTable(doc,{...institutionalTableStyles(),startY:y,head:[['ORDEM','TITULAR','IDENTIFICADOR','LOTEAMENTO','TIPO DE PROCESSO','Nº PROC. PGTO']],body:paymentRows.map(({task:t,payment},index)=>[String(index+1),t.clientName||'Não informado',archiveReportIdentifier(t)||'Não informado',archiveReportLoteamento(t)||'Não informado',t.category||'Não informado',payment.paymentReferences.join('; ')||'Não informado']),columnStyles:Object.fromEntries(widths.map((cellWidth,index)=>[index,{cellWidth}])),margin:{left:14,right:14,top:14,bottom:72},showHead:'everyPage',rowPageBreak:'avoid',didParseCell:({cell,column})=>{
  const prior=doc.getFont(),size=doc.getFontSize();
  doc.setFont(cell.styles.font,cell.styles.fontStyle);doc.setFontSize(cell.styles.fontSize);
  const tw=Math.max(...cell.text.map(line=>doc.getTextWidth(line)),0);
  if(tw>0)cell.styles.fontSize=Math.max(6,Math.min(cell.styles.fontSize,cell.styles.fontSize*(widths[column.index]-cell.padding('horizontal')-.2)/tw));
  doc.setFont(prior.fontName,prior.fontStyle);doc.setFontSize(size);
 }});
 const finalY=(doc as jsPDF & {lastAutoTable:{finalY:number}}).lastAutoTable.finalY+7;
 if(finalY>h-64)doc.addPage();
 const totalY=finalY>h-64?24:finalY;
 doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(15,23,42);
 doc.text('Total de processos: '+rows.length,14,totalY);
 // A data de emissão/gravação não é a data de entrega. Uma data comum
 // só pode ser impressa quando todos os registros pertinentes a confirmam.
 const deliveries=sent?rows.map(task=>financeRemittances(task).filter(row=>!batchId||row.batchId===batchId)):[];
 const entries=deliveries.flat();
 const dates=[...new Set(entries.filter(validRecordedDelivery).map(row=>new Date(row.effectiveSentAt!).toISOString()))];
 const commonDelivery=deliveries.length&&deliveries.every(group=>group.length>0)&&entries.every(validRecordedDelivery)&&dates.length===1?new Date(dates[0]):undefined;
 const delivery=commonDelivery?commonDelivery.toLocaleDateString('pt-BR',{timeZone:'America/Araguaina'})+'  HORA: '+commonDelivery.toLocaleTimeString('pt-BR',{timeZone:'America/Araguaina',hour:'2-digit',minute:'2-digit'}):undefined;
 // Não existe registro independente de recebimento nesta entidade; reservar
 // espaço para a confirmação do responsável, sem presumir o horário.
 drawInstitutionalSignatures(doc,sender,receiver,{delivery});
 drawInstitutionalFooter(doc,sent?'Consulta de encaminhamentos':'Recebimento sujeito à confirmação');
 return doc;
}
export function exportFinanceDispatchPdf(tasks:ProcessTask[],stages:Stage[],options:Parameters<typeof createFinanceDispatchPdf>[2]={}){
 const issuedAt=options.issuedAt||new Date();
 downloadPdf(createFinanceDispatchPdf(tasks,stages,{...options,issuedAt}),'Relatorio_Financeiro_'+(options.sent?'Encaminhados_':'Pendentes_')+currentRemittanceDay(issuedAt)+'.pdf');
}

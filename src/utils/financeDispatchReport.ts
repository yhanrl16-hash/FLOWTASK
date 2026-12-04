import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {ProcessTask,Stage} from '../types';
import {financeDispatchAmount,financeDispatchBuckets,financeRemittances} from './financeDispatch';
import {drawInstitutionalHeading,institutionalTableStyles,drawInstitutionalFooter,drawInstitutionalSignatures} from './institutionalReport';
import {downloadPdf} from './exportDownload';
import {currentRemittanceDay} from './processRemittance';
import type {ArchiveReportSigner} from './archiveReport';

const money=(v:number)=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function createFinanceDispatchPdf(tasks:ProcessTask[],stages:Stage[],options:{sent?:boolean;issuedAt?:Date;sender?:ArchiveReportSigner;receiver?:ArchiveReportSigner;batchId?:string}={}){
 const {sent=false,issuedAt=new Date(),sender,receiver,batchId}=options;
 const rows=financeDispatchBuckets(tasks,stages)[sent?'sent':'pending'].filter(task=>!batchId||financeRemittances(task).some(row=>row.batchId===batchId));
 if(!rows.length)throw Error('Não há processos para incluir no relatório do Financeiro.');
 if(rows.some(t=>!t.processNumber?.trim()))throw Error('Informe o número cadastrado dos processos antes de emitir o relatório.');
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight();
 const title=sent?'RELATÓRIO DE PROCESSOS ENCAMINHADOS AO FINANCEIRO':'RELATÓRIO DE PROCESSOS PENDENTES DE ENVIO AO FINANCEIRO';
 const batches=[...new Set(rows.flatMap(task=>financeRemittances(task).map(row=>row.batchId)))];
 const protocol=sent?(batchId||(batches.length===1?batches[0]:'Consultar remessas individuais')):undefined;
 const y=drawInstitutionalHeading(doc,title,{origin:'Distratos',destination:'Departamento Financeiro',issuedAt,protocol},sent?['Valores atuais dos processos; consulte a remessa original no histórico.']:[]);
 const widths=[27,65,22,13,13,42];
 autoTable(doc,{...institutionalTableStyles(),startY:y,head:[['Nº Processo','Cliente','Obra','QD','LT','Valor']],body:rows.map(t=>[t.processNumber,t.clientName||'Não informado',t.enterprise||'',t.quadra||'',t.lote||'',money(financeDispatchAmount(t))]),columnStyles:{0:{cellWidth:27},1:{cellWidth:65},2:{cellWidth:22},3:{cellWidth:13},4:{cellWidth:13},5:{cellWidth:42,halign:'right'}},margin:{left:14,right:14,top:14,bottom:72},showHead:'everyPage',rowPageBreak:'avoid',didParseCell:({cell,column})=>{
  const prior=doc.getFont(),size=doc.getFontSize();
  doc.setFont(cell.styles.font,cell.styles.fontStyle);doc.setFontSize(cell.styles.fontSize);
  const tw=Math.max(...cell.text.map(line=>doc.getTextWidth(line)),0);
  if(tw>0)cell.styles.fontSize=Math.max(6,Math.min(cell.styles.fontSize,cell.styles.fontSize*(widths[column.index]-cell.padding('horizontal')-.2)/tw));
  doc.setFont(prior.fontName,prior.fontStyle);doc.setFontSize(size);
 }});
 const total=rows.reduce((sum,t)=>sum+Math.round(financeDispatchAmount(t)*100),0)/100;
 const finalY=(doc as jsPDF & {lastAutoTable:{finalY:number}}).lastAutoTable.finalY+7;
 if(finalY>h-64)doc.addPage();
 const totalY=finalY>h-64?24:finalY;
 doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(15,23,42);
 doc.text('Total de processos: '+rows.length,14,totalY);doc.text(money(total),w-14,totalY,{align:'right'});
 drawInstitutionalSignatures(doc,sender,receiver);
 drawInstitutionalFooter(doc,sent?'Consulta de encaminhamentos':'Recebimento sujeito à confirmação');
 return doc;
}
export function exportFinanceDispatchPdf(tasks:ProcessTask[],stages:Stage[],options:Parameters<typeof createFinanceDispatchPdf>[2]={}){
 const issuedAt=options.issuedAt||new Date();
 downloadPdf(createFinanceDispatchPdf(tasks,stages,{...options,issuedAt}),'Relatorio_Financeiro_'+(options.sent?'Encaminhados_':'Pendentes_')+currentRemittanceDay(issuedAt)+'.pdf');
}

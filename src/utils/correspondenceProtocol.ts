import {jsPDF} from 'jspdf';
import {reportAutoTable as autoTable,attachReportModel} from './reportModelTable';
import {institutionalTableStyles,drawInstitutionalFooter} from './institutionalReport';
import {addReportLogoToPdf} from './reportBranding';
import {readReportModel} from './reportModelPreferences';
import {validPaymentDay,paymentCalendarDay} from './paymentDataValidation';

export const CORRESPONDENCE_PROTOCOL_TITLE='PROTOCOLO DE CORRESPONDÊNCIA - MALOTE';
export type CorrespondenceRow={sender:string;subject:string;destination:string;receivedOn:string};
export type CorrespondenceProtocol={sentOn:string;rows:CorrespondenceRow[];dispatchResponsible:string;receiptResponsible:string};
export const emptyCorrespondenceRow=():CorrespondenceRow=>({sender:'',subject:'',destination:'',receivedOn:''});
export const emptyCorrespondenceProtocol=(now=new Date()):CorrespondenceProtocol=>({sentOn:paymentCalendarDay(now),rows:[emptyCorrespondenceRow()],dispatchResponsible:'',receiptResponsible:''});
const clean=(value:string)=>value.trim().replace(/\s+/g,' ');
export function validateCorrespondenceProtocol(value:CorrespondenceProtocol):string[]{
 const errors:string[]=[];
 if(!validPaymentDay(value.sentOn))errors.push('Informe uma data de envio válida.');
 if(!value.rows.length||value.rows.length>100)errors.push('Informe de 1 a 100 correspondências.');
 value.rows.forEach((row,i)=>{
  const fields=[row.sender,row.subject,row.destination];
  if(fields.some(field=>!clean(field)))errors.push('Linha '+(i+1)+': preencha remetente, assunto e destino.');
  if(fields.some(field=>clean(field).length>240))errors.push('Linha '+(i+1)+': use até 240 caracteres por campo.');
  if(row.receivedOn&&(!validPaymentDay(row.receivedOn)||row.receivedOn<value.sentOn))errors.push('Linha '+(i+1)+': data de recebimento inválida ou anterior ao envio.');
 });
 if([value.dispatchResponsible,value.receiptResponsible].some(v=>clean(v).length>100))errors.push('Use até 100 caracteres nos nomes dos responsáveis.');
 return errors;
}
export function correspondenceSentLabel(day:string):string{
 if(!validPaymentDay(day))return '';
 return new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
}
export function createCorrespondenceProtocolPdf(value:CorrespondenceProtocol):jsPDF{
 const errors=validateCorrespondenceProtocol(value);
 if(errors.length)throw Error(errors.join('\n'));
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),m=14;
 const model=readReportModel(CORRESPONDENCE_PROTOCOL_TITLE);
 attachReportModel(doc,model);
 const widths=[34,49,47,27,25];
 autoTable(doc,{
  ...institutionalTableStyles(),
  startY:59,margin:{left:m,right:m,top:59,bottom:66},
  theme:'grid',
  head:[
   [{content:'ENVIADO EM:',styles:{halign:'center'}},{content:correspondenceSentLabel(value.sentOn),colSpan:4,styles:{halign:'center'}}],
   ['REMETENTE','ASSUNTO','DESTINO','DATA DE RECEBIMENTO','ASSINATURA'],
  ],
  body:value.rows.map(row=>[clean(row.sender).toLocaleUpperCase('pt-BR'),clean(row.subject).toLocaleUpperCase('pt-BR'),clean(row.destination).toLocaleUpperCase('pt-BR'),row.receivedOn?row.receivedOn.split('-').reverse().join('/'):'____/____/______','']),
  styles:{font:'helvetica',fontSize:8,cellPadding:2.5,minCellHeight:13,lineWidth:.22,lineColor:[15,23,42],textColor:[15,23,42],valign:'middle',overflow:'linebreak'},
  headStyles:{fillColor:[255,255,255],textColor:[15,23,42],fontStyle:'bold',fontSize:8,halign:'center',lineWidth:.22,lineColor:[15,23,42]},
  columnStyles:Object.fromEntries(widths.map((cellWidth,i)=>[i,{cellWidth,...(i>=3?{halign:'center' as const}:{})}])),
  showHead:'everyPage',rowPageBreak:'avoid',
 });
 const pages=doc.getNumberOfPages();
 for(let page=1;page<=pages;page++){
  doc.setPage(page);
  if(!addReportLogoToPdf(doc,w/2-25,8,50,31)){
   doc.setFont('helvetica','bold');doc.setFontSize(16);doc.setTextColor(15,23,42);doc.text('FIX URBANISMO',w/2,25,{align:'center'});
  }
  doc.setFont('helvetica','bold');doc.setFontSize(model.titleSize);doc.setTextColor(15,23,42);
  doc.text(doc.splitTextToSize(model.title,w-2*m),w/2,47,{align:'center'});
 }
 doc.setPage(pages);
 const block=(w-38)/2,y=h-49;
 const signers=[{x:m,title:'RESPONSÁVEL PELO ENVIO',name:value.dispatchResponsible},{x:w-m-block,title:'RESPONSÁVEL PELO RECEBIMENTO',name:value.receiptResponsible}];
 for(const person of signers){
  const center=person.x+block/2;
  doc.setDrawColor(15,23,42);doc.setLineWidth(.25);doc.line(person.x,y,person.x+block,y);
  doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(15,23,42);
  doc.text(person.title,center,y+6,{align:'center'});
  if(clean(person.name)){doc.setFont('helvetica','normal');doc.text(doc.splitTextToSize(clean(person.name).toLocaleUpperCase('pt-BR'),block),center,y+12,{align:'center'});}
 }
 drawInstitutionalFooter(doc);
 return doc;
}

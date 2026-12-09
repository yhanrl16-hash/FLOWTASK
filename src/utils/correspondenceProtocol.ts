import {jsPDF} from 'jspdf';
import {reportAutoTable as autoTable,attachReportModel} from './reportModelTable';
import {institutionalTableStyles,drawInstitutionalFooter} from './institutionalReport';
import {addReportLogoToPdf} from './reportBranding';
import {readReportModel} from './reportModelPreferences';
import {validPaymentDay,paymentCalendarDay} from './paymentDataValidation';

export const CORRESPONDENCE_PROTOCOL_TITLE='PROTOCOLO DE CORRESPONDÊNCIA - MALOTE';
export type CorrespondencePerson={id:string;name:string;jobTitle?:string;department:string;active:boolean};
export type CorrespondenceRow={sender:string;subject:string;destination:string;destinationCity?:string;/** Campo legado de rascunhos antigos; não utilizado na emissão. */receivedOn?:string;senderId?:string;destinationId?:string};
export type CorrespondenceProtocol={sentOn:string;rows:CorrespondenceRow[];dispatchResponsible:string;receiptResponsible:string;dispatchResponsibleId?:string;receiptResponsibleId?:string;dispatchJobTitle?:string;dispatchDepartment?:string;receiptJobTitle?:string;receiptDepartment?:string};
export const emptyCorrespondenceRow=():CorrespondenceRow=>({sender:'',subject:'',destination:'',destinationCity:''});
export const emptyCorrespondenceProtocol=(now=new Date()):CorrespondenceProtocol=>({sentOn:paymentCalendarDay(now),rows:[emptyCorrespondenceRow()],dispatchResponsible:'',receiptResponsible:''});
const clean=(value:string='')=>value.trim().replace(/\s+/g,' ');
export function correspondencePeople(users:readonly CorrespondencePerson[]){
 return users.filter(user=>user.active&&user.id&&clean(user.name)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
/** Seleções usam o ID estável; nomes/cargos/departamentos vêm do cadastro atual. */
export function resolveCorrespondencePeople(value:CorrespondenceProtocol,users:readonly CorrespondencePerson[]):{value:CorrespondenceProtocol;errors:string[]}{
 const people=new Map(correspondencePeople(users).map(person=>[person.id,person]));
 const errors:string[]=[];
 const find=(id:string|undefined,label:string)=>{
  if(!id)return undefined;
  const person=people.get(id);
  if(!person)errors.push(label+': usuário indisponível. Selecione novamente ou use preenchimento manual.');
  return person;
 };
 const dispatch=find(value.dispatchResponsibleId,'Responsável pelo envio'),receipt=find(value.receiptResponsibleId,'Responsável pelo recebimento');
 const rows=value.rows.map((row,index)=>{
  const sender=find(row.senderId,'Remetente da linha '+(index+1)),destination=find(row.destinationId,'Destino da linha '+(index+1));
  return {...row,sender:sender?.name??row.sender,destination:destination?.name??row.destination};
 });
 return {errors,value:{...value,rows,
  ...(dispatch?{dispatchResponsible:dispatch.name,dispatchJobTitle:dispatch.jobTitle||'',dispatchDepartment:dispatch.department||''}:{}),
  ...(receipt?{receiptResponsible:receipt.name,receiptJobTitle:receipt.jobTitle||'',receiptDepartment:receipt.department||''}:{})
 }};
}
export function validateCorrespondenceProtocol(value:CorrespondenceProtocol):string[]{
 const errors:string[]=[];
 if(!validPaymentDay(value.sentOn))errors.push('Informe uma data de envio válida.');
 if(!value.rows.length||value.rows.length>100)errors.push('Informe de 1 a 100 correspondências.');
 value.rows.forEach((row,i)=>{
  const fields=[row.sender,row.subject,row.destination];
  if(fields.some(field=>!clean(field)))errors.push('Linha '+(i+1)+': preencha remetente, assunto e destino.');
  if(fields.some(field=>clean(field).length>240))errors.push('Linha '+(i+1)+': use até 240 caracteres por campo.');
  if(clean(row.destinationCity).length>120)errors.push('Linha '+(i+1)+': use até 120 caracteres na cidade/UF do destino.');
 });
 if([value.dispatchResponsible,value.receiptResponsible].some(v=>clean(v).length>160))errors.push('Use até 160 caracteres nos nomes dos responsáveis.');
 if([value.dispatchJobTitle,value.dispatchDepartment,value.receiptJobTitle,value.receiptDepartment].some(v=>clean(v).length>120))errors.push('Use até 120 caracteres nos cargos e departamentos.');
 return errors;
}
export function correspondenceSentLabel(day:string):string{
 if(!validPaymentDay(day))return '';
 return new Date(day+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
}
export function createCorrespondenceProtocolPdf(value:CorrespondenceProtocol):jsPDF{
 const errors=validateCorrespondenceProtocol(value);
 if(errors.length)throw Error(errors.join('\n'));
 const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),m=14;
 const model=readReportModel(CORRESPONDENCE_PROTOCOL_TITLE);
 attachReportModel(doc,model);
 const widths=[49,76,70,36,38];
 autoTable(doc,{
  ...institutionalTableStyles(),
  startY:53,margin:{left:m,right:m,top:53,bottom:69},
  theme:'grid',
  head:[
   [{content:'ENVIADO EM:',styles:{halign:'center'}},{content:correspondenceSentLabel(value.sentOn),colSpan:4,styles:{halign:'center'}}],
   ['REMETENTE','ASSUNTO','DESTINO','DATA DE RECEBIMENTO','ASSINATURA'],
  ],
  body:value.rows.map(row=>[clean(row.sender).toLocaleUpperCase('pt-BR'),clean(row.subject).toLocaleUpperCase('pt-BR'),[clean(row.destination),clean(row.destinationCity)].filter(Boolean).join('\n').toLocaleUpperCase('pt-BR'),'____/____/______','']),
  styles:{font:'helvetica',fontSize:9,cellPadding:2.5,minCellHeight:13,lineWidth:.22,lineColor:[15,23,42],textColor:[15,23,42],valign:'middle',overflow:'linebreak'},
  headStyles:{fillColor:[255,255,255],textColor:[15,23,42],fontStyle:'bold',fontSize:9,halign:'center',lineWidth:.22,lineColor:[15,23,42]},
  columnStyles:Object.fromEntries(widths.map((cellWidth,i)=>[i,{cellWidth,...(i>=3?{halign:'center' as const}:{})}])),
  showHead:'everyPage',rowPageBreak:'avoid',
 });
 const pages=doc.getNumberOfPages();
 for(let page=1;page<=pages;page++){
  doc.setPage(page);
  if(!addReportLogoToPdf(doc,w/2-25,6,50,28)){
   doc.setFont('helvetica','bold');doc.setFontSize(16);doc.setTextColor(15,23,42);doc.text('FIX URBANISMO',w/2,25,{align:'center'});
  }
  doc.setFont('helvetica','bold');doc.setFontSize(model.titleSize);doc.setTextColor(15,23,42);
  doc.text(doc.splitTextToSize(model.title,w-2*m),w/2,42,{align:'center'});
 }
 doc.setPage(pages);
 const block=(w-50)/2,y=h-60;
 const signers=[{x:m,title:'RESPONSÁVEL PELO ENVIO',name:value.dispatchResponsible,jobTitle:value.dispatchJobTitle,department:value.dispatchDepartment},{x:w-m-block,title:'RESPONSÁVEL PELO RECEBIMENTO',name:value.receiptResponsible,jobTitle:value.receiptJobTitle,department:value.receiptDepartment}];
 for(const person of signers){
  const center=person.x+block/2;
  doc.setDrawColor(15,23,42);doc.setLineWidth(.25);doc.line(person.x,y,person.x+block,y);
  doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(15,23,42);
  doc.text(person.title,center,y+6,{align:'center'});
  let top=y+12;
  for(const [index,line] of [person.name,person.jobTitle,person.department].entries()){
   if(!clean(line))continue;
   doc.setFont('helvetica',index===0?'bold':'normal');doc.setFontSize(8);
   const lines=doc.splitTextToSize(clean(line).toLocaleUpperCase('pt-BR'),block-4) as string[];
   for(const text of lines){doc.text(text,center,top,{align:'center'});top+=3.5;}
   top+=1;
  }
 }
 drawInstitutionalFooter(doc);
 return doc;
}

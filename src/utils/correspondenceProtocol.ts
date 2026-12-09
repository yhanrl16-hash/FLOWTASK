import {jsPDF} from 'jspdf';
import {reportAutoTable as autoTable,attachReportModel} from './reportModelTable';
import {institutionalTableStyles} from './institutionalReport';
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
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),m=20;
 const model=readReportModel(CORRESPONDENCE_PROTOCOL_TITLE);
 attachReportModel(doc,model);
 const widths=[28,117,52,34,26];
 autoTable(doc,{
  ...institutionalTableStyles(),
  startY:45,margin:{left:m,right:m,top:45,bottom:60},
  theme:'grid',
  head:[
   [{content:'ENVIADO EM:',styles:{halign:'center'}},{content:correspondenceSentLabel(value.sentOn),colSpan:4,styles:{halign:'center'}}],
   ['REMETENTE','ASSUNTO','DESTINO','DATA DE RECEBIMENTO','ASSINATURA'],
  ],
  body:value.rows.map(row=>[clean(row.sender),clean(row.subject),[clean(row.destination),clean(row.destinationCity)].filter(Boolean).join(' - '),'____/____/______','']),
  styles:{font:'helvetica',fontSize:10,cellPadding:2,minCellHeight:10,lineWidth:.22,lineColor:[0,0,0],textColor:[0,0,0],halign:'center',valign:'middle',overflow:'linebreak'},
  headStyles:{fillColor:[255,255,255],textColor:[0,0,0],fontStyle:'bold',fontSize:10,halign:'center',lineWidth:.22,lineColor:[0,0,0]},
  columnStyles:Object.fromEntries(widths.map((cellWidth,i)=>[i,{cellWidth,...(i>=3?{halign:'center' as const}:{})}])),
  showHead:'everyPage',rowPageBreak:'avoid',
 });
 const pages=doc.getNumberOfPages();
 for(let page=1;page<=pages;page++){
  doc.setPage(page);
  if(!addReportLogoToPdf(doc,w/2-23,5,46,23)){
   doc.setFont('helvetica','bold');doc.setFontSize(14);doc.setTextColor(15,23,42);
   doc.text(model.organization,w/2,19,{align:'center'});
  }
  doc.setFont('helvetica','bold');doc.setFontSize(model.titleSize);doc.setTextColor(15,23,42);
  doc.text(doc.splitTextToSize(model.title,w-2*m),w/2,35,{align:'center'});
 }
 doc.setPage(pages);
 const block=92,y=h-50;
 const signers=[{x:35,title:'RESPONSÁVEL PELO ENVIO',name:value.dispatchResponsible,jobTitle:value.dispatchJobTitle},{x:w-35-block,title:'RESPONSÁVEL PELO RECEBIMENTO',name:value.receiptResponsible,jobTitle:value.receiptJobTitle}];
 for(const person of signers){
  const center=person.x+block/2;
  doc.setDrawColor(15,23,42);doc.setLineWidth(.25);doc.line(person.x,y,person.x+block,y);
  doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(0,0,0);
  doc.text(person.title,center,y+7,{align:'center'});
  let top=y+14;
  // Somente nome e cargo na assinatura; departamento permanece no cadastro para pesquisa.
  for(const [index,line] of [clean(person.name),clean(person.jobTitle)].entries()){
   if(!line)continue;
   doc.setFont('helvetica',index===0?'bold':'normal');doc.setFontSize(10);
   const lines=doc.splitTextToSize(line,block-4) as string[];
   for(const text of lines){doc.text(text,center,top,{align:'center'});top+=4;}
   top+=2;
  }
 }
 // Numeração discreta apenas quando houver mais de uma página.
 if(pages>1){for(let page=1;page<=pages;page++){doc.setPage(page);doc.setFont('helvetica','normal');doc.setFontSize(7);doc.text('Página '+page+' de '+pages,w-m,h-6,{align:'right'});}}
 return doc;
}

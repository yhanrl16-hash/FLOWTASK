import type {jsPDF} from 'jspdf';
import {readReportModel,reportModelRGB} from './reportModelPreferences';
import {attachReportModel} from './reportModelTable';
export type InstitutionalMetadata={origin:string;destination:string;issuedAt:Date;protocol?:string};
export function drawInstitutionalHeading(doc:jsPDF,title:string,metadata?:InstitutionalMetadata,details:string[]=[]){
 const w=doc.internal.pageSize.getWidth(),m=14;
 const model=readReportModel(title);
 attachReportModel(doc,model);
 doc.setFont('helvetica','bold');doc.setFontSize(model.organizationSize);doc.setTextColor(...reportModelRGB(model.accent));
 const organization=doc.splitTextToSize(model.organization,w-2*m) as string[];
 doc.text(organization,w/2,13,{align:'center'});
 const headingOffset=Math.max(0,organization.length-1)*7;
 doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(71,85,105);
 const subtitles=doc.splitTextToSize(model.subtitle,w-2*m) as string[];
 doc.text(subtitles,w/2,19+headingOffset,{align:'center'});
 const extraOffset=headingOffset+Math.max(0,subtitles.length-1)*4;
 doc.setDrawColor(203,213,225);doc.setLineWidth(.2);doc.line(m,24+extraOffset,w-m,24+extraOffset);
 doc.setTextColor(15,23,42);doc.setFont('helvetica','bold');doc.setFontSize(model.titleSize);
 const titles=doc.splitTextToSize(model.title,w-2*m) as string[];
 doc.text(titles,w/2,32+extraOffset,{align:'center'});
 let y=32+extraOffset+titles.length*Math.max(4.5,model.titleSize*.42)+1.5;
 if(metadata){
  const right=w/2+3, colWidth=w/2-m-6;
  const pair=(label:string,value:string,x:number,top:number)=>{
   doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(100,116,139);doc.text(label,x,top);
   doc.setTextColor(15,23,42);
   const lines=doc.splitTextToSize(value,colWidth) as string[];
   doc.text(lines,x,top+3.5);
   return top+3.5+lines.length*3.3+1;
  };
  y=Math.max(pair('Departamento de origem',metadata.origin,m,y),pair('Data de emissão',metadata.issuedAt.toLocaleDateString('pt-BR',{timeZone:'America/Araguaina'}),right,y));
  y=Math.max(pair('Destinatário',metadata.destination,m,y),pair('Protocolo',metadata.protocol||'Não emitido',right,y));
 }
 doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(71,85,105);
 for(const detail of details){const lines=doc.splitTextToSize(detail,w-2*m) as string[];doc.text(lines,m,y);y+=lines.length*3.3+.5;}
 return y+1.5;
}
export function institutionalTableStyles(){
 return {theme:'plain' as const,headStyles:{fillColor:[255,255,255] as [number,number,number],textColor:[15,23,42] as [number,number,number],fontStyle:'bold' as const,fontSize:8,lineColor:[203,213,225] as [number,number,number],lineWidth:{bottom:.2}},styles:{fontSize:8,cellPadding:1.0,textColor:[15,23,42] as [number,number,number],lineColor:[226,232,240] as [number,number,number],lineWidth:{bottom:.1},overflow:'linebreak' as const}};
}
export function drawInstitutionalFooter(doc:jsPDF,details=''){
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),n=doc.getNumberOfPages();
 for(let page=1;page<=n;page++){
  doc.setPage(page);doc.setDrawColor(203,213,225);doc.setLineWidth(.2);doc.line(14,h-15,w-14,h-15);
  doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(100,116,139);
  if(details)doc.text(details,14,h-10);
  doc.text('Flowtask • Página '+page+' de '+n,w-14,h-10,{align:'right'});
 }
}
export function drawInstitutionalSignatures(doc:jsPDF,sender?:{name:string;jobTitle?:string},receiver?:{name:string;jobTitle?:string},dates?:{delivery?:string;receipt?:string}){
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),block=(w-38)/2,y=h-53,step=3.4;
 const columns=[sender,receiver].map((person,index)=>{
  doc.setFont('helvetica','bold');doc.setFontSize(8);
  const names=doc.splitTextToSize(person?.name?.trim().toLocaleUpperCase('pt-BR')||'NOME: ______________________',block) as string[];
  doc.setFont('helvetica','normal');doc.setFontSize(8);
  const jobs=doc.splitTextToSize(person?.jobTitle?.trim().toLocaleUpperCase('pt-BR')||'CARGO: ______________________',block) as string[];
  const x=index===0?14:w-14-block;
  const timestamp=index===0?dates?.delivery:dates?.receipt;
  const label=index===0?'DATA DA ENTREGA: ':'DATA DE RECEBIMENTO: ';
  doc.setFontSize(7);
  const dateLines=doc.splitTextToSize(label+(timestamp||'____/____/______  HORA: ____:____'),block) as string[];
  return {x,center:x+block/2,names,jobs,dateLines};
 });
 const titleY=y+6,nameY=y+11;
 const jobY=nameY+Math.max(...columns.map(c=>c.names.length))*step;
 const dateY=jobY+Math.max(...columns.map(c=>c.jobs.length))*step;
 const draw=(lines:string[],x:number,top:number)=>lines.forEach((line,i)=>doc.text(line,x,top+i*step,{align:'center'}));
 columns.forEach((column,index)=>{
  doc.setDrawColor(100,116,139);doc.setLineWidth(.2);doc.line(column.x,y,column.x+block,y);
  doc.setTextColor(15,23,42);doc.setFont('helvetica','bold');doc.setFontSize(8);
  doc.text(index===0?'RESPONSÁVEL PELA ENTREGA':'RESPONSÁVEL PELO RECEBIMENTO',column.center,titleY,{align:'center'});
  draw(column.names,column.center,nameY);
  doc.setFont('helvetica','normal');doc.setTextColor(71,85,105);
  draw(column.jobs,column.center,jobY);
  doc.setFontSize(7);draw(column.dateLines,column.center,dateY);
 });
}

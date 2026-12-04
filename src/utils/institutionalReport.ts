import type {jsPDF} from 'jspdf';
export type InstitutionalMetadata={origin:string;destination:string;issuedAt:Date;protocol?:string};
export function drawInstitutionalHeading(doc:jsPDF,title:string,metadata?:InstitutionalMetadata,details:string[]=[]){
 const w=doc.internal.pageSize.getWidth(),m=14;
 doc.setFont('helvetica','bold');doc.setFontSize(16);doc.setTextColor(22,101,52);
 doc.text('FIX URBANISMO',w/2,13,{align:'center'});
 doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(71,85,105);
 doc.text('CONTROLE DE PROCESSOS',w/2,19,{align:'center'});
 doc.setDrawColor(203,213,225);doc.setLineWidth(.2);doc.line(m,24,w-m,24);
 doc.setTextColor(15,23,42);doc.setFont('helvetica','bold');doc.setFontSize(11);
 const titles=doc.splitTextToSize(title,w-2*m) as string[];
 doc.text(titles,w/2,32,{align:'center'});
 let y=32+titles.length*5+3;
 if(metadata){
  const right=w/2+3, colWidth=w/2-m-6;
  const pair=(label:string,value:string,x:number,top:number)=>{
   doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(100,116,139);doc.text(label,x,top);
   doc.setTextColor(15,23,42);
   const lines=doc.splitTextToSize(value,colWidth) as string[];
   doc.text(lines,x,top+4);
   return top+4+lines.length*3.5+2;
  };
  y=Math.max(pair('Departamento de origem',metadata.origin,m,y),pair('Data de emissão',metadata.issuedAt.toLocaleDateString('pt-BR',{timeZone:'America/Araguaina'}),right,y));
  y=Math.max(pair('Destinatário',metadata.destination,m,y),pair('Protocolo',metadata.protocol||'Não emitido',right,y));
 }
 doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(71,85,105);
 for(const detail of details){const lines=doc.splitTextToSize(detail,w-2*m) as string[];doc.text(lines,m,y);y+=lines.length*3.5+1;}
 return y+3;
}
export function institutionalTableStyles(){
 return {theme:'plain' as const,headStyles:{fillColor:[255,255,255] as [number,number,number],textColor:[15,23,42] as [number,number,number],fontStyle:'bold' as const,fontSize:8,lineColor:[203,213,225] as [number,number,number],lineWidth:{bottom:.2}},styles:{fontSize:8,cellPadding:1.5,textColor:[15,23,42] as [number,number,number],lineColor:[226,232,240] as [number,number,number],lineWidth:{bottom:.1},overflow:'linebreak' as const}};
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
export function drawInstitutionalSignatures(doc:jsPDF,sender?:{name:string;jobTitle?:string},receiver?:{name:string;jobTitle?:string}){
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),block=(w-38)/2,y=h-48;
 for(const [index,person] of [sender,receiver].entries()){
  const x=index===0?14:w-14-block,center=x+block/2;
  doc.setDrawColor(100,116,139);doc.setLineWidth(.2);doc.line(x,y,x+block,y);
  doc.setTextColor(15,23,42);doc.setFont('helvetica','bold');doc.setFontSize(8);
  doc.text(index===0?'Responsável pelo envio':'Responsável pelo recebimento',center,y+7,{align:'center'});
  doc.setFont('helvetica','normal');
  const names=doc.splitTextToSize(person?.name||'Nome: ______________________',block) as string[];
  doc.text(names,center,y+12,{align:'center'});
  doc.setTextColor(71,85,105);
  doc.text(doc.splitTextToSize(person?.jobTitle||'Cargo: ______________________',block),center,y+12+names.length*4,{align:'center'});
 }
}

import {processArchiveMediumLabel} from './documentMedium';
import {taskNameLoteamento,taskSaleNumber} from './processIdentity';
import {registeredProcessFolder} from './approvalProcessSummary';
import {getUnifiedArchiveProcesses} from './processNavigationCounts';
import {getArchiveNavigationBuckets} from './archiveNavigation';
import {confirmedArchiveDelivery} from './myPendingTasks';
import {formatRemittanceDelivery,currentRemittanceDay} from './processRemittance';
import {jsPDF} from 'jspdf';
import {reportAutoTable as autoTable} from './reportModelTable';
import type {ProcessTask,Stage} from '../types';
import {drawInstitutionalHeading,institutionalTableStyles,drawInstitutionalFooter} from './institutionalReport';
import {downloadPdf} from './exportDownload';
import type {ProcessAssigneeRules} from './processAssigneeRouting';
import type {AccountProfile} from '../services/accessPolicy';

export type ArchiveReportScope = 'filtered'|'selected';
export type ArchiveReportSigner={name:string;jobTitle?:string};
export type ArchiveReportSelection={senderId?:string;receiverId?:string};
export type ArchiveReportSignatures={sender?:ArchiveReportSigner;receiver?:ArchiveReportSigner;warning?:string};
/** Designações atuais para emissão; não constituem prova de entrega ou recebimento. */
export function resolveArchiveReportSignatures(tasks:ProcessTask[],rules:ProcessAssigneeRules|undefined,users:Pick<AccountProfile,'id'|'name'|'jobTitle'|'active'>[],issuer:ArchiveReportSigner,selection:ArchiveReportSelection={}):ArchiveReportSignatures{
 if(!rules&&!selection.senderId&&!selection.receiverId)return {sender:issuer,warning:'Configuração de responsáveis indisponível; recebedor não preenchido.'};
 const categories=[...new Set(tasks.map(task=>task.category))];
 const warnings:string[]=[];
 const resolve=(role:'entrega'|'arquivo')=>{
  const selected=role==='entrega'?selection.senderId:selection.receiverId;
  const ids=selected?[selected]:categories.map(category=>rules?.byFunction?.[category]?.[role]||'');
  if(!ids.some(Boolean)){if(role==='arquivo')warnings.push('Recebedor não designado. Selecione uma pessoa cadastrada para o relatório ou configure a função Arquivo / Recebimento no Identity Manager.');return role==='entrega'?issuer:undefined;}
  const id=ids[0];
  const user=id&&ids.every(value=>value===id)?users.find(item=>item.id===id&&item.active===true):undefined;
  if(!user){warnings.push(role==='entrega'?'Entregadores distintos ou indisponíveis; assinatura de entrega em branco.':'Recebedores distintos ou indisponíveis; assinatura de recebimento em branco.');return undefined;}
  if(!user.jobTitle?.trim())warnings.push('Cargo não cadastrado para '+user.name+' no Identity Manager.');
  return {name:user.name,jobTitle:user.jobTitle};
 };
 const sender=resolve('entrega'),receiver=resolve('arquivo');
 return {sender,receiver,warning:warnings.join(' ')||undefined};
}
export type ArchiveReportRow={
  number:number;
  clientId:string;
  saleNumber:string;
  clientName:string;
  loteamento:string;
  category:string;
  unit:string;
  stage:string;
  archiveStatus:string;
  taskId:string;
  archiveDate:string;
  documentMedium:string;
  identifier:string;
  folderPath:string;
};

const upper=(value:unknown)=>String(value??'').trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR');
/** Identificador do imóvel: quadra e lote, preservando zeros à esquerda. */
export function archiveReportIdentifier(task:ProcessTask):string{
 return [upper(task.quadra)&&'QD '+upper(task.quadra),upper(task.lote)&&'LT '+upper(task.lote)].filter(Boolean).join(' ');
}
/** O código da obra aparece uma única vez, sem repetir sufixos já cadastrados. */
export function archiveReportLoteamento(task:ProcessTask):string{
 const project=upper(taskNameLoteamento(task)),work=upper(task.enterprise);
 if(!project)return work;
 if(!work||project===work)return project;
 const suffix=' ('+work+')';
 let base=project;
 while(base.endsWith(suffix))base=base.slice(0,-suffix.length).trimEnd();
 return base===work?work:base+suffix;
}
/** Somente o caminho efetivamente cadastrado, preservando caracteres e caixa. */
function archiveReportFolder(task:ProcessTask):string{
 return registeredProcessFolder(task)||(task.comments||[]).find(c=>c.content.startsWith('Caminho do processo: '))?.content.slice('Caminho do processo: '.length).trim()||'';
}
export function groupArchiveReportRows(rows:ArchiveReportRow[]){
 let number=0;
 return [
  {medium:'Físico',title:'PROCESSOS FÍSICOS'},
  {medium:'Digital',title:'PROCESSOS DIGITAIS'},
  {medium:'Não informado',title:'PROCESSOS COM FORMATO NÃO INFORMADO'},
 ].map(group=>({...group,rows:rows.filter(row=>row.documentMedium===group.medium).map(row=>({...row,number:++number}))})).filter(group=>group.rows.length);
}

/**
 * Lista apenas os dados presentes nos processos recebidos da aba Arquivo.
 * Não confundir encaminhamento ao Arquivo com arquivamento efetivamente concluído.
 */
export function archiveReportRows(tasks:ProcessTask[],stages:Stage[],pendingGuide=false):ArchiveReportRow[]{
 const stageById=new Map(stages.map(stage=>[stage.id,stage.name]));
 return (pendingGuide?getArchiveNavigationBuckets(tasks,stages).pending:getUnifiedArchiveProcesses(tasks,stages)).map((task,index)=>{
  const delivery=confirmedArchiveDelivery(task);
  return {
   number:index+1,
   clientId:upper(task.clientId),
   saleNumber:taskSaleNumber(task),
   clientName:upper(task.clientName),
   loteamento:archiveReportLoteamento(task),
   category:task.category||'',
   unit:[task.enterprise,[task.quadra&&'QD '+task.quadra,task.lote&&'LT '+task.lote].filter(Boolean).join(' ')].filter(Boolean).join(' - '),
   stage:stageById.get(task.currentStageId)||'',
   archiveStatus:pendingGuide?'Pendente de envio':task.isArchived&&task.archiveDestination!=='Depto Financeiro'?'Arquivado':'Encaminhado ao Arquivo',
   taskId:task.processNumber||task.id,
   archiveDate:!pendingGuide&&delivery?.effectiveSentAt?formatRemittanceDelivery(delivery.effectiveSentAt):'',
   documentMedium:processArchiveMediumLabel(task),
   identifier:archiveReportIdentifier(task),
   folderPath:task.archiveMedium==='digital'?archiveReportFolder(task):'',
  };
 });
}

/** Reduz a fonte antes de permitir quebra, preservando o conteúdo integral. */
export function archiveReportFontSize(textWidth:number,availableWidth:number,baseSize:number,minSize=6):number{
 if(textWidth<=0||availableWidth<=0)return baseSize;
 return Math.max(minSize,Math.min(baseSize,Math.floor(baseSize*availableWidth/textWidth*10)/10));
}
const archiveColumnWidths=[7,18,63,25,43,26] as const;

/** Retorna o PDF para permitir verificação sem executar um download durante os testes. */
export function createArchiveReportPdf(
 tasks:ProcessTask[],stages:Stage[],scope:ArchiveReportScope='filtered',issuedAt=new Date(),signer?:ArchiveReportSigner,pendingGuide=false,receiver?:ArchiveReportSigner,
):jsPDF{
 tasks=pendingGuide?getArchiveNavigationBuckets(tasks,stages).pending:getUnifiedArchiveProcesses(tasks,stages);
 if(tasks.length===0)throw Error('Não há processos para incluir no relatório do Arquivo.');
 const rows=archiveReportRows(tasks,stages,pendingGuide);
 const dates=[...new Set(rows.map(r=>r.archiveDate))];
 const deliveryDate=dates.length===1?dates[0]:'conforme data/hora de cada processo';
 const archived=rows.filter(row=>row.archiveStatus==='Arquivado').length;
 const inArchive=tasks.length-archived;
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
 const width=doc.internal.pageSize.getWidth();
 const height=doc.internal.pageSize.getHeight();
 const timestamp=issuedAt.toLocaleString('pt-BR',{timeZone:'America/Araguaina'});
 const title=pendingGuide?'RELATÓRIO DE PROCESSOS PENDENTES DE ENVIO AO ARQUIVO':'RELATÓRIO DE PROCESSOS ENCAMINHADOS PARA O ARQUIVO';
 const batches=[...new Set(tasks.flatMap(task=>(task.remittances||[]).filter(r=>r.destination==='Arquivo Geral'||r.destination==='Arquivo & Financeiro').map(r=>r.batchId)).filter(Boolean))];
 const y=drawInstitutionalHeading(doc,title,{origin:'Distratos',destination:'Departamento de Arquivo',issuedAt,protocol:pendingGuide?undefined:batches.length===1?batches[0]:batches.length?'Consultar remessas individuais':undefined},pendingGuide?[]:[
  'Emissão: '+timestamp+' | Abrangência: '+(scope==='selected'?'processos selecionados':'processos visíveis nos filtros'),
  'Arquivados: '+archived+' | Encaminhados ao Arquivo: '+inArchive,
  'Nomes indicados para assinatura; não comprovam entrega ou recebimento.',
 ]);
 const summary=['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'].map(category=>
  category+': '+tasks.filter(task=>task.category===category).length,
 ).join('   |   ');
 doc.setFont('helvetica','normal');
 doc.setFontSize(8);
 doc.setTextColor(30,41,59);
 doc.text(summary,14,y+1);
 // Seções independentes: o título e as seis colunas se repetem em
 // cada página. A numeração é contínua entre os formatos.
 let nextY=y+7;
 if(dates.length===1&&dates[0]){doc.text('Entrega efetiva: '+dates[0],14,nextY);nextY+=5;}
 for(const group of groupArchiveReportRows(rows)){
  if(nextY+24>height-66){doc.addPage();nextY=16;}
  autoTable(doc,{
   startY:nextY,
   head:[[{content:group.title+' ('+group.rows.length+')',colSpan:6,styles:{fillColor:[226,232,240],textColor:[15,23,42],fontSize:9,cellPadding:1.2}}],['#','VENDA','TITULAR','IDENTIFICADOR','LOTEAMENTO','TIPO DE PROCESSO']],
   body:group.rows.flatMap(row=>{
    const extra=[...(group.medium==='Digital'?['CAMINHO: '+(row.folderPath||'NÃO CADASTRADO')]:[]),...(dates.length>1?['ENTREGA: '+row.archiveDate]:[])];
    const main=[String(row.number),row.saleNumber||'Não informado',row.clientName||'Não informado',row.identifier||'Não informado',row.loteamento||'Não informado',row.category||'Não informado'];
    // Caminho e entrega ficam em uma linha complementar de largura total.
    // O número do item mantém a referência mesmo se o detalhe quebrar de página.
    return extra.length?[main,[{content:'ITEM '+row.number+' | '+extra.join(' | '),colSpan:6,styles:{fontSize:7,fillColor:[245,248,253] as [number,number,number]}}]]:[main];
   }),
   ...institutionalTableStyles(),
   columnStyles:{0:{cellWidth:7,halign:'center'},1:{cellWidth:18,halign:'center'},2:{cellWidth:63},3:{cellWidth:25,halign:'center'},4:{cellWidth:43},5:{cellWidth:26}},
   didParseCell:({cell,column})=>{
    const cellWidth=archiveColumnWidths.slice(column.index,column.index+cell.colSpan).reduce((sum,value)=>sum+value,0);
    if(!cellWidth)return;
    const priorFont=doc.getFont(),priorSize=doc.getFontSize();
    doc.setFont(cell.styles.font,cell.styles.fontStyle);
    doc.setFontSize(cell.styles.fontSize);
    const contentWidth=Math.max(...cell.text.map(line=>doc.getTextWidth(line)),0);
    cell.styles.fontSize=archiveReportFontSize(contentWidth,cellWidth-cell.padding('horizontal')-0.2,cell.styles.fontSize);
    doc.setFont(priorFont.fontName,priorFont.fontStyle);
    doc.setFontSize(priorSize);
   },
   margin:{left:14,right:14,top:16,bottom:66},
   showHead:'everyPage',rowPageBreak:'avoid',
  });
  nextY=(doc as jsPDF & {lastAutoTable:{finalY:number}}).lastAutoTable.finalY+4;
 }
 if(nextY>height-66){doc.addPage();nextY=24;}
 doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(15,23,42);
 doc.text('Total de processos: '+rows.length,14,nextY);
 const totalPages=doc.getNumberOfPages();
 for(let page=1;page<=totalPages;page++){
  doc.setPage(page);
  if(page===totalPages){
   const lineY=height-51;
   const blockWidth=(width-38)/2;
   const left=14,right=width-14-blockWidth;
   doc.setDrawColor(71,85,105);doc.setLineWidth(0.25);
   for(const x of [left,right])doc.line(x,lineY,x+blockWidth,lineY);
   doc.setTextColor(15,23,42);doc.setFont('helvetica','bold');doc.setFontSize(8);
   const signatureTitleY=lineY+6;
   doc.text('RESPONSÁVEL PELA ENTREGA',left+blockWidth/2,signatureTitleY,{align:'center'});
   doc.text('RESPONSÁVEL PELO RECEBIMENTO',right+blockWidth/2,signatureTitleY,{align:'center'});
   const signatureColumns=[
    {x:left+blockWidth/2,person:signer,date:pendingGuide?'DATA DE EMISSÃO: '+timestamp:'DATA DE RECEBIMENTO: '+deliveryDate},
    {x:right+blockWidth/2,person:receiver,date:pendingGuide?'DATA DE RECEBIMENTO: ____/____/______  HORA: ____:____':'DATA DE RECEBIMENTO: '+deliveryDate},
   ];
   const step=3.4;
   const columns=signatureColumns.map(({x,person,date})=>{
    doc.setFont('helvetica','bold');doc.setFontSize(8);
    const names=doc.splitTextToSize(person?.name.trim().toLocaleUpperCase('pt-BR')||'NOME: __________________________',blockWidth) as string[];
    doc.setFont('helvetica','normal');doc.setFontSize(8);
    const jobs=doc.splitTextToSize(person?.jobTitle?.trim().toLocaleUpperCase('pt-BR')||'CARGO: _________________________',blockWidth) as string[];
    doc.setFontSize(7);
    const dates=doc.splitTextToSize(date,blockWidth) as string[];
    return {x,names,jobs,dates};
   });
   // Uma grade de linhas comum mantém nome, cargo e data alinhados nas duas assinaturas.
   const nameY=lineY+11;
   const jobY=nameY+Math.max(...columns.map(c=>c.names.length))*step;
   const dateY=jobY+Math.max(...columns.map(c=>c.jobs.length))*step;
   const drawLines=(lines:string[],x:number,y:number)=>lines.forEach((line,i)=>doc.text(line,x,y+i*step,{align:'center'}));
   for(const column of columns){
    doc.setFont('helvetica','bold');doc.setFontSize(8);drawLines(column.names,column.x,nameY);
    doc.setFont('helvetica','normal');doc.setFontSize(8);drawLines(column.jobs,column.x,jobY);
    doc.setFontSize(7);drawLines(column.dates,column.x,dateY);
   }
  }
 }
 drawInstitutionalFooter(doc,pendingGuide?'Recebimento sujeito à confirmação':'Consulta de arquivamento');
 return doc;
}

export function exportArchiveReportPdf(tasks:ProcessTask[],stages:Stage[],scope:ArchiveReportScope='filtered',signer?:ArchiveReportSigner,receiver?:ArchiveReportSigner){
 const issuedAt=new Date();
 const doc=createArchiveReportPdf(tasks,stages,scope,issuedAt,signer,false,receiver);
 const suffix=currentRemittanceDay(issuedAt);
 downloadPdf(doc,'Relatorio_Arquivo_'+(scope==='selected'?'Selecionados_':'')+suffix+'.pdf');
}

/** Emissão anterior à entrega; não altera remessas, etapas nem dados financeiros. */
export function exportPendingArchiveGuidePdf(tasks:ProcessTask[],stages:Stage[],scope:ArchiveReportScope='filtered',signer?:ArchiveReportSigner,receiver?:ArchiveReportSigner){
 const issuedAt=new Date();
 const doc=createArchiveReportPdf(tasks,stages,scope,issuedAt,signer,true,receiver);
 downloadPdf(doc,'Relatorio_Pendentes_Arquivo_'+(scope==='selected'?'Selecionados_':'')+currentRemittanceDay(issuedAt)+'.pdf');
}

import {processArchiveMediumLabel} from './documentMedium';
import {getUnifiedArchiveProcesses,hasRecordedArchiveTransition} from './processNavigationCounts';
import {activeArchiveRemittance} from './myPendingTasks';
import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {ProcessTask,Stage} from '../types';
import {drawReportHeader} from './reportBranding';
import {downloadPdf} from './exportDownload';
import {currentRemittanceDay} from './processRemittance';

export type ArchiveReportScope = 'filtered'|'selected';
export type ArchiveReportSigner={name:string;jobTitle?:string};
export type ArchiveReportRow={
  number:number;
  clientName:string;
  category:string;
  unit:string;
  stage:string;
  archiveStatus:string;
  taskId:string;
  archiveDate:string;
  documentMedium:string;
};

const localDate=(source?:string):string=>{
 if(!source)return '';
 const iso=/^(\d{4})-(\d{2})-(\d{2})/.exec(source);
 if(iso)return iso[3]+'/'+iso[2]+'/'+iso[1];
 const date=new Date(source);
 return Number.isNaN(date.getTime())?'':date.toLocaleDateString('pt-BR');
};

/**
 * Lista apenas os dados presentes nos processos recebidos da aba Arquivo.
 * Não confundir encaminhamento ao Arquivo com arquivamento efetivamente concluído.
 */
export function archiveReportRows(tasks:ProcessTask[],stages:Stage[],issuedAt?:Date):ArchiveReportRow[]{
 const stageById=new Map(stages.map(stage=>[stage.id,stage.name]));
 return getUnifiedArchiveProcesses(tasks,stages).map((task,index)=>{
  const archiveRemittance=activeArchiveRemittance(task);
  const stage=stages.find(item=>item.id===task.currentStageId);
  const normalize=(value:string)=>(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const transition=hasRecordedArchiveTransition(task,stage)?(task.history||[]).find(h=>Date.parse(h.timestamp)===Date.parse(task.currentStageStartedAt)&&normalize(h.newStageName)===normalize(stage?.name||'')):undefined;
  return {
   number:index+1,
   clientName:task.clientName||'',
   category:task.category||'',
   unit:[task.enterprise,[task.quadra&&'QD '+task.quadra,task.lote&&'LT '+task.lote].filter(Boolean).join(' ')].filter(Boolean).join(' - '),
   stage:stageById.get(task.currentStageId)||'',
   archiveStatus:task.isArchived&&task.archiveDestination!=='Depto Financeiro'?'Arquivado':'Encaminhado ao Arquivo',
   taskId:task.processNumber||task.id,
   archiveDate:issuedAt?localDate(currentRemittanceDay(issuedAt)):localDate(task.isArchived&&task.archiveDestination!=='Depto Financeiro'?(task.archiveEffectiveDate||task.archivedAt||archiveRemittance?.effectiveSentDate||archiveRemittance?.sentAt):(archiveRemittance?.effectiveSentDate||archiveRemittance?.sentAt||transition?.archiveEffectiveDate||transition?.timestamp)),
   documentMedium:processArchiveMediumLabel(task),
  };
 });
}

/** Retorna o PDF para permitir verificação sem executar um download durante os testes. */
export function createArchiveReportPdf(
 tasks:ProcessTask[],stages:Stage[],scope:ArchiveReportScope='filtered',issuedAt=new Date(),signer?:ArchiveReportSigner,
):jsPDF{
 tasks=getUnifiedArchiveProcesses(tasks,stages);
 if(tasks.length===0)throw Error('Não há processos para incluir no relatório do Arquivo.');
 const rows=archiveReportRows(tasks,stages,issuedAt);
 const archived=rows.filter(row=>row.archiveStatus==='Arquivado').length;
 const inArchive=tasks.length-archived;
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
 const width=doc.internal.pageSize.getWidth();
 const height=doc.internal.pageSize.getHeight();
 const timestamp=issuedAt.toLocaleString('pt-BR',{timeZone:'America/Araguaina'});
 const title='RELATÓRIO DE PROCESSOS ENCAMINHADOS PARA O ARQUIVO';
 const y=drawReportHeader(doc,title,[
  'Emissão: '+timestamp+' | Abrangência: '+(scope==='selected'?'processos selecionados':'processos visíveis nos filtros'),
  'Processos: '+rows.length+' | Arquivados: '+archived+' | Encaminhados ao Arquivo: '+inArchive,
 ],false,false);
 const summary=['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'].map(category=>
  category+': '+tasks.filter(task=>task.category===category).length,
 ).join('   |   ');
 doc.setFont('helvetica','normal');
 doc.setFontSize(8);
 doc.setTextColor(30,41,59);
 doc.text(summary,14,y+1);
 autoTable(doc,{
  startY:y+6,
  head:[['#','ID da tarefa','Cliente','Tipo de processo','Empreendimento / Unidade','Etapa atual','Situação no Arquivo','Data de arquivo/remessa','Formato do arquivo']],
  body:rows.map(row=>[
   String(row.number),row.taskId,row.clientName,row.category,row.unit,
   row.stage,row.archiveStatus,row.archiveDate,row.documentMedium,
  ]),
  theme:'grid',
  headStyles:{fillColor:[30,58,110],textColor:255,fontStyle:'bold',fontSize:7},
  alternateRowStyles:{fillColor:[245,248,253]},
  styles:{fontSize:7,cellPadding:1.1,overflow:'linebreak',valign:'middle',textColor:[30,41,59]},
  columnStyles:{
   0:{cellWidth:7,halign:'center'},
   1:{cellWidth:23},
   2:{cellWidth:32,fontStyle:'bold'},
   3:{cellWidth:23},
   4:{cellWidth:28},
   5:{cellWidth:15},
   6:{cellWidth:20},
   7:{cellWidth:18},
   8:{cellWidth:16},
  },
  margin:{left:14,right:14,top:16,bottom:66},
  showHead:'everyPage',
 });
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
   doc.text('RESPONSÁVEL PELA ENTREGA',left+blockWidth/2,lineY-8,{align:'center'});
   doc.text('RESPONSÁVEL PELO RECEBIMENTO',right+blockWidth/2,lineY-8,{align:'center'});
   const name=signer?.name.trim().toLocaleUpperCase('pt-BR')||'NOME: __________________________';
   const job=signer?.jobTitle?.trim().toLocaleUpperCase('pt-BR')||'CARGO: _________________________';
   const nameLines=doc.splitTextToSize(name,blockWidth) as string[];
   const jobLines=doc.splitTextToSize(job,blockWidth) as string[];
   doc.text(nameLines,left+blockWidth/2,lineY+5,{align:'center'});
   doc.setFont('helvetica','normal');
   doc.text(jobLines,left+blockWidth/2,lineY+5+nameLines.length*3.4,{align:'center'});
   doc.setFontSize(7);
   doc.text('DATA DE RECEBIMENTO: '+timestamp,left+blockWidth/2,lineY+8+(nameLines.length+jobLines.length)*3.4,{align:'center'});
   doc.setFontSize(8);
   doc.text('NOME: __________________________',right,lineY+5);
   doc.text('CARGO: _________________________',right,lineY+10);
   doc.setFontSize(7);
   doc.text('DATA DE RECEBIMENTO: '+timestamp,right+blockWidth/2,lineY+16,{align:'center'});
  }
  doc.setDrawColor(203,213,225);
  doc.line(14,height-13,width-14,height-13);
  doc.setFont('helvetica','normal');
  doc.setFontSize(7);
  doc.setTextColor(100,116,139);
  doc.text('Relatório de consulta - não representa protocolo de arquivamento',14,height-8);
  doc.text('Página '+page+' de '+totalPages,width-14,height-8,{align:'right'});
 }
 return doc;
}

export function exportArchiveReportPdf(tasks:ProcessTask[],stages:Stage[],scope:ArchiveReportScope='filtered',signer?:ArchiveReportSigner){
 const issuedAt=new Date();
 const doc=createArchiveReportPdf(tasks,stages,scope,issuedAt,signer);
 const suffix=currentRemittanceDay(issuedAt);
 downloadPdf(doc,'Relatorio_Arquivo_'+(scope==='selected'?'Selecionados_':'')+suffix+'.pdf');
}

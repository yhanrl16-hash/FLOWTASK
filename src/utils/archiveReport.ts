import {processArchiveMediumLabel} from './documentMedium';
import {getUnifiedArchiveProcesses,hasRecordedArchiveTransition} from './processNavigationCounts';
import {activeArchiveRemittance} from './myPendingTasks';
import {jsPDF} from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {ProcessTask,Stage} from '../types';
import {drawReportHeader} from './reportBranding';
import {downloadPdf} from './exportDownload';

export type ArchiveReportScope = 'filtered'|'selected';
export type ArchiveReportRow={
  number:number;
  clientName:string;
  category:string;
  unit:string;
  stage:string;
  archiveStatus:string;
  assignee:string;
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
export function archiveReportRows(tasks:ProcessTask[],stages:Stage[]):ArchiveReportRow[]{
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
   assignee:task.currentAssignee||'',
   archiveDate:localDate(task.isArchived&&task.archiveDestination!=='Depto Financeiro'?(task.archiveEffectiveDate||task.archivedAt||archiveRemittance?.effectiveSentDate||archiveRemittance?.sentAt):(archiveRemittance?.effectiveSentDate||archiveRemittance?.sentAt||transition?.archiveEffectiveDate||transition?.timestamp)),
   documentMedium:processArchiveMediumLabel(task),
  };
 });
}

/** Retorna o PDF para permitir verificação sem executar um download durante os testes. */
export function createArchiveReportPdf(
 tasks:ProcessTask[],stages:Stage[],scope:ArchiveReportScope='filtered',issuedAt=new Date(),
):jsPDF{
 tasks=getUnifiedArchiveProcesses(tasks,stages);
 if(tasks.length===0)throw Error('Não há processos para incluir no relatório do Arquivo.');
 const rows=archiveReportRows(tasks,stages);
 const archived=rows.filter(row=>row.archiveStatus==='Arquivado').length;
 const inArchive=tasks.length-archived;
 const doc=new jsPDF({orientation:'landscape',unit:'mm',format:'a4'});
 const width=doc.internal.pageSize.getWidth();
 const height=doc.internal.pageSize.getHeight();
 const timestamp=issuedAt.toLocaleString('pt-BR');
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
  head:[['#','Cliente','Tipo de processo','Empreendimento / Unidade','Etapa atual','Situação no Arquivo','Responsável','Data de arquivo/remessa','Formato do arquivo']],
  body:rows.map(row=>[
   String(row.number),row.clientName,row.category,row.unit,
   row.stage,row.archiveStatus,row.assignee,row.archiveDate,row.documentMedium,
  ]),
  theme:'grid',
  headStyles:{fillColor:[30,58,110],textColor:255,fontStyle:'bold',fontSize:7},
  alternateRowStyles:{fillColor:[245,248,253]},
  styles:{fontSize:7,cellPadding:1.8,overflow:'linebreak',valign:'middle',textColor:[30,41,59]},
  columnStyles:{
   0:{cellWidth:8,halign:'center'},
   1:{cellWidth:39,fontStyle:'bold'},
   2:{cellWidth:27},
   3:{cellWidth:42},
   4:{cellWidth:24},
   5:{cellWidth:33},
   6:{cellWidth:28},
   7:{cellWidth:23},
   8:{cellWidth:45},
  },
  margin:{left:14,right:14,top:16,bottom:17},
  showHead:'everyPage',
 });
 const totalPages=doc.getNumberOfPages();
 for(let page=1;page<=totalPages;page++){
  doc.setPage(page);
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

export function exportArchiveReportPdf(tasks:ProcessTask[],stages:Stage[],scope:ArchiveReportScope='filtered'){
 const doc=createArchiveReportPdf(tasks,stages,scope);
 const suffix=new Date().toISOString().slice(0,10);
 downloadPdf(doc,'Relatorio_Arquivo_'+(scope==='selected'?'Selecionados_':'')+suffix+'.pdf');
}

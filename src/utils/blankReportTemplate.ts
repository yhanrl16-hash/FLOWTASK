import {jsPDF} from 'jspdf';
import {reportAutoTable as autoTable} from './reportModelTable';
import {drawReportHeader} from './reportBranding';
import {downloadPdf} from './exportDownload';

/**
 * Modelo de relatório para preenchimento manual: deliberadamente não recebe
 * ProcessTask ou dados da base. Zero registros reais, fictícios ou financeiros.
 */
export const BLANK_REPORT_CATEGORIES = [
  {id:'geral',label:'Geral — todos os tipos de processo'},
  {id:'Distrato Unilateral',label:'Distrato unilateral'},
  {id:'Distrato Bilateral',label:'Distrato bilateral'},
  {id:'Acordo Jurídico',label:'Acordo jurídico'},
] as const;

export type BlankReportCategory=typeof BLANK_REPORT_CATEGORIES[number]['id'];
export type BlankReportType='completo'|'financeiro';

export const BLANK_REPORT_TYPES:{id:BlankReportType;label:string;description:string}[]=[
  {id:'completo',label:'Relatório completo em branco',description:'Cadastro, situação, cálculos, IPTU, custas, parcelas, checklist e conferência.'},
  {id:'financeiro',label:'Resumo financeiro em branco',description:'Composição dos valores, retenções, receitas, abatimentos e provisionado.'},
];

const EMPTY=' ';
const MARGIN=14;
const BLUE:[number,number,number]=[21,53,95];
const PALE:[number,number,number]=[238,242,255];
const GREEN:[number,number,number]=[209,250,229];

type Row=string[];
const dual=(a:string,b:string):Row=>[a,EMPTY,b,EMPTY];

function section(doc:jsPDF,title:string,y:number,headers:string[],rows:Row[],columnWidths?:number[],lastRowAccent=false){
 const pageHeight=doc.internal.pageSize.getHeight();
 if(y>pageHeight-55){doc.addPage();y=18;}
 doc.setTextColor(...BLUE);
 doc.setFont('helvetica','bold');
 doc.setFontSize(10);
 doc.text(title,MARGIN,y);
 autoTable(doc,{
  startY:y+3,
  head:[headers],
  body:rows,
  theme:'grid',
  margin:{left:MARGIN,right:MARGIN,top:18,bottom:20},
  pageBreak:'auto',
  showHead:'everyPage',
  styles:{font:'helvetica',fontSize:8,cellPadding:2.4,minCellHeight:8,overflow:'linebreak',valign:'middle'},
  headStyles:{fillColor:BLUE,textColor:[255,255,255],fontStyle:'bold'},
  alternateRowStyles:{fillColor:[249,250,251]},
  columnStyles:columnWidths?Object.fromEntries(columnWidths.map((width,index)=>[index,{cellWidth:width}])):undefined,
  didParseCell:data=>{
   if(lastRowAccent&&data.section==='body'&&data.row.index===rows.length-1){
    data.cell.styles.fillColor=GREEN;
    data.cell.styles.textColor=[6,95,70];
    data.cell.styles.fontStyle='bold';
   }
   if(headers.length===4&&data.section==='body'&&(data.column.index===0||data.column.index===2)){
    data.cell.styles.fontStyle='bold';
    data.cell.styles.fillColor=PALE;
   }
  },
 });
 return (doc as jsPDF & {lastAutoTable?:{finalY:number}}).lastAutoTable!.finalY+9;
}

function registration(doc:jsPDF,y:number){
 y=section(doc,'1. Identificação do processo e titular',y,
  ['Identificação','Preencher','Identificação','Preencher'],[
   dual('Número do processo','Categoria / tipo'),dual('ID cliente','Nome completo'),
   dual('CPF / CNPJ','Venda nº'),dual('Loteamento / obra','Empresa / SPE'),
   dual('Quadra','Lote / sublote'),dual('Responsável','Departamento'),
   dual('Data de abertura','Previsão de conclusão'),
  ],[40,46,40,56]);
 return section(doc,'2. Situação e documentação',y,
  ['Informação','Preencher','Informação','Preencher'],[
   dual('Motivo do processo','Inadimplente desde'),dual('Situação atual','Bloqueios do titular'),
   dual('Contrato / documento','GED / caminho dos arquivos'),
   dual('Data de cálculo','Divisor anual (360/365)'),
  ],[40,46,40,56]);
}

function calculation(doc:jsPDF,y:number,starting=3){
 y=section(doc,`${starting}. Memória de cálculo do distrato ou acordo`,y,
  ['Composição dos valores pagos','Valor (R$)'],[
   ['Principal pago',EMPTY],['Juros contratuais',EMPTY],
   ['Correção monetária',EMPTY],['Acréscimos',EMPTY],
   ['Descontos concedidos',EMPTY],['Cessão de direitos',EMPTY],
   ['TOTAL PAGO',EMPTY],['Percentual de retenção (%)',EMPTY],
   ['Valor retido',EMPTY],['Base do distrato antes dos abatimentos',EMPTY],
  ],[134,48],true);
 return y;
}

function revenues(doc:jsPDF,y:number,starting=4){
 y=section(doc,`${starting}. Receitas, tributos e custas`,y,
  ['Receita / encargo','Exercício ou período','Tratamento','Valor (R$)'],[
   ['IPTU',EMPTY,EMPTY,EMPTY],
   ['Taxa administrativa do IPTU',EMPTY,EMPTY,EMPTY],
   ['Taxa de lixo',EMPTY,EMPTY,EMPTY],
   ['Notificação via cartório',EMPTY,EMPTY,EMPTY],
   ['Taxa de vistoria',EMPTY,EMPTY,EMPTY],
   ['Carta de cobrança / outras custas',EMPTY,EMPTY,EMPTY],
   ['Outras receitas adicionais',EMPTY,EMPTY,EMPTY],
   ['TOTAL DE RECEITAS E CUSTAS',EMPTY,EMPTY,EMPTY],
  ],[63,45,47,27],true);
 return y;
}

function allocation(doc:jsPDF,y:number,starting=5){
 y=section(doc,`${starting}. Abatimentos efetivos e destinação das parcelas`,y,
  ['Destino / parcela','Dt. pagamento','Processo de pagamento','Valor (R$)'],[
   ['1ª parcela — IPTU com taxa',EMPTY,EMPTY,EMPTY],
   ['2ª parcela — Soma das custas',EMPTY,EMPTY,EMPTY],
   ['Outros abatimentos',EMPTY,EMPTY,EMPTY],
   ['TOTAL A DESCONTAR',EMPTY,EMPTY,EMPTY],
   ['ÚLTIMA PARCELA — PROVISIONADO DO CLIENTE',EMPTY,EMPTY,EMPTY],
  ],[70,30,52,30],true);
 return section(doc,`${starting+1}. Parcelamento complementar`,y,
  ['Parcela','Data de vencimento','Data de pagamento','Valor (R$)'],[
   ['Parcela 1',EMPTY,EMPTY,EMPTY],
   ['Parcela 2',EMPTY,EMPTY,EMPTY],
   ['Parcela 3',EMPTY,EMPTY,EMPTY],
   ['Parcela 4',EMPTY,EMPTY,EMPTY],
  ],[70,40,42,30]);
}

function checklist(doc:jsPDF,y:number,kind:BlankReportCategory){
 const unilateral=kind==='Distrato Unilateral';
 const agreement=kind==='Acordo Jurídico';
 const checks=[
  'Identificação do cliente e do imóvel',
  'Contrato / termo de distrato',
  'Memória de cálculo e retenção',
  'Receitas, IPTU e custas conferidos',
  'Documentos anexados ao GED',
 ];
 if(kind==='geral'||unilateral)checks.push('Vistoria com foto (quando aplicável)');
 if(!agreement)checks.push('Notificação/cartório e bloqueios do titular');
 if(agreement||kind==='geral')checks.push('Dados do acordo e beneficiários');
 checks.push('Parcelas e vencimentos validados','Conferência e aprovação registradas');
 y=section(doc,'7. Checklist de conferência documental',y,
  ['Item','Conferido','Pendente','Não se aplica'],checks.map(item=>[item,EMPTY,EMPTY,EMPTY]),[107,25,25,25]);
 y=section(doc,'8. Observações, comentários e encaminhamento',y,
  ['Registro / observação','Preencher'],[
   ['Comentário público',EMPTY],
   ['Histórico contábil / processo de pagamento',EMPTY],
   ['Pendências e providências',EMPTY],
   ['Encaminhamento / decisão',EMPTY],
  ],[75,107]);
 return section(doc,'9. Assinaturas / controle de aprovação',y,
  ['Responsável','Preencher','Conferente / aprovação','Preencher'],[
   dual('Elaborado por','Data'),
   dual('Conferido por','Data'),
   dual('Aprovado por','Data'),
  ],[40,46,40,56]);
}

function footer(doc:jsPDF){
 const pages=doc.getNumberOfPages();
 const height=doc.internal.pageSize.getHeight();
 for(let page=1;page<=pages;page++){
  doc.setPage(page);
  doc.setDrawColor(203,213,225);
  doc.line(14,height-15,196,height-15);
  doc.setFont('helvetica','normal');
  doc.setFontSize(7);
  doc.setTextColor(100,116,139);
  doc.text('FLOWTASK • MODELO EM BRANCO • SEM DADOS DE PROCESSOS',14,height-11);
  doc.text(`Página ${page} de ${pages}`,196,height-11,{align:'right'});
 }
}

/**
 * Returns the PDF document without triggering any download, enabling
 * regression tests and print previews.
 */
export function buildBlankReportPdf(type:BlankReportType='completo',category:BlankReportCategory='geral'):jsPDF{
 if(!BLANK_REPORT_TYPES.some(item=>item.id===type)||!BLANK_REPORT_CATEGORIES.some(item=>item.id===category))throw new Error('Modelo de relatório inválido.');
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
 const title=type==='completo'?'RELATÓRIO COMPLETO — MODELO EM BRANCO':'RESUMO FINANCEIRO — MODELO EM BRANCO';
 const label=BLANK_REPORT_CATEGORIES.find(item=>item.id===category)!.label;
 let y=drawReportHeader(doc,`FLOWTASK — ${title}`,[`Tipo: ${label}`,'Documento vazio para preenchimento manual. Sem registros reais.']);
 if(type==='completo')y=registration(doc,y);
 y=calculation(doc,y,type==='completo'?3:1);
 y=revenues(doc,y,type==='completo'?4:2);
 y=allocation(doc,y,type==='completo'?5:3);
 if(type==='completo')y=checklist(doc,y,category);
 else section(doc,'5. Conferência e aprovação',y,
  ['Responsável','Preencher','Data','Preencher'],[
   dual('Elaborado por','Data'),
   dual('Conferido por','Data'),
  ],[40,46,40,56]);
 footer(doc);
 doc.setProperties({title:`FLOWTASK - ${title}`,subject:'Relatório modelo em branco sem informações de clientes'});
 return doc;
}

export function exportBlankReportPdf(type:BlankReportType='completo',category:BlankReportCategory='geral'){
 const name=category==='geral'?'geral':category==='Distrato Unilateral'?'distrato-unilateral':category==='Distrato Bilateral'?'distrato-bilateral':'acordo-juridico';
 return downloadPdf(buildBlankReportPdf(type,category),`FLOWTASK_Modelo_Relatorio_${type}_${name}.pdf`);
}

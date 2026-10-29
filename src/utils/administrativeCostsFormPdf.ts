import {isOutsideClientResponsibility} from './revenueResponsibility';
import {jsPDF} from 'jspdf';
import type {ProcessTask} from '../types';
import {downloadPdf} from './exportDownload';
import {addReportLogoToPdf} from './reportBranding';
import {allowedCostItems} from '../services/formCatalog';
import {classifyMunicipalRevenue} from './iptuRevenueMatrix';
export type FormCharge={side:'admin'|'obras';label:string;value:number};
const key=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
/** Somente custas: IPTU/lixo/CIP em aberto são débitos e não entram na baixa. */
export function collectFormCharges(task:ProcessTask):FormCharge[]{
 const a=task.adminCancellationData;if(!a)return [];
 const rows:FormCharge[]=[];
 const add=(label:string,value:number|undefined,side:FormCharge['side']='obras')=>{if(typeof value==='number'&&Number.isFinite(value)&&value>0)rows.push({side,label,value});};
 if(task.category!=='Distrato Bilateral')add('Vistoria',a.inspectionCost);
 add('Notificação Cartório',a.cartorioCostsAmount);add('IPTU (custas)',a.iptuCostsAmount);
 const annualCosts=(a.iptuRevenueItems||[]).filter(item=>item.costTypeId==='iptu-cost'||/CUSTA/.test(key(item.description)));
 for(const item of allowedCostItems([...(a.costRevenueItems||[]),...(a.additionalRevenues||[]),...annualCosts],task.category)){
  if(isOutsideClientResponsibility(item,a.saleDate))continue;
  const label=item.description||'Outras custas',normalized=key(label);
  if(/IPTU\s+EM\s+ABERTO|IPTU\s+PENDENTE|IPTU\s+PROPORCIONAL/.test(normalized))continue;
  if(classifyMunicipalRevenue(item)&&item.costTypeId!=='iptu-cost'&&!/CUSTA/.test(normalized))continue;
  add(label,item.amount,/CARTA.*COBRAN|ADMINISTRADORA/.test(normalized)?'admin':'obras');
 }
 return rows;
}
/** Blocos e posições do formulário fornecido, com continuação integral das custas. */
export function buildAdministrativeCostsFormPDF(task:ProcessTask,requester='',emittedAt=new Date()):jsPDF|null{
 const charges=collectFormCharges(task);if(!charges.length)return null;
 const doc=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
 const money=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
 const text=(v:unknown)=>String(v??'').trim();
 const rect=(x:number,y:number,w:number,h:number)=>{doc.setDrawColor(40);doc.setLineWidth(.22);doc.rect(x,y,w,h);};
 const line=(x:number,y:number,xx:number,yy:number)=>{doc.setDrawColor(40);doc.setLineWidth(.22);doc.line(x,y,xx,yy);};
 const t=(str:string,x:number,y:number,size=8,bold=false,max=90,align:'left'|'center'|'right'='left')=>{
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(0);
  doc.text(doc.splitTextToSize(str,max),x,y,{align});
 };
 const cell=(str:string,x:number,y:number,width:number,height:number,bold=false)=>{
  let size=8;doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);
  while(size>4&&doc.splitTextToSize(str,width).length*size*.41>height){size-=.25;doc.setFontSize(size);}
  t(str,x+width/2,y+height/2-1,size,bold,width-3,'center');
 };
 type Row={label:string;value:number};
 const wrap=(side:FormCharge['side']):Row[]=>charges.filter(row=>row.side===side).flatMap(row=>{
  doc.setFont('helvetica','normal');doc.setFontSize(7.5);
  const lines=doc.splitTextToSize(row.label,55) as string[];
  const result:Row[]=[];for(let i=0;i<lines.length;i+=2)result.push({label:lines.slice(i,i+2).join('\n'),value:i===0?row.value:0});
  return result;
 });
 const left=wrap('admin'),right=wrap('obras');const perPage=7;
 const pages=Math.max(1,Math.ceil(Math.max(left.length,right.length)/perPage));
 const total=charges.reduce((sum,row)=>sum+Math.round(row.value*100),0)/100;
 const custom=task.customFields||{};
 const sale=text(custom['Venda']||custom['Nº Venda']||custom['Número da Venda']||custom['Numero da venda']);
 const day=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'long',weekday:'long',timeZone:'America/Sao_Paulo'}).format(emittedAt);
 for(let page=0;page<pages;page++){
  if(page)doc.addPage();
  addReportLogoToPdf(doc,15,15,72,19);
  t('FORMULÁRIO - BAIXA DE CUSTAS',107,27,12,true,90);line(107,28.5,196,28.5);
  rect(13,38.6,183.5,13.2);line(49.6,38.6,49.6,51.8);
  t('LOCAL / DATA DE',14,43.2,8,true,34);t('SOLICITAÇÃO',14,47,8,true,34);
  cell(day.toUpperCase()+' - PALMAS-TO',123,46,142,10,true);
  rect(13,59,183.5,27.4);line(49.6,59,49.6,86.4);line(163.3,59,163.3,86.4);line(13,66.1,163.3,66.1);line(13,73.2,163.3,73.2);
  t('EMPRESA',14,64.1,8,true,34);cell(text(task.companySpe),106.4,62.2,110,6);
  t('CLIENTE',14,71.2,8,true,34);cell(text(task.clientName).toUpperCase(),106.4,69.3,110,6);
  t('MOTIVO DA BAIXA',14,83,8,true,34);t('VENDA CANCELADA',106.4,83,8,false,110,'center');
  t('VENDA',179.9,67,9,true,31,'center');cell(sale||'NÃO INFORMADA',179.9,80,30,9,true);
  // Colunas rigorosamente simétricas: 88 mm / vão 7,5 mm / 88 mm.
  const colLeft=13,colGap=7.5,colWidth=88,colRight=colLeft+colWidth+colGap;
  const typeWidth=60,valueWidth=colWidth-typeWidth;
  const dividerLeft=colLeft+typeWidth,dividerRight=colRight+typeWidth;
  rect(13,93.5,183.5,70.5);line(13,100.5,196.5,100.5);
  doc.setFillColor(190,190,190);doc.rect(colLeft+colWidth,100.5,colGap,63.5,'F');
  rect(colLeft,100.5,colWidth,63.5);rect(colRight,100.5,colWidth,63.5);
  line(colLeft,107.6,colLeft+colWidth,107.6);line(colRight,107.6,colRight+colWidth,107.6);line(colLeft,114.8,colLeft+colWidth,114.8);line(colRight,114.8,colRight+colWidth,114.8);
  line(dividerLeft,107.6,dividerLeft,164);line(dividerRight,107.6,dividerRight,164);
  t('Descrição da(s) Custa(s)',104.7,98.5,9,true,180,'center');
  t('CUSTA - ADMINISTRADORA',colLeft+colWidth/2,105.5,8,true,colWidth-4,'center');t('CUSTA - OBRAS',colRight+colWidth/2,105.5,8,true,colWidth-4,'center');
  t('TIPO',colLeft+typeWidth/2,112.7,8,true,typeWidth-2,'center');t('VALOR',dividerLeft+valueWidth/2,112.7,8,true,valueWidth-2,'center');t('TIPO',colRight+typeWidth/2,112.7,8,true,typeWidth-2,'center');t('VALOR',dividerRight+valueWidth/2,112.7,8,true,valueWidth-2,'center');
  const render=(rows:Row[],x:number,valueX:number,width:number)=>rows.slice(page*perPage,(page+1)*perPage).forEach((row,i)=>{
   const y=119+i*6.2;t(row.label,x,y,7.5,false,width);if(row.value)t(money(row.value),valueX,y,7.5,false,29,'right');
  });
  render(left,colLeft+1,colLeft+colWidth-1,55);render(right,colRight+1,colRight+colWidth-1,55);
  const pageSum=[...left.slice(page*perPage,(page+1)*perPage),...right.slice(page*perPage,(page+1)*perPage)].reduce((sum,row)=>sum+Math.round(row.value*100),0)/100;
  t(page===pages-1?(pages>1?'TOTAL GERAL':'TOTAL'):'TOTAL NESTA FOLHA',157,169,9,true,48,'right');t(money(page===pages-1?total:pageSum),195.4,169,9,true,36,'right');
  rect(13,178.3,183.5,26.3);line(13,185.5,196.5,185.5);line(67.9,178.3,67.9,204.6);line(106.1,178.3,106.1,204.6);
  t('Assinatura do Solicitante',40.4,183.3,7.5,true,53,'center');t('Ass. Autorização',87,183.3,7.5,true,36,'center');
  t('Assinatura Responsável pela baixa (financeiro)',151.3,183.3,7.5,true,88,'center');cell(requester.toUpperCase(),40.4,200.5,52,13);
  rect(13,211.6,183.5,18.7);line(49.6,211.6,49.6,230.3);line(13,218.6,196.5,218.6);
  t('DATA BAIXA',14,216.6,8,true,34);t('CONTA DE CONTROLE',14,228,7.5,true,34);
  if(pages>1)t(`Continuação de custas - folha ${page+1} de ${pages} - Processo ${task.processNumber}`,13,237,7,false,183);
 }
 return doc;
}
export function exportAdministrativeCostsFormPDF(task:ProcessTask,requester=''){
 const doc=buildAdministrativeCostsFormPDF(task,requester);if(!doc)return false;
 downloadPdf(doc,`baixa-custas-${task.processNumber||task.id}.pdf`);return true;
}

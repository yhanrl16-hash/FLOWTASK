import {isOutsideClientResponsibility} from './revenueResponsibility';
import {jsPDF} from 'jspdf';
import type {ProcessTask} from '../types';
import {downloadPdf} from './exportDownload';

/** Reproduz os blocos e a ordem do formulário de baixa de custas fornecido. */
export function collectFormCharges(task:ProcessTask) {
 const a=task.adminCancellationData;
 if(!a)return [] as {side:'admin'|'obras';label:string;value:number}[];
 const rows:{side:'admin'|'obras';label:string;value:number}[]=[];
 const add=(side:'admin'|'obras',label:string,value:number|undefined)=>{
  if(typeof value==='number' && Number.isFinite(value) && value>0)rows.push({side,label,value});
 };
 add('obras','Vistoria',a.inspectionCost);
 add('obras','Notificação Cartório',a.cartorioCostsAmount);
 add('obras','IPTU (custas)',a.iptuCostsAmount);
 for(const item of [...(a.costRevenueItems||[]),...(a.additionalRevenues||[])]) {
  if(isOutsideClientResponsibility(item,a.saleDate))continue;
  if(/IPTU\\s+EM\\s+ABERTO|IPTU\\s+PENDENTE|IPTU\\s+PROPORCIONAL/i.test(item.description))continue;
  const label=item.description || 'Outras custas';
  const side=/carta de cobran|administradora/i.test(label)?'admin':'obras';
  add(side,label,item.amount);
 }
 return rows;
}
export function exportAdministrativeCostsFormPDF(task:ProcessTask,requester='') {
 const charges=collectFormCharges(task);
 if(!charges.length)return false;
 const doc=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
 const border=()=>{doc.setDrawColor(40,40,40);doc.setLineWidth(.22);};
 const rect=(x:number,y:number,w:number,h:number)=>{border();doc.rect(x,y,w,h);};
 const line=(x:number,y:number,xx:number,yy:number)=>{border();doc.line(x,y,xx,yy);};
 const t=(str:string,x:number,y:number,size=8,bold=false,max=90,align:'left'|'center'|'right'='left')=>{
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);
  const txt=doc.splitTextToSize(str||'',max).slice(0,2);
  doc.text(txt,x,y,{align});
 };
 const brl=(n:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
 const text=(v:unknown)=>String(v??'').trim();
 const custom=task.customFields||{};
 const sale=text(custom['Venda']||custom['Nº Venda']||custom['Número da Venda']||custom['Numero da venda']);
 const day=new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'long',year:'numeric',timeZone:'America/Sao_Paulo'}).format(new Date());
 // Topo e identidade: logos institucionais não são reproduzidos sem arquivo original.
 t('FIXA  |  PARATYH',14,22,17,true,82);
 t('FORMULÁRIO - BAIXA DE CUSTAS',119,22,13,true,82);
 line(119,24,199,24);
 rect(10,35,190,13);line(48,35,48,48);
 t('LOCAL / DATA DE',11,40,7.5,true,36);t('SOLICITAÇÃO',11,44,7.5,true,36);
 t(day.toUpperCase()+' - PALMAS-TO',123,43,8,true,140,'center');
 rect(10,55,190,27);line(48,55,48,82);line(166,55,166,82);
 line(10,62.5,166,62.5);line(10,69.5,166,69.5);
 t('EMPRESA',11,60,8,true,34);t(text(task.companySpe),107,60,8,false,114,'center');
 t('CLIENTE',11,67,8,true,34);t(text(task.clientName).toUpperCase(),107,67,8,false,110,'center');
 t('MOTIVO DA BAIXA',11,77,8,true,35);t('VENDA CANCELADA',107,77,8,false,114,'center');
 t('VENDA',183,63,9,true,33,'center');t(sale||'NÃO INFORMADA',183,75,9,true,33,'center');
 // Tabela rigorosamente em duas metades e colunas de tipo/valor.
 rect(10,89,190,68);line(10,96,200,96);line(10,103,200,103);
 line(105,96,105,157);line(65,103,65,157);line(166,103,166,157);
 t('Descrição da(s) Custa(s)',105,94,9,true,170,'center');
 t('CUSTA - ADMINISTRADORA',57,101,8,true,89,'center');
 t('CUSTA - OBRAS',152,101,8,true,90,'center');
 t('TIPO',38,108,8,true,45,'center');t('VALOR',85,108,8,true,35,'center');
 t('TIPO',136,108,8,true,55,'center');t('VALOR',184,108,8,true,32,'center');
 line(10,110,200,110);
 const left=charges.filter(r=>r.side==='admin'),right=charges.filter(r=>r.side==='obras');
 const render=(items:typeof charges,x:number,v:number,w:number)=>{
  items.slice(0,8).forEach((r,i)=>{
   const y=115+i*5.1;
   t(r.label,x,y,7.5,false,w);
   t(brl(r.value),v,y,7.5,false,31,'right');
  });
 };
 render(left,11,103,53);render(right,106,198,58);
 const total=charges.reduce((sum,r)=>sum+Math.round(r.value*100),0)/100;
 t('TOTAL',160,163,9,true,25,'right');t(brl(total),198,163,9,true,36,'right');
 rect(10,171,190,26);line(10,178,200,178);line(67,171,67,197);line(105,171,105,197);
 t('Assinatura do Solicitante',38,176,7.5,true,55,'center');
 t('Ass. Autorização',86,176,7.5,true,37,'center');
 t('Assinatura Responsável pela baixa (financeiro)',153,176,7.5,true,94,'center');
 if(requester.trim())t(requester.toUpperCase(),38,191,8,false,54,'center');
 rect(10,204,190,18);line(48,204,48,222);line(10,213,200,213);
 t('DATA BAIXA',11,210,8,true,35);t('CONTA DE CONTROLE',11,219,8,true,36);
 if(charges.length>16)t('Verifique custas adicionais no processo original.',10,231,8,false,185);
 downloadPdf(doc,`baixa-custas-${task.processNumber||task.id}.pdf`);
 return true;
}

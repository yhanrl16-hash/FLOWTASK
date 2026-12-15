import type {ProcessTask,Stage,User} from '../types';
import {ADMIN_EXPORT_HEADERS,administrativeExportFields,inspectionExempt} from './processSpreadsheet';
import {associatedCsvTask,csvHeaderKey,csvMoney,parseCsvProperty,inspectAdministrativeCsv,type AdministrativeCsvRow} from './administrativeCsv';
import {processExportKey} from './processExportKey';
import {taskSaleNumber,officialProcessNumber} from './processIdentity';
import {importedFinancialBasis} from './importedFinancials';
import {normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {validPaymentReference} from './paymentDataValidation';

type Header=typeof ADMIN_EXPORT_HEADERS[number];
type Cells=Record<Header,string>;
export type SpreadsheetRowPlan={line:number;number:string;client:string;before?:ProcessTask;next?:ProcessTask;destinationId?:string;changes:string[];issues:string[];};
const normalized=(s:string)=>normalizeProcessFieldLabel(s||'');
const text=(s:unknown)=>String(s??'').trim();
const numberKey=(s:string)=>s.trim().toUpperCase();
const financialHeaders:Header[]=['VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','ANO REF. IPTU','Nº DE PARCELAS','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA DE CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','VALOR DA VISTORIA','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO'];
export const isAllProcessesExport=(headers:readonly string[])=>ADMIN_EXPORT_HEADERS.every(h=>headers.some(k=>csvHeaderKey(k)===csvHeaderKey(h)));
const unprotect=(v:string)=>/^'[=+\-@]/.test(v)?v.slice(1):v;
function setCustom(task:ProcessTask,label:string,value:string):ProcessTask{
 const fields={...task.customFields};
 const keys=Object.keys(fields).filter(k=>csvHeaderKey(task.customFieldLabels?.[k]||k)===csvHeaderKey(label));
 for(const k of keys.length?keys:[label])fields[k]=value;
 return {...task,customFields:fields};
}
const dateIso=(value:string,withTime:boolean,now:Date)=>{
 const m=value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/);
 if(!m||withTime&&!m[4])throw Error('Data inválida: use dd/mm/aaaa'+(withTime?' hh:mm:ss':''));
 const day=m[3]+'-'+m[2]+'-'+m[1],test=new Date(day+'T00:00:00Z');
 if(!Number.isFinite(+test)||test.toISOString().slice(0,10)!==day||Number(m[4]||0)>23||Number(m[5]||0)>59||Number(m[6]||0)>59)throw Error('Data inválida.');
 const iso=new Date(day+'T'+(m[4]||'00')+':'+(m[5]||'00')+':'+(m[6]||'00')+'-03:00').toISOString();
 if(Date.parse(iso)>+now)throw Error('Data futura não permitida.');
 return withTime?iso:day;
};
function updateExisting(before:ProcessTask,cells:Cells,stages:Stage[],now:Date,changes:string[],issues:string[]):ProcessTask{
 const current=administrativeExportFields(before,stages,now);
 let next=before;
 for(const h of ADMIN_EXPORT_HEADERS){
  const v=cells[h];if(!v||v===text(current[h]))continue;
  if(financialHeaders.includes(h))continue;
  try{
   switch(h){
    case 'TIPO DO DISTRATO':{const category=(['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const).find(c=>normalized(c)===normalized(v));if(!category||next.adminCancellationData||next.distratoData||next.agreementData||next.paymentEntries?.length||next.installmentMaintenance)throw Error('Mudança de categoria com dados financeiros exige revisão na origem.');next={...next,category,processType:category};break;}
    case 'Nº DO PROCESSO':case 'CHAVE':case 'Obra':case 'VENDA':
     throw Error('Identidade/modalidade divergente; confira no cadastro antes de importar.');
    case 'STATUS DO PROCESSO':case 'STATUS DO PROCESSO DE DISTRATO':continue;
    case 'DATA DA VISTORIA':{
     if(inspectionExempt(next))throw Error('Dispensa de vistoria aplicável a esta modalidade.');
     const day=dateIso(v,false,now);next=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,inspectionPhotoDate:day}}:setCustom(next,h,day);break;
    }
    case 'VISTORIA COM FOTO':{
     if(inspectionExempt(next))throw Error('Dispensa de vistoria aplicável a esta modalidade.');
     const photo=normalized(v);if(!['SIM','NAO'].includes(photo))throw Error('Informe SIM ou NÃO; unilateral não possui dispensa.');
     next=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,hasInspectionPhoto:photo==='SIM'}}:setCustom(next,h,photo==='SIM'?'SIM':'NÃO');break;
    }
    case 'LOTEAMENTO':next={...next,loteamento:v};break;
    case 'CÓD. CLIENTE':next={...next,clientId:v};break;
    case 'NOME DO CLIENTE':next={...next,clientName:v};break;
    case 'CPF/CNPJ DO CLIENTE':{const digits=v.replace(/\D/g,'');if(!/^(\d{11}|\d{14})$/.test(digits))throw Error('CPF/CNPJ inválido.');next={...next,clientDoc:digits};break;}
    case 'IDENTIFICADOR':{const m=parseCsvProperty(v);if(!m)throw Error('Informe QD e LT.');next={...next,quadra:m[1],lote:m[2]};break;}
    case 'CCI':case 'USR. CADASTRO':next=setCustom(next,h,v);break;
    case 'STATUS DA VISTORIA':{const status=normalized(v);if(!['COM CONSTRUCAO','SEM CONSTRUCAO'].includes(status))throw Error('Status de benfeitoria inválido.');const yes=status==='COM CONSTRUCAO';next=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,hasImprovements:yes}}:setCustom(next,'POSSUI BENFEITORIA',yes?'SIM':'NÃO');break;}
    case 'INADIMPLÊNCIA DESDE':{const day=dateIso(v,false,now);next=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,defaultingSinceDate:day}}:setCustom(next,h,v);break;}
    case 'DATA E HORA QUE O ACORDO FOI FEITO':{const iso=dateIso(v,true,now);next=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,formalizationDate:iso}}:setCustom(next,h,iso);break;}
    case 'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)':if(current[h])throw Error('Histórico registrado; não pode ser substituído pela planilha.');next=setCustom(next,h,dateIso(v,true,now));break;
    case 'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).':case 'DATA E HORA DA APROVAÇÃO':throw Error('Registro de aprovação exige ação autorizada na origem.');
    case 'PROCESSOS DE PGTO':if(next.paymentEntries?.length||v==='0'||!v.split(/\s*\/\s*/).every(validPaymentReference))throw Error('Referência de pagamento exige conferência no controle de pagamento.');next=setCustom(next,h,v);break;
    default:throw Error('Campo exige revisão na origem.');
   }
   changes.push(h+': '+(text(current[h])||'vazio')+' → '+v);
  }catch(e){issues.push(h+': '+(e instanceof Error?e.message:String(e)));}
 }
 const changedFinancial=financialHeaders.filter(h=>cells[h]&&cells[h]!==text(current[h]));
 if(changedFinancial.length){
  const a=next.adminCancellationData;
  // Um relatório de totais não contém lançamentos individuais, retenções ou parcelas.
  // Não reconstruir nem substituir uma composição financeira já existente.
  if(next.distratoData||next.agreementData||next.installmentMaintenance||next.paymentEntries?.length||a?.iptuRevenueItems?.length||a?.additionalRevenues?.length||a?.refundDeductions?.length||a?.costRevenueItems?.length||!a?.importedFinancials){
   for(const h of changedFinancial)issues.push(h+': total agregado ou composição existente; editar na fonte financeira.');
  }else{
   // Somente snapshots agregados importados, sem registros detalhados, podem ser corrigidos.
   let admin={...a},snapshot={...a.importedFinancials};
   for(const h of changedFinancial)try{
    const v=cells[h];
    switch(h){
     case 'ANO REF. IPTU':admin.iptuYearsDescription=v;break;
     case 'Nº DE PARCELAS':if(!/^\d+$/.test(v)||!Number.isSafeInteger(Number(v)))throw Error('Quantidade inválida.');next=setCustom(next,h,v);break;
     case 'VALOR DO DISTRATO':{const n=csvMoney(v,h);if(n===undefined)throw Error('Valor inválido.');admin.refundBaseAmount=n;snapshot.distrato=n;break;}
     case 'VALOR DAS CUSTAS':{const n=csvMoney(v,h);if(n===undefined)throw Error('Valor inválido.');snapshot.costs=n;break;}
     case 'VALOR A SER PROVISIONADO':{const n=csvMoney(v,h);if(n===undefined)throw Error('Valor inválido.');snapshot.provisioned=n;delete snapshot.provisionedStatus;admin.provisionedRefundAmount=n;break;}
     case 'IPTU EM ABERTO (CLIENTE)':{const n=csvMoney(v,h);if(n===undefined)throw Error('Valor inválido.');admin.iptuPendingAmount=n;admin.legacyIptuConfirmed=true;break;}
     case 'CUSTAS DE IPTU':case 'TAXA DE CARTÓRIO':case 'VALOR DA VISTORIA':{const n=csvMoney(v,h);if(n===undefined)throw Error('Valor inválido.');if(h==='CUSTAS DE IPTU')admin.iptuCostsAmount=n;else if(h==='TAXA DE CARTÓRIO')admin.cartorioCostsAmount=n;else if(next.category==='Distrato Unilateral')admin.inspectionCost=n;else throw Error('Vistoria não aplicável.');break;}
     default:throw Error('Rubrica exige lançamento individual na origem.');
    }
    changes.push(h+': '+(text(current[h])||'vazio')+' → '+v);
   }catch(e){issues.push(h+': '+(e instanceof Error?e.message:String(e)));}
   admin.importedFinancials={...snapshot,basis:importedFinancialBasis(admin)};next={...next,adminCancellationData:admin};
  }
 }
 return next;
}
export function planAllProcessesImport(source:string,existing:ProcessTask[],stages:Stage[],actor:Pick<User,'id'|'name'>,now=new Date()):SpreadsheetRowPlan[]{
 const preview=inspectAdministrativeCsv(source);
 if(!isAllProcessesExport(preview.headers))throw Error('Selecione a planilha Todos os Processos, com os mesmos cabeçalhos da exportação.');
 const indices=Object.fromEntries(ADMIN_EXPORT_HEADERS.map(h=>[h,preview.headers.findIndex(k=>csvHeaderKey(k)===csvHeaderKey(h))]));
 const plans:SpreadsheetRowPlan[]=[];
 for(const row of preview.rows){
  const cells=Object.fromEntries(ADMIN_EXPORT_HEADERS.map(h=>[h,unprotect(text(row.raw[indices[h]]))])) as Cells;
  const number=numberKey(cells['Nº DO PROCESSO']);
  const plan:SpreadsheetRowPlan={line:row.line,number,client:cells['NOME DO CLIENTE'],changes:[],issues:[]};
  plans.push(plan);
  if(!number||row.raw.length!==preview.headers.length){plan.issues.push('Número do processo ausente ou quantidade de colunas inválida.');continue;}
  if(preview.rows.filter(r=>numberKey(text(r.raw[indices['Nº DO PROCESSO']]))===number).length!==1){plan.issues.push('Número do processo repetido no arquivo.');continue;}
  const matches=existing.filter(t=>numberKey(t.processNumber)===number);
  const identity=existing.filter(t=>cells.CHAVE&&processExportKey(t)===cells.CHAVE||cells.Obra&&cells.VENDA&&normalized(t.enterprise)===normalized(cells.Obra)&&taskSaleNumber(t)===cells.VENDA);
  if(matches.length>1||(!matches.length&&identity.length>0)){plan.issues.push('Número, CHAVE ou Obra + Venda conflitam com outro processo.');continue;}
  if(matches.length===1){
   plan.before=matches[0];plan.next=updateExisting(matches[0],cells,stages,now,plan.changes,plan.issues);
   const currentStage=stages.find(s=>s.id===matches[0].currentStageId);
   const requested=[...new Set([cells['STATUS DO PROCESSO'],cells['STATUS DO PROCESSO DE DISTRATO']].filter(v=>v&&normalized(v)!==normalized(currentStage?.name||'')).map(normalized))];
   if(requested.length){
    const targets=stages.filter(s=>requested.includes(normalized(s.name)));
    if(requested.length!==1||targets.length!==1||!currentStage)plan.issues.push('Etapas divergentes ou não reconhecidas.');
    else{plan.destinationId=targets[0].id;plan.changes.push('Etapa: '+currentStage.name+' → '+targets[0].name);}
   }
   if(!plan.changes.length)delete plan.next;continue;
  }
  if(!officialProcessNumber(number)){plan.issues.push('Número novo fora do padrão PROC-AAAA-NNNN.');continue;}
  if(!cells.CHAVE||!cells.Obra||!cells.VENDA||!cells['NOME DO CLIENTE']){plan.issues.push('Novo processo exige CHAVE, Obra, Venda e titular.');continue;}
  if(preview.rows.some(r=>r!==row&&(text(r.raw[indices.CHAVE])===cells.CHAVE||text(r.raw[indices.Obra])===cells.Obra&&text(r.raw[indices.VENDA])===cells.VENDA))){plan.issues.push('CHAVE ou Obra + Venda repetidas no arquivo.');continue;}
  const category=(['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const).find(c=>normalized(c)===normalized(cells['TIPO DO DISTRATO']));
  const stage=stages.filter(s=>normalized(s.name)===normalized(cells['STATUS DO PROCESSO']||cells['STATUS DO PROCESSO DE DISTRATO']));
  if(category==='Distrato Unilateral'&&[cells['DATA DA VISTORIA'],cells['VISTORIA COM FOTO']].some(v=>normalized(v)==='DISPENSA DE VISTORIA')){plan.issues.push('Distrato unilateral não possui dispensa de vistoria.');continue;}
  if(!category||stage.length!==1){plan.issues.push('Categoria ou etapa não reconhecida de forma única.');continue;}
  if(cells['STATUS DO PROCESSO']&&cells['STATUS DO PROCESSO DE DISTRATO']&&normalized(cells['STATUS DO PROCESSO'])!==normalized(cells['STATUS DO PROCESSO DE DISTRATO'])){plan.issues.push('As colunas de etapa divergem.');continue;}
  try{
   const normalizedRow:AdministrativeCsvRow={...row,category,values:{...row.values,...Object.fromEntries(ADMIN_EXPORT_HEADERS.map(h=>[csvHeaderKey(h),cells[h]]))},errors:row.errors.filter(e=>e!=='Tipo do distrato não informado ou não reconhecido.')};
   const task=associatedCsvTask(normalizedRow,preview.headers,stage[0],actor,'sourceValues',now.toISOString());
   plan.next={...task,id:'spreadsheet-'+number,processNumber:number,standardProcessNumber:number};
   plan.changes.push('Criar processo na etapa '+stage[0].name+' com os dados disponíveis na planilha.');
   plan.changes.push('O relatório não restaura histórico detalhado, aprovações efetivas, anexos ou pagamentos individuais.');
  }catch(e){plan.issues.push(e instanceof Error?e.message:String(e));}
 }
 return plans;
}

import type {ProcessTask,Stage,User} from '../types';
import {ADMIN_EXPORT_HEADERS,administrativeExportFields,inspectionExempt} from './processSpreadsheet';
import {associatedCsvTask,csvHeaderKey,parseCsvProperty,inspectAdministrativeCsv,readAdministrativeCsv,type AdministrativeCsvRow} from './administrativeCsv';
import {processExportKey} from './processExportKey';
import {taskSaleNumber,officialProcessNumber} from './processIdentity';
import {normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {validPaymentReference} from './paymentDataValidation';

type Header=typeof ADMIN_EXPORT_HEADERS[number];
type Cells=Record<Header,string>;
export type SpreadsheetRowPlan={line:number;number:string;client:string;before?:ProcessTask;next?:ProcessTask;destinationId?:string;changes:string[];issues:string[];preserved?:string[];sourceCells?:Cells;};
const normalized=(s:string)=>normalizeProcessFieldLabel(s||'');
const text=(s:unknown)=>String(s??'').trim();
const numberKey=(s:string)=>s.trim().toUpperCase();
const financialHeaders:Header[]=['VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','ANO REF. IPTU','Nº DE PARCELAS','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA DE CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','VALOR DA VISTORIA','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO'];
export const isAllProcessesExport=(headers:readonly string[])=>ADMIN_EXPORT_HEADERS.every(h=>headers.some(k=>csvHeaderKey(k)===csvHeaderKey(h)));
const unprotect=(v:string)=>/^'[=+\-@]/.test(v)?v.slice(1):v;
/** Missing cells and exported placeholders are never data. An explicit NÃO and
 * a legitimate monetary zero are not generic placeholders. */
export function spreadsheetCellValue(header:Header,raw:unknown):string{
 const v=unprotect(text(raw)).replace(/^[\u200B\uFEFF]+/,'').trim();
 const marker=normalized(v);
 if(header==='CPF/CNPJ DO CLIENTE'&&/^0+$/.test(v.replace(/[.\/-]/g,'')))return '';
 if(!v||/^(?:R\$\s*)?[-–—]+$/.test(v)||/^(?:N\/?A|N\.D\.|NULL|UNDEFINED|#N\/A|#N\/D|#VALOR!|#VALUE!|#REF!|#DIV\/0!|#NUM!|#NAME\?|#NOME\?)$/i.test(v)||/^(?:NAO INFORMAD[OA]|NAO PREENCHID[OA]|SEM INFORMACAO|SEM REGISTRO|NAO SE APLICA|NAO APLICAVEL|A DEFINIR|PENDENTE|VAZIO|DISPENSA DE VISTORIA|PREENCHIMENTO PENDENTE|AGUARDANDO APROVACAO|AGUARDANDO CONFERENCIA|AGUARDANDO PROGRAMACAO FINANCEIRA|AGUARDANDO CADASTRO|ETAPA NAO IDENTIFICADA|ETAPA NAO DEFINIDA|PROCESSO CANCELADO)$/.test(marker))return '';
 if((header==='CPF/CNPJ DO CLIENTE'||header==='CCI'||header==='VENDA'||header==='CÓD. CLIENTE'||header==='Nº DO PROCESSO'||header==='CHAVE'||header.startsWith('DATA')||header==='INADIMPLÊNCIA DESDE'||header==='VISTORIA COM FOTO')&&/^(?:0+[.,]?0*|00\/00\/0000(?: 00:00(?::00)?)?)$/.test(v))return '';
 return v;
}
/** Dedicated reimport accepts a subset of known columns; number is mandatory.
 * Keep full-header detection separate so generic backup imports are not hijacked. */
export const isAllProcessesImportHeaders=(headers:readonly string[])=>{
 const keys=headers.map(csvHeaderKey),known=new Set(ADMIN_EXPORT_HEADERS.map(csvHeaderKey));
 return keys.includes(csvHeaderKey('Nº DO PROCESSO'))&&keys.length>=2&&new Set(keys).size===keys.length&&keys.every(k=>known.has(k));
};
function setCustom(task:ProcessTask,label:string,value:string):ProcessTask{
 const fields={...task.customFields};
 const keys=Object.keys(fields).filter(k=>csvHeaderKey(task.customFieldLabels?.[k]||k)===csvHeaderKey(label));
 if(keys.some(k=>text(fields[k])))throw Error('Campo original já preenchido; preservado.');
 for(const k of keys.length?keys:[label])fields[k]=value;
 return {...task,customFields:fields};
}
const dateIso=(value:string,withTime:boolean,now:Date)=>{
 const isoInput=value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
 if(isoInput)value=isoInput[3]+'/'+isoInput[2]+'/'+isoInput[1]+(isoInput[4]?' '+isoInput[4]+':'+isoInput[5]+(isoInput[6]?':'+isoInput[6]:''):'');
 const m=value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: (\d{2}):(\d{2})(?::(\d{2}))?)?$/);
 if(!m||withTime&&!m[4])throw Error('Data inválida: use dd/mm/aaaa'+(withTime?' hh:mm:ss':''));
 const day=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'),test=new Date(day+'T00:00:00Z');
 if(!Number.isFinite(+test)||test.toISOString().slice(0,10)!==day||Number(m[4]||0)>23||Number(m[5]||0)>59||Number(m[6]||0)>59)throw Error('Data inválida.');
 const iso=new Date(day+'T'+(m[4]||'00')+':'+(m[5]||'00')+':'+(m[6]||'00')+'-03:00').toISOString();
 if(Date.parse(iso)>+now)throw Error('Data futura não permitida.');
 return withTime?iso:day;
};
/** Existing processes are complemented, never replaced. Zero and false are real saved values. */
export function assertSpreadsheetFillOnly(before:unknown,after:unknown,path='processo'):void{
 if(Object.is(before,after))return;
 if(before===undefined||before===null||typeof before==='string'&&!before.trim())return;
 if(before&&after&&typeof before==='object'&&typeof after==='object'&&!Array.isArray(before)&&!Array.isArray(after)){
  const old=before as Record<string,unknown>,next=after as Record<string,unknown>;
  for(const key of Object.keys(old))assertSpreadsheetFillOnly(old[key],next[key],path+'.'+key);
  return;
 }
 if(JSON.stringify(before)===JSON.stringify(after))return;
 throw Error('Importação tentou redefinir informação salva: '+path);
}
export function updateExisting(before:ProcessTask,cells:Cells,stages:Stage[],now:Date,changes:string[],preserved:string[]):ProcessTask{
 const current=administrativeExportFields(before,stages,now);
 let next=before;
 const note=(h:Header)=>preserved.push(h+': informação existente preservada.');
 for(const h of ADMIN_EXPORT_HEADERS){
  const v=spreadsheetCellValue(h,cells[h]);if(!v||v===text(current[h]))continue;
  // The projection already contains saved values, derived totals and explicit zero/no.
  // Never treat a differing spreadsheet cell as authorization to replace them.
  if(text(current[h])){note(h);continue;}
  if(financialHeaders.includes(h)){preserved.push(h+': preencher pela fonte financeira; nenhum cálculo ou lançamento será redefinido.');continue;}
  if(['Nº DO PROCESSO','CHAVE','STATUS DO PROCESSO','STATUS DO PROCESSO DE DISTRATO','TIPO DO DISTRATO','DATA E HORA DA APROVAÇÃO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).'].includes(h)){preserved.push(h+': utilizar o fluxo oficial do sistema.');continue;}
  try{
   let candidate=next;
   switch(h){
    case 'Obra':candidate={...next,enterprise:v};break;
    case 'VENDA':candidate=setCustom(next,'Venda',v);break;
    case 'DATA DA VISTORIA':{
     if(inspectionExempt(next))throw Error('Dispensa de vistoria aplicável a esta modalidade.');
     const day=dateIso(v,false,now);candidate=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,inspectionPhotoDate:day}}:setCustom(next,h,day);break;
    }
    case 'VISTORIA COM FOTO':{
     if(inspectionExempt(next))throw Error('Dispensa de vistoria aplicável a esta modalidade.');
     const photo=normalized(v);if(!['SIM','NAO'].includes(photo))throw Error('Informe SIM ou NÃO; unilateral não possui dispensa.');
     candidate=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,hasInspectionPhoto:photo==='SIM'}}:setCustom(next,h,photo==='SIM'?'SIM':'NÃO');break;
    }
    case 'LOTEAMENTO':candidate={...next,loteamento:v};break;
    case 'CÓD. CLIENTE':candidate={...next,clientId:v};break;
    case 'NOME DO CLIENTE':candidate={...next,clientName:v};break;
    case 'CPF/CNPJ DO CLIENTE':{const digits=v.replace(/\D/g,'');if(!/^(\d{11}|\d{14})$/.test(digits))throw Error('CPF/CNPJ inválido.');candidate={...next,clientDoc:digits};break;}
    case 'IDENTIFICADOR':{const m=parseCsvProperty(v);if(!m)throw Error('Informe QD e LT.');if(next.quadra&&next.quadra!==m[1]||next.lote&&next.lote!==m[2])throw Error('Quadra ou lote já preenchidos divergem; dados preservados.');candidate={...next,quadra:next.quadra||m[1],lote:next.lote||m[2]};break;}
    case 'CCI':case 'USR. CADASTRO':candidate=setCustom(next,h,v);break;
    case 'STATUS DA VISTORIA':{const status=normalized(v);if(!['COM CONSTRUCAO','SEM CONSTRUCAO'].includes(status))throw Error('Status de benfeitoria inválido.');const yes=status==='COM CONSTRUCAO';candidate=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,hasImprovements:yes}}:setCustom(next,'POSSUI BENFEITORIA',yes?'SIM':'NÃO');break;}
    case 'INADIMPLÊNCIA DESDE':{const day=dateIso(v,false,now);candidate=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,defaultingSinceDate:day}}:setCustom(next,h,v);break;}
    case 'DATA E HORA QUE O ACORDO FOI FEITO':{const iso=dateIso(v,true,now);candidate=next.adminCancellationData?{...next,adminCancellationData:{...next.adminCancellationData,formalizationDate:iso}}:setCustom(next,h,iso);break;}
    case 'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)':candidate=setCustom(next,h,dateIso(v,true,now));break;
    case 'PROCESSOS DE PGTO':if(next.paymentEntries?.length||v==='0'||!v.split(/\s*\/\s*/).every(validPaymentReference))throw Error('Referência exige conferência no controle de pagamento.');candidate=setCustom(next,h,v);break;
    default:preserved.push(h+': campo exige preenchimento na origem.');continue;
   }
   assertSpreadsheetFillOnly(next,candidate);
   next=candidate;
   changes.push(h+': vazio → '+v);
  }catch(e){preserved.push(h+': '+(e instanceof Error?e.message:String(e)));}
 }
 assertSpreadsheetFillOnly(before,next);
 return next;
}
export function planAllProcessesImport(source:string,existing:ProcessTask[],stages:Stage[],actor:Pick<User,'id'|'name'>,now=new Date()):SpreadsheetRowPlan[]{
 const matrix=readAdministrativeCsv(source);
 const headers=matrix[0]||[];
 if(!isAllProcessesImportHeaders(headers))throw Error('Use os cabeçalhos de Todos os Processos, incluindo Nº DO PROCESSO. Colunas não necessárias podem ser omitidas.');
 if(matrix.length<2||matrix.length>10001)throw Error('Importe de 1 a 10.000 linhas.');
 const indices=Object.fromEntries(ADMIN_EXPORT_HEADERS.map(h=>[h,headers.findIndex(k=>csvHeaderKey(k)===csvHeaderKey(h))]));
 const rows=matrix.slice(1).map((raw,i)=>({raw,line:i+2}));
 const plans:SpreadsheetRowPlan[]=[];
 for(const row of rows){
  const cells=Object.fromEntries(ADMIN_EXPORT_HEADERS.map(h=>[h,spreadsheetCellValue(h,row.raw[indices[h]])])) as Cells;
  const number=numberKey(cells['Nº DO PROCESSO']);
  const plan:SpreadsheetRowPlan={line:row.line,number,client:cells['NOME DO CLIENTE'],changes:[],issues:[],sourceCells:cells};
  plans.push(plan);
  if(!number||row.raw.length>headers.length){plan.issues.push('Número do processo ausente ou quantidade de colunas inválida.');continue;}
  if(rows.filter(r=>numberKey(spreadsheetCellValue('Nº DO PROCESSO',r.raw[indices['Nº DO PROCESSO']]))===number).length!==1){plan.issues.push('Número do processo repetido no arquivo.');continue;}
  const matches=existing.filter(t=>numberKey(t.processNumber)===number);
  const identity=existing.filter(t=>cells.CHAVE&&processExportKey(t)===cells.CHAVE||cells.Obra&&cells.VENDA&&normalized(t.enterprise)===normalized(cells.Obra)&&taskSaleNumber(t)===cells.VENDA);
  if(matches.length>1||(!matches.length&&identity.length>0)){plan.issues.push('Número, CHAVE ou Obra + Venda conflitam com outro processo.');continue;}
  if(matches.length===1){
   plan.before=matches[0];plan.preserved=[];
   plan.next=updateExisting(matches[0],cells,stages,now,plan.changes,plan.preserved);
   if(!plan.changes.length)delete plan.next;continue;
  }
  if(!officialProcessNumber(number)){plan.issues.push('Número novo fora do padrão PROC-AAAA-NNNN.');continue;}
  if(!cells.CHAVE||!cells.Obra||!cells.VENDA||!cells['NOME DO CLIENTE']){plan.issues.push('Novo processo exige CHAVE, Obra, Venda e titular.');continue;}
  if(rows.some(r=>r!==row&&(text(r.raw[indices.CHAVE])===cells.CHAVE||text(r.raw[indices.Obra])===cells.Obra&&text(r.raw[indices.VENDA])===cells.VENDA))){plan.issues.push('CHAVE ou Obra + Venda repetidas no arquivo.');continue;}
  const category=(['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const).find(c=>normalized(c)===normalized(cells['TIPO DO DISTRATO']));
  const stage=stages.filter(s=>normalized(s.name)===normalized(cells['STATUS DO PROCESSO']||cells['STATUS DO PROCESSO DE DISTRATO']));
  if(!category||stage.length!==1){plan.issues.push('Categoria ou etapa não reconhecida de forma única.');continue;}
  if(cells['STATUS DO PROCESSO']&&cells['STATUS DO PROCESSO DE DISTRATO']&&normalized(cells['STATUS DO PROCESSO'])!==normalized(cells['STATUS DO PROCESSO DE DISTRATO'])){plan.issues.push('As colunas de etapa divergem.');continue;}
  try{
   const cleanRow=ADMIN_EXPORT_HEADERS.map(h=>cells[h]);
   const quote=(v:string)=>'"'+v.replace(/"/g,'""')+'"';
   const canonical=[ADMIN_EXPORT_HEADERS,cleanRow].map(r=>r.map(quote).join(';')).join('\r\n');
   const parsed=inspectAdministrativeCsv(canonical).rows[0];
   if(!parsed)throw Error('Linha sem dados de cadastro.');
   const normalizedRow:AdministrativeCsvRow={...parsed,line:row.line,category,errors:parsed.errors.filter(e=>e!=='Tipo do distrato não informado ou não reconhecido.')};
   const task=associatedCsvTask(normalizedRow,[...ADMIN_EXPORT_HEADERS],stage[0],actor,'sourceValues',now.toISOString());
   // A new record without any administrative inputs must not receive invented
   // inspection/financial values just because the legacy CSV builder has defaults.
   const adminInputs:Header[]=[...financialHeaders,'DATA DA VISTORIA','VISTORIA COM FOTO','STATUS DA VISTORIA','INADIMPLÊNCIA DESDE'];
   if(!adminInputs.every(h=>Boolean(cells[h])))delete task.adminCancellationData;
   plan.next={...task,id:'spreadsheet-'+number,processNumber:number,standardProcessNumber:number};
   plan.changes.push('Criar processo na etapa '+stage[0].name+' com os dados disponíveis na planilha.');
   plan.changes.push('O relatório não restaura histórico detalhado, aprovações efetivas, anexos ou pagamentos individuais.');
   if(!task.adminCancellationData&&adminInputs.some(h=>cells[h]))plan.preserved=['Dados administrativos parciais mantidos nas colunas originais, sem montar composição ou vistoria presumida.'];
  }catch(e){plan.issues.push(e instanceof Error?e.message:String(e));}
 }
 return plans;
}

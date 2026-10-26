import type {AdministrativeCancellationData,ProcessTask,Stage,User} from '../types';
import {findCompanyWork,companyWorkMetadata} from '../services/companyWorks';
import {getAdministrativeRefund} from './refundDeductions';
import {SLA_MS} from './sla';

// Windows-1252 is also how UTF-8 accents are commonly corrupted on export.
const cp1252 = new Map<number,number>();
for(let byte=0;byte<256;byte++)cp1252.set(new TextDecoder('windows-1252').decode(new Uint8Array([byte])).charCodeAt(0),byte);
export function repairCsvText(value:string):string {
 let text=value.replace(/^\uFEFF/,'').trim();
 for(let pass=0;pass<2&&/[ÃÂâ]/.test(text);pass++){
  const bytes=Array.from(text,char=>cp1252.get(char.charCodeAt(0))??(char.charCodeAt(0)<=255?char.charCodeAt(0):-1));
  if(bytes.includes(-1))break;
  try{const next=new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(bytes));if(next===text)break;text=next;}catch{break;}
 }
 return text;
}
export const csvHeaderKey=(value:string)=>repairCsvText(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace('PARAAPOVACAO','PARAAPROVACAO');
export function decodeCsvBytes(bytes:ArrayBuffer):string {
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return new TextDecoder('windows-1252').decode(bytes);}
}
/** Strict quoted CSV, including delimiters/newlines inside quoted fields. */
export function readAdministrativeCsv(text:string):string[][] {
 text=text.replace(/^\uFEFF/,'');
 const first=text.split(/\r?\n/)[0];
 const delimiter=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',';
 const rows:string[][]=[];let row:string[]=[],value='',quoted=false,closed=false;
 const push=()=>{row.push(value);value='';closed=false;};
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(quoted){if(char==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=char;continue;}
  if(char==='"'){if(value.trim()||closed)throw Error('Aspas inválidas no CSV.');value='';quoted=true;}
  else if(char===delimiter)push();
  else if(char==='\r'||char==='\n'){if(char==='\r'&&text[i+1]==='\n')i++;push();if(row.some(v=>v.trim()))rows.push(row);row=[];}
  else if(closed&&!/\s/.test(char))throw Error('Conteúdo após aspas no CSV.');
  else if(!closed)value+=char;
 }
 if(quoted)throw Error('O CSV termina com aspas abertas.');
 if(value||row.length||closed){push();if(row.some(v=>v.trim()))rows.push(row);}
 return rows;
}
export const CSV_ASSOCIATIONS=[
 ['CÓD. OBRA','Obra / empreendimento e Empresa / SPE'],['CHAVE','Chave original e identificação da importação'],
 ['LOTEAMENTO','Loteamento'],['VENDA','Venda / Contrato'],['IDENTIFICADOR','Quadra e lote'],
 ['CÓD. CLIENTE','Código do cliente'],['NOME DO CLIENTE','Nome do cliente'],['CPF/CNPJ DO CLIENTE','CPF/CNPJ'],
 ['VALOR DO DISTRATO','Base ou saldo final, conforme escolha abaixo'],['IPTU EM ABERTO (CLIENTE)','IPTU total informado, sem novo cálculo ou taxa'],
 ['ANO REF. IPTU','Descrição dos exercícios de IPTU'],['INADIMPLÊNCIA DESDE','Cliente inadimplente desde'],
 ['Nº DE PARCELAS','Dado original; conferir se dívida ou restituição'],['VALOR NOTIF. CARTÓRIO','Demais custas: notificação via cartório'],
 ['PUBLICAÇÃO EDITAL','Demais custas: publicação de edital'],['TAXA CARTÓRIO','Custas de cartório'],['CARTA COBRANÇA','Demais custas: carta de cobrança ADM'],
 ['CUSTAS DE IPTU','Custas de IPTU'],['STATUS DA VISTORIA','Status original; validade depende da data da foto'],
 ['VALOR DA VISTORIA','Custo de vistoria (somente unilateral)'],['VISTORIA COM FOTO','Possui vistoria com foto'],
 ['TIPO DO DISTRATO','Categoria do processo + descrição original'],['VALOR DAS CUSTAS','Total original para conferência; não somado novamente'],
 ['VALOR A SER PROVISIONADO','Provisionado original para conferência'],['USR. CADASTRO','Usuário de cadastro original'],
 ['DATA E HORA QUE O ACORDO FOI FEITO','Data/hora externa do acordo'],
 ['DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)','Data/hora externa da conferência'],
 ['STATUS DO PROCESSO DE DISTRATO','Encaminhamento / status original'],
 ['DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).','Data/hora externa para aprovação'],
 ['DATA E HORA DA APROVAÇÃO','Data/hora externa da aprovação; não aprova no FLOWTASK'],
 ['INSUMO DISTRATO','Insumo distrato original'],['INSUMO IPTU','Insumo IPTU original'],
 ['DATA E HORA DA ASSISTENTE','Data/hora externa da assistente'],['N° ASSISTENTE','Número da assistente original'],
 ['STATUS DO PROCESSO','Status original; etapa escolhida na prévia'],['Coluna1','Coluna original preservada'],
] as const;
const fields=new Map(CSV_ASSOCIATIONS.map(([label,destination])=>[csvHeaderKey(label),destination]));
const required=['CÓD. OBRA','CHAVE','VENDA','NOME DO CLIENTE','TIPO DO DISTRATO'];
export function isAdministrativeCsv(headers:string[]):boolean{return required.every(h=>headers.some(v=>csvHeaderKey(v)===csvHeaderKey(h)));}
export function csvMoney(raw:string,label:string):number|undefined {
 const text=repairCsvText(raw).replace(/R\$/gi,'').replace(/[\s\u00a0]/g,'');
 if(!text)return undefined;
 if(!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(text))throw Error(`${label}: valor monetário inválido (${raw}).`);
 const value=Number(text.replace(/\./g,'').replace(',','.'));
 if(!Number.isFinite(value)||!Number.isSafeInteger(Math.round(value*100)))throw Error(`${label}: valor fora do limite.`);
 return value;
}
function csvDate(raw:string):string|undefined {
 const m=repairCsvText(raw).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
 if(!m)return undefined;
 const year=Number(m[3])+(m[3].length===2?2000:0),month=Number(m[2]),day=Number(m[1]);
 const date=new Date(Date.UTC(year,month-1,day));
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day||Number(m[4]||0)>23||Number(m[5]||0)>59||Number(m[6]||0)>59)return undefined;
 return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
export type AdministrativeCsvRow={line:number;values:Record<string,string>;raw:string[];warnings:string[];key:string;category:ProcessTask['category'];};
export type AdministrativeCsvPreview={headers:string[];associations:{header:string;destination:string}[];rows:AdministrativeCsvRow[];};
export function inspectAdministrativeCsv(text:string):AdministrativeCsvPreview {
 const [headers,...data]=readAdministrativeCsv(text);
 if(!headers||!isAdministrativeCsv(headers))throw Error('Cabeçalhos do modelo administrativo não encontrados.');
 const keys=headers.map(csvHeaderKey);
 if(keys.some((key,i)=>!key||keys.indexOf(key)!==i))throw Error('Há cabeçalhos vazios ou duplicados no CSV.');
 if(!data.length||data.length>100)throw Error('Importe de 1 a 100 registros por arquivo.');
 const seen=new Set<string>();
 const rows=data.map((raw,index)=>{
  const line=index+2;
  if(raw.length!==headers.length)throw Error(`Linha ${line}: ${raw.length} valores para ${headers.length} colunas. Confira aspas e separadores.`);
  const values=Object.fromEntries(keys.map((key,i)=>[key,repairCsvText(raw[i])])),get=(name:string)=>values[csvHeaderKey(name)]||'';
  const key=get('CHAVE');
  if(!key||!get('NOME DO CLIENTE')||!get('CÓD. OBRA')||!get('VENDA'))throw Error(`Linha ${line}: informe chave, cliente, obra e venda.`);
  const normalized=csvHeaderKey(key);if(!normalized||key.length>200)throw Error(`Linha ${line}: chave inválida.`);if(seen.has(normalized))throw Error(`Linha ${line}: chave duplicada (${key}).`);seen.add(normalized);
  const type=csvHeaderKey(get('TIPO DO DISTRATO'));
  const category:ProcessTask['category']=type.includes('UNILATERAL')?'Distrato Unilateral':type.includes('BILATERAL')?'Distrato Bilateral':(()=>{throw Error(`Linha ${line}: tipo de distrato não reconhecido.`);})();
  const warnings=['Número de parcelas e datas externas serão preservados como dados originais.','Sem data da foto, a validade da vistoria não será presumida.'];
  for(const name of ['VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','VALOR DA VISTORIA','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO']){
   try{csvMoney(get(name),name);}catch(error){throw Error(`Linha ${line}: ${(error as Error).message}`);}
  }
  for(const name of ['INADIMPLÊNCIA DESDE',...CSV_ASSOCIATIONS.map(([h])=>h).filter(h=>h.startsWith('DATA E HORA'))])if(get(name)&&!csvDate(get(name)))warnings.push(`${name}: data inválida; mantida somente no original.`);
  if(!get('VALOR DO DISTRATO'))throw Error(`Linha ${line}: valor do distrato não informado.`);
  if(!/QUADRA\s+\S+\s+LOTE\s+\S+/i.test(get('IDENTIFICADOR')))warnings.push('Identificador sem quadra/lote reconhecíveis; conferir o original.');
  if(/\d{4}.*\d{4}/.test(get('ANO REF. IPTU')))warnings.push('IPTU agregado de vários anos: não será dividido nem proporcionalizado.');
  if(!findCompanyWork(get('CÓD. OBRA'),'workCode'))warnings.push('Obra fora do catálogo: empresa não preenchida automaticamente.');
  if(category==='Distrato Bilateral'&&(csvMoney(get('VALOR DA VISTORIA'),'Vistoria')||0)>0)warnings.push('Vistoria do bilateral preservada no original, sem desconto financeiro.');
  const conference=get('DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)'),approval=get('DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).');
  if(conference&&approval&&csvDate(conference)&&csvDate(approval)){
   const timestamp=(v:string)=>csvDate(v)+'T'+(v.match(/\d{1,2}:\d{2}/)?.[0].padStart(5,'0')||'00:00');
   if(timestamp(approval)<timestamp(conference))warnings.push('Liberação para aprovação anterior à conferência; datas originais preservadas.');
  }
  return {line,values,raw,warnings,key,category};
 });
 return {headers,rows,associations:headers.map(header=>({header:repairCsvText(header),destination:fields.get(csvHeaderKey(header))||'Coluna adicional preservada nos dados originais'}))};
}
export type CsvAmountMeaning='beforeCharges'|'finalRefund';
export function associatedCsvTask(row:AdministrativeCsvRow,headers:string[],stage:Stage,actor:Pick<User,'id'|'name'>,meaning:CsvAmountMeaning,now=new Date().toISOString()):ProcessTask {
 const get=(name:string)=>row.values[csvHeaderKey(name)]||'',money=(name:string)=>csvMoney(get(name),name);
 const work=findCompanyWork(get('CÓD. OBRA'),'workCode');
 const property=get('IDENTIFICADOR').match(/QUADRA\s+(\S+)\s+LOTE\s+(\S+)/i);
 const id='csv-adm-'+encodeURIComponent(csvHeaderKey(row.key));
 const admin:AdministrativeCancellationData={inspectionCost:row.category==='Distrato Unilateral'?(money('VALOR DA VISTORIA')||0):0,inspectionPhotoDate:'',inspectionStatus:'vencida',daysSincePhoto:0,hasConstruction:false,
  hadCartorioNotification:(money('VALOR NOTIF. CARTÓRIO')||0)>0,cartorioCostsAmount:money('TAXA CARTÓRIO')||0,
  iptuCostsAmount:money('CUSTAS DE IPTU')||0,iptuBaseValue:0,iptuAdminRate:0,iptuProportionalMonths:0,iptuPendingAmount:money('IPTU EM ABERTO (CLIENTE)')||0,
  iptuYearsDescription:get('ANO REF. IPTU'),forwardingStatusText:get('STATUS DO PROCESSO DE DISTRATO'),
  ...(csvDate(get('INADIMPLÊNCIA DESDE'))?{defaultingSinceDate:csvDate(get('INADIMPLÊNCIA DESDE'))}:{}),
  ...(['SIM','NAO'].includes(csvHeaderKey(get('VISTORIA COM FOTO')))?{hasInspectionPhoto:csvHeaderKey(get('VISTORIA COM FOTO'))==='SIM'}:{}),
  costRevenueItems:[['VALOR NOTIF. CARTÓRIO','notificacao-cartorio','Notificação via cartório'],['PUBLICAÇÃO EDITAL','publicacao-edital','Publicação de edital'],['CARTA COBRANÇA','carta-cobranca-adm','Carta de cobrança ADM']].flatMap(([name,costTypeId,description])=>{
   const amount=money(name);return amount===undefined?[]:[{id:`${id}-${costTypeId}`,costTypeId,description,period:'',amount,discountFromRefund:true}];
  }),administrativeNotes:'Importado de CSV. Conferir documentos e campos originais antes de concluir o processo.',
 };
 const base=money('VALOR DO DISTRATO')!;
 admin.refundBaseAmount=meaning==='beforeCharges'?base:Math.round((base+getAdministrativeRefund({category:row.category,adminCancellationData:admin}).chargesGross)*100)/100;
 admin.provisionedRefundAmount=getAdministrativeRefund({category:row.category,adminCancellationData:admin}).finalAmount;
 const customFields=Object.fromEntries(headers.map((header,i)=>[repairCsvText(header),repairCsvText(row.raw[i])]));
 const deadline=new Date(new Date(now).getTime()+SLA_MS).toISOString();
 return {id,processNumber:row.key,taskName:`${row.category} — ${get('NOME DO CLIENTE')} — Venda ${get('VENDA')}`,processType:get('TIPO DO DISTRATO'),category:row.category,
  clientId:get('CÓD. CLIENTE'),clientName:get('NOME DO CLIENTE'),clientDoc:get('CPF/CNPJ DO CLIENTE').replace(/\D/g,''),enterprise:get('CÓD. OBRA'),companySpe:work?.company||'',
  loteamento:get('LOTEAMENTO')||get('Coluna1'),quadra:property?.[1]||'',lote:property?.[2]||'',
  customFields:{...(work?companyWorkMetadata(work):{}),...customFields,Venda:get('VENDA'),Chave:row.key},
  csvImport:{source:'administrative-csv',key:row.key,importedAt:now,importedBy:actor.name,amountMeaning:meaning,headers:[...headers],row:[...row.raw]},
  adminCancellationData:admin,currentAssignee:actor.name,assignedAt:now,department:'Administrativo',priority:'normal',openedAt:now,expectedEndAt:deadline,
  description:'Importado do CSV administrativo; dados externos disponíveis em Dados do cliente.',currentStageId:stage.id,currentStageStartedAt:now,currentStageDeadlineAt:deadline,isOverdueEver:false,
  timers:[{id:`${id}-timer`,stageId:stage.id,stageName:stage.name,startedAt:now,deadlineAt:deadline,status:'em_andamento',elapsedMs:0}],
  history:[{id:`${id}-history`,timestamp:now,user:actor.name,previousStageName:'',newStageName:stage.name,reason:'Importação CSV administrativo revisada',newDeadline:deadline}],
  auditLogs:[{id:`${id}-audit`,taskId:id,processNumber:row.key,timestamp:now,user:actor.name,action:'Importação CSV',details:'Colunas associadas aos campos administrativos; dados originais preservados.'}],comments:[],pendings:[],documents:[],approvals:[]};
}
export function csvDuplicateKeys(incoming:ProcessTask[],existing:ProcessTask[]):string[]{
 const keys=new Set(existing.flatMap(task=>[task.processNumber,task.csvImport?.key,task.customFields?.Chave,task.customFields?.CHAVE].filter((v):v is string=>Boolean(v)).map(csvHeaderKey)));
 const ids=new Set(existing.map(t=>t.id));
 return incoming.filter(t=>ids.has(t.id)||keys.has(csvHeaderKey(t.processNumber))).map(t=>t.processNumber);
}
/** Totais agregados importados não viram zero ao abrir/salvar um formulário sem cálculo anual. */
export function preserveImportedIptu(task:Pick<ProcessTask,'csvImport'>,pending:number,calculated:number,date:string,items:{id:string}[]):number{
 return task.csvImport?.source==='administrative-csv'&&!date&&!items.length?pending:calculated;
}

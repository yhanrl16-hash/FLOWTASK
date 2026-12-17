import {standardTaskName} from './processIdentity';
import {importedFinancialBasis} from './importedFinancials';
import {repairTextEncoding} from './textEncoding';
import type {AdministrativeCancellationData,ProcessTask,Stage,User} from '../types';
import {findCompanyWork,companyWorkMetadata} from '../services/companyWorks';
import {getAdministrativeRefund} from './refundDeductions';
import {SLA_MS} from './sla';

export const repairCsvText=(value:string):string=>repairTextEncoding(value.replace(/^\uFEFF/,'')).trim();
export const csvHeaderKey=(value:string)=>repairCsvText(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace('PARAAPOVACAO','PARAAPROVACAO');
export function decodeCsvBytes(bytes:ArrayBuffer,encoding:'auto'|'utf-8'|'windows-1252'='auto'):string {
 if(encoding!=='auto')return new TextDecoder(encoding,{fatal:encoding==='utf-8'}).decode(bytes);
 try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return new TextDecoder('windows-1252').decode(bytes);}
}
/** Strict quoted CSV, including delimiters/newlines inside quoted fields. */
export function readAdministrativeCsv(text:string,separator:'auto'|','|';'|'\t'='auto'):string[][] {
 text=text.replace(/^\uFEFF/,'');
 if(separator==='auto'){
  const parsed:(readonly [','|';'|'\t',string[][]])[]=[];
  const failures:Error[]=[];
  for(const candidate of [',',';','\t'] as const){
   try{parsed.push([candidate,readAdministrativeCsv(text,candidate)]);}
   catch(error){failures.push(error instanceof Error?error:new Error(String(error)));}
  }
  if(!parsed.length)throw failures[0]||Error('Não foi possível interpretar o arquivo CSV.');
  const score=(rows:string[][]):number=>{
   // An administrative file can begin with arbitrary instruction/preamble lines.
   if(administrativeHeaderIndex(rows)>=0)return 1000000;
   if(!rows.length)return -1;
   const sample=rows.slice(0,30);
   const headerWidth=sample[0]?.length||0;
   const lengths=sample.map(row=>row.length).filter(length=>length>1);
   if(!lengths.length)return 0;
   const counts=new Map<number,number>();
   for(const length of lengths)counts.set(length,(counts.get(length)||0)+1);
   const stable=[...counts].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0];
   // Lines before the header may contain other separators: consistency across
   // multiple data rows matters more than punctuation in the opening banner.
   return stable[1]*1000+stable[0]*10+(headerWidth===stable[0]?100:0)-(sample.length-lengths.length)*25;
  };
  parsed.sort((a,b)=>score(b[1])-score(a[1]));
  return parsed[0][1];
 }
 const delimiter=separator;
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
 ['VALOR DO DISTRATO','Valor original; recálculo somente se escolhido'],['IPTU EM ABERTO (CLIENTE)','IPTU total informado, sem novo cálculo ou taxa'],
 ['ANO REF. IPTU','Descrição dos exercícios de IPTU'],['INADIMPLÊNCIA DESDE','Cliente inadimplente desde'],
 ['Nº DE PARCELAS','Dado original; conferir se dívida ou restituição'],['VALOR NOTIF. CARTÓRIO','Demais custas: notificação via cartório'],
 ['PUBLICAÇÃO EDITAL','Demais custas: publicação de edital'],['TAXA CARTÓRIO','Custas de cartório'],['CARTA COBRANÇA','Demais custas: carta de cobrança ADM'],
 ['CUSTAS DE IPTU','Custas de IPTU'],['DATA DA VISTORIA','Data da vistoria unilateral'],['STATUS DA VISTORIA','Status original de benfeitoria/construção'],
 ['VALOR DA VISTORIA','Custo de vistoria (somente unilateral)'],['VISTORIA COM FOTO','Possui vistoria com foto'],
 ['TIPO DO DISTRATO','Categoria do processo + descrição original'],['VALOR DAS CUSTAS','Total informado, sem somar novamente os detalhes'],
 ['VALOR A SER PROVISIONADO','Provisionado informado; situação em texto preservada'],['USR. CADASTRO','Usuário de cadastro original'],
 ['DATA E HORA QUE O ACORDO FOI FEITO','Data/hora externa do acordo'],
 ['DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)','Data/hora externa da conferência'],
 ['STATUS DO PROCESSO DE DISTRATO','Encaminhamento / status original'],
 ['DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).','Data/hora externa para aprovação'],
 ['DATA E HORA DA APROVAÇÃO','Data/hora externa da aprovação; não aprova no FLOWTASK'],
 ['INSUMO DISTRATO','Insumo distrato original'],['INSUMO IPTU','Insumo IPTU original'],
 ['DATA E HORA DA ASSISTENTE','Data/hora externa da assistente'],['N° ASSISTENTE','Número da assistente original'],
 ['STATUS DO PROCESSO','Status original; etapa escolhida na prévia'],['Coluna1','Coluna original preservada'],
] as const;
/** Cabeçalhos exclusivos dos novos Acordos Jurídicos, na ordem da planilha. */
export const JUDICIAL_CSV_ASSOCIATIONS=[
 [
  "Cód. obra",
  "Obra / empreendimento"
 ],
 [
  "Loteamento",
  "Loteamento"
 ],
 [
  "Venda",
  "Venda / contrato"
 ],
 [
  "Identificador",
  "Quadra e lote"
 ],
 [
  "Cód. cliente",
  "Código do cliente"
 ],
 [
  "Nome do Cliente",
  "Nome do cliente"
 ],
 [
  "CPF/CNPJ do cliente",
  "CPF/CNPJ"
 ],
 [
  "Valor pago nominal",
  "Valor nominal pago — original"
 ],
 [
  "Valor Restituído",
  "Valor restituído — original"
 ],
 [
  "Valor Honorários Advocatícios",
  "Honorários advocatícios — original"
 ],
 [
  "Valor desconto - IPTU",
  "Desconto IPTU — original"
 ],
 [
  "Referência IPTU",
  "Referência IPTU — original"
 ],
 [
  "Percentual a ser restituído",
  "Percentual de restituição — original"
 ],
 [
  "Valor da 1º Parcela",
  "Valor da primeira parcela — original"
 ],
 [
  "Nº de parcelas",
  "Quantidade de parcelas — original"
 ],
 [
  "Data de vencimento da 1º Parcela",
  "Vencimento da primeira parcela — original"
 ],
 [
  "Tipo de Acordo",
  "Tipo de acordo — original"
 ],
 [
  "Status da vistoria",
  "Status da vistoria — original"
 ],
 [
  "Motivo do Distrato",
  "Motivo do distrato — original"
 ],
 [
  "Usr. Cadastro",
  "Usuário de cadastro original"
 ],
 [
  "Data e hora em que foi feito o acordo",
  "Data/hora do acordo — original"
 ],
 [
  "Data e hora da liberação do distrato (Para conferencia).",
  "Data/hora de liberação para conferência — original"
 ],
 [
  "Status do processo de distrato",
  "Status do distrato — original"
 ],
 [
  "Data e hora da liberação do distrato (Para apovação).",
  "Data/hora de liberação para aprovação — original"
 ],
 [
  "Data e hora da aprovação",
  "Data/hora da aprovação — original; não aprova automaticamente"
 ],
 [
  "Insumo Distrato",
  "Insumo distrato — original"
 ],
 [
  "Insumo IPTU",
  "Insumo IPTU — original"
 ],
 [
  "Data e hora da Assistente",
  "Data/hora da assistente — original"
 ],
 [
  "N° Assistente",
  "Número da assistente — original"
 ],
 [
  "Status do processo",
  "Status do processo / etapa"
 ]
] as const;
export const JUDICIAL_TASK_PASTE_HEADERS=JUDICIAL_CSV_ASSOCIATIONS.map(([label])=>label).join('\t');
export function isJudicialAgreementCsv(headers:readonly string[]):boolean{
 const keys=new Set(headers.map(csvHeaderKey));
 return ['Cód. obra','Venda','Nome do Cliente','Tipo de Acordo','Valor pago nominal','Valor Restituído','Valor Honorários Advocatícios','Valor desconto - IPTU'].every(label=>keys.has(csvHeaderKey(label)));
}
const ADDITIONAL_ADMIN_CSV_ASSOCIATIONS=[
 ['CCI','Cadastro imobiliário (preservar zeros)'],
 ['DATA E HORA QUE O INICIOU O PROCESSO','Data/hora externa de início do processo, preservada sem alterar SLA'],
] as const;
export const csvAssociationsForHeaders=(headers:readonly string[]):readonly (readonly [string,string])[]=>isJudicialAgreementCsv(headers)?JUDICIAL_CSV_ASSOCIATIONS:[
 ...CSV_ASSOCIATIONS,...ADDITIONAL_ADMIN_CSV_ASSOCIATIONS.filter(([label])=>headers.some(header=>csvHeaderKey(header)===csvHeaderKey(label)))
];
const headerAliases:Readonly<Record<string,readonly string[]>>={CODOBRA:['OBRA'],TAXACARTORIO:['TAXADECARTORIO']};
const headerIndexFor=(headers:string[],label:string)=>{
 const key=csvHeaderKey(label),exact=headers.findIndex(h=>csvHeaderKey(h)===key);
 return exact>=0?exact:headers.findIndex(h=>(headerAliases[key]||[]).includes(csvHeaderKey(h)));
};
/** Chave normalizada do campo do FLOWTASK => índice da coluna do CSV. */
export type CsvColumnMapping=Record<string,number>;
export type CsvImportCategory='Distrato Unilateral'|'Distrato Bilateral';
export const CSV_CATEGORY_ERROR='Tipo do distrato não informado ou não reconhecido.';
export function defaultCsvColumnMapping(headers:string[]):CsvColumnMapping{
 const mapping:CsvColumnMapping={};
 for(const [label] of csvAssociationsForHeaders(headers)){
  const index=headerIndexFor(headers,label);
  if(index>=0)mapping[csvHeaderKey(label)]=index;
 }
 return mapping;
}
export function csvHeaderCandidates(rows:string[][]):number[]{
 return rows.slice(0,Math.min(25,Math.max(0,rows.length-1))).flatMap((cells,index)=>
  cells.length>=2&&cells.filter(cell=>Boolean(csvHeaderKey(cell))).length>=2?[index+1]:[]);
}
export function suggestCsvHeaderLine(rows:string[][]):number{
 const fixed=administrativeHeaderIndex(rows);
 if(fixed>=0)return fixed+1;
 const options=csvHeaderCandidates(rows);
 if(!options.length)throw Error('Não foi possível identificar uma linha de títulos com duas ou mais colunas.');
 const ranking=options.map(line=>{
  const names=rows[line-1].map(csvHeaderKey).filter(Boolean);
  const exact=csvAssociationsForHeaders(rows[line-1]).filter(([label])=>headerIndexFor(rows[line-1],label)>=0).length;
  return {line,score:exact*1000+Math.min(names.length,60)*2+new Set(names).size};
 });
 ranking.sort((a,b)=>b.score-a.score||a.line-b.line);
 return ranking[0].line;
}
export function csvImportRowErrors(row:AdministrativeCsvRow,categoryOverride:CsvImportCategory|null=null):string[]{
 return categoryOverride?row.errors.filter(error=>error!==CSV_CATEGORY_ERROR):row.errors;
}
const required=['CÓD. OBRA','CHAVE','VENDA','NOME DO CLIENTE','TIPO DO DISTRATO'];
export function isAdministrativeCsv(headers:string[]):boolean{return required.every(h=>headerIndexFor(headers,h)>=0);}
export function csvMoney(raw:string,label:string):number|undefined {
 const text=repairCsvText(raw).replace(/R\$/gi,'').replace(/[\s\u00a0]/g,'');
 if(!text||/^[-–—]+$/.test(text))return undefined;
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
export type AdministrativeCsvRow={line:number;values:Record<string,string>;raw:string[];warnings:string[];errors:string[];key:string;category:ProcessTask['category']|null;};
export type AdministrativeCsvPreview={headers:string[];associations:{header:string;destination:string}[];rows:AdministrativeCsvRow[];headerLine:number;preamble:string[][];skippedLines:number[];columnMapping?:Record<string,string>};
export function administrativeHeaderIndex(rows:string[][]):number{return rows.findIndex(row=>isAdministrativeCsv(row)||isJudicialAgreementCsv(row));}
export const csvNumericValue=(raw:string,label='Valor'):number|undefined=>{try{return csvMoney(raw,label);}catch{return undefined;}};
const moneyFields=['VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','VALOR DA VISTORIA','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO'];
export function inspectAdministrativeCsv(text:string,separator:'auto'|','|';'='auto',options:{headerLine?:number;mapping?:CsvColumnMapping}={}):AdministrativeCsvPreview {
 const all=readAdministrativeCsv(text,separator),headerIndex=options.headerLine===undefined?administrativeHeaderIndex(all):options.headerLine-1;
 if(headerIndex<0||headerIndex>=all.length)throw Error('Linha de cabeçalhos inválida.');
 const headers=all[headerIndex],data=all.slice(headerIndex+1),keys=headers.map(csvHeaderKey);
 const judicial=isJudicialAgreementCsv(headers),activeAssociations=csvAssociationsForHeaders(headers);
 const fields=new Map(activeAssociations.map(([label,destination])=>[csvHeaderKey(label),destination]));
 if(!options.mapping&&keys.some((key,i)=>!key||keys.indexOf(key)!==i))throw Error('Há cabeçalhos vazios ou duplicados no CSV.');
 if(!data.length||data.length>10000)throw Error('Importe de 1 a 10.000 linhas por arquivo.');
 const rows:AdministrativeCsvRow[]=[],skippedLines:number[]=[];
 for(let index=0;index<data.length;index++){
  const raw=data[index],line=headerIndex+index+2;
  const values:Record<string,string>=Object.fromEntries(keys.map((key,i)=>[key,repairCsvText(raw[i]||'')]));
  if(!options.mapping){
   for(const [label] of activeAssociations){const index=headerIndexFor(headers,label);if(index>=0)values[csvHeaderKey(label)]=repairCsvText(raw[index]||'');}
  }
  if(options.mapping){
   for(const [label] of activeAssociations){
    const index=options.mapping[csvHeaderKey(label)];
    values[csvHeaderKey(label)]=Number.isInteger(index)&&index>=0&&index<headers.length?repairCsvText(raw[index]||''):'';
   }
  }
  const get=(name:string)=>values[csvHeaderKey(name)]||'';
  const present=(name:string)=>Boolean(get(name)&&!/^[-–—]+$/.test(get(name)));
  // Template footers contain placeholders and zero formulas, but no client/sale identity.
  if(!['CÓD. OBRA','CHAVE','VENDA','CÓD. CLIENTE','NOME DO CLIENTE'].some(present)){skippedLines.push(line);continue;}
  const warnings=['Campos vazios, traços e informações não reconhecidas permanecem no original, sem completar valores.'],errors:string[]=[];
  if(raw.length!==headers.length)errors.push(`${raw.length} valores para ${headers.length} colunas; conferir os separadores desta linha.`);
  let key=get('CHAVE');
  if(!key&&present('CÓD. OBRA')&&present('VENDA')){key=get('CÓD. OBRA')+get('VENDA');warnings.push('Chave sugerida pela combinação obra + venda; conferir antes de importar.');}
  if(!csvHeaderKey(key)||key.length>200)errors.push('Falta uma chave ou combinação de obra e venda válida.');
  if(!present('NOME DO CLIENTE'))errors.push('Cliente não identificado: linha parcial mantida para revisão.');
  const type=csvHeaderKey(get('TIPO DO DISTRATO'));
  const category:ProcessTask['category']|null=judicial?'Acordo Jurídico':type.includes('UNILATERAL')?'Distrato Unilateral':type.includes('BILATERAL')?'Distrato Bilateral':null;
  if(!category)errors.push(CSV_CATEGORY_ERROR);
  for(const name of judicial?['Valor pago nominal','Valor Restituído','Valor Honorários Advocatícios','Valor desconto - IPTU','Valor da 1º Parcela']:moneyFields){
   if(!present(name))continue;
   try{csvMoney(get(name),name);}catch{warnings.push(`${name}: “${get(name)}” preservado como texto, sem converter em valor.`);}
  }
  for(const name of ['INADIMPLÊNCIA DESDE',...activeAssociations.map(([h])=>h).filter(h=>/^DATA E HORA/i.test(h))])if(present(name)&&!csvDate(get(name)))warnings.push(`${name}: data inválida/incompleta; mantida somente no original.`);
  if(!parseCsvProperty(get('IDENTIFICADOR')))warnings.push('Identificador sem quadra/lote reconhecíveis; conferir o original.');
  if(/\d{4}.*\d{4}/.test(get('ANO REF. IPTU')))warnings.push('IPTU agregado de vários anos: não será dividido nem proporcionalizado.');
  if(!csvCompanyWork(get('CÓD. OBRA')))warnings.push('Empresa não identificada pelo catálogo; dado não preenchido.');
  if(category==='Distrato Bilateral'&&(csvNumericValue(get('VALOR DA VISTORIA'))||0)>0)warnings.push('Vistoria do bilateral preservada no original, sem desconto financeiro.');
  const conference=get('DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)'),approval=get('DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).');
  if(conference&&approval&&csvDate(conference)&&csvDate(approval)){
   const timestamp=(v:string)=>csvDate(v)+'T'+(v.match(/\d{1,2}:\d{2}/)?.[0].padStart(5,'0')||'00:00');
   if(timestamp(approval)<timestamp(conference))warnings.push('Liberação para aprovação anterior à conferência; datas originais preservadas.');
  }
  rows.push({line,values,raw,warnings,errors,key,category});
 }
 const counts=new Map<string,number>();for(const row of rows)counts.set(csvHeaderKey(row.key),(counts.get(csvHeaderKey(row.key))||0)+1);
 for(const row of rows)if((counts.get(csvHeaderKey(row.key))||0)>1)row.warnings.push('Chave repetida neste arquivo: escolha uma ocorrência na prévia.');
 const columnMapping=options.mapping?Object.fromEntries(Object.entries(options.mapping)
  .filter(([,index])=>Number.isInteger(index)&&index>=0&&index<headers.length)
  .map(([name,index])=>[name,repairCsvText(headers[index])||'Coluna '+(index+1)])):undefined;
 const associations=headers.map((header,index)=>{
  const mapped=options.mapping?Object.entries(options.mapping).filter(([,value])=>value===index).map(([key])=>fields.get(key)||key):[];
  return {header:repairCsvText(header)||'Coluna '+(index+1),destination:mapped.length?mapped.join(' | '):!options.mapping?fields.get(csvHeaderKey(header))||'Coluna adicional preservada nos dados originais':'Coluna original preservada sem associação'};
 });
 return {headers,rows,headerLine:headerIndex+1,preamble:all.slice(0,headerIndex),skippedLines,associations,...(columnMapping?{columnMapping}:{})};
}
export function parseCsvProperty(value:string){return value.match(/(?:QUADRA|QD\.?)\s*([A-Z0-9]+)\s*(?:[-–/]\s*)?(?:LOTE|LT\.?)\s*([A-Z0-9]+)/i);}
const csvCompanyWork=(code:string)=>findCompanyWork(code,'workCode')||(csvHeaderKey(code)==='G6'?findCompanyWork('SPE G6','workCode'):undefined);
export type CsvAmountMeaning='beforeCharges'|'finalRefund'|'sourceValues';
export function associatedCsvTask(row:AdministrativeCsvRow,headers:string[],stage:Stage,actor:Pick<User,'id'|'name'>,meaning:CsvAmountMeaning,now=new Date().toISOString(),categoryOverride:CsvImportCategory|null=null):ProcessTask {
 const judicial=isJudicialAgreementCsv(headers);
 if(judicial&&categoryOverride)throw Error('O modelo jurídico é exclusivo de Acordo Jurídico.');
 const category=judicial?'Acordo Jurídico':categoryOverride||row.category;
 if(judicial&&meaning!=='sourceValues')throw Error('Preserve os valores originais do acordo jurídico, sem recalcular.');
 if(csvImportRowErrors(row,categoryOverride).length||!category)throw Error('Linha pendente de revisão: '+row.line);
 const get=(name:string)=>row.values[csvHeaderKey(name)]||'',money=(name:string)=>csvNumericValue(get(name),name);
 const work=csvCompanyWork(get('CÓD. OBRA'));
 const property=parseCsvProperty(get('IDENTIFICADOR'));
 const id='csv-adm-'+encodeURIComponent(csvHeaderKey(row.key));
 const admin:AdministrativeCancellationData={inspectionCost:category==='Distrato Unilateral'?(money('VALOR DA VISTORIA')||0):0,inspectionPhotoDate:category==='Distrato Unilateral'?(csvDate(get('DATA DA VISTORIA'))||(/^\d{4}-\d{2}-\d{2}$/.test(get('DATA DA VISTORIA'))?get('DATA DA VISTORIA'):'')):'',inspectionStatus:'vencida',daysSincePhoto:0,hasConstruction:csvHeaderKey(get('STATUS DA VISTORIA')).includes('COMCONSTRUCAO')&&!csvHeaderKey(get('STATUS DA VISTORIA')).includes('SEMCONSTRUCAO'),
  hadCartorioNotification:(money('VALOR NOTIF. CARTÓRIO')||0)>0,cartorioCostsAmount:money('TAXA CARTÓRIO')||0,
  iptuCostsAmount:money('CUSTAS DE IPTU')||0,iptuBaseValue:0,iptuAdminRate:0,iptuProportionalMonths:0,iptuPendingAmount:money('IPTU EM ABERTO (CLIENTE)')||0,
  iptuYearsDescription:get('ANO REF. IPTU'),forwardingStatusText:get('STATUS DO PROCESSO DE DISTRATO'),
  ...(csvDate(get('INADIMPLÊNCIA DESDE'))?{defaultingSinceDate:csvDate(get('INADIMPLÊNCIA DESDE'))}:{}),
  ...(category==='Distrato Unilateral'&&['SIM','NAO'].includes(csvHeaderKey(get('VISTORIA COM FOTO')))?{hasInspectionPhoto:csvHeaderKey(get('VISTORIA COM FOTO'))==='SIM'}:{}),
  costRevenueItems:[['VALOR NOTIF. CARTÓRIO','notificacao-cartorio','Notificação via cartório'],['PUBLICAÇÃO EDITAL','publicacao-edital','Publicação de edital'],['CARTA COBRANÇA','carta-cobranca-adm','Carta de cobrança ADM']].flatMap(([name,costTypeId,description])=>{
   const amount=money(name);return amount===undefined?[]:[{id:`${id}-${costTypeId}`,costTypeId,description,period:'',amount,discountFromRefund:true}];
  }),administrativeNotes:'Importado de CSV. Conferir documentos e campos originais antes de concluir o processo.',
 };
 const base=money('VALOR DO DISTRATO');
 if(meaning==='sourceValues'){
  if(base!==undefined)admin.refundBaseAmount=base;
  const provisioned=money('VALOR A SER PROVISIONADO'),costs=money('VALOR DAS CUSTAS');
  admin.importedFinancials={basis:importedFinancialBasis(admin),...(base===undefined?{}:{distrato:base}),...(costs===undefined?{}:{costs}),...(provisioned===undefined?{...(get('VALOR A SER PROVISIONADO')?{provisionedStatus:get('VALOR A SER PROVISIONADO')}: {})}:{provisioned})};
  if(provisioned!==undefined)admin.provisionedRefundAmount=provisioned;
 }else{
  if(base===undefined)throw Error('Valor do distrato não numérico na linha '+row.line+'. Use preservar valores do arquivo.');
  admin.refundBaseAmount=meaning==='beforeCharges'?base:Math.round((base+getAdministrativeRefund({category,adminCancellationData:admin}).chargesGross)*100)/100;
  admin.provisionedRefundAmount=getAdministrativeRefund({category,adminCancellationData:admin}).finalAmount;
 }
 const missingFields=headers.filter((header,index)=>{const value=repairCsvText(row.raw[index]||'');return !value||/^[-–—]+$/.test(value)||moneyFields.some(f=>csvHeaderKey(f)===csvHeaderKey(header))&&csvNumericValue(value)===undefined;});
 const customFields=Object.fromEntries(headers.map((header,i)=>[repairCsvText(header),repairCsvText(row.raw[i]||'')]).filter(([,value])=>value&&!/^(?:R\$\s*)?[-–—]+$/.test(value)));
 const deadline=new Date(new Date(now).getTime()+SLA_MS).toISOString();
 const loteamento=get('LOTEAMENTO')||get('Coluna1');
 return {id,processNumber:row.key,taskName:standardTaskName({clientId:get('CÓD. CLIENTE'),clientName:get('NOME DO CLIENTE'),quadra:property?.[1]||'',lote:property?.[2]||'',loteamento:loteamento||work?.loteamento,customFields:{Venda:get('VENDA')}}),processType:judicial?'Acordo Jurídico':categoryOverride||get('TIPO DO DISTRATO'),category,
  clientId:get('CÓD. CLIENTE'),clientName:get('NOME DO CLIENTE'),clientDoc:get('CPF/CNPJ DO CLIENTE').replace(/\D/g,''),enterprise:get('CÓD. OBRA'),companySpe:work?.company||'',
  loteamento,quadra:property?.[1]||'',lote:property?.[2]||'',
  customFields:{...(work?companyWorkMetadata(work):{}),...customFields,...(get('VENDA')?{Venda:get('VENDA')}:{}),...(get('CCI')?{CCI:get('CCI')}:{}),Chave:row.key},
  csvImport:{source:'administrative-csv',key:row.key,importedAt:now,importedBy:actor.name,amountMeaning:meaning,headers:[...headers],row:[...row.raw],line:row.line,missingFields,issues:[...row.warnings,...(categoryOverride&&row.category!==categoryOverride?[`Categoria original: ${row.category||'não identificada'}; destino: ${categoryOverride}.`]:[])],...(categoryOverride?{categoryOverride}:{})},
  ...(!judicial?{adminCancellationData:admin}:{}),currentAssignee:actor.name,assignedAt:now,department:'Administrativo',priority:'normal',openedAt:now,expectedEndAt:deadline,
  description:judicial?'Importado do modelo de Acordo Jurídico; dados originais disponíveis no resumo do cliente.':'Importado do CSV administrativo; dados externos disponíveis em Dados do cliente.',currentStageId:stage.id,currentStageStartedAt:now,currentStageDeadlineAt:deadline,isOverdueEver:false,
  timers:[{id:`${id}-timer`,stageId:stage.id,stageName:stage.name,startedAt:now,deadlineAt:deadline,status:'em_andamento',elapsedMs:0}],
  history:[{id:`${id}-history`,timestamp:now,user:actor.name,previousStageName:'',newStageName:stage.name,reason:judicial?'Cadastro de Acordo Jurídico por planilha revisada':'Importação CSV administrativo revisada',newDeadline:deadline}],
  auditLogs:[{id:`${id}-audit`,taskId:id,processNumber:row.key,timestamp:now,user:actor.name,action:'Importação CSV',details:(judicial?'Colunas do Acordo Jurídico; dados originais preservados, sem recálculo.':'Colunas associadas aos campos administrativos; dados originais preservados.')+(categoryOverride?` Categoria selecionada: ${categoryOverride}.`:'')}],comments:[],pendings:[],documents:[],approvals:[]};
}
/** A identidade empresarial é Obra + Venda; só comparar quando ambas existem.
 * Um nome de cliente ou quadra/lote não é chave confiável de venda. */
export function csvWorkSaleIdentity(task:Pick<ProcessTask,'enterprise'|'customFields'>):string{
 const fields=task.customFields||{};
 const sale=Object.entries(fields).find(([key,value])=>
  ['VENDA','NUMERODAVENDA','NDAVENDA'].includes(csvHeaderKey(key))
  &&typeof value==='string'&&value.trim())?.[1]||'';
 const work=task.enterprise||'';
 return work.trim()&&sale.trim()?csvHeaderKey(work)+'::'+csvHeaderKey(sale):'';
}
const csvTaskKeys=(task:ProcessTask)=>[task.processNumber,task.csvImport?.key,task.customFields?.Chave,task.customFields?.CHAVE]
 .filter((value):value is string=>typeof value==='string'&&Boolean(value.trim())).map(csvHeaderKey);

/** Repete identidade de Obra + Venda dentro do arquivo, mesmo se a CHAVE for diferente. */
export function csvRepeatedWorkSaleKeys(incoming:readonly ProcessTask[]):string[]{
 const counts=new Map<string,number>();
 for(const task of incoming){
  const key=csvWorkSaleIdentity(task);
  if(key)counts.set(key,(counts.get(key)||0)+1);
 }
 return [...new Set(incoming.filter(task=>{
  const key=csvWorkSaleIdentity(task);
  return key&&(counts.get(key)||0)>1;
 }).map(task=>task.processNumber))];
}
export function csvDuplicateKeys(incoming:ProcessTask[],existing:ProcessTask[]):string[]{
 const keys=new Set(existing.flatMap(csvTaskKeys));
 const ids=new Set(existing.map(task=>task.id));
 const workSales=new Set(existing.map(csvWorkSaleIdentity).filter(Boolean));
 return [...new Set(incoming.filter(task=>ids.has(task.id)
  ||csvTaskKeys(task).some(key=>keys.has(key))
  ||Boolean(csvWorkSaleIdentity(task)&&workSales.has(csvWorkSaleIdentity(task))))
  .map(task=>task.processNumber))];
}
/** Totais agregados importados não viram zero ao abrir/salvar um formulário sem cálculo anual. */
export function preserveImportedIptu(task:Pick<ProcessTask,'csvImport'>,pending:number,calculated:number,date:string,items:{id:string}[]):number{
 return task.csvImport?.source==='administrative-csv'&&!date&&!items.length?pending:calculated;
}

/** Firestore permits arrays inside maps, but rejects arrays directly inside arrays. */
export function withAdministrativeCsvProvenance(task:ProcessTask,preview:AdministrativeCsvPreview,row:AdministrativeCsvRow):ProcessTask{
 if(!task.csvImport)return task;
 return {...task,csvImport:{...task.csvImport,
  ...(preview.columnMapping?{columnMapping:{...preview.columnMapping}}:{}),
  preamble:preview.preamble.map(cells=>({row:[...cells]})),
  otherOccurrences:preview.rows.filter(other=>other.line!==row.line&&csvHeaderKey(other.key)===csvHeaderKey(row.key)).map(other=>({line:other.line,row:[...other.raw]})),
 }};
}

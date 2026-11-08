import type {Stage,ProcessTask} from '../types';

/** Configuração de entrada, independente do mapeamento de exportação CSV/Zoho. */
export const SHEET_PROCESS_MAPPING_VERSION=1;
export const SHEET_PROCESS_FIELDS=['clientId','clientName','enterprise','loteamento','quadra','lote','stage'] as const;
export type SheetProcessField=typeof SHEET_PROCESS_FIELDS[number];
export type SheetProcessMapping={
 version:1;
 headers:Record<SheetProcessField,string>;
 /** Status literal da planilha -> ID da etapa já cadastrada no FLOWTASK. */
 stageRules:Record<string,string>;
};
export const DEFAULT_SHEET_PROCESS_MAPPING:SheetProcessMapping={
 version:1,
 headers:{
  clientId:'Cód. cliente',clientName:'Nome do cliente',enterprise:'Cód. obra',
  loteamento:'Loteamento',quadra:'Identificador',lote:'Identificador',
  stage:'Status do processo',
 },
 stageRules:{},
};
export const SHEET_PROCESS_LABELS:Record<SheetProcessField,string>={
 clientId:'ID do Cliente',clientName:'Nome do Cliente',enterprise:'Obra',
 loteamento:'Loteamento',quadra:'Quadra',lote:'Lote',stage:'Etapa do processo',
};
const clean=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ');
const identifier=(value:unknown)=>clean(value).toUpperCase().replace(/[^A-Z0-9]/g,'');
const headKey=(value:unknown)=>identifier(value);
export function validateSheetProcessMapping(value:unknown):value is SheetProcessMapping{
 if(!value||typeof value!=='object')return false;
 const data=value as Partial<SheetProcessMapping>;
 if(data.version!==1||!data.headers||typeof data.headers!=='object'||!data.stageRules||typeof data.stageRules!=='object'||Array.isArray(data.stageRules))return false;
 const headers=data.headers as Record<string,unknown>;
 if(Object.keys(headers).length!==SHEET_PROCESS_FIELDS.length||!SHEET_PROCESS_FIELDS.every(key=>typeof headers[key]==='string'&&String(headers[key]).trim().length>0&&String(headers[key]).length<=100))return false;
 const rules=data.stageRules as Record<string,unknown>;
 return Object.keys(rules).length<=100&&Object.entries(rules).every(([key,id])=>key.trim().length>0&&key.length<=100&&typeof id==='string'&&id.length>0&&id.length<=120);
}
export function sheetColumn(row:Record<string,unknown>,header:string):string{
 const wanted=headKey(header);
 if(!wanted)return '';
 const exact=Object.entries(row).filter(([name])=>headKey(name)===wanted);
 return exact.length===1?String(exact[0][1]??'').trim():'';
}
export type IdentifierAddress={
 quadra:string;lote:string;
 issues:string[];
};
/**
 * Nunca interpreta número solto no identificador como quadra ou lote.
 * Ex.: "QUADRA 06 E LOTE 03" ou "QD. 06 - LT. 03".
 * Ocorrências contraditórias ou duplicadas com valores distintos são sinalizadas.
 */
export function parseQuadraLote(value:unknown):IdentifierAddress{
 const raw=clean(value).toUpperCase();
 const matches=(pattern:RegExp)=>{
  const hits=[...raw.matchAll(pattern)].map(x=>x[1].toUpperCase());
  const distinct=[...new Set(hits.map(x=>x.replace(/^0+(?=\d)/,'')))];
  return {value:distinct.length===1?hits[0]||'':'',ambiguous:distinct.length>1};
 };
 const quadra=matches(/\b(?:QUADRA|QD\.?|QDA\.?)\s*(?:N[º°.]?\s*|#\s*|:\s*)?([A-Z0-9]{1,12})\b/g);
 const lote=matches(/\b(?:LOTE|LT\.?)\s*(?:N[º°.]?\s*|#\s*|:\s*)?([A-Z0-9]{1,12})\b/g);
 const issues:string[]=[];
 if(quadra.ambiguous)issues.push('Identificador contém mais de uma Quadra diferente.');
 if(lote.ambiguous)issues.push('Identificador contém mais de um Lote diferente.');
 if(raw&&!quadra.value&&!quadra.ambiguous)issues.push('Quadra não identificada no campo Identificador.');
 if(raw&&!lote.value&&!lote.ambiguous)issues.push('Lote não identificado no campo Identificador.');
 return {quadra:quadra.value,lote:lote.value,issues};
}
export type SheetMappingIssue={field:SheetProcessField|'Identificador';kind:'missing'|'conflict'|'unmapped';message:string;sheetValue?:string;processValue?:string};
export type SheetProcessProjection={
 fields:Record<Exclude<SheetProcessField,'stage'>,string>;
 status:string;
 suggestedStageId:string;
 issues:SheetMappingIssue[];
};
/** Extrai exclusivamente os campos permitidos; nunca transfere CPF/telefone/valores financeiros. */
export function projectSheetProcess(row:Record<string,unknown>,stages:readonly Pick<Stage,'id'|'name'>[],mapping:SheetProcessMapping=DEFAULT_SHEET_PROCESS_MAPPING):SheetProcessProjection{
 if(!validateSheetProcessMapping(mapping))throw Error('Configuração de mapeamento inválida.');
 const issues:SheetMappingIssue[]=[];
 const fields={} as SheetProcessProjection['fields'];
 for(const field of SHEET_PROCESS_FIELDS.filter(x=>x!=='stage') as Exclude<SheetProcessField,'stage'>[]){
  const header=mapping.headers[field];
  const source=sheetColumn(row,header);
  if(field==='quadra'||field==='lote'){
   // Identificador é a fonte canônica configurável. Pode ter Quadra e Lote no mesmo texto.
   const result=parseQuadraLote(source);
   const value=field==='quadra'?result.quadra:result.lote;
   fields[field]=headKey(header)==='IDENTIFICADOR'?value:source;
   if(headKey(header)==='IDENTIFICADOR'&&source){
    const problem=result.issues.find(issue=>issue.toLowerCase().startsWith(field));
    if(problem)issues.push({field,kind:'missing',message:problem,sheetValue:source});
    const separate=sheetColumn(row,field==='quadra'?'Quadra':'Lote');
    if(separate&&value&&!sameSheetValue(field,separate,value))
     issues.push({field,kind:'conflict',message:'Planilha possui '+field+' diferente no Identificador e na coluna própria.',sheetValue:value,processValue:separate});
   }
  }else fields[field]=source;
 }
 const status=sheetColumn(row,mapping.headers.stage);
 let suggestedStageId='';
 if(status){
  const match=Object.entries(mapping.stageRules).filter(([key])=>headKey(key)===headKey(status));
  const explicit=match.length===1?stages.find(stage=>stage.id===match[0][1]):undefined;
  const direct=stages.filter(stage=>headKey(stage.name)===headKey(status));
  if(explicit)suggestedStageId=explicit.id;
  else if(match.length)issues.push({field:'stage',kind:'unmapped',message:'Status mapeado para etapa removida ou duplicada: '+status,sheetValue:status});
  else if(direct.length===1)suggestedStageId=direct[0].id;
  else issues.push({field:'stage',kind:'unmapped',message:direct.length>1?'Nome de etapa repetido: '+status:'Status não associado a nenhuma etapa do FLOWTASK: '+status,sheetValue:status});
 }else issues.push({field:'stage',kind:'missing',message:'Coluna de status ausente ou vazia: '+mapping.headers.stage});
 return {fields,status,suggestedStageId,issues};
}
export function sameSheetValue(field:SheetProcessField,a:unknown,b:unknown):boolean{
 const normalize=(x:unknown)=>clean(x).toUpperCase();
 if(field==='quadra'||field==='lote'){
  const k=(x:unknown)=>normalize(x).replace(/^0+(?=\d)/,'');
  return k(a)===k(b);
 }
 return normalize(a)===normalize(b);
}
export function compareSheetProcess(
 row:Record<string,unknown>,
 task:Pick<ProcessTask,'clientId'|'clientName'|'enterprise'|'loteamento'|'quadra'|'lote'|'currentStageId'>,
 stages:readonly Pick<Stage,'id'|'name'>[],
 mapping:SheetProcessMapping=DEFAULT_SHEET_PROCESS_MAPPING
):{projection:SheetProcessProjection;differences:SheetMappingIssue[]}{
 const projection=projectSheetProcess(row,stages,mapping);
 const differences=[...projection.issues];
 for(const field of SHEET_PROCESS_FIELDS.filter(x=>x!=='stage') as Exclude<SheetProcessField,'stage'>[]){
  const sheetValue=projection.fields[field],processValue=task[field];
  if(sheetValue&&processValue&&!sameSheetValue(field,sheetValue,processValue))
   differences.push({field,kind:'conflict',sheetValue,processValue,message:SHEET_PROCESS_LABELS[field]+': planilha "'+sheetValue+'" ≠ FLOWTASK "'+processValue+'".'});
 }
 if(projection.suggestedStageId&&task.currentStageId&&projection.suggestedStageId!==task.currentStageId){
  const name=stages.find(x=>x.id===projection.suggestedStageId)?.name||projection.status;
  const old=stages.find(x=>x.id===task.currentStageId)?.name||task.currentStageId;
  differences.push({field:'stage',kind:'conflict',sheetValue:name,processValue:old,message:'Etapa divergente: planilha "'+name+'" ≠ FLOWTASK "'+old+'".'});
 }
 return {projection,differences};
}

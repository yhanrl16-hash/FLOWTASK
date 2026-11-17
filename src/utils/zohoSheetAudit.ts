import type {ProcessTask,Stage} from '../types';
import {canonicalKeyPart,rowZohoProcessKey,sheetValue,stageNameForTask,taskZohoProcessKey} from '../services/zohoSyncKey';
import {parseQuadraLote} from '../services/sheetProcessMapping';

export type ZohoAuditDifference={
 category:string;key:string;kind:'new-process'|'missing-row'|'different-field'|'duplicate-row'|'duplicate-process'|'missing-key';
 field?:string;systemValue?:string;sheetValue?:string;taskId?:string;processNumber?:string;rowNumber?:string;
};
export type ZohoAuditSection={
 category:string;worksheet:string;checkedRows:number;truncated:boolean;
 state:'checked'|'error';message?:string;differences:ZohoAuditDifference[];
};
export type ZohoAuditSnapshot={
 checkedAt:string;connection:'connected'|'disconnected'|'error'|'not-configured';
 sections:ZohoAuditSection[];message?:string;fingerprint:string;
};

/** A consulta é somente leitura. Campos ausentes no processo não são preenchidos nem alterados. */
const normalize=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
const normalizedId=(value:unknown)=>canonicalKeyPart(value).replace(/^0+(?=[0-9])/, '');
const significant=(value:unknown)=>normalize(value).replace(/[.\s-]/g,'');
const rowNumber=(row:Record<string,unknown>)=>String(row.row_index??row.row_num??'');
const compare=(left:string,right:string,field:string)=>field==='ID do cliente'||field==='Quadra'||field==='Lote'
 ?normalizedId(left)===normalizedId(right):significant(left)===significant(right);
const hasData=(row:Record<string,unknown>)=>Object.entries(row).some(([k,v])=>!['row_index','row_num','record_id','__rowid'].includes(k.toLowerCase())&&String(v??'').trim()!=='');
export function compareZohoSheetRows(
 category:string,tasks:readonly ProcessTask[],stages:readonly Pick<Stage,'id'|'name'>[],
 records:readonly Record<string,unknown>[],truncated=false
):ZohoAuditDifference[]{
 const result:ZohoAuditDifference[]=[];
 const taskRows=tasks.filter(t=>t.category===category);
 const systemByKey=new Map<string,ProcessTask[]>();
 for(const task of taskRows){
  let key='';try{key=taskZohoProcessKey(task);}catch{/* Ausência de chave é uma divergência, não uma correspondência por nome. */}
  if(!key){
   result.push({category,key:'',kind:'missing-key',taskId:task.id,processNumber:task.processNumber,field:'Obra + Venda'});
   continue;
  }
  systemByKey.set(key,[...(systemByKey.get(key)||[]),task]);
 }
 const sheetByKey=new Map<string,Record<string,unknown>[]>();
 for(const row of records){
  if(!hasData(row))continue;
  const key=rowZohoProcessKey(row);
  if(!key){
   result.push({category,key:'',kind:'missing-key',field:'Chave',rowNumber:rowNumber(row)});
   continue;
  }
  sheetByKey.set(key,[...(sheetByKey.get(key)||[]),row]);
 }
 for(const [key,items] of systemByKey){
  if(items.length>1){
   result.push({category,key,kind:'duplicate-process',processNumber:items.map(t=>t.processNumber).join(', ')});
   continue;
  }
  const rows=sheetByKey.get(key)||[];
  if(!rows.length){
   if(!truncated)result.push({category,key,kind:'missing-row',taskId:items[0].id,processNumber:items[0].processNumber});
   continue;
  }
  if(rows.length!==1)continue;
  const task=items[0],row=rows[0];
  const property=parseQuadraLote(String(sheetValue(row,['IDENTIFICADOR','QUADRA E LOTE'])||''));
  const stage=stages.find(s=>s.id===task.currentStageId);
  const fields:[string,string,string][]=[
   ['ID do cliente',task.clientId,sheetValue(row,['CÓD. CLIENTE','CÓDIGO DO CLIENTE','ID CLIENTE'])],
   ['Nome do cliente',task.clientName,sheetValue(row,['NOME DO CLIENTE'])],
   ['Loteamento',task.loteamento,sheetValue(row,['LOTEAMENTO'])],
   ['Quadra',task.quadra,sheetValue(row,['QUADRA'])||property.quadra],
   ['Lote',task.lote,sheetValue(row,['LOTE'])||property.lote],
   ['Etapa',stage?.name||'',sheetValue(row,['STATUS DO PROCESSO','STATUS DO PROCESSO DE DISTRATO'])],
  ];
  for(const [field,systemValue,sheetValueText] of fields){
   // Uma coluna não cadastrada não autoriza comparação: evita falsos alertas.
   const relevantHeaders=field==='ID do cliente'?['CÓD. CLIENTE','CÓDIGO DO CLIENTE','ID CLIENTE']:
    field==='Nome do cliente'?['NOME DO CLIENTE']:
    field==='Loteamento'?['LOTEAMENTO']:
    field==='Quadra'?['QUADRA','IDENTIFICADOR','QUADRA E LOTE']:
    field==='Lote'?['LOTE','IDENTIFICADOR','QUADRA E LOTE']:
    ['STATUS DO PROCESSO','STATUS DO PROCESSO DE DISTRATO'];
   if(!relevantHeaders.some(name=>Object.keys(row).some(header=>canonicalKeyPart(header)===canonicalKeyPart(name))))continue;
   if(!compare(systemValue,sheetValueText,field)){
    result.push({category,key,kind:'different-field',field,systemValue, sheetValue:sheetValueText,
     taskId:task.id,processNumber:task.processNumber,rowNumber:rowNumber(row)});
   }
  }
 }
 for(const [key,rows] of sheetByKey){
  if(rows.length>1){
   result.push({category,key,kind:'duplicate-row',rowNumber:rows.map(rowNumber).filter(Boolean).join(', ')});
  }else if(!systemByKey.has(key)){
   result.push({category,key,kind:'new-process',rowNumber:rowNumber(rows[0]),
    sheetValue:sheetValue(rows[0],['NOME DO CLIENTE'])});
  }
 }
 return result;
}
export function zohoAuditFingerprint(sections:readonly ZohoAuditSection[]):string{
 return sections.map(section=>section.category+':'+section.state+':'+
  section.differences.map(d=>[d.kind,d.key,d.taskId,d.field,d.systemValue,d.sheetValue].join('~')).sort().join('|')).sort().join('||');
}

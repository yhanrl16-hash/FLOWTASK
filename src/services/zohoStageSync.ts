import type {ProcessTask,Stage} from '../types';
import {getZohoSaleTarget} from './syncedSaleLookup';
import {taskZohoProcessKey,stageNameForTask,sheetCsvExactShape,serializeZohoCsv} from './zohoSyncKey';
import {extractZohoResourceId,readZohoSheet,updateZohoStage} from './zohoSheet';

export type ZohoStageSyncResult={kind:'updated'|'already-current'|'no-target';key?:string;stage?:string};
export async function syncProcessStageToZoho(task:ProcessTask,stages:readonly Pick<Stage,'id'|'name'>[]):Promise<ZohoStageSyncResult>{
 const target=getZohoSaleTarget(task.category);
 if(!target)return {kind:'no-target'};
 const key=taskZohoProcessKey(task);
 const stage=stageNameForTask(task,stages);
 const result=await updateZohoStage({
  resourceId:extractZohoResourceId(target.link),
  worksheet:target.worksheet,
  headerRow:target.headerRow||2,
  key,status:stage,statusColumn:target.statusColumn||'STATUS DO PROCESSO'
 });
 return {kind:result.updated?'updated':'already-current',key,stage};
}

/**
 * Exporta EXATAMENTE os cabeçalhos e a ordenação do arquivo Zoho sincronizado.
 * Não recria linhas, não inventa colunas e não escreve na planilha: apenas CSV.
 * A coluna de status pode ser espelhada a partir da etapa atual do processo.
 */
export async function exportSyncedZohoShape(
 category:string,tasks:readonly ProcessTask[],stages:readonly Pick<Stage,'id'|'name'>[]
):Promise<{fileName:string;csv:string;rows:number;matched:number}>{
 const target=getZohoSaleTarget(category);
 if(!target)throw Error('Vincule uma Zoho Sheet para esta categoria em Configurações → Importação de dados.');
 const data=await readZohoSheet(extractZohoResourceId(target.link),target.worksheet,target.headerRow||2);
 if(data.truncated)throw Error('A consulta foi truncada. Não exportaremos uma planilha incompleta.');
 if(!data.columns?.length||!data.records.length)throw Error('A Zoho não retornou estrutura ou registros para exportação.');
 const exported=sheetCsvExactShape(data.columns,data.records,
  tasks.filter(x=>x.category===category),stages,target.statusColumn||'STATUS DO PROCESSO');
 const fileName='flowtask-zoho-'+category.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.csv';
 return {fileName,csv:serializeZohoCsv(exported.headers,exported.rows),rows:exported.rows.length,matched:exported.matched};
}
export function downloadZohoCsv(result:{fileName:string;csv:string}):void{
 const blob=new Blob([result.csv],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download=result.fileName;
 document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

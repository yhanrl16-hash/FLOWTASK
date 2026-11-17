import type {ProcessTask,Stage} from '../types';
import {extractZohoResourceId,readZohoSheet,zohoSheetStatus} from './zohoSheet';
import {canonicalKeyPart} from './zohoSyncKey';
import {compareZohoSheetRows,zohoAuditFingerprint} from '../utils/zohoSheetAudit';
import type {ZohoAuditSnapshot,ZohoAuditSection} from '../utils/zohoSheetAudit';

export type ZohoAuditTarget={category:string;link:string;worksheet:string;headerRow?:number;statusColumn?:string};
export const ZOHO_SHEET_AUDIT_INTERVAL_MS=30*60*1000;
export const ZOHO_SHEET_AUDIT_ENABLED_KEY='flowtask_zoho_sheet_audit_enabled_v1';

/** Nunca solicita gravacao nem altera um processo; examina exclusivamente planilhas vinculadas. */
export async function auditSavedZohoSheets(
 tasks:readonly ProcessTask[],stages:readonly Stage[],targets:readonly ZohoAuditTarget[],
 now=new Date()
):Promise<ZohoAuditSnapshot>{
 const checkedAt=now.toISOString();
 if(!targets.length)return {checkedAt,connection:'not-configured',sections:[],message:'Nenhuma planilha Zoho salva em Importação de dados.',fingerprint:'not-configured'};
 let connected=false;
 try{connected=(await zohoSheetStatus()).connected;}
 catch(error){return {checkedAt,connection:'error',sections:[],message:'Não foi possível verificar a autorização Zoho: '+String(error instanceof Error?error.message:error),fingerprint:'connection-error'};}
 if(!connected)return {checkedAt,connection:'disconnected',sections:[],message:'A conexão Zoho não está autorizada para este usuário. O link permanece salvo; autorize a conta em Importação de dados.',fingerprint:'disconnected'};
 const sections:ZohoAuditSection[]=await Promise.all(targets.map(async target=>{
  try{
   const result=await readZohoSheet(extractZohoResourceId(target.link),target.worksheet,target.headerRow||2);
   if(!result.records.length){
    return {category:target.category,worksheet:target.worksheet,checkedRows:0,truncated:false,state:'error' as const,
     message:result.diagnostic||'Nenhuma linha foi confirmada pela Zoho. Não é possível deduzir se há processos ausentes.',differences:[]};
   }
   const headers=result.columns||Object.keys(result.records[0]||{});
   if(!headers.some(name=>canonicalKeyPart(name)===canonicalKeyPart('Chave')))
    return {category:target.category,worksheet:target.worksheet,checkedRows:result.records.length,truncated:result.truncated,state:'error' as const,
     message:'Coluna Chave ausente. Não é seguro relacionar os processos.',differences:[]};
   const differences=compareZohoSheetRows(target.category,tasks,stages,result.records,result.truncated,target.statusColumn||'STATUS DO PROCESSO');
   return {category:target.category,worksheet:target.worksheet,checkedRows:result.records.length,truncated:result.truncated,
    state:'checked' as const,message:result.truncated?'Consulta limitada a 5.000 registros: ausências no sistema e divergências só foram verificadas nas linhas retornadas.':'',differences};
  }catch(error){
   return {category:target.category,worksheet:target.worksheet,checkedRows:0,truncated:false,state:'error' as const,
    message:error instanceof Error?error.message:String(error),differences:[]};
  }
 }));
 return {checkedAt,connection:sections.some(section=>section.state==='checked')?'connected':'error',sections,
  message:sections.some(section=>section.state==='error')?'Algumas planilhas não puderam ser auditadas. Confira os erros individuais.':'',
  fingerprint:zohoAuditFingerprint(sections)};
}

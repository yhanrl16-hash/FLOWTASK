import type { AdminClientBlockItem, ProcessTask, SistemaSBlockCategory } from '../types';
import { companyKey, findCompanyWorkByLoteamento, lookupWorkCode } from './companyWorks';

export const BLOCK_CATALOG_KEY = 'flowtask_client_block_catalog_v1';
export const DEFAULT_CLIENT_BLOCKS = [
  '11 - CLIENTES INELEGÍVEIS',
  '5 - BLOQUEIO INCLUSÃO NO SPC',
  '6 - BLOQUEIO CARTA COBRANÇA E INCLUSÃO NO SPC',
  '12 - INELEGÍVEIS DISTRATAR ADM'
];
const B1_BLOCK_DEFINITIONS = [
  {code:'16',description:'BLOQUEIO INCLUSÃO NO SPC-MIGRADO'},
  {code:'17',description:'BLOQUEIO CARTA COBRANÇA E INCLUSÃO NO SPC-MIGRADO'},
  {code:'24',description:'INELEGÍVEIS DISTRATAR ADM'},
] as const;
export const B1_CLIENT_BLOCKS = B1_BLOCK_DEFINITIONS.map(({code,description})=>code+' - '+description);
type WorkScope = Partial<Pick<ProcessTask,'enterprise'|'loteamento'>>;
export function clientBlockCode(value:string):string {
  const match=/^(?:C[ÓO]DIGO\s+)?(\d+)(?=\s|[-—:]|$)/i.exec(value.trim());
  return match?String(Number(match[1])):'';
}
export function isB1ClientBlock(value:string):boolean {
  return B1_BLOCK_DEFINITIONS.some(item=>item.code===clientBlockCode(value));
}
export function isB1BlockProcess(task:WorkScope):boolean {
  const codes=[task.enterprise,task.loteamento].map(value=>{
    if(!value)return '';
    const key=companyKey(value);
    if(key==='B1'||key==='B1E02')return 'B1E02';
    return lookupWorkCode(value)||findCompanyWorkByLoteamento(value)?.workCode||'';
  }).filter(Boolean);
  return codes.length>0&&codes.every(code=>code==='B1E02'||code==='B1');
}
export function clientBlockApplies(task:WorkScope,value:string):boolean {
  return isB1BlockProcess(task)===isB1ClientBlock(value);
}
export function isOutOfScopeClientBlockPending(task:WorkScope,id:string):boolean {
  const prefix='review-pending:block:';
  if(!id.startsWith(prefix))return false;
  try{return !clientBlockApplies(task,decodeURIComponent(id.slice(prefix.length)));}catch{return false;}
}
export function loadClientBlockCatalog(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(BLOCK_CATALOG_KEY) || 'null');
    if (Array.isArray(stored)) return [...new Set([...DEFAULT_CLIENT_BLOCKS, ...stored.filter((s): s is string => typeof s === 'string' && !!s.trim()).map(s => s.trim())])].filter(s=>!isB1ClientBlock(s));
  } catch { /* Use defaults when storage is unavailable. */ }
  return DEFAULT_CLIENT_BLOCKS;
}
export function saveClientBlockCatalog(items: string[]): void {
  localStorage.setItem(BLOCK_CATALOG_KEY, JSON.stringify([...new Set(items.map(s => s.trim()).filter(Boolean))].filter(s=>!isB1ClientBlock(s))));
}
export function clientBlockOptionsForProcess(task:WorkScope,selected:readonly string[],general:readonly string[]=loadClientBlockCatalog()):string[] {
  return isB1BlockProcess(task)?[...B1_CLIENT_BLOCKS]:[...new Set([...general,...selected])].filter(value=>clientBlockApplies(task,value));
}
export function clientBlockSelectionMatches(task:WorkScope,selected:string,option:string):boolean {
  return clientBlockApplies(task,selected)&&(isB1BlockProcess(task)?clientBlockCode(selected)===clientBlockCode(option):selected===option);
}
export function b1ConferenceBlocks():AdminClientBlockItem[] {
  return B1_BLOCK_DEFINITIONS.map(({code,description})=>({code,label:'Código '+code+' — '+description,description,checked:false,status:'nao_verificado'}));
}
export function b1SistemaSBlocks():SistemaSBlockCategory[] {
  return B1_BLOCK_DEFINITIONS.map(({code,description})=>({code,label:code+' - '+description,isActive:false}));
}
/** Keep historical rows intact. Only supply defaults for the current work; never transfer a confirmation between codes. */
export function scopedClientBlockRows<T extends {code:string;label:string}>(task:WorkScope,saved:readonly T[],general:readonly T[],b1:readonly T[]):T[] {
  const applicable=saved.filter(row=>clientBlockApplies(task,row.code));
  if(!isB1BlockProcess(task))return applicable.length?[...applicable]:[...general];
  return b1.map(base=>{
    const match=applicable.find(row=>clientBlockCode(row.code)===base.code);
    return match?{...match,label:base.label}:base;
  });
}
export function conferenceBlocksForProcess(task:WorkScope,saved:readonly AdminClientBlockItem[]):AdminClientBlockItem[] {
  return scopedClientBlockRows(task,saved,[],b1ConferenceBlocks());
}
/** Reconcile changes only for visible rows. Nonapplicable records remain exactly as stored. */
export function preserveHistoricalClientBlocks<T extends {code:string}>(task:WorkScope,saved:readonly T[],active:readonly T[]):T[] {
  return [...saved.filter(row=>!clientBlockApplies(task,row.code)),...active];
}

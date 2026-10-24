/**
 * Three-way, field-scoped reconciliation for Zoho Sheet <-> Firestore.
 * No writes happen here. Callers must authorize, confirm, and apply each proposal
 * using a Firestore transaction with a fresh revision check.
 *
 * Zoho rows are NOT full ProcessTask replacements. Only configured, allowlisted
 * business fields may cross systems, never financial or access-control objects.
 */
import type {ProcessTask} from '../types';

export const ZOHO_SYNC_FIELDS = [
 'taskName','description','notes','clientName','enterprise','loteamento','quadra','lote'
] as const satisfies ReadonlyArray<keyof ProcessTask>;
export type ZohoSyncField=typeof ZOHO_SYNC_FIELDS[number];
export type SyncProjection=Record<ZohoSyncField,string>;
export type SyncConflict={field:ZohoSyncField;baseline:string;firestore:string;zoho:string};
export type SyncProposal={
 processId:string;
 direction:'noop'|'zoho_to_firestore'|'firestore_to_zoho'|'both'|'conflict';
 changesToFirestore:Partial<SyncProjection>;
 changesToZoho:Partial<SyncProjection>;
 conflicts:SyncConflict[];
};

/** Stable identities; rows with missing IDs are never imported as new processes. */
export function projectSyncFields(task:Pick<ProcessTask,'id'> & Partial<Pick<ProcessTask,ZohoSyncField>>):SyncProjection{
 return Object.fromEntries(ZOHO_SYNC_FIELDS.map(field=>[field,String(task[field]??'')])) as SyncProjection;
}
export function reconcileZohoProcess(
 processId:string,
 baseline:SyncProjection|null,
 currentFirestore:SyncProjection|null,
 currentZoho:SyncProjection|null
):SyncProposal {
 if(!processId||!baseline||!currentFirestore||!currentZoho)
  throw new Error('Sincronização bloqueada: ID e três versões do processo são obrigatórios.');
 const changesToFirestore:Partial<SyncProjection>={};
 const changesToZoho:Partial<SyncProjection>={};
 const conflicts:SyncConflict[]=[];
 for(const field of ZOHO_SYNC_FIELDS){
  const before=baseline[field],firestore=currentFirestore[field],zoho=currentZoho[field];
  if(typeof before!=='string'||typeof firestore!=='string'||typeof zoho!=='string')
   throw new Error('Sincronização bloqueada: campo ausente ou inválido.');
  const firestoreChanged=firestore!==before,zohoChanged=zoho!==before;
  if(firestoreChanged&&zohoChanged&&firestore!==zoho)
   conflicts.push({field,baseline:before,firestore,zoho});
  else if(firestoreChanged&&!zohoChanged)changesToZoho[field]=firestore;
  else if(zohoChanged&&!firestoreChanged)changesToFirestore[field]=zoho;
  // Same value on both sides is not a conflict and is never written.
 }
 const writesFirestore=Object.keys(changesToFirestore).length>0;
 const writesZoho=Object.keys(changesToZoho).length>0;
 return {
  processId,
  direction:conflicts.length?'conflict':writesFirestore&&writesZoho?'both':
   writesFirestore?'zoho_to_firestore':writesZoho?'firestore_to_zoho':'noop',
  changesToFirestore,changesToZoho,conflicts
 };
}
export function validateSyncScope(fields:readonly string[]):fields is readonly ZohoSyncField[]{
 return fields.every(field=>(ZOHO_SYNC_FIELDS as readonly string[]).includes(field));
}

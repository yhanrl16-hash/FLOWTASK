import type {AdministrativeCancellationData,DistratoScreenData,SettlementAgreementData} from '../types';

/** A revision of the saved admin fields, not of local drafts.
 * Same saved process = recover its unsaved session draft.
 * Changed process (simulation, Firestore or another device) = fresh inputs
 * from the canonical record, never overwrite with an older local draft.
 */
export function adminDraftSourceVersion(data:Partial<AdministrativeCancellationData>|undefined,distrato?:Partial<DistratoScreenData>,agreement?:Partial<SettlementAgreementData>):string{
 const serialized=JSON.stringify({administrative:data||{},distrato:distrato||{},agreement:agreement||{}});
 let first=2166136261,second=0x9e3779b9;
 for(let i=0;i<serialized.length;i++){
  const code=serialized.charCodeAt(i);
  first=Math.imul(first^code,16777619);
  second=Math.imul(second^code,2246822519);
 }
 return (first>>>0).toString(36)+'-'+(second>>>0).toString(36)+'-'+serialized.length.toString(36);
}

/**
 * Sistema Corrente: reconcilia a edição enviada pelo navegador com a versão
 * atual do Firestore, usando a versão observada ANTES da edição.
 *
 * Somente campos realmente alterados pelo usuário são aplicados. Mudanças
 * independentes em outros módulos permanecem intactas. O mesmo valor alterado
 * simultaneamente em dois dispositivos exige revisão humana.
 *
 * Arrays são tratados como unidades atômicas (ex.: parcelas e receitas).
 * Nunca tentar conciliar dinheiro por índice sem chave e regra de negócio.
 */
const equal=(left:unknown,right:unknown)=>JSON.stringify(left)===JSON.stringify(right);
const object=(v:unknown):v is Record<string,unknown>=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
const rootProtected=new Set([
 'id','taskName','processNumber','standardProcessNumber','workflowParticipants',
 'remittances','auditLogs','comments','deletedCommentIds',
]);
export class ProcessFieldConflictError extends Error {
 constructor(public readonly field:string,public readonly rowId?:string,public readonly localValue?:unknown,public readonly remoteValue?:unknown){
  super('CONFLITO DE SINCRONIZAÇÃO: o campo '+field+' mudou em outro dispositivo. Atualize o processo e confira antes de salvar novamente.');
  this.name='ProcessFieldConflictError';
 }
}
export interface ProcessReconciliationOptions {
 confirmedLocalIptuRows?:ReadonlySet<string>;
 onConfirmedIptuConflict?:(rowId:string)=>void;
}
const IPTU_PATH='adminCancellationData.iptuRevenueItems';
function revenueMap(rows:unknown):Map<string,Record<string,unknown>> {
 const map=new Map<string,Record<string,unknown>>();
 if(!Array.isArray(rows))throw new ProcessFieldConflictError(IPTU_PATH);
 for(const row of rows){
  if(!object(row)||typeof row.id!=='string'||!row.id.trim()||map.has(row.id))throw new ProcessFieldConflictError(IPTU_PATH);
  map.set(row.id,row);
 }
 return map;
}
function reconcileIptuRows(previous:unknown,edited:unknown,server:unknown,options:ProcessReconciliationOptions):unknown {
 const before=revenueMap(previous??[]),local=revenueMap(edited??[]),remote=revenueMap(server??[]);
 const result:Record<string,unknown>[]=[];
 for(const id of new Set([...remote.keys(),...local.keys(),...before.keys()])){
  const original=before.get(id),changed=local.get(id),latest=remote.get(id);
  if(equal(original,changed)){if(latest)result.push(latest);continue;}
  if(equal(original,latest)||equal(changed,latest)){if(changed)result.push(changed);continue;}
  const path=['adminCancellationData','iptuRevenueItems',id];
  if(!changed||!latest||!original){
   if(options.confirmedLocalIptuRows?.has(id)){options.onConfirmedIptuConflict?.(id);if(changed)result.push(changed);continue;}
   throw new ProcessFieldConflictError(path.join('.'),id,changed,latest);
  }
  result.push(reconcile(original,changed,latest,path,options) as Record<string,unknown>);
 }
 return result;
}
function reconcile(previous:unknown,edited:unknown,server:unknown,path:string[],options:ProcessReconciliationOptions):unknown{
 if(path.join('.')===IPTU_PATH&&!equal(previous,edited))return reconcileIptuRows(previous,edited,server,options);
 if(equal(previous,edited))return server;
 if(equal(server,previous)||equal(server,edited))return edited;
 if(object(previous)&&object(edited)&&object(server)){
  const result:Record<string,unknown>={...server};
  for(const key of new Set([...Object.keys(previous),...Object.keys(edited)])){
   if(path.length===0&&rootProtected.has(key))continue;
   if(equal(previous[key],edited[key]))continue;
   const next=reconcile(previous[key],edited[key],server[key],[...path,key],options);
   if(next===undefined)delete result[key];
   else result[key]=next;
  }
  return result;
 }
 if(path[0]==='adminCancellationData'&&path[1]==='iptuRevenueItems'&&path[2]){
  const id=path[2];
  if(options.confirmedLocalIptuRows?.has(id)){
   options.onConfirmedIptuConflict?.(id);
   return edited;
  }
  throw new ProcessFieldConflictError(path.join('.'),id,edited,server);
 }
 throw new ProcessFieldConflictError(path.join('.')||'processo');
}
/** Mescla uma cópia local salva com o processo mais recente sem perder outras edições. */
export function reconcileProcessFields<T extends object>(previous:T,edited:T,server:T,options:ProcessReconciliationOptions={}):T {
 return reconcile(previous,edited,server,[],options) as T;
}

/**
 * Comentários são identificados por ID. Uma atualização financeira vinda de
 * um dispositivo antigo não pode remover comentários criados em outro.
 * Exclusões explícitas são determinadas pelos tombstones deletedCommentIds.
 */
export function reconcileProcessComments<T extends {id:string}>(
 previous:readonly T[],edited:readonly T[],server:readonly T[],deletedIds:readonly string[],
):T[]{
 const removed=new Set(deletedIds);
 const before=new Map(previous.map(item=>[item.id,item]));
 const live=new Map(server.map(item=>[item.id,item]));
 const output:T[]=[];
 const seen=new Set<string>();
 for(const entry of [...edited,...server]){
  if(seen.has(entry.id)||removed.has(entry.id))continue;
  seen.add(entry.id);
  const old=before.get(entry.id),incoming=edited.find(item=>item.id===entry.id),current=live.get(entry.id);
  if(!incoming){if(current)output.push(current);continue;}
  if(!old){output.push(current?reconcile(undefined,incoming,current,['comments',entry.id],{}) as T:incoming);continue;}
  if(!current)throw new ProcessFieldConflictError('comments.'+entry.id);
  output.push(reconcile(old,incoming,current,['comments',entry.id],{}) as T);
 }
 return output;
}

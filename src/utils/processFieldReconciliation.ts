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
 constructor(public readonly field:string){
  super('CONFLITO DE SINCRONIZAÇÃO: o campo '+field+' mudou em outro dispositivo. Atualize o processo e confira antes de salvar novamente.');
  this.name='ProcessFieldConflictError';
 }
}
function reconcile(previous:unknown,edited:unknown,server:unknown,path:string[]):unknown{
 if(equal(previous,edited))return server;
 if(equal(server,previous)||equal(server,edited))return edited;
 if(object(previous)&&object(edited)&&object(server)){
  const result:Record<string,unknown>={...server};
  for(const key of new Set([...Object.keys(previous),...Object.keys(edited)])){
   if(path.length===0&&rootProtected.has(key))continue;
   if(equal(previous[key],edited[key]))continue;
   const next=reconcile(previous[key],edited[key],server[key],[...path,key]);
   if(next===undefined)delete result[key];
   else result[key]=next;
  }
  return result;
 }
 throw new ProcessFieldConflictError(path.join('.')||'processo');
}
/** Mescla uma cópia local salva com o processo mais recente sem perder outras edições. */
export function reconcileProcessFields<T extends object>(previous:T,edited:T,server:T):T {
 return reconcile(previous,edited,server,[]) as T;
}

/**
 * Históricos e timers são identificados por ID, não conciliados pelo array inteiro.
 * Eventos já registrados não podem desaparecer devido a um snapshot antigo.
 * Um mesmo evento alterado concorrentemente no mesmo campo continua em conflito.
 *
 * Histórico é append-only; timers existentes podem receber encerramento/SLA.
 */
export function reconcileProcessWorkflowEntries<T extends {id:string}>(
 previous:readonly T[],edited:readonly T[],server:readonly T[],
 field:'history'|'timers'
):T[]{
 const before=new Map(previous.map(row=>[row.id,row]));
 const incoming=new Map(edited.map(row=>[row.id,row]));
 const current=new Map(server.map(row=>[row.id,row]));
 if(before.size!==previous.length||incoming.size!==edited.length||current.size!==server.length)
  throw new ProcessFieldConflictError(field+'.id');
 const result=new Map<string,T>(current);
 for(const [id,old] of before){
  if(!incoming.has(id)||!current.has(id))
   throw new ProcessFieldConflictError(field+'.'+id);
  const submitted=incoming.get(id)!;
  const remote=current.get(id)!;
  if(field==='history'&&!equal(old,submitted))
   throw new ProcessFieldConflictError(field+'.'+id);
  result.set(id,reconcile(old,submitted,remote,[field,id]) as T);
 }
 for(const [id,row] of incoming){
  if(before.has(id))continue;
  if(current.has(id)&&!equal(current.get(id),row))
   throw new ProcessFieldConflictError(field+'.'+id);
  result.set(id,row);
 }
 // Ordem histórica: eventos recentes no início; timers: etapas em sequência.
 const ids=field==='history'
  ?[...edited.map(row=>row.id),...server.map(row=>row.id)]
  :[...server.map(row=>row.id),...edited.map(row=>row.id)];
 const seen=new Set<string>();
 return ids.filter(id=>{if(seen.has(id))return false;seen.add(id);return true;})
  .map(id=>result.get(id)!).filter(Boolean);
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
  if(!old){output.push(current?reconcile(undefined,incoming,current,['comments',entry.id]) as T:incoming);continue;}
  if(!current)throw new ProcessFieldConflictError('comments.'+entry.id);
  output.push(reconcile(old,incoming,current,['comments',entry.id]) as T);
 }
 return output;
}

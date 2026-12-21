/**
 * Sistema Corrente: reconcilia a edição enviada pelo navegador com a versão
 * atual do Firestore, usando a versão observada ANTES da edição.
 *
 * Somente campos realmente alterados pelo usuário são aplicados. Mudanças
 * independentes em outros módulos permanecem intactas. O mesmo valor alterado
 * simultaneamente em dois dispositivos exige revisão humana.
 *
 * Arrays sem identificadores estáveis permanecem atômicos. Receitas com IDs
 * estáveis são reconciliadas por lançamento, nunca por posição ou rateio.
 */
import type {PendingItem,ProcessPaymentEntry} from '../types';

// Firestore pode retornar os campos de um mapa em ordem diferente do navegador.
const comparable=(value:unknown):unknown=>{
 if(Array.isArray(value))return value.map(comparable);
 if(value!==null&&typeof value==='object'){
  const entry=value as Record<string,unknown>;
  return Object.fromEntries(Object.keys(entry).sort().filter(key=>entry[key]!==undefined).map(key=>[key,comparable(entry[key])]));
 }
 return value;
};
const equal=(left:unknown,right:unknown)=>JSON.stringify(comparable(left))===JSON.stringify(comparable(right));
/** A posição dos campos e das linhas não altera a identidade financeira.
 * Valores, status, comprovantes, notas e demais propriedades continuam comparados. */
export function paymentEntriesEqual(left:readonly ProcessPaymentEntry[]=[],right:readonly ProcessPaymentEntry[]=[]):boolean{
 if(left.length!==right.length||new Set(left.map(row=>row.id)).size!==left.length||new Set(right.map(row=>row.id)).size!==right.length)return false;
 const byId=new Map(right.map(row=>[row.id,row]));
 return left.every(row=>byId.has(row.id)&&equal(row,byId.get(row.id)));
}
const object=(v:unknown):v is Record<string,unknown>=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
const rootProtected=new Set([
 'id','taskName','processNumber','standardProcessNumber','workflowParticipants',
 'remittances','archiveReturnPendingStageId','financeQueueRequest','auditLogs','comments','deletedCommentIds','pendings',
]);
export class ProcessFieldConflictError extends Error {
 constructor(public readonly field:string){
  super('CONFLITO DE SINCRONIZAÇÃO: o campo '+field+' mudou em outro dispositivo. Atualize o processo e confira antes de salvar novamente.');
  this.name='ProcessFieldConflictError';
 }
}
/**
 * IDs de resolução/reabertura na revisão: união de alterações por pertencimento.
 * Uma ação remove somente IDs que já existiam na sua versão de origem; não
 * elimina a resolução recém-registrada por outra sessão.
 */
function reconcileReviewPendingIds(
 previous:unknown,edited:unknown,server:unknown,path:string[],
):string[]{
 const parse=(value:unknown):string[]=>{
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.some(id=>typeof id!=='string'||!id.trim())||
     new Set(value).size!==value.length)
   throw new ProcessFieldConflictError(path.join('.'));
  return value as string[];
 };
 const original=new Set(parse(previous)),incoming=new Set(parse(edited));
 const result=new Set(parse(server));
 for(const id of original)if(!incoming.has(id))result.delete(id);
 for(const id of incoming)if(!original.has(id))result.add(id);
 return [...result];
}
/**
 * Conciliação por identificador estável de cada linha da revisão.
 * Dois dispositivos podem alterar regras distintas (ou campos distintos da
 * mesma regra) sem substituir a versão mais recente. O mesmo campo divergente
 * continua bloqueado para conferência humana.
 */
function reconcileConferenceItems(
 previous:unknown,edited:unknown,server:unknown,path:string[],idField:'id'|'code',
):unknown[]{
 const parse=(value:unknown):Map<string,Record<string,unknown>>=>{
  if(value===undefined||value===null)return new Map();
  if(!Array.isArray(value))throw new ProcessFieldConflictError(path.join('.'));
  const result=new Map<string,Record<string,unknown>>();
  for(const row of value){
   if(!object(row)||typeof row[idField]!=='string'||!(row[idField] as string).trim()||result.has(row[idField] as string))
    throw new ProcessFieldConflictError(path.join('.')+'.'+idField);
   result.set(row[idField] as string,row);
  }
  return result;
 };
 const before=parse(previous),submitted=parse(edited),current=parse(server);
 const merged=new Map(current);
 for(const [id,old] of before){
  const local=submitted.get(id),remote=current.get(id);
  if(!local){
   if(remote&&!equal(remote,old))throw new ProcessFieldConflictError([...path,id].join('.'));
   merged.delete(id);
   continue;
  }
  if(!remote){
   if(!equal(old,local))throw new ProcessFieldConflictError([...path,id].join('.'));
   merged.delete(id);
   continue;
  }
  if(equal(old,local))continue;
  merged.set(id,reconcile(old,local,remote,[...path,id]) as Record<string,unknown>);
 }
 for(const [id,local] of submitted){
  if(before.has(id))continue;
  const remote=current.get(id);
  if(remote&&!equal(remote,local))throw new ProcessFieldConflictError([...path,id].join('.'));
  merged.set(id,remote||local);
 }
 // A ordem mais recente do Firestore prevalece; itens locais novos são anexados.
 const ids=[...current.keys(),...submitted.keys()];
 return [...new Set(ids)].filter(id=>merged.has(id)).map(id=>merged.get(id)!);
}

function reconcile(previous:unknown,edited:unknown,server:unknown,path:string[]):unknown{
 if(equal(previous,edited))return server;
 if(equal(server,previous)||equal(server,edited))return edited;
 // O aditivo possui campos derivados: duas edições concorrentes jamais mesclam valores parciais.
 if(path.length===1&&path[0]==='addendumData')throw new ProcessFieldConflictError(path[0]);
 // Receitas/IPTU possuem IDs estáveis. Mesclar lançamentos distintos sem
 // substituir o que outro dispositivo acabou de salvar; divergências no mesmo
 // campo financeiro continuam bloqueadas para revisão.
 if(path.length===1&&(path[0]==='processNotes'||path[0]==='installmentMaintenanceGroups'||path[0]==='maintenancePayments'))
  return reconcileConferenceItems(previous,edited,server,path,'id');
 if(path.length===2&&path[0]==='adminCancellationData'&&
    (path[1]==='iptuRevenueItems'||path[1]==='costRevenueItems'||path[1]==='additionalRevenues'))
  return reconcileConferenceItems(previous,edited,server,path,'id');
 if(path.length===3&&path[0]==='adminCancellationData'&&
    path[1]==='conferenceData'&&
    (path[2]==='resolvedPendingIds'||path[2]==='reopenedPendingIds'))
  return reconcileReviewPendingIds(previous,edited,server,path);
 if(path.length===3&&path[0]==='adminCancellationData'&&path[1]==='conferenceData'){
  if(path[2]==='rules'||path[2]==='documents')
   return reconcileConferenceItems(previous,edited,server,path,'id');
  if(path[2]==='clientBlocks')
   return reconcileConferenceItems(previous,edited,server,path,'code');
 }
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
 * Na movimentação de etapa o histórico existente é somente leitura, enquanto
 * edições fora desse fluxo mantêm a validação estrita de conflitos.
 */
export function reconcileProcessWorkflowEntries<T extends {id:string}>(
 previous:readonly T[],edited:readonly T[],server:readonly T[],
 field:'history'|'timers',
 options:{preserveExistingHistoryOnStageChange?:boolean;preserveImportedCsvHistoryId?:string;preserveExistingHistoryOnRecovery?:boolean}={}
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
  if(field==='history'&&(options.preserveExistingHistoryOnStageChange||options.preserveExistingHistoryOnRecovery||id===options.preserveImportedCsvHistoryId)){
   // Uma movimentação apenas anexa evento. Histórico confirmado do servidor
   // prevalece sobre cópias antigas normalizadas na importação do CSV.
   // Na recuperação pré-etapa, eventos confirmados também são somente leitura.
   // Exclusões e colisões de novos IDs continuam bloqueadas.
   result.set(id,remote);
   continue;
  }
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


/**
 * As pendências têm IDs estáveis, portanto não são um array atômico.
 * Cada sessão pode criar/concluir/editar itens distintos sem invalidar as
 * alterações que outra sessão acabou de confirmar no Firestore.
 *
 * Não funde conflitos de status ou notas do MESMO item. Remoções explícitas
 * não apagam uma edição concorrente e inclusões com ID repetido são validadas.
 */
export function reconcileProcessPendings(
 previous:readonly PendingItem[],edited:readonly PendingItem[],server:readonly PendingItem[],
):PendingItem[]{
 const index=(rows:readonly PendingItem[])=>{
  const map=new Map(rows.map(row=>[row.id,row]));
  if(map.size!==rows.length||rows.some(row=>!row.id))throw new ProcessFieldConflictError('pendings.id');
  return map;
 };
 const before=index(previous),submitted=index(edited),current=index(server);
 const merged=new Map(current);
 for(const [id,old] of before){
  const local=submitted.get(id),remote=current.get(id);
  if(!local){
   // O usuário removeu o item. Só remover se o servidor não o modificou.
   if(remote&&!equal(old,remote))throw new ProcessFieldConflictError('pendings.'+id);
   merged.delete(id);
   continue;
  }
  if(!remote){
   // Excluído em outra sessão: nunca recriar a partir de uma cópia antiga.
   if(!equal(old,local))throw new ProcessFieldConflictError('pendings.'+id);
   merged.delete(id);
   continue;
  }
  if(equal(old,local))continue;
  // Se ambas as sessões CONCLUÍRAM o mesmo item, preservar a primeira
  // data confirmada pelo Firestore, sem aceitar outros conflitos de campos.
  const normalized=old.status!=='concluida'&&local.status==='concluida'&&
    remote.status==='concluida'&&local.completedAt&&remote.completedAt
    ?{...local,completedAt:remote.completedAt}:local;
  merged.set(id,reconcile(old,normalized,remote,['pendings',id]) as PendingItem);
 }
 for(const [id,local] of submitted){
  if(before.has(id))continue;
  const remote=current.get(id);
  if(remote&&!equal(local,remote))throw new ProcessFieldConflictError('pendings.'+id);
  merged.set(id,remote||local);
 }
 // A ordem do servidor é mantida; inclusões locais são anexadas. Jamais duplica.
 const ids=[...server.map(row=>row.id),...edited.map(row=>row.id)];
 const seen=new Set<string>();
 return ids.filter(id=>{if(seen.has(id)||!merged.has(id))return false;seen.add(id);return true;})
  .map(id=>merged.get(id)!);
}

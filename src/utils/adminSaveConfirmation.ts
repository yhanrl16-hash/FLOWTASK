/** Compara somente campos realmente editados nesta tentativa.
 * O Firestore pode manter campos de outra sessão ao reconciliar o processo.
 * Não trate esses campos preservados como falha desta gravação.
 */
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const record=(v:unknown):v is Record<string,unknown>=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
export function adminChangesConfirmed(
 before:unknown,requested:unknown,committed:unknown
):boolean{
 if(same(before,requested))return same(requested,committed);
 if(record(before)&&record(requested)&&record(committed)){
  for(const key of new Set([...Object.keys(before),...Object.keys(requested)])){
   if(same(before[key],requested[key]))continue;
   if(!adminChangesConfirmed(before[key],requested[key],committed[key]))return false;
  }
  return true;
 }
 return same(requested,committed);
}

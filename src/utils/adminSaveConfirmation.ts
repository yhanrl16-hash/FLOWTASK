/**
 * Confirma somente os campos que o usuário alterou; o servidor pode ter
 * incorporado mudanças independentes de outras sessões.
 */
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const record=(v:unknown):v is Record<string,unknown>=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);

function identifiedItems(
 before:unknown,requested:unknown,committed:unknown,
):{before:Map<string,unknown>;requested:Map<string,unknown>;committed:Map<string,unknown>}|null{
 if(!Array.isArray(requested)||!Array.isArray(committed)||!(Array.isArray(before)||before==null))return null;
 const old=Array.isArray(before)?before:[];
 const groups=[old,requested,committed];
 // Nunca mesclar parcelas financeiras ou arrays sem IDs.
 const all=groups.flat();
 const key=all.some(item=>record(item)&&typeof item.id==='string')?'id':
  all.some(item=>record(item)&&typeof item.code==='string')?'code':null;
 if(!key||!all.every(item=>record(item)&&typeof item[key]==='string'&&Boolean((item[key] as string).trim())))return null;
 const index=(rows:unknown[])=>new Map(rows.map(row=>[(row as Record<string,string>)[key],row]));
 const original=index(old),edited=index(requested),confirmed=index(committed);
 if(original.size!==old.length||edited.size!==requested.length||confirmed.size!==committed.length)return null;
 return {before:original,requested:edited,committed:confirmed};
}

export function adminChangesConfirmed(before:unknown,requested:unknown,committed:unknown):boolean{
 if(committed===null||committed===undefined)return false;
 if(same(before,requested))return true;
 if(record(requested)&&record(committed)){
  const old=record(before)?before:{};
  for(const key of new Set([...Object.keys(old),...Object.keys(requested)])){
   if(record(before)&&same(old[key],requested[key]))continue;
   if(!adminChangesConfirmed(old[key],requested[key],committed[key]))return false;
  }
  return true;
 }
 const indexed=identifiedItems(before,requested,committed);
 if(indexed){
  for(const [id,old] of indexed.before){
   if(!indexed.requested.has(id)){
    if(indexed.committed.has(id))return false;
    continue;
   }
   const next=indexed.requested.get(id);
   if(same(old,next))continue;
   if(!indexed.committed.has(id)||
     !adminChangesConfirmed(old,next,indexed.committed.get(id)))return false;
  }
  for(const [id,next] of indexed.requested){
   if(indexed.before.has(id))continue;
   if(!indexed.committed.has(id)||!same(next,indexed.committed.get(id)))return false;
  }
  return true;
 }
 return same(requested,committed);
}

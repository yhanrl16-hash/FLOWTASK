import {doc,getDocFromServer} from 'firebase/firestore';
import {accessDb} from './accountAccess';

/**
 * Leitura autorizada do histórico privado. Firestore aplica active() para cada
 * documento. Não há URL pública nem token GitHub no frontend.
 * Gerações imutáveis impedem misturar blocos de duas sincronizações.
 */
export async function fetchSecureGithubHistory():Promise<unknown>{
 const collection='flowtaskGithubHistory';
 const header=await getDocFromServer(doc(accessDb,collection,'manifest'));
 if(!header.exists())throw Error('Histórico ainda não publicado no Firestore.');
 const meta=header.data();
 if(meta.schemaVersion!==1||meta.repository!=='yhanrl16-hash/FLOWTASK'||
  typeof meta.generation!=='string'||!Array.isArray(meta.commitChunkIds)||
  !Array.isArray(meta.prChunkIds)||
  !Number.isSafeInteger(meta.commitsCount)||!Number.isSafeInteger(meta.pullRequestsCount))
  throw Error('Índice do histórico inválido.');
 const descriptors=[
  ...meta.commitChunkIds.map((id:unknown)=>({id,kind:'commits'})),
  ...meta.prChunkIds.map((id:unknown)=>({id,kind:'prs'}))
 ];
 if(descriptors.length>1000||descriptors.length===0||descriptors.some(({id,kind})=>
  typeof id!=='string'||!new RegExp('^g-[a-f0-9]{24}-'+kind+'-[0-9]{4}$').test(id)))
  throw Error('Referências de blocos do histórico inválidas.');
 const commits:unknown[]=[];
 const pullRequests:unknown[]=[];
 for(let offset=0;offset<descriptors.length;offset+=12){
  const batch=await Promise.all(descriptors.slice(offset,offset+12).map(async({id,kind})=>{
   const snapshot=await getDocFromServer(doc(accessDb,collection,id as string));
   if(!snapshot.exists())throw Error('Bloco ausente do histórico: '+id);
   const data=snapshot.data();
   if(data.generation!==meta.generation||data.kind!==kind||!Array.isArray(data.items))
    throw Error('Inconsistência de geração no histórico.');
   return {kind,items:data.items as unknown[]};
  }));
  for(const item of batch)(item.kind==='commits'?commits:pullRequests).push(...item.items);
 }
 if(commits.length!==meta.commitsCount||pullRequests.length!==meta.pullRequestsCount)
  throw Error('Contagem divergente do índice do histórico.');
 return {
  schemaVersion:1,repository:meta.repository,generatedAt:meta.generatedAt||null,
  coverage:meta.coverage,commits,pullRequests
 };
}

/**
 * Publica histórico de GitHub no Firestore sob regras active(), sem expor
 * o catálogo de um repositório privado em assets públicos do Cloudflare.
 * Invocado somente no GitHub Actions com credencial de serviço autorizada.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';

const require=createRequire(new URL('../functions/index.js',import.meta.url));
const admin=require('firebase-admin');
const REPO='yhanrl16-hash/FLOWTASK';
const COLLECTION='flowtaskGithubHistory';
const statusPath='docs/GITHUB_HISTORY_STATUS.json';
const sourceStatusPath='.history-build/flowtask-history-status.json';
const sourcePath='.history-build/flowtask-history.json';

const raw=readFileSync(sourcePath,'utf8');
const history=JSON.parse(raw);
if(history.repository!==REPO||history.schemaVersion!==1||
  !history.coverage?.commitsComplete||!history.coverage?.pullRequestsComplete||
  !Array.isArray(history.commits)||!Array.isArray(history.pullRequests)||
  !history.commits.length||!history.pullRequests.length)
 throw Error('Catálogo inválido ou incompleto: publicação protegida bloqueada.');
const credentialJson=process.env.FIREBASE_SERVICE_ACCOUNT_FLOWTASK;
if(!credentialJson)throw Error('Segredo FIREBASE_SERVICE_ACCOUNT_FLOWTASK ausente.');
const account=JSON.parse(credentialJson);
if(account.type!=='service_account'||account.project_id!=='flowtask-81d5f'||
   !account.private_key||!account.client_email)throw Error('Credencial do projeto Firestore inválida.');
if(!admin.apps.length)admin.initializeApp({credential:admin.credential.cert(account),projectId:'flowtask-81d5f'});
const db=admin.firestore();
const generation=createHash('sha256').update(raw).digest('hex').slice(0,24);
const root=db.collection(COLLECTION);
const current=await root.doc('manifest').get();
const last=current.exists?current.data():null;
const chunks=[];
for(const [kind,entries,size] of [['commits',history.commits,75],['prs',history.pullRequests,30]]){
 for(let offset=0;offset<entries.length;offset+=size){
  const index=Math.floor(offset/size);
  const id='g-'+generation+'-'+kind+'-'+String(index).padStart(4,'0');
  chunks.push({id,kind,index,entries:entries.slice(offset,offset+size)});
 }
}
const chunkIds=chunks.map(chunk=>chunk.id);
if(last?.generation!==generation){
 for(let offset=0;offset<chunks.length;offset+=200){
  const batch=db.batch();
  for(const chunk of chunks.slice(offset,offset+200)){
   batch.set(root.doc(chunk.id),{generation,kind:chunk.kind,index:chunk.index,items:chunk.entries});
  }
  await batch.commit();
 }
 await root.doc('manifest').set({
  schemaVersion:1,repository:REPO,generation,
  generatedAt:history.generatedAt,coverage:history.coverage,
  commitsCount:history.commits.length,pullRequestsCount:history.pullRequests.length,
  commitChunkIds:chunks.filter(chunk=>chunk.kind==='commits').map(chunk=>chunk.id),
  prChunkIds:chunks.filter(chunk=>chunk.kind==='prs').map(chunk=>chunk.id),
  previousChunkIds:last?([...(last.commitChunkIds||[]),...(last.prChunkIds||[])]):[],
  publishedAt:admin.firestore.FieldValue.serverTimestamp()
 });
 // Mantém a versão anterior para leitores que consultaram o manifest em andamento.
 const obsolete=Array.isArray(last?.previousChunkIds)?last.previousChunkIds:[];
 for(let offset=0;offset<obsolete.length;offset+=200){
  const batch=db.batch();
  for(const id of obsolete.slice(offset,offset+200)){
   if(typeof id==='string'&&id.startsWith('g-')&&id!==generation)batch.delete(root.doc(id));
  }
  await batch.commit();
 }
}
const status=JSON.parse(readFileSync(sourceStatusPath,'utf8'));
status.firestorePublished=true;
status.firebaseProject='flowtask-81d5f';
status.firestoreGeneration=generation;
status.firestorePublishedAt=new Date().toISOString();
writeFileSync(statusPath,JSON.stringify(status,null,2)+'\n','utf8');
console.log('Histórico privado Firestore sincronizado: '+history.commits.length+' commits, '+history.pullRequests.length+' PRs, '+chunks.length+' blocos.');

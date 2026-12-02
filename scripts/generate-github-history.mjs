/**
 * Gera o catálogo auditável de PRs e commits usado em Sobre > Histórico técnico.
 * - Commits: git log (somente refs disponíveis no checkout; exigir clone completo no CI).
 * - PRs: GitHub REST privado via GITHUB_TOKEN no CI. Nunca publicar token, corpo/diff,
 *   emails, nomes de clientes ou credenciais no JSON servido pelo site.
 * - Sem token: preserva o último catálogo de PRs; não finge que está atualizado.
 */
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseEditorProtocol,validateEditorProtocol} from './editor-protocol.mjs';

export const REPOSITORY='yhanrl16-hash/FLOWTASK';
const OUTPUT='.history-build/flowtask-history.json';
const STATUS_OUTPUT='.history-build/flowtask-history-status.json';
const safeText=(value,limit=220)=>typeof value==='string'?value.replace(/[\r\n\t]+/g,' ').trim().slice(0,limit):'';
const iso=(value)=>typeof value==='string'&&!Number.isNaN(Date.parse(value))?new Date(value).toISOString():null;
export function prNumberFromSubject(message){
 const match=String(message).match(/(?:Merge pull request #|(?:^|\s)\(#)(\d+)\b/i);
 return match?Number(match[1]):null;
}
export function parseGitLog(log){
 return String(log).split('\x1e').map(row=>row.trim()).filter(Boolean).map(row=>{
  const [sha,parents,author,authoredAt,committer,committedAt,subject]=row.split('\x1f');
  if(!/^[0-9a-f]{40}$/i.test(sha||''))return null;
  return {
   sha,subject:safeText(subject,400),author:safeText(author,120),
   authoredAt:iso(authoredAt),committer:safeText(committer,120),
   committedAt:iso(committedAt),parents:(parents||'').split(' ').filter(Boolean),
   prNumber:prNumberFromSubject(subject),
   url:'https://github.com/'+REPOSITORY+'/commit/'+sha
  };
 }).filter(Boolean);
}
/** Lista privada de arquivos por commit, derivada do Git (não de texto de PR).
 * Mantém um limite para não ultrapassar o tamanho máximo de documentos Firestore. */
export function parseChangedFileLog(raw,limit=24){
 const records=new Map();
 for(const part of String(raw).split('\x1e')){
  const lines=part.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const sha=lines.shift();
  if(!/^[0-9a-f]{40}$/i.test(sha||''))continue;
  const paths=[...new Set(lines.filter(path=>path.length<=260&&!path.includes('\0')&&!path.startsWith('/')&&!path.split('/').includes('..')))];
  records.set(sha,{filesChanged:paths.length,changedPaths:paths.slice(0,limit),pathsTruncated:paths.length>limit});
 }
 return records;
}

export function normalizePr(p){
 const number=Number(p.number);
 if(!Number.isSafeInteger(number)||number<1)return null;
 const mergedAt=iso(p.merged_at??p.mergedAt);
 const createdAt=iso(p.created_at??p.createdAt);
 const closedAt=iso(p.closed_at??p.closedAt);
 const updatedAt=iso(p.updated_at??p.updatedAt);
 const sourceState=String(p.state||'').toLowerCase();
 return {
  number,title:safeText(p.title,300),state:mergedAt?'merged':sourceState==='open'?'open':sourceState==='closed'?'closed':'unknown',
  draft:p.draft===true,createdAt,updatedAt,closedAt,mergedAt,
  author:safeText(p.user?.login??p.author,120),
  base:safeText(p.base?.ref??p.base,120),
  head:safeText(p.head?.ref??p.head,120),
  headSha:safeText(p.head?.sha??p.headSha,40),
  mergeCommitSha:safeText(p.merge_commit_sha??p.mergeCommitSha,40),
  commits:Number.isSafeInteger(p.commits)?p.commits:null,
  files:Number.isSafeInteger(p.changed_files)?p.changed_files:Number.isSafeInteger(p.files)?p.files:null,
  additions:Number.isSafeInteger(p.additions)?p.additions:null,
  deletions:Number.isSafeInteger(p.deletions)?p.deletions:null,
  editorProtocol:typeof p.body==='string'?parseEditorProtocol(p.body):validateEditorProtocol(p.editorProtocol),
  url:'https://github.com/'+REPOSITORY+'/pull/'+number
 };
}
export function dedupeSortCommits(records){
 const map=new Map();
 for(const row of records)if(row&&/^[0-9a-f]{40}$/i.test(row.sha||''))map.set(row.sha,row);
 return Array.from(map.values()).sort((a,b)=>(b.committedAt||'').localeCompare(a.committedAt||'')||a.sha.localeCompare(b.sha));
}
export function dedupeSortPrs(records){
 const map=new Map();
 for(const row of records){const pr=normalizePr(row);if(pr)map.set(pr.number,pr);}
 return Array.from(map.values()).sort((a,b)=>b.number-a.number);
}
async function githubJson(token,path){
 const response=await fetch('https://api.github.com/repos/'+REPOSITORY+'/'+path,{
  headers:{
   Accept:'application/vnd.github+json',
   Authorization:'Bearer '+token,
   'X-GitHub-Api-Version':'2022-11-28',
   'User-Agent':'FLOWTASK-history-generator'
  }
 });
 if(!response.ok)throw new Error('GitHub HTTP '+response.status+' ao consultar '+path);
 return response.json();
}
async function githubPullRequests(token){
 const all=[];
 for(let page=1;page<=1000;page++){
  const items=await githubJson(token,'pulls?state=all&per_page=100&page='+page);
  if(!Array.isArray(items))throw new Error('Formato inesperado da lista de PRs');
  all.push(...items);
  if(items.length<100)break;
  if(page===1000)throw new Error('Paginação de PRs excedeu 1000 páginas.');
 }
 // O endpoint de listagem omite estatísticas detalhadas. Consultar cada PR
 // individualmente para não exibir número de arquivos ou alterações fictício.
 const detailed=[];
 for(let offset=0;offset<all.length;offset+=8){
  const batch=all.slice(offset,offset+8);
  const rows=await Promise.all(batch.map(async item=>{
   if(!Number.isSafeInteger(item.number)||item.number<1)throw new Error('Número de PR inválido.');
   return githubJson(token,'pulls/'+item.number);
  }));
  detailed.push(...rows);
 }
 if(detailed.length!==all.length)throw new Error('Alguns PRs não foram detalhados.');
 return dedupeSortPrs(detailed);
}
function readGitLog(){
 try{
  const shallow=execFileSync('git',['rev-parse','--is-shallow-repository'],{encoding:'utf8'}).trim()==='true';
  const raw=execFileSync('git',['log','--all','--format=%H%x1f%P%x1f%an%x1f%aI%x1f%cn%x1f%cI%x1f%s%x1e'],{encoding:'utf8',maxBuffer:128*1024*1024});
  const records=dedupeSortCommits(parseGitLog(raw));
  const expected=Number(execFileSync('git',['rev-list','--count','--all'],{encoding:'utf8'}).trim());
  if(!Number.isSafeInteger(expected)||records.length!==expected)throw new Error('Divergência: git rev-list='+expected+' e registros válidos='+records.length);
  // Auditoria de escopo: lista os caminhos realmente modificados por commit,
  // inclusive merges pelo primeiro pai e commit inicial. Nunca coleta diffs.
  let fileMap=new Map(),filesComplete=false;
  try{
   const changedRaw=execFileSync('git',[
    'log','--all','--root','--diff-merges=first-parent','--no-renames',
    '--name-only','--format=%x1e%H'
   ],{encoding:'utf8',maxBuffer:128*1024*1024});
   fileMap=parseChangedFileLog(changedRaw);
   filesComplete=records.every(item=>fileMap.has(item.sha));
  }catch{/* A coleta de escopo pode ficar parcial; nunca inventar caminhos. */}
  return {records:records.map(item=>({...item,...(fileMap.get(item.sha)||{
   filesChanged:null,changedPaths:[],pathsTruncated:false
  })})),complete:!shallow,shallow,filesComplete};
 }catch(error){return {records:[],complete:false,shallow:true,error:String(error)};}
}
export async function generate({requireGithub=false}={}){
 const location=resolve(OUTPUT);
 let previous={};
 try{previous=JSON.parse(readFileSync(location,'utf8'));}catch{/* Primeira execução. */}
 const git=readGitLog();
 if(requireGithub&&(!git.complete||!git.records.length))throw new Error('Checkout Git ausente, raso ou sem commits; use fetch-depth: 0.');
 const token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN||'';
 if(requireGithub&&!token)throw new Error('GITHUB_TOKEN obrigatório para histórico completo de PRs.');
 const prs=token?await githubPullRequests(token):dedupeSortPrs(previous.pullRequests||[]);
 const commits=git.complete?git.records:dedupeSortCommits([...(previous.commits||[]),...git.records]);
 const mergedPathsBySha=new Map(commits.map(item=>[item.sha,item]));
 const prsWithScope=prs.map(pr=>{
  // PRs não mesclados não possuem caminhos confirmados no grafo Git;
  // metadados oficiais do GitHub (contagem etc.) continuam disponíveis.
  const references=commits.filter(commit=>commit.prNumber===pr.number);
  const merge=mergedPathsBySha.get(pr.mergeCommitSha);
  if(merge&&!references.some(commit=>commit.sha===merge.sha))references.push(merge);
  const found=[...new Set(references.flatMap(item=>item.changedPaths||[]))];
  return {...pr,changedPaths:found.slice(0,24),
   pathsTruncated:found.length>24||references.some(item=>item.pathsTruncated===true)||
    (Boolean(found.length)&&typeof pr.files==='number'&&pr.files>found.length),
   scopeSource:found.length?'git-commit':'not-confirmed'};
 });
 const payload={
  schemaVersion:1,repository:REPOSITORY,
  generatedAt:typeof previous.generatedAt==='string'?previous.generatedAt:null,
  coverage:{
   commitsComplete:git.complete||previous.coverage?.commitsComplete===true,
   pullRequestsComplete:token?true:previous.coverage?.pullRequestsComplete===true,
   commitsSource:git.complete?'git-full':previous.coverage?.commitsSource||'snapshot',
   pullRequestsSource:token?'github-rest':previous.coverage?.pullRequestsSource||'snapshot',
   changeFilesComplete:git.filesComplete===true,
   changeFilesSource:git.filesComplete?'git-changed-paths':'partial-or-unavailable',
   note:'Commits presentes nas refs acessíveis; PRs abertos, fechados e mesclados. Merge/commit não comprova deploy.'
  },
  commits,pullRequests:prsWithScope
 };
 const writeStatus=(source)=>{
  const values={
   repository:REPOSITORY,generatedAt:source.generatedAt,
   commits:source.commits.length,pullRequests:source.pullRequests.length,
   commitsComplete:source.coverage.commitsComplete,pullRequestsComplete:source.coverage.pullRequestsComplete,
   changeFilesComplete:source.coverage.changeFilesComplete,
   commitsWithFileScope:source.commits.filter(item=>item.filesChanged!==null).length,
   prsWithConfirmedFileScope:source.pullRequests.filter(item=>item.scopeSource==='git-commit').length,
   oldestCommit:source.commits.at(-1)?.committedAt||null,
   newestCommit:source.commits[0]?.committedAt||null,
   oldestPrNumber:source.pullRequests.at(-1)?.number||null,
   newestPrNumber:source.pullRequests[0]?.number||null,
   prsWithCreationDate:source.pullRequests.filter(p=>Boolean(p.createdAt)).length,
   prsWithFileCounts:source.pullRequests.filter(p=>p.files!==null).length,
   prsMerged:source.pullRequests.filter(p=>p.state==='merged').length,
   prsOpen:source.pullRequests.filter(p=>p.state==='open').length,
   prsClosedWithoutMerge:source.pullRequests.filter(p=>p.state==='closed').length
  };
  const path=resolve(STATUS_OUTPUT);
  const data=JSON.stringify(values,null,2)+'\n';
  if(!existsSync(path)||readFileSync(path,'utf8')!==data){
   mkdirSync(dirname(path),{recursive:true});writeFileSync(path,data,'utf8');
  }
 };
 // Não gera commits redundantes apenas pela passagem do tempo.
 const same=JSON.stringify(payload)===JSON.stringify({...previous,generatedAt:payload.generatedAt});
 if(same){writeStatus(previous);return {changed:false,commits:commits.length,prs:prs.length,coverage:payload.coverage};}
 payload.generatedAt=new Date().toISOString();
 mkdirSync(dirname(location),{recursive:true});
 writeFileSync(location,JSON.stringify(payload,null,2)+'\n','utf8');
 writeStatus(payload);
 return {changed:true,commits:commits.length,prs:prs.length,coverage:payload.coverage};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const result=await generate({requireGithub:process.argv.includes('--require-github')});console.log('Histórico GitHub:',result);}
 catch(error){console.error(error);process.exitCode=1;}
}

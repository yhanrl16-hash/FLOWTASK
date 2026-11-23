import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const file='.history-build/flowtask-history.json';
if(!existsSync(file)){
 console.log('Catálogo de integração ausente neste checkout; testes de parser são executados em githubHistory.test.mjs.');
 process.exit(0);
}
const history=JSON.parse(readFileSync(file,'utf8'));
assert.equal(history.schemaVersion,1);
assert.equal(history.repository,'yhanrl16-hash/FLOWTASK');
assert.ok(Array.isArray(history.commits));
assert.ok(Array.isArray(history.pullRequests));
assert.ok(history.coverage && typeof history.coverage.commitsComplete==='boolean');
assert.ok(typeof history.coverage.pullRequestsComplete==='boolean');
assert.equal(new Set(history.commits.map(commit=>commit.sha)).size,history.commits.length,'SHAs duplicados');
assert.equal(new Set(history.pullRequests.map(pr=>pr.number)).size,history.pullRequests.length,'PRs duplicados');
const validPaths=(paths,label)=>{
 assert.ok(Array.isArray(paths)&&paths.length<=24,label+': lista de arquivos excedeu 24');
 assert.equal(new Set(paths).size,paths.length,label+': caminhos duplicados');
 for(const path of paths){
  assert.ok(typeof path==='string'&&path.length>0&&path.length<=260&&!path.startsWith('/')&&!path.split('/').includes('..'),label+': caminho inseguro');
 }
};
if(history.coverage.changeFilesComplete){
 for(const commit of history.commits)assert.ok(Number.isSafeInteger(commit.filesChanged)&&commit.filesChanged>=0,
  'Commit sem quantidade auditada apesar da cobertura integral: '+commit.sha);
}
for(const pr of history.pullRequests){
 assert.ok(Number.isSafeInteger(pr.number)&&pr.number>0);
 assert.equal(pr.url,'https://github.com/yhanrl16-hash/FLOWTASK/pull/'+pr.number);
 assert.ok(['merged','open','closed','unknown'].includes(pr.state));
 if(pr.changedPaths!==undefined)validPaths(pr.changedPaths,'PR '+pr.number);
 if(pr.scopeSource!==undefined)assert.ok(['git-commit','not-confirmed'].includes(pr.scopeSource));
 assert.ok(!Object.hasOwn(pr,'body'),'Corpo privado do PR não deve ser publicado.');
 assert.ok(!Object.hasOwn(pr,'diff'),'Diff privado do PR não deve ser publicado.');
 if(history.coverage.pullRequestsComplete){
  assert.ok(pr.createdAt,'Data de criação do PR ausente: '+pr.number);
  assert.ok(['merged','open','closed'].includes(pr.state),'Estado PR incompleto: '+pr.number);
 }
}
for(const commit of history.commits){
 assert.match(commit.sha,/^[a-f0-9]{40}$/i);
 if(commit.changedPaths!==undefined)validPaths(commit.changedPaths,'Commit '+commit.sha);
 if(commit.filesChanged!==undefined&&commit.filesChanged!==null)
  assert.ok(Number.isSafeInteger(commit.filesChanged)&&commit.filesChanged>=0);
 if(commit.pathsTruncated===true)assert.ok(commit.changedPaths?.length===24||commit.filesChanged>24,
  'Sinalização inválida de caminhos resumidos');
 assert.equal(commit.url,'https://github.com/yhanrl16-hash/FLOWTASK/commit/'+commit.sha);
 if(history.coverage.commitsComplete){
  assert.ok(commit.committedAt,'Data do commit ausente: '+commit.sha);
  assert.ok(commit.authoredAt,'Data de autoria ausente: '+commit.sha);
 }
}
console.log('Catálogo validado: '+history.commits.length+' commits; '+history.pullRequests.length+' PRs; nenhuma duplicação.');

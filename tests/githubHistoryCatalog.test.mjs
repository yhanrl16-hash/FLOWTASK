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
for(const pr of history.pullRequests){
 assert.ok(Number.isSafeInteger(pr.number)&&pr.number>0);
 assert.equal(pr.url,'https://github.com/yhanrl16-hash/FLOWTASK/pull/'+pr.number);
 assert.ok(['merged','open','closed','unknown'].includes(pr.state));
 assert.ok(!Object.hasOwn(pr,'body'),'Corpo privado do PR não deve ser publicado.');
 assert.ok(!Object.hasOwn(pr,'diff'),'Diff privado do PR não deve ser publicado.');
 if(history.coverage.pullRequestsComplete){
  assert.ok(pr.createdAt,'Data de criação do PR ausente: '+pr.number);
  assert.ok(['merged','open','closed'].includes(pr.state),'Estado PR incompleto: '+pr.number);
 }
}
for(const commit of history.commits){
 assert.match(commit.sha,/^[a-f0-9]{40}$/i);
 assert.equal(commit.url,'https://github.com/yhanrl16-hash/FLOWTASK/commit/'+commit.sha);
 if(history.coverage.commitsComplete){
  assert.ok(commit.committedAt,'Data do commit ausente: '+commit.sha);
  assert.ok(commit.authoredAt,'Data de autoria ausente: '+commit.sha);
 }
}
console.log('Catálogo validado: '+history.commits.length+' commits; '+history.pullRequests.length+' PRs; nenhuma duplicação.');

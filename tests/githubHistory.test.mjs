import assert from 'node:assert/strict';
import {
 parseGitLog,prNumberFromSubject,normalizePr,dedupeSortPrs,dedupeSortCommits,
} from '../scripts/generate-github-history.mjs';

assert.equal(prNumberFromSubject('Merge pull request #248 from org/branch'),248);
assert.equal(prNumberFromSubject('fix: adjust layout (#247)'),247);
assert.equal(prNumberFromSubject('fix: unrelated logic'),null);
const sha='a'.repeat(40);
const other='b'.repeat(40);
const raw=[
 [sha,'', 'Developer','2026-10-20T18:24:00-03:00','Committer','2026-10-20T18:30:00-03:00','fix: correct total (#12)'].join('\x1f'),
 [other,sha,'Developer','2026-10-21T10:00:00Z','Committer','2026-10-21T10:05:00Z','Merge pull request #13 from main'].join('\x1f')
].join('\x1e')+'\x1e';
const commits=parseGitLog(raw);
assert.equal(commits.length,2);
assert.equal(commits[0].authoredAt,'2026-10-20T21:24:00.000Z');
assert.equal(commits[0].committedAt,'2026-10-20T21:30:00.000Z');
assert.equal(commits[0].prNumber,12);
assert.equal(commits[1].prNumber,13);
assert.deepEqual(commits[1].parents,[sha]);
assert.equal(dedupeSortCommits([...commits,...commits]).length,2);
assert.equal(dedupeSortCommits(commits)[0].sha,other);
const p=normalizePr({
 number:25,title:'Add finance validation',state:'closed',draft:false,
 created_at:'2026-10-20T12:00:00Z',updated_at:'2026-10-20T16:00:00Z',
 merged_at:'2026-10-20T15:00:00Z',closed_at:'2026-10-20T15:00:00Z',
 user:{login:'tester'},head:{ref:'feature/test',sha},base:{ref:'main'},
 merge_commit_sha:other,commits:2,changed_files:4,additions:11,deletions:8
});
assert.equal(p.state,'merged');
assert.equal(p.createdAt,'2026-10-20T12:00:00.000Z');
assert.equal(p.mergedAt,'2026-10-20T15:00:00.000Z');
assert.equal(p.files,4);
assert.equal(p.author,'tester');
assert.equal(dedupeSortPrs([p,p]).length,1);
assert.equal(normalizePr({number:0}),null);
assert.equal(normalizePr({number:30,title:'Unmerged',state:'closed'}).state,'closed');
assert.equal(normalizePr({number:31,title:'Pending',state:'open'}).state,'open');
console.log('Histórico: datas com fuso, PRs abertos/fechados/mesclados, SHA e deduplicação OK.');

// A publicação privada exige também a validação dos protocolos.
await import('./editorProtocol.test.mjs');

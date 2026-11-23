import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseChangedFileLog} from '../scripts/generate-github-history.mjs';

const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40);
const raw=[
 '\x1e'+a+'\n\nsrc/components/NotesView.tsx\nsrc/index.css\nsrc/components/NotesView.tsx\n',
 '\x1e'+b+'\n\nsrc/components/GitHistoryView.tsx\ndocs/HISTORICO_TECNICO_GITHUB.md\n',
 '\x1e'+c+'\n\n',
].join('');
const parsed=parseChangedFileLog(raw,1);
assert.equal(parsed.size,3,'Todos os commits, inclusive os sem arquivos, são analisados');
assert.equal(parsed.get(a)?.filesChanged,2,'Não duplicar caminhos do mesmo commit');
assert.deepEqual(parsed.get(a)?.changedPaths,['src/components/NotesView.tsx']);
assert.equal(parsed.get(a)?.pathsTruncated,true,'Indicar lista truncada, nunca total fictício');
assert.equal(parsed.get(c)?.filesChanged,0);
assert.equal(parsed.get(c)?.pathsTruncated,false);
assert.equal(parseChangedFileLog('\x1e'+a+'\n../secrets.env\n\n').get(a)?.filesChanged,0,
 'Nunca incluir caminhos fora da raiz do repositório');

const generator=readFileSync('scripts/generate-github-history.mjs','utf8');
assert.match(generator,/--diff-merges=first-parent/,'Auditar mudanças introduzidas por merges');
assert.match(generator,/--root/,'Inclui arquivos do commit inicial');
assert.match(generator,/records.every\(item=>fileMap.has\(item.sha\)\)/,
 'Cobertura de arquivos não pode ser marcada integral sem todos os commits');
assert.match(generator,/scopeSource:found.length\?'git-commit':'not-confirmed'/,
 'Escopo do PR nunca deve ser inventado');

const workflow=readFileSync('.github/workflows/update-github-history.yml','utf8');
assert.match(workflow,/Auditar suíte geral sem ocultar falhas/);
assert.match(workflow,/continue-on-error: true/);
assert.match(workflow,/Validar histórico, TypeScript e build \(bloqueante\)/);
for(const task of [
 'node tests/githubHistory.test.mjs',
 'node tests/githubHistoryCatalog.test.mjs',
 'node tests/githubHistoryAccess.test.mjs',
 'npm run lint',
 'npm run build',
 'publish-github-history-to-firestore.mjs',
]){
 assert.ok(workflow.includes(task),'Validação essencial ausente: '+task);
}
assert.ok(workflow.indexOf('Validar histórico, TypeScript e build')<
 workflow.indexOf('Publicar histórico protegido'),
 'Publicar somente após validação bloqueante');
assert.doesNotMatch(readFileSync('src/services/githubHistory.ts','utf8'),/api\.github\.com/,
 'O frontend não deve consultar GitHub privado nem incluir token');

const view=readFileSync('src/components/GitHistoryView.tsx','utf8');
assert.match(view,/Arquivos identificados no Git/);
assert.match(view,/Áreas com alterações identificadas/);
assert.match(view,/Escopo não identificado|HISTORY_UNKNOWN_AREA/);
console.log('Histórico: commits completos, caminhos identificados, PRs sem inferência e publicação privada independente verificados.');

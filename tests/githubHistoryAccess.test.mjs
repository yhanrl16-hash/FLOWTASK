import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';

const rules=readFileSync('firestore.rules','utf8');
const view=readFileSync('src/components/GitHistoryView.tsx','utf8');
const reader=readFileSync('src/services/githubHistory.ts','utf8');
const generator=readFileSync('scripts/generate-github-history.mjs','utf8');
const publisher=readFileSync('scripts/publish-github-history-to-firestore.mjs','utf8');
const workflow=readFileSync('.github/workflows/update-github-history.yml','utf8');
const pkg=JSON.parse(readFileSync('package.json','utf8'));

assert.match(rules,/match \/flowtaskGithubHistory\/\{documentId\}/);
assert.match(rules,/match \/flowtaskGithubHistory\/\{documentId\} \{[\s\S]*?allow get: if active\(\);[\s\S]*?allow list, create, update, delete: if false;/);
assert.match(view,/fetchSecureGithubHistory\(\)/);
assert.doesNotMatch(view,/fetch\(['"]\/flowtask-history\.json/);
assert.match(reader,/getDocFromServer/);
assert.match(reader,/meta\.generation/);
assert.match(publisher,/FIREBASE_SERVICE_ACCOUNT_FLOWTASK/);
assert.match(publisher,/const COLLECTION='flowtaskGithubHistory'/);
assert.match(workflow,/npm run check/);
assert.match(workflow,/publish-github-history-to-firestore\.mjs/);
assert.match(generator,/const OUTPUT='\.history-build\/flowtask-history\.json'/);
assert.equal(pkg.scripts.build,'vite build');
assert.equal(existsSync('public/flowtask-history.json'),false,'Dados de repositório privado não devem ficar em public/');
assert.equal(existsSync('public/flowtask-history-status.json'),false);
assert.match(readFileSync('.gitignore','utf8'),/\.history-build\//);
console.log('Segurança do histórico: Firestore autorizado, build sem catálogo público e integridade de geração OK.');

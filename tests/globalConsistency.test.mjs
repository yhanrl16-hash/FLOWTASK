import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkGlobalConsistency} from '../scripts/check-global-consistency.mjs';

const report=checkGlobalConsistency();
assert.deepEqual(report.errors,[],'Sistema Corrente: fontes e contratos obrigatórios precisam permanecer coerentes');
const manifest=report.manifest;
assert.equal(manifest.mode,'corrente');
assert.ok(manifest.domains.length>=5);
assert.ok(manifest.domains.some(d=>d.id==='process'&&d.sources.includes('src/App.tsx')));
assert.ok(manifest.domains.some(d=>d.id==='notes'));
assert.ok(manifest.domains.some(d=>d.id==='visual-contrast'));
for(const domain of manifest.domains){
 assert.ok(domain.sources.length>0&&domain.consumers.length>0,'Domínio sem fonte e consumidores: '+domain.id);
 assert.ok(domain.instructions.length>30,'Domínio sem orientação operacional: '+domain.id);
}
const agents=readFileSync('AGENTS.md','utf8');
const guide=readFileSync('docs/MODO_CORRENTE.md','utf8');
const about=readFileSync('src/components/AboutAppView.tsx','utf8');
const pkg=JSON.parse(readFileSync('package.json','utf8'));
const workflow=readFileSync('.github/workflows/verify-build.yml','utf8');
assert.match(agents,/2\.2\. SISTEMA CORRENTE/);
assert.match(agents,/check-global-consistency/);
assert.match(guide,/C-O-R-R-E-N-T-E/);
assert.match(guide,/fonte única|fonte canônica/i);
assert.match(guide,/campos adicionais|customFields/);
assert.match(guide,/não garant|não existe mecanismo/i);
assert.match(about,/Sistema Corrente/);
assert.match(about,/docs\/MODO_CORRENTE\.md/);
assert.equal(pkg.scripts['check:consistency'],'node scripts/check-global-consistency.mjs');
assert.match(pkg.scripts.check,/check:consistency/);
assert.match(workflow,/npm run check:consistency/);
const main=readFileSync('src/main.tsx','utf8');
assert.match(main,/startGlobalContrastGuard/);
console.log('Sistema Corrente: contrato, ponteiros dos agentes, fonte única, CI e tela Sobre verificados.');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getProcessCategoryEmblem} from '../src/utils/processCategoryEmblem.ts';

const categories=[
  ['Distrato Unilateral','unilateral.webp'],
  ['Distrato Bilateral','bilateral.webp'],
  ['Acordo Jurídico','juridico.webp'],
];
for(const [category,file] of categories){
  const emblem=getProcessCategoryEmblem(category);
  assert.equal(emblem?.src,'/process-emblems/'+file);
  assert.ok(emblem.label.includes(category));
  const asset=readFileSync('public'+emblem.src);
  assert.equal(asset.subarray(0,4).toString(),'RIFF');
  assert.equal(asset.subarray(8,12).toString(),'WEBP');
  assert.ok(asset.length<100*1024,'Miniatura leve');
}
for(const category of [undefined,null,'','Desconhecido','constructor','__proto__']){
  assert.equal(getProcessCategoryEmblem(category),undefined);
}
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(list,/<ProcessCategoryEmblem category=\{task\.category\} size="list"\/>\s*\{processHub\?<button[^\n]+\{taskNameWithSale\(task\)\}/);
assert.match(detail,/<div className="ft-fusion-tools" aria-label="Controles à esquerda"><ProcessCategoryEmblem category=\{task\.category\} size="detail"\/>\{leftTools\.map/);
const emblem=readFileSync('src/components/ProcessCategoryEmblem.tsx','utf8');
assert.match(emblem,/alt=\{emblem\.label\}/);
assert.match(emblem,/if\(!emblem\)return null;/);
assert.match(emblem,/shrink-0/);
console.log('Emblemas: mapeamento das três categorias, fallback seguro, ativos, acessibilidade e pontos de inserção aprovados.');

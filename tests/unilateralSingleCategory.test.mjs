import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const catalog=readFileSync('src/services/formCatalog.ts','utf8');
const categoryDeclaration=catalog.match(/export const CATEGORIES: ProcessCategory\[\] = \[(.*?)\];/s);
assert.ok(categoryDeclaration,'O catálogo central de categorias deve existir.');
const CATEGORIES=[...categoryDeclaration[1].matchAll(/'([^']+)'/g)].map(match=>match[1]);

assert.equal(CATEGORIES.filter(c=>c==='Distrato Unilateral').length,1,'Unilateral must exist as exactly one process category');
assert.equal(new Set(CATEGORIES).size,CATEGORIES.length,'Process category catalog must have no duplicates');
assert.deepEqual(CATEGORIES,['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'],
 'Do not invent subcategories or change the persisted category values');
for(const p of ['src/components/NewProcessModal.tsx','src/components/EditProcessModal.tsx']){
 const src=readFileSync(p,'utf8');
 assert.match(src,/CATEGORIES\.map\(\(id\)/,`Category options in ${p} must use a single catalog`);
 assert.ok(src.includes('setCategory(cat.id)'), 'The selected category remains the canonical process value');
}
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.match(list,/filterCategory === 'Distrato Unilateral'/,'Filter preserves the canonical unilateral category');
console.log('Distrato Unilateral: uma categoria canônica no cadastro, edição e filtro.');

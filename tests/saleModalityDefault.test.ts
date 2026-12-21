import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {DEFAULT_SALE_MODALITY,effectiveSaleModality,withDefaultSaleModality,saleModalityLabel} from '../src/utils/saleModality';

const synthetic={id:'synthetic',category:'Distrato Unilateral',enterprise:'B1E02',companySpe:'Empresa sintética',priority:'normal',distratoData:{totalPaidValue:12345},customFields:{Venda:'123'}} as unknown as ProcessTask;
assert.equal(DEFAULT_SALE_MODALITY,'spe');
for(const category of ['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const){
 for(const enterprise of ['B1E02','PG2','A3',''] as const){
  const task={...synthetic,category,enterprise};const before=JSON.stringify(task);
  assert.equal(effectiveSaleModality(task),'spe');
  const created=withDefaultSaleModality(task);
  assert.deepEqual(created,{...task,saleModality:'spe'});
  assert.equal(JSON.stringify(task),before,'Leitura não grava nem modifica processo legado');
  for(const saleModality of ['intermediacao','spe'] as const){
   const classified={...task,saleModality};
   assert.equal(effectiveSaleModality(classified),saleModality);
   assert.equal(withDefaultSaleModality(classified),classified,'Preservar classificação explícita e demais campos');
  }
 }
}
assert.equal(saleModalityLabel(undefined),'Venda SPE (padrão, sem modalidade registrada)');
assert.equal(saleModalityLabel('intermediacao'),'Intermediação (Comissão)');
assert.equal(saleModalityLabel('spe'),'Venda SPE');
const view=readFileSync('src/components/ProcessClientTab.tsx','utf8');
assert.match(view,/effectiveSaleModality\(task\)/);
assert.match(view,/value=\{saved\}/);
assert.match(view,/value="intermediacao">Intermediação \(Comissão\)/);
assert.match(view,/value="spe">Venda SPE/);
assert.match(view,/await onSave\(task,value\)/);
const service=readFileSync('src/services/processIdentity.ts','utf8');
assert.match(service,/createProcessesWithIdentity[\s\S]+?\.map\(withDefaultSaleModality\)[\s\S]+?tx\.set\(refs\[i\]/);
assert.equal((service.match(/\.map\(withDefaultSaleModality\)/g)||[]).length,1,'Aplicar só na criação de processo novo');
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/baseline\.saleModality!==expected\.saleModality/);
assert.match(app,/saleModalityLabel\(baseline\.saleModality\)/);
assert.match(app,/committed\.saleModality!==value/);
console.log('Venda SPE padrão em todas as categorias e obras; escolhas explícitas e dados legados preservados.');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AUTHORSHIP_DOCUMENTS,buildAuthorshipDocument} from '../src/utils/authorshipDocuments';
assert.equal(AUTHORSHIP_DOCUMENTS.length,2);
for(const item of AUTHORSHIP_DOCUMENTS){
 const doc=buildAuthorshipDocument(item.id,new Date('2026-12-06T15:00:00Z'));
 assert.ok(doc.getNumberOfPages()>=1&&doc.getNumberOfPages()<=4);
 assert.equal(doc.output().slice(0,5),'%PDF-');
 assert.ok(item.filename.endsWith('.pdf'));
}
const source=readFileSync('src/utils/authorshipDocuments.ts','utf8');
assert.ok(source.includes('Minuta não assinada'));
assert.ok(source.includes('sem afirmar titularidade patrimonial exclusiva'));
assert.ok(source.includes('não emitido pelo INPI'));
const view=readFileSync('src/components/AboutAppView.tsx','utf8');
assert.ok(view.includes('AUTHORSHIP_DOCUMENTS.map')&&view.includes('downloadDocument(item.id)'));
assert.ok(view.includes('Nenhum certificado oficial foi disponibilizado'));
assert.ok(view.includes('!confirmed && !acceptedHere'));
console.log('Documentos institucionais: geração PDF, ressalvas e preservação do aceite.');

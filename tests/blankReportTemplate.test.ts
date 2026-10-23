import assert from 'node:assert/strict';
import {
  BLANK_REPORT_CATEGORIES, BLANK_REPORT_TYPES,
  buildBlankReportPdf,
} from '../src/utils/blankReportTemplate';

const pdfs:string[]=[];
for(const report of BLANK_REPORT_TYPES){
 for(const category of BLANK_REPORT_CATEGORIES){
  const doc=buildBlankReportPdf(report.id,category.id);
  const binary=doc.output();
  assert.ok(binary.startsWith('%PDF-'),`${report.id}/${category.id}: arquivo PDF válido`);
  assert.ok(doc.getNumberOfPages()>=1,'deve ter pelo menos uma página');
  assert.ok(binary.length>3000,'deve incluir tabelas e campos do formulário');
  assert.ok(!binary.includes('R$ 0,00'),'nenhum valor fictício zero deve ser incluído nos campos');
  assert.ok(!binary.includes('Cliente de teste'),'não deve conter dados de exemplos');
  pdfs.push(`${report.id} / ${category.id} (${doc.getNumberOfPages()} pág.)`);
 }
}
assert.throws(()=>buildBlankReportPdf('inválido' as never,'geral'),/inválido/);
assert.throws(()=>buildBlankReportPdf('completo','inválido' as never),/inválido/);
const template=buildBlankReportPdf('completo','Distrato Bilateral');
assert.ok(template.getNumberOfPages()>=2,'modelo completo precisa conter seções financeiras e checklist');
console.log('PDFs vazios validados sem dados reais:',pdfs.join(', '));

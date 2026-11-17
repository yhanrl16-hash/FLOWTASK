import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_CONFERENCE_DOCUMENTS,DEFAULT_CONFERENCE_RULES} from '../src/components/CancelamentoAdminTab';
import {REVIEW_RULE_IDS_BY_DOCUMENT,reviewRulesForDocument} from '../src/utils/reviewDocumentChecks';

const docs=DEFAULT_CONFERENCE_DOCUMENTS.filter(doc=>doc.id!=='doc-13');
const rules=DEFAULT_CONFERENCE_RULES;
const assigned=docs.flatMap(doc=>reviewRulesForDocument(doc.id,rules).map(rule=>rule.id));

assert.equal(docs.length,12,'Mantém os 12 documentos comuns; CAPYS continua separado');
assert.equal(assigned.length,rules.length,'Todos os 10 critérios do bloco 2 estão vinculados a documentos');
assert.deepEqual([...new Set(assigned)].sort(),rules.map(rule=>rule.id).sort(),
  'Cada conferência deve manter um único vínculo para não duplicar a checagem');
assert.ok(!REVIEW_RULE_IDS_BY_DOCUMENT['doc-13'],'CAPYS não deve deixar a etapa final');
assert.deepEqual(reviewRulesForDocument('doc-2',rules).map(rule=>rule.id),['conf-7','conf-8'],
  'Tela do distrato deve conferir gravação e rubricas');
assert.deepEqual(reviewRulesForDocument('doc-3',rules).map(rule=>rule.id),['conf-1','conf-9'],
  'Extrato da comissão deve conferir venda e SPC');
assert.equal(reviewRulesForDocument('doc-6',rules).length,0,
  'Documento sem regra específica continua com a confirmação documental individual');
assert.equal(reviewRulesForDocument('doc-1',rules.filter(rule=>rule.id!=='conf-10')).length,0,
  'Critérios não registrados nunca devem ser inventados');
assert.equal(reviewRulesForDocument('doc-5',rules.filter(rule=>rule.ruleCategory!=='vistoria')).length,0,
  'Não expor regra de vistoria quando inaplicável ao processo bilateral');

const source=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const from=source.indexOf('{regularConferenceDocs.map((doc, idx) => {');
const until=source.indexOf('{/* OK 2. CONFERÊNCIAS DO PROCESSO */}',from);
const section=source.slice(from,until);
assert.ok(from>=0&&until>from,'Seção documental deve existir');
assert.match(source,/grid grid-cols-1 md:grid-cols-2 gap-3/,
  'Os documentos precisam permanecer distribuídos em duas colunas');
assert.match(section,/const relatedRules=reviewRulesForDocument\(doc.id,conferenceRules\)/,
  'Critérios vinculados aos mesmos dados do bloco 2');
assert.match(section,/<fieldset className="mt-3/,
  'Cada cartão documental tem uma área de verificações');
assert.match(section,/Itens a conferir neste documento/);
assert.match(section,/aria-label=\{`Confirmar conferência do documento \$\{doc.name\}`\}/);
assert.match(section,/checked=\{isChecked\}/,
  'Marcação original do documento permanece sincronizada');
assert.match(section,/onChange=\{\(\)=>handleToggleDoc\(doc.id\)\}/);
assert.match(section,/relatedRules.map\(rule=>\{/);
assert.match(section,/checked=\{Boolean\(rule.checked\)\}/,
  'Marcar no documento reflete a mesma regra salva em conferenceData.rules');
assert.match(section,/onChange=\{\(\)=>handleToggleRule\(rule.id\)\}/,
  'Mesma ação do bloco 2, sem novo campo financeiro ou administrativo');
assert.match(section,/disabled=\{!canEdit \|\| Boolean\(rule.notApplicable\) \|\| Boolean\(isNotApp\)\}/,
  'Respeitar visualização e documentos/regras dispensados');
assert.match(source,/<ProcessStandardCommentCard purpose="capys"/,
  'Comentário CAPYS preservado como etapa final');
assert.equal((source.match(/Itens a conferir neste documento/g)||[]).length,1,
  'Utilizar modelo único de checklist dentro de cada cartão, sem duplicar código');
console.log('Revisão: 12 cartões em 2 colunas, 10 regras vinculadas, estados únicos, dispensas e CAPYS OK.');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
const tests={
  pending:'ft-review-state-text--pending',
  completed:'ft-review-state-text--complete',
  waived:'ft-review-state-text--waived',
};
for (const selector of Object.values(tests)) {
  assert.match(source,new RegExp(selector),'Revisão precisa diferenciar texto pendente, concluído e dispensado');
  assert.match(css,new RegExp('\\.flowtask-process \\.ft-review-audit \\.'+selector),
    'Estado textual deve ter estilo explícito e limitado à Revisão');
}
for(const [state,color] of [
  ['pending','#fca5a5'],
  ['complete','#86efac'],
  ['waived','#cbd5e1'],
] as const){
  assert.ok(css.includes('.ft-review-state-text--'+state+' {'),state+' possui regra CSS');
  assert.ok(css.includes('color:'+color+' !important;'),state+' possui a cor esperada');
}
assert.ok(css.includes('background-color:rgba(15,23,42,.96)'),'Fundo do texto é legível nas aparências clara e escura');
assert.ok(source.includes("mode==='review'?'ft-review-audit'"),'Regra limitada à Revisão');
assert.ok(source.includes("id: 'conf-9'"),'Item 9 permanece identificável');
assert.ok(source.includes('title: REVIEW_SPC_TITLE'),'Item 9 usa texto correto');
assert.ok(source.includes('Verificar se o cliente está incluído no SPC quando a comissão estiver em aberto.'),'Texto SPC correto');
assert.ok(source.includes('Serviço de Proteção ao Crédito (SPC)'),'Explicação SPC correta');
assert.ok(source.includes("rule.id==='conf-9'"),'Dados legados recebem texto correto');
assert.ok(source.includes('...rule,title:REVIEW_SPC_TITLE,description:REVIEW_SPC_DESCRIPTION'),
 'Não perder conclusão, dispensa ou identificadores salvos');
assert.ok(source.includes("ruleCategory: 'spe_comissao'"),'Identificador histórico mantido');
const ruleStart=source.indexOf('{relatedRules.map(rule=>{');
const ruleEnd=source.indexOf('{relatedRules.length===0',ruleStart);
assert.ok(ruleStart>=0&&ruleEnd>ruleStart,'Conferências devem existir dentro de cada documento');
const ruleSection=source.slice(ruleStart,ruleEnd);
assert.ok(ruleSection.includes('ft-review-state-text--pending'),'Regras pendentes vermelhas');
assert.ok(ruleSection.includes('ft-review-state-text--complete'),'Regras concluídas verdes');
assert.ok(source.includes("blockReviewed?'ft-review-state-text--complete'"),'Bloqueio conferido verde');
assert.ok(source.includes("hasClientBlockChecked?'ft-review-state-text--complete'"),'Consulta marcada verde, resultado pendente separado');
assert.ok(source.includes("isDocumentConforme(capysConferenceDoc)?'ft-review-state-text--complete'"),
 'CAPYS conferido verde');
console.log('Revisão: pendente vermelho, concluído verde, dispensado neutro, item 9 SPC e legados preservados.');

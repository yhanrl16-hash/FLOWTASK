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
assert.match(css,/ft-review-state-text--pending\\s*\\{[\\s\\S]*?color:#fca5a5 !important/);
assert.match(css,/ft-review-state-text--complete\\s*\\{[\\s\\S]*?color:#86efac !important/);
assert.match(css,/ft-review-state-text--waived\\s*\\{[\\s\\S]*?color:#cbd5e1 !important/);
assert.match(css,/background-color:rgba\\(15,23,42,\\.96\\)/,'Texto possui contraste próprio nas aparências clara e escura');
assert.match(source,/mode==='review'\\?'ft-review-audit'/,'Cores aplicadas somente na Revisão');
assert.match(source,/id: 'conf-9',[\\s\\S]*?title: REVIEW_SPC_TITLE/,'Item 9 usa texto corrigido');
assert.match(source,/const REVIEW_SPC_TITLE = 'Verificar se o cliente está incluído no SPC quando a comissão estiver em aberto\\.'/);
assert.match(source,/REVIEW_SPC_DESCRIPTION = 'Conferir a inclusão do cliente no Serviço de Proteção ao Crédito \\(SPC\\)/);
assert.match(source,/rule\\.id==='conf-9'\\s*\\? \\{\\.\\.\\.rule,title:REVIEW_SPC_TITLE,description:REVIEW_SPC_DESCRIPTION\\}/,
  'Conferências antigas exibem SPC sem perder o checked nem o ID estável');
assert.match(source,/ruleCategory: 'spe_comissao'/,'Identificador histórico mantido por compatibilidade');
const ruleSection=source.slice(source.indexOf('{conferenceRules.filter('),source.indexOf('{/* Detalhes Contextuais Integrados'));
assert.match(ruleSection,/ft-review-state-text--pending/);
assert.match(ruleSection,/ft-review-state-text--complete/);
assert.match(source,/blockReviewed\\?'ft-review-state-text--complete'/);
assert.match(source,/consultationReviewed\\?'ft-review-state-text--complete'/);
assert.match(source,/isDocumentConforme\\(capysConferenceDoc\\)\\?'ft-review-state-text--complete'/);
console.log('Revisão: pendente vermelho, concluído verde, dispensado neutro, item 9 SPC e legados preservados.');

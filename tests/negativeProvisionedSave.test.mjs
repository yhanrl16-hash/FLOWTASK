import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const create=readFileSync('src/components/NewProcessModal.tsx','utf8');
const edit=readFileSync('src/components/EditProcessModal.tsx','utf8');
const summary=readFileSync('src/components/FinancialSummary.tsx','utf8');
const rules=readFileSync('src/utils/financialSummary.ts','utf8');

for(const [view,source] of [['cadastro',create],['edição',edit]]){
 assert.doesNotMatch(source,/if\s*\(\s*finalSummary\.provisioned\s*<\s*0\s*\)\s*\{/,
  'Saldo negativo não pode bloquear '+view);
 assert.match(source,/buildFinancialSummary\(/,'Usar cálculo financeiro canônico em '+view);
 assert.match(source,/validateRetentionBreakdown\(/,'Manter validação de retenção em '+view);
}
assert.match(summary,/summary\.accountingBalance<0&&<p role="status"/,'Aviso informativo sobre limite zero');
assert.match(summary,/Provisionado limitado a R\$ 0,00/,'Restituição não deve apresentar saldo negativo');
assert.doesNotMatch(summary,/Esse valor não pode ser salvo/);
assert.match(rules,/O provisionado final jamais é negativo/,'Documentar mínimo zero sem apagar saldo contábil');
console.log('Saldo negativo: cadastro e edição sem bloqueio; cálculos e avisos preservados.');

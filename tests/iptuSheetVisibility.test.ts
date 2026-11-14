import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.match(source,/useSessionDraftState<'pending'\|'yes'\|'no'>\(userId,draftScope,'iptuSheetChoice','pending'\)/,
 'A pergunta começa sem resposta, independente de valor financeiro');
assert.match(source,/Há IPTU para calcular neste processo\?/,'A pergunta sobre IPTU aparece antes da ficha');
assert.match(source,/iptuSheetChoice==='yes'&&<IptuPeriodFields/,
 'A ficha inteira só é montada com resposta afirmativa');
assert.match(source,/iptuSheetChoice==='no'&&\(iptuRevenueItems\.length>0/,
 'Dados de IPTU existentes são sinalizados ao ocultar a ficha');
assert.doesNotMatch(source,/setIptuRevenueItems\(\[\]\).*setIptuSheetChoice\('no'\)/,
 'Ocultar não pode apagar receitas');
const gate=source.indexOf('Há IPTU para calcular neste processo?');
const sheet=source.indexOf("iptuSheetChoice==='yes'&&<IptuPeriodFields");
assert.ok(gate>=0&&sheet>gate,'A pergunta antecede a ficha');
console.log('IPTU: exibição sob confirmação, sem alteração automática dos lançamentos.');

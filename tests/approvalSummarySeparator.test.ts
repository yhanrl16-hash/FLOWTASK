import assert from 'node:assert/strict';
import {generateApprovalProcessesSummary} from '../src/utils/approvalProcessSummary';
import type {ProcessTask} from '../src/types';

const task=(id:string,name:string)=>({
 id,category:'Distrato Unilateral',priority:'normal',clientId:id,
 clientName:name,quadra:'06',lote:'07',loteamento:'Jardim dos Ipês (B1)',
 customFields:{},customFieldLabels:{},
}) as ProcessTask;
const a=task('221691','Emerson Barbosa da Silva');
const b=task('191878','Uarnem Ferreira de Andrade Júnior');
const c=task('218520','Erismar Silva Santos');
const separator='.'.repeat(72);
assert.equal(generateApprovalProcessesSummary([]),'','Sem processos não há separador');
const single=generateApprovalProcessesSummary([a]);
assert.ok(single.startsWith('RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO\n\nPRIORIDADE NORMAL\n\nPROCESSO DE DISTRATO UNILATERAL\n\n1. ID:'),'Primeiro processo começa em 1 após o título do grupo de prioridade');
assert.ok(single.includes('ID: 221691'),'O texto mantém o processo');
assert.ok(!single.includes(separator),'Um processo não recebe linha extra');
const combined=generateApprovalProcessesSummary([a,b,c,b]);
assert.equal(combined.split(separator).length-1,2,'Exatamente uma linha pontilhada entre cada par de processos únicos');
assert.equal((combined.match(/PRIORIDADE NORMAL/g)||[]).length,1,'Não repetir prioridade por processo');
assert.equal((combined.match(/^PROCESSO DE DISTRATO UNILATERAL$/gm)||[]).length,1,'Não repetir tipo por processo');
assert.match(combined,/\n\n1\. ID:/);
assert.match(combined,/\n\n2\. ID:/);
assert.match(combined,/\n\n3\. ID:/);
assert.doesNotMatch(combined,/4\. ID:/,'Não numerar duas vezes um ID repetido');
assert.ok(combined.indexOf('221691')<combined.indexOf('191878')&&combined.indexOf('191878')<combined.indexOf('218520'),'Ordem original preservada');
assert.ok(combined.includes('\n\n'+separator+'\n\n'),'Separador também faz parte do texto copiável');
assert.equal(combined.split('ID: 191878').length-1,1,'Processos duplicados não reaparecem');
assert.ok(!combined.endsWith(separator),'Não acrescenta separador após o último processo');
assert.deepEqual([a,b,c].map(t=>t.clientName),['Emerson Barbosa da Silva','Uarnem Ferreira de Andrade Júnior','Erismar Silva Santos'],'Gerador não altera tarefas');
console.log('Resumo de aprovação: separação pontilhada, ordem e deduplicação preservadas.');

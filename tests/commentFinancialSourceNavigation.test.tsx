import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {ClickableFinancialText} from '../src/components/ClickableFinancialText';
import {FinancialSummary} from '../src/components/FinancialSummary';
import {financialAmountOrigin,parseBrazilianCurrency} from '../src/utils/financialAmountNavigation';
import {financialCommentValues,renderProcessFinancialComment} from '../src/utils/financialCommentTemplates';
import {canonicalCommentRefund,deriveProcessCommentSchedule,commentFinancialDiscrepancies} from '../src/utils/commentProcessBindings';

const task={
 id:'id',processNumber:'PROC-2026-0042',category:'Distrato Bilateral',clientName:'CLIENTE DE TESTE',
 quadra:'06',lote:'03',loteamento:'Jardim Verde',
 distratoData:{totalPaidAmount:1500,calculatedRetentionAmount:500,retentionPercentage:33.333,totalToReceive:1000},
 adminCancellationData:{refundBaseAmount:1000,refundDeductions:[{id:'d',installment:'1',amount:200}]},
 payment:{amount:600},
 installmentMaintenance:{totalAmount:800,count:2,fixedCents:{},rows:[{number:1,amountCents:40000,isFixed:false},{number:2,amountCents:40000,isFixed:false}]},
} as unknown as ProcessTask;
const official=buildFinancialSummary(task).provisioned;
assert.equal(official,800);
assert.equal(canonicalCommentRefund(task),official,'O valor para comentários deve ser calculado pelo mesmo motor do Resumo');
const schedule=deriveProcessCommentSchedule(task);
assert.equal(schedule.count,2);
assert.match(schedule.description,/PARC\. 01 DE R\$ 400,00/);
assert.equal(schedule.hasDueDates,false,'Não inventar vencimentos ausentes na Manutenção');
assert.ok(commentFinancialDiscrepancies(task).some(issue=>issue.includes('Pagamento registrado')),'Sinalizar valor isolado divergente');
const values=financialCommentValues(task);
assert.equal(values['VALOR TOTAL'],'800,00','O valor do resumo prevalece sobre cadastro de pagamento legado');
assert.equal(values['QUANTIDADE'],'2');
assert.equal(values['QUANTIDADE POR EXTENSO'],'DOIS');
const rendered=renderProcessFinancialComment(
 'PGTO DE [NOME DO TITULAR], NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]), EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. REF. IPTU/TAXAS ANO [ANO/PERÍODO], PARCELAS DESTINADAS AO IPTU/TAXAS: [PARCELAS DESTINADAS AO IPTU/TAXAS].',values,
 {hasDueDates:false});
assert.deepEqual(rendered.missing,[],'Campos fiscais opcionais não devem impedir a criação do comentário');
assert.match(rendered.text,/VALORES POR PARCELA/);
assert.doesNotMatch(rendered.text,/COM OS VENCIMENTOS|\[QUANTIDADE\]|\[ANO\/PERÍODO\]/);
assert.match(rendered.text,/800,00/);

const changed={...task,installmentMaintenance:{...task.installmentMaintenance!,totalAmount:900}};
assert.ok(deriveProcessCommentSchedule(changed).warning?.includes('valor a restituir'));
assert.equal(financialCommentValues(changed)['QUANTIDADE'],'','Parcelas divergentes não devem ser publicadas');
const removed=renderProcessFinancialComment('VALOR DE R$ [VALOR TOTAL], EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS].',financialCommentValues(changed));
assert.deepEqual(removed.missing,[],'Sem cronograma válido, a cláusula opcional é omitida');
assert.match(removed.text,/800,00/);

assert.equal(parseBrazilianCurrency('R$ 1.796,45'),1796.45);
assert.equal(financialAmountOrigin(task,800,'NO VALOR DE').tab,'admin');
assert.equal(financialAmountOrigin(task,400,'PARCELA 01 DE').tab,'maintenance');
assert.equal(financialAmountOrigin(task,200,'IPTU REF.').tab,'admin');
assert.equal(financialAmountOrigin(task,500,'RETENÇÃO:').tab,'distrato');
const textHtml=renderToStaticMarkup(<pre><ClickableFinancialText task={task} text="VALOR R$ 800,00; PARCELA R$ 400,00; IPTU R$ 200,00" onNavigate={()=>{}}/></pre>);
assert.equal((textHtml.match(/<button/g)||[]).length,3,'Todas as moedas devem permitir abrir a origem');
assert.ok(textHtml.includes('cursor-pointer'));
assert.ok(textHtml.includes('no-underline'));
assert.doesNotMatch(textHtml,/underline-offset-2/);
const summaryHtml=renderToStaticMarkup(<FinancialSummary source={task} onNavigateToSource={()=>{}}/>);
assert.match(summaryHtml,/Abrir origem de Total pago/);
assert.match(summaryHtml,/Abrir origem de Provisionado final/);
assert.ok(!summaryHtml.includes('underline-offset-2'),'Valores do Resumo não precisam de linha sublinhada');
const sources=['src/components/CommentGeneratorView.tsx','src/components/ProcessStandardCommentCard.tsx'].map(path=>readFileSync(path,'utf8'));
for(const source of sources){
 assert.ok(source.includes('<ClickableFinancialText'),'Comentários apresentam valores clicáveis');
 assert.ok(source.includes('renderProcessFinancialComment'),'Comentários omitem dados opcionais não cadastrados');
}
const distrato=readFileSync('src/components/DistratoScreenTab.tsx','utf8');
assert.ok(distrato.includes('openAmountOrigin'),'Cartões devem apontar aos campos da origem');
assert.ok(distrato.includes('scrollIntoView'),'O clique deve revelar o campo ou seção de cálculo');
assert.ok(distrato.includes('no-underline'));
console.log('Resumo ↔ comentários: valores iguais, parcelas validadas, campos opcionais omitidos e valores clicáveis sem sublinhado: OK.');

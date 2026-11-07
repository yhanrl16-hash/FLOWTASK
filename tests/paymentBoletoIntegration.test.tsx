import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import {defaultMunicipalFeeValues} from '../src/utils/municipalTransferFee';
import {buildPaymentBoletoName,boletoYearsFromPeriod,emptyPaymentBoletoFields,paymentBoletoAttempted,paymentBoletoValues,workCodeFromPaymentLoteamento} from '../src/utils/paymentBoletoName';
import type {ProcessTask} from '../src/types';

const task={id:'payment-boleto-test',clientName:'CLIENTE EXEMPLO',enterprise:'A5',quadra:'12',lote:'03'} as ProcessTask;
const payment={...defaultMunicipalFeeValues(task),descricaoTaxa:'IPTU E LIXO',ano:'2025 A 2026',dataPagamento:'2026-11-25'};
const base=emptyPaymentBoletoFields();
assert.equal(paymentBoletoAttempted(base),false,'Boleto não informado não altera os quatro comentários originais.');
assert.deepEqual(boletoYearsFromPeriod('2025 A 2026'),{start:'2025',end:'2026'});
assert.deepEqual(boletoYearsFromPeriod('2026'),{start:'2026',end:'2026'});
assert.deepEqual(boletoYearsFromPeriod('EXERCÍCIOS ANTERIORES'),{start:'',end:''},'Texto livre não pode inventar anos.');
assert.equal(paymentBoletoValues(payment,base,task).vencimento,'','Data de pagamento não vira vencimento do boleto.');
assert.throws(()=>buildPaymentBoletoName(payment,base,task),/vencimento/);
const details={...base,vencimento:'2026-12-10'};
assert.equal(paymentBoletoAttempted(details),true);
assert.equal(buildPaymentBoletoName(payment,details,task),
 'BOLETO QD 12 LT 03 A5 RECEITA IPTU E LIXO 2025 A 2026 VENC 10-12-2026');
const withDetails={...details,complemento:'2ª via / parcela 03'};
const editedPayment={...payment,descricaoTaxa:'IPTU',ano:'2026'};
assert.equal(buildPaymentBoletoName(editedPayment,withDetails,task),
 'BOLETO QD 12 LT 03 A5 RECEITA IPTU 2026 VENC 10-12-2026 - 2A VIA PARCELA 03');
assert.throws(()=>buildPaymentBoletoName(payment,{...details,vencimento:'2026-02-30'},task),/vencimento|Data de vencimento inválida/);
assert.throws(()=>buildPaymentBoletoName({...payment,ano:'2026 A 2024'},details,task),/anterior/);
assert.throws(()=>buildPaymentBoletoName(payment,{...details,complemento:'x'.repeat(81)},task),/máximo 80/);
const html=renderToStaticMarkup(<MunicipalTitleFeeGenerator task={task} userId="unit-payment-boleto" onSaveAllGeneratedComments={()=>true}/>);
for(const label of ['Renomeação dos boletos — no mesmo pagamento','Vencimento do boleto no pagamento','Complemento do nome do boleto','Copiar nome do boleto']){
 assert.ok(html.includes(label),'Campo integrado na área de pagamento: '+label);
}
for(const duplicate of ['Ano inicial do boleto no pagamento','Ano final do boleto no pagamento','Obra do boleto no pagamento','Tipo de receita do boleto no pagamento']){
 assert.ok(!html.includes(duplicate),'Não duplicar no boleto campo do formulário: '+duplicate);
}
const headerIndex=html.indexOf('Dados compartilhados para comentários');
const saveIndex=html.indexOf('Salvar todos os comentários');
const previewsIndex=html.indexOf('Comentário público');
const boletoIndex=html.indexOf('Renomeação dos boletos — no mesmo pagamento');
assert.ok(headerIndex>=0&&saveIndex>headerIndex&&previewsIndex>saveIndex&&boletoIndex>previewsIndex,
 'Renomeação deve ficar depois das prévias dos comentários, sem repetir informações.');
assert.match(html,/>Salvar todos os 4 textos no processo<\/button>/,'Sem boleto preenchido, preservar os quatro textos históricos.');
assert.match(html,/disabled=""[^>]*>Copiar nome do boleto<\/button>/,'Sem vencimento explícito, nome não pode ser copiado.');
assert.equal(workCodeFromPaymentLoteamento('LAGUNA I (LAGUN)',task),'LAGUN');
assert.equal(buildPaymentBoletoName({...payment,loteamento:'LAGUNA I (LAGUN)'},details,task),
 'BOLETO QD 12 LT 03 LAGUN RECEITA IPTU E LIXO 2025 A 2026 VENC 10-12-2026');
assert.equal(paymentBoletoValues({...payment,descricaoTaxa:'LIXO',ano:'2026'},details,task).receitaTipo,'LIXO');
assert.equal(paymentBoletoValues({...payment,descricaoTaxa:'LIXO',ano:'2026'},details,task).receitaAnoInicial,'2026');
assert.deepEqual(emptyPaymentBoletoFields(),{vencimento:'',complemento:''});
console.log('Boleto sem dados duplicados: obra a partir do loteamento, natureza e período compartilhados, vencimento independente OK.');

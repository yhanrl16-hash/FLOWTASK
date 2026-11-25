import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PaymentStageFields} from '../src/components/PaymentStageFields';
import {
 isPaymentSchedulingStage,needsPaymentStageDetails,
 validatePaymentStageDetails,paymentStageAuditDetails
} from '../src/utils/paymentStageHandoff';
import type {Stage} from '../src/types';

const stage=(id:string,name:string,other:Partial<Stage>={}):Stage=>({
 id,name,order:1,color:'#000',badgeBg:'',badgeText:'',...other
});
const conferência=stage('s-1','Conferência');
const aprovacao=stage('s-2','Em Aprovação',{isApprovalStage:true});
const aguardandoPagamento=stage('s-8','Aguardando Pagamento',{isPaymentStage:true});
const pagamentoAndamento=stage('s-9','Pagamento em Andamento',{isPaymentStage:true});
const pago=stage('s-10','Pagamento Realizado');
const personalizada=stage('custom','Financeiro - encaminhar',{sidebarGroup:'payments'});

assert.equal(isPaymentSchedulingStage(conferência),false);
assert.equal(isPaymentSchedulingStage(aprovacao),false);
assert.equal(isPaymentSchedulingStage(aguardandoPagamento),true);
assert.equal(isPaymentSchedulingStage(pagamentoAndamento),true);
assert.equal(isPaymentSchedulingStage(personalizada),true);
assert.equal(isPaymentSchedulingStage(stage('outro','Na Tesouraria')),true);
assert.equal(isPaymentSchedulingStage(pago),false);
assert.equal(isPaymentSchedulingStage(stage('paid','Pagamento Liquidado',{isPaymentStage:true})),false);
assert.equal(needsPaymentStageDetails(conferência.id,aguardandoPagamento),true);
assert.equal(needsPaymentStageDetails(aguardandoPagamento.id,aguardandoPagamento),false);
assert.equal(needsPaymentStageDetails(conferência.id,conferência),false);
assert.equal(needsPaymentStageDetails(aguardandoPagamento.id,pago),false);

const valid={paymentDate:'2028-02-29',paymentProcessNumber:'  PGTO-2028/123  '};
assert.equal(validatePaymentStageDetails(valid),null);
assert.equal(validatePaymentStageDetails({...valid,paymentDate:''}),'Informe a data prevista para o pagamento.');
assert.equal(validatePaymentStageDetails({...valid,paymentDate:'2027-02-29'}),'A data prevista para o pagamento é inválida.');
assert.equal(validatePaymentStageDetails({...valid,paymentProcessNumber:'   '}),'Informe o número do processo de pagamento.');
assert.match(validatePaymentStageDetails({...valid,paymentProcessNumber:'a'.repeat(121)})||'',/120 caracteres/);
assert.match(validatePaymentStageDetails({...valid,paymentProcessNumber:'valor\noutro'})||'',/sem quebras de linha/);
assert.equal(paymentStageAuditDetails(valid),'Pagamento previsto em 29/02/2028; processo de pagamento: PGTO-2028/123');

const html=renderToStaticMarkup(<PaymentStageFields value={valid} onChange={()=>{}}/>);
assert.match(html,/Data prevista do pagamento/);
assert.match(html,/Número do processo de pagamento/);
assert.match(html,/type="date"[^>]*required/);
assert.match(html,/maxLength="120"/);
assert.match(html,/value="2028-02-29"/);
assert.match(html,/value="  PGTO-2028\/123  "/);

const source=(path:string)=>readFileSync(path,'utf8');
const modal=source('src/components/StageChangeModal.tsx');
const detail=source('src/components/ProcessDetailModal.tsx');
const app=source('src/App.tsx');

assert.doesNotMatch(modal,/<PaymentStageFields/,'Movimentação não solicita novamente dados financeiros');
assert.doesNotMatch(detail,/<PaymentStageFields/,'Aprovação usa os dados já registrados');
assert.match(detail,/savedPaymentContext\(task\)/);
assert.match(app,/savedPaymentContext\(task\)/);
assert.doesNotMatch(app,/paymentDate:paymentInformation.paymentDate/);
assert.doesNotMatch(app,/if\(isPaymentSchedulingStage\(destination\)\)throw Error/);
assert.match(modal,/if\(confirmed\)onClose\(\)/);
assert.match(app,/return true;/);
console.log('Dados da etapa de pagamento: consulta dos dados salvos, validação e proteção dos caminhos de transição OK.');

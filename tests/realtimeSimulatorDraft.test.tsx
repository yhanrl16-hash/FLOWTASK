import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {RealTimeSimulatorView} from '../src/components/RealTimeSimulatorView';
import {writeSessionDraft,clearSessionDraftsForUser} from '../src/hooks/useSessionDraftState';

const entries = new Map<string,string>();
const storage = {
 get length(){return entries.size;},
 getItem:(key:string)=>entries.get(key)??null,
 setItem:(key:string,value:string)=>{entries.set(key,value);},
 removeItem:(key:string)=>{entries.delete(key);},
 key:(i:number)=>[...entries.keys()][i]??null,
};
Object.defineProperty(globalThis,'window',{value:{sessionStorage:storage},configurable:true});
Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null},configurable:true});
const scope='realtime-simulator';
const values={
 simPrincipal:12345.67,simInterest:231.43,simCorrection:345.69,simAddition:46.78,
 simDiscount:78.91,simCession:91.23,simRetentionPct:17.5,
 simOutstandingIptu:246.82,simOutstandingCosts:357.93,
 simAgreementAmount:9876.54,simAddendumAmount:654.32,simInstallmentsCount:4,
 simFirstDueDate:'2027-01-15',simPhotoDate:'2026-12-20',
 simIptuBase:1280.65,simOriginalPeriodAmount:890.12,simOriginalPeriodAsOf:'2026-11-11',
 simSaleDate:'2025-03-10',simIptuDate:'2026-12-17',
 simIptuItems:[{id:'test-revenue',costTypeId:'iptu',description:'IPTU sintético',period:'2026',year:2026,amount:764.39}],
 simRefundBase:4321.09,simDiscountOne:101.23,simDiscountTwo:201.34,
 simIptuDivisor:365,simIptuRate:8.5,
};
const render=(userId:string)=>renderToStaticMarkup(<RealTimeSimulatorView userId={userId}/>);
try{
 const initial=render('a');
 for(const [field,value] of Object.entries(values))assert.ok(writeSessionDraft('a',scope,field,value));
 // Cada chamada monta uma árvore React nova, como ao sair de Simulação e voltar.
 const restored=render('a');
 assert.notEqual(restored,initial);
 for(const value of [12345.67,231.43,345.69,46.78,78.91,17.5,246.82,357.93,9876.54,654.32,4,'2027-01-15','2026-12-20','2025-03-10','2026-12-17','764,39',4321.09,101.23,201.34,365,8.5]){
   assert.ok(restored.includes('value="'+value+'"'),'Campo não restaurado: '+value);
 }
 assert.match(restored,/IPTU sintético/);
 assert.ok(writeSessionDraft('a',scope,'simIptuItems',[]));
 assert.ok(/value="(?:1\.280,65|1280,65|1280\.65)"/.test(render('a')),'Base anual restaurada quando visível');
 assert.match(restored,/P4:/,'Cronograma recalculado a partir do rascunho');
 assert.equal(render('b'),initial,'Rascunho não pode vazar para outro UID');
 assert.ok(writeSessionDraft('a',scope,'simPrincipal',0));
 assert.ok(!render('a').includes('value="12345.67"'),'Zero explícito preservado');
 clearSessionDraftsForUser('a');
 assert.equal(render('a'),initial,'Sair da conta remove o rascunho');
 console.log('Simulador: remount, valores financeiros, datas, receitas, parcelas, zero e isolamento de conta verificados.');
}finally{
 delete (globalThis as any).window;delete (globalThis as any).localStorage;
}

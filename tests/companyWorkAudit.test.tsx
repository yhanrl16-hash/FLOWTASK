import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {COMPANY_WORKS,companyWorkMetadata} from '../src/services/companyWorks';
import {
 auditProcessCompanyWork,auditCompanyWorkProcesses,invalidNewCompanyWorkLink,
} from '../src/utils/companyWorkAudit';
import {CompanyWorkAuditPanel} from '../src/components/CompanyWorkAuditPanel';
import {ProcessClientTab} from '../src/components/ProcessClientTab';
import {mapSyncedSale} from '../src/services/syncedSaleLookup';

const work=COMPANY_WORKS.find(item=>item.workCode==='A5')!;
const pg2=COMPANY_WORKS.find(item=>item.workCode==='PG2')!;
const process=(id:string,changes:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:'PROC-'+id,enterprise:work.workCode,
 companySpe:work.company,loteamento:work.loteamento||'',customFields:{...companyWorkMetadata(work)},
 clientName:'Titular de teste',clientId:'100',clientDoc:'',
 quadra:'01',lote:'02',category:'Distrato Unilateral',processType:'Distrato Unilateral',taskName:'Cadastro de teste',
 ...changes,
} as ProcessTask);
const valid=process('1');
assert.equal(auditProcessCompanyWork(valid).status,'conforme');
const wrong=process('2',{companySpe:pg2.company});
const wrongResult=auditProcessCompanyWork(wrong);
assert.equal(wrongResult.status,'divergente');
assert.ok(wrongResult.issues.some(issue=>issue.includes(pg2.company)));
assert.equal(wrongResult.configured?.company,work.company,
 'A empresa esperada é obtida da configuração A5, nunca do campo PG2 repetido');
const importedWrong=process('3',{customFields:{
 ...companyWorkMetadata(work),Empresa:pg2.company,'Cód. empresa':pg2.companyCode,
}});
assert.equal(auditProcessCompanyWork(importedWrong).status,'divergente',
 'A empresa importada com PG2 não pode ser considerada correta para A5');
const unknown=process('4',{enterprise:'OBRA SEM CADASTRO',companySpe:pg2.company,customFields:{}});
assert.notEqual(auditProcessCompanyWork(unknown).status,'conforme');
const absent=process('5',{companySpe:''});
assert.equal(auditProcessCompanyWork(absent).status,'incompleto',
 'Sem empresa confirmada não completar automaticamente pela obra');
const mixed=auditCompanyWorkProcesses([valid,wrong,importedWrong,absent]);
assert.equal(mixed.length,4);
assert.equal(mixed[0].status,'divergente',
 'Para mesma obra, disparidade entre empresas de diferentes processos requer auditoria');
assert.deepEqual([valid,wrong,importedWrong,absent].map(x=>x.companySpe),
 [work.company,pg2.company,work.company,''],
 'Auditoria não escreve no cadastro real nem altera os objetos fornecidos');
assert.ok(invalidNewCompanyWorkLink({
 enterprise:'A5',companySpe:pg2.company,loteamento:work.loteamento||'',
})?.includes('incompatíveis'));
assert.equal(invalidNewCompanyWorkLink({
 enterprise:'A5',companySpe:work.company,loteamento:work.loteamento||'',
}),null);
assert.equal(invalidNewCompanyWorkLink({
 enterprise:'A5',companySpe:pg2.company,loteamento:work.loteamento||'',
},{enterprise:'A5',companySpe:pg2.company,loteamento:work.loteamento||''}),null,
 'Editar outro campo de processo antigo não pode forçar correção automática');

assert.throws(()=>mapSyncedSale({
 'Cód. obra':'A5',Venda:'100','Empresa':pg2.company,
 'Nome do cliente':'Teste',
},'Zoho Sheet','A5','100'),/Divergência entre a empresa/);
assert.throws(()=>mapSyncedSale({
 'Cód. obra':'PG2',Venda:'100','Empresa':pg2.company,
},'Zoho Sheet','A5','100'),/não corresponde à obra consultada/);
const confirmed=mapSyncedSale({
 'Cód. obra':'A5',Venda:'100','Empresa':work.company,
 'Loteamento':work.loteamento||'',
},'Zoho Sheet','A5','100');
assert.equal(confirmed.company,work.company);
assert.equal(confirmed.work,'A5');
assert.equal(mapSyncedSale({'Cód. obra':'A5',Venda:'100'},
 'Google Sheets','A5','100').company,'',
 'Sem empresa na planilha não inventar o nome pela configuração');

const blank=renderToStaticMarkup(<ProcessClientTab task={process('6',{companySpe:'',
 customFields:{Empresa:pg2.company}})} showCustomFields={false}/>);
assert.match(blank,/Valor importado não confirmado/);
assert.match(blank,/Valor importado não confirmado/);
assert.match(blank,/PG2/);
const auditView=renderToStaticMarkup(<CompanyWorkAuditPanel tasks={[valid,wrong]} onOpenTask={()=>{}}/>);
assert.match(auditView,/Auditoria de empresas e obras/);
assert.match(auditView,/Auditar vínculos/);
const adminAudit=renderToStaticMarkup(<CompanyWorkAuditPanel tasks={[valid,wrong]} onOpenTask={()=>{}} onCorrect={async()=>0}/>);
assert.match(adminAudit,/Prévia da correção forçada/,'A prévia está visível antes de expandir a auditoria');
assert.doesNotMatch(auditView,/Prévia da correção forçada/);
console.log('Auditoria Obra/SPE: comparação por empresa real, PG2 divergente, sem preenchimento inventado e leitura sem alterações OK.');

import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProcessClientTab} from '../src/components/ProcessClientTab';
import {ProcessOverviewTab} from '../src/components/ProcessOverviewTab';
import {getUniqueProcessCustomFields,getProcessSummaryFallback} from '../src/utils/processCustomFieldDeduplication';
import type {ProcessTask,Stage} from '../src/types';

const fields={
 'Empresa':'B1 EMPREENDIMENTOS IMOBILIARIOS LTDA',
 'CÓD. CLIENTE':'221357',
 'Venda':'2288',
 'Cidade da empresa':'Araporã',
 'Loteamento cadastrado':'JARDIM DOS IPES (B1)',
 'NOME DO CLIENTE':'LAURIANO CARDOSO PIMENTA',
 'VISTORIA COM FOTO':'SIM',
 'STATUS DA VISTORIA':'SEM CONSTRUÇÃO',
 'TIPO DO DISTRATO':'UNILATERAL ZERADO',
 'USR. CADASTRO':'Eudila Ferreira',
 'VALOR A SER PROVISIONADO':'R$ 0,00',
 'Chave':'B1E022288',
 'IDENTIFICADOR':'QD 14 LT 19',
 'STATUS DO PROCESSO DE DISTRATO':'Em Conferência',
 'VENDA':'2288',
 'Cód. empresa2':'85',
 'CPF/CNPJ DO CLIENTE':'96090170100',
 'UF da obra':'MG',
 'CNPJ da empresa':'13547983000122',
 'Cód. obra':'B1E02',
 'Obra':'B1E02',
 'Cód. empresa':'85',
 'CHAVE':'B1E022288',
 'VALOR DAS CUSTAS':'R$ 0,00',
 'DATA E HORA QUE O ACORDO FOI FEITO':'11/11/26 17:50',
 'Cidade da obra':'Araporã',
 'INADIMPLÊNCIA DESDE':'25/04/2026',
 'LOTEAMENTO':'CARTEIRA DE RECEBIVEIS - JARDIM DOS IPES'
};
const labels=Object.fromEntries(Object.keys(fields).map(key=>[key,key]));
const unique=getUniqueProcessCustomFields(fields,labels);
assert.equal(unique.filter(item=>item.value==='2288').length,1,'Venda e VENDA são exibidas uma vez');
assert.equal(unique.filter(item=>item.value==='85').length,1,'Cód. empresa e Cód. empresa2 são consolidados');
assert.equal(unique.filter(item=>item.value==='Araporã').length,1,'Cidade da empresa e cidade da obra iguais são consolidadas');
assert.equal(unique.filter(item=>item.value==='B1E022288').length,1,'CHAVE e Chave são consolidadas');
assert.ok(!unique.some(item=>item.label==='STATUS DO PROCESSO DE DISTRATO'),'Status importado é apresentado na visão geral, não repetido nas informações específicas');
const fallback=getProcessSummaryFallback(fields,labels);
assert.equal(fallback.clientName,'LAURIANO CARDOSO PIMENTA');
assert.equal(fallback.clientId,'221357');
assert.equal(fallback.enterprise,'B1E02');
assert.equal(fallback.loteamento,'JARDIM DOS IPES (B1)');
assert.equal(fallback.company,'B1 EMPREENDIMENTOS IMOBILIARIOS LTDA');
assert.equal(fallback.property,'QD 14 LT 19');

const task={
 id:'sample',category:'Distrato Unilateral',processType:'UNILATERAL ZERADO',currentStageId:'stage-1',priority:'normal',
 clientName:'',clientId:'',enterprise:'',loteamento:'',quadra:'',lote:'',companySpe:'',
 customFields:fields,customFieldLabels:labels
} as unknown as ProcessTask;
const html=renderToStaticMarkup(<ProcessClientTab task={task}/>);
for(const value of ['LAURIANO CARDOSO PIMENTA','221357','B1E02','JARDIM DOS IPES (B1)','QUADRA 14 E LOTE 19','B1 EMPREENDIMENTOS IMOBILIARIOS LTDA','2288','Araporã','85','B1E022288']){
 const escaped=value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const count=(html.match(new RegExp(escaped,'g'))||[]).length;
 assert.equal(count,1,'O dado importado '+value+' deve aparecer uma única vez, inclusive no resumo canônico');
}
assert.ok(html.includes('VISTORIA COM FOTO'),'Campos específicos distintos continuam visíveis');
assert.ok(html.includes('STATUS DA VISTORIA'),'Campos específicos distintos continuam visíveis');
assert.ok(html.includes('VALOR DAS CUSTAS'),'Valores com finalidades distintas não são descartados');
const overview=renderToStaticMarkup(<ProcessOverviewTab task={task} stages={[{id:'stage-1',name:'Em Conferência'} as Stage]} now={new Date('2026-11-16T12:00:00')} onNavigate={()=>{}} onExportFullPDF={()=>{}} isExportingPdf={false}/>);
assert.equal((overview.match(/Em Conferência/g)||[]).length,1,'Status importado idêntico à etapa atual é exibido apenas uma vez');
const conflictingTask={...task,customFields:{...fields,'STATUS DO PROCESSO DE DISTRATO':'Em Análise'}} as unknown as ProcessTask;
const conflictingOverview=renderToStaticMarkup(<ProcessOverviewTab task={conflictingTask} stages={[{id:'stage-1',name:'Em Conferência'} as Stage]} now={new Date('2026-11-16T12:00:00')} onNavigate={()=>{}} onExportFullPDF={()=>{}} isExportingPdf={false}/>);
assert.ok(conflictingOverview.includes('Divergência no status importado'),'Status importado divergente deve ser sinalizado sem substituir a etapa operacional');
console.log('Campos importados repetidos consolidados; conflitos e campos semanticamente distintos preservados.');

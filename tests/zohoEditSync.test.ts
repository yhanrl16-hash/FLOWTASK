import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {
 ZOHO_EDIT_SETTINGS_KEY,ZOHO_EDITABLE_FIELDS,permittedZohoColumn,readZohoEditSettings,
 getZohoEditSetting,saveZohoEditSetting,buildZohoEditPatch,zohoProcessFieldValue,ZOHO_FINANCIAL_FIELDS
} from '../src/services/zohoEditSync';

const storage=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:(key:string)=>storage.get(key)||null,
 setItem:(key:string,value:string)=>{storage.set(key,value);},
 removeItem:(key:string)=>{storage.delete(key);}
}});
const stages=[{id:'triagem',name:'Triagem'},{id:'aprovacao',name:'Aprovação'}] as Stage[];
const category='Distrato Unilateral';
storage.set('flowtask_zoho_targets_v1',JSON.stringify([{
 category,link:'abc123def456ghi789',worksheet:'Distratos',headerRow:2,statusColumn:'STATUS DO PROCESSO'
}]));
const task={
 id:'task-1',category,processNumber:'REC-08.1.1',
 customFields:{'Venda':'5656','Cód. obra':'A4','Chave':'A45656'},
 enterprise:'A4',loteamento:'Jardim dos Ipês',clientName:'Cliente Alfa',clientId:'1001',
 quadra:'06',lote:'03',department:'Distrato',currentStageId:'triagem',
 description:'Descrição inicial',notes:'',generatedProcessComment:'',
} as unknown as ProcessTask;

assert.equal(getZohoEditSetting(category).enabled,false,'Atualização de múltiplas colunas exige opt-in');
assert.equal(readZohoEditSettings().length,0);
assert.equal(permittedZohoColumn('NOME DO CLIENTE'),true);
assert.equal(permittedZohoColumn('STATUS DO PROCESSO'),false,'Status é sincronizado somente pela etapa, não por campo mapeado');
assert.equal(permittedZohoColumn('STATUS DO PROCESSO DE DISTRATO'),false);
for(const column of ['Chave','VENDA','CÓD. OBRA','CPF/CNPJ DO CLIENTE','VALOR DAS CUSTAS','IPTU EM ABERTO','Telefone']){
 assert.equal(permittedZohoColumn(column),false,'Campo protegido: '+column);
}
assert.throws(()=>saveZohoEditSetting({
 category,enabled:true,columns:{clientName:'CHAVE'}
}),/inválida|protegida/);
assert.throws(()=>saveZohoEditSetting({
 category,enabled:true,columns:{clientName:'NOME DO CLIENTE',clientId:'NOME DO CLIENTE'}
}),/mesma coluna/);
assert.ok(Object.keys(ZOHO_EDITABLE_FIELDS).length>45,'Catálogo do cadastro deve incluir vistoria, cartório e acordo');
assert.ok(Object.keys(ZOHO_FINANCIAL_FIELDS).length>=25,'Valores financeiros devem estar disponíveis como referências');
assert.equal(zohoProcessFieldValue({...task,adminCancellationData:{inspectionPhotoDate:'2026-11-08',hasConstruction:true}} as ProcessTask,'adminCancellationData.inspectionPhotoDate'),'2026-11-08');
assert.equal(zohoProcessFieldValue({...task,adminCancellationData:{hasConstruction:true}} as ProcessTask,'adminCancellationData.hasConstruction'),'Sim');
assert.equal(zohoProcessFieldValue({...task,customFields:{...task.customFields,'extra:regiao':'Norte'}} as ProcessTask,'customFields.extra:regiao'),'Norte');
saveZohoEditSetting({category,enabled:false,columns:{},financialColumns:{'distratoData.paidPrincipalAmount':'VALOR DO DISTRATO'}});
assert.equal(getZohoEditSetting(category).financialColumns?.['distratoData.paidPrincipalAmount'],'VALOR DO DISTRATO');
assert.equal(Object.keys(ZOHO_EDITABLE_FIELDS).length>=10,true);

saveZohoEditSetting({category,enabled:true,columns:{
 clientName:'NOME DO CLIENTE',quadra:'QUADRA',notes:'OBSERVAÇÕES'
}});
assert.equal(getZohoEditSetting(category).enabled,true);
assert.ok(storage.get(ZOHO_EDIT_SETTINGS_KEY)?.includes('NOME DO CLIENTE'));
const update={...task,clientName:'Cliente Beta',quadra:'07',currentStageId:'aprovacao'};
const changes=buildZohoEditPatch(task,update,stages,getZohoEditSetting(category));
assert.equal(changes?.key,'A45656');
assert.equal(changes?.fields['NOME DO CLIENTE'],'Cliente Beta');
assert.equal(changes?.fields['QUADRA'],'07');
assert.equal(changes?.fields['STATUS DO PROCESSO'],'Aprovação');
assert.ok(!('OBSERVAÇÕES'in (changes?.fields||{})),'Não sobrescrever coluna que não mudou');
assert.ok(!('Chave'in (changes?.fields||{})));
assert.ok(!('Venda'in (changes?.fields||{})));
assert.equal(buildZohoEditPatch(task,task,stages,getZohoEditSetting(category)),null);
const clear={...task,notes:''};
assert.equal(buildZohoEditPatch({...task,notes:'Texto anterior'},clear,stages,getZohoEditSetting(category))?.fields['OBSERVAÇÕES'],'',
 'Apagar voluntariamente o texto de um campo mapeado limpa a célula correspondente.');
const otherWork={...task,enterprise:'A5',customFields:{...task.customFields,'Cód. obra':'A5'}};
assert.throws(()=>buildZohoEditPatch(task,otherWork,stages,getZohoEditSetting(category)),/Chave/);
const otherSale={...task,customFields:{...task.customFields,'Venda':'5657'}};
assert.throws(()=>buildZohoEditPatch(task,otherSale,stages,getZohoEditSetting(category)),/Chave/);
const anotherCategory={...task,category:'Distrato Bilateral' as ProcessTask['category']};
assert.equal(buildZohoEditPatch(task,anotherCategory,stages,getZohoEditSetting(category)),null);
saveZohoEditSetting({category,enabled:false,columns:{clientName:'NOME DO CLIENTE'}});
assert.equal(buildZohoEditPatch(task,update,stages,getZohoEditSetting(category)),null);
console.log('Zoho autoedit: opt-in por categoria, Chave única, mapeamento, etapa, valores modificados e colunas protegidas OK.');

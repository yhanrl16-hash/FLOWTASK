import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {
 COMPANY_WORKS,COMPANY_WORKS_SETTINGS_KEY,
 getCompanyWorks,saveCompanyWorks,resetCompanyWorks,findCompanyWork,
 canonicalCompanyLoteamento,validateCompanyWorks,companyWorkMetadata,
} from '../src/services/companyWorks';
import type {CompanyWork} from '../src/services/companyWorks';
import {getLoteamentoOptions,DEFAULT_LOTEAMENTOS} from '../src/services/formCatalog';
import {boletoObraOptions} from '../src/utils/boletoObraOptions';
import {
 municipalityForLoteamento,municipalityForSupplier,municipalityLoteamentos,
 validMunicipalLoteamento,
} from '../src/utils/municipalLoteamentos';
import {CompanyWorksSettings} from '../src/components/CompanyWorksSettings';
import {CompanyWorkSelect} from '../src/components/CompanyWorkFields';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import type {ProcessTask} from '../src/types';

const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:(key:string)=>memory.get(key)||null,
 setItem:(key:string,value:string)=>{memory.set(key,value);},
 removeItem:(key:string)=>{memory.delete(key);},
}});
assert.equal(getCompanyWorks().length,22);
memory.set(COMPANY_WORKS_SETTINGS_KEY,JSON.stringify(COMPANY_WORKS.filter(row=>row.companyCode).map(row=>({...row,workName:undefined}))));
assert.equal(getCompanyWorks().length,22,'Catálogo antigo recebe as seis unidades sem reset');
assert.equal(getCompanyWorks().filter(row=>row.workCode==='FINAR').length,1);
assert.deepEqual(getLoteamentoOptions(),[...DEFAULT_LOTEAMENTOS]);
assert.equal(findCompanyWork('B1','workCode')?.city,'Araporã');
assert.equal(findCompanyWork('G6','workCode')?.city,'Sorriso');
assert.equal(municipalityForLoteamento('LOTEAMENTO LAGUNA II'),'Porto Nacional');

const configured:CompanyWork[]=[
 ...getCompanyWorks().map(row=>({...row})),
 {workCode:'NZ1',loteamento:'BAIRRO NOVO (NZ1)',city:'Nova Cidade',uf:'GO',
  companyCode:'900',company:'NOVA SPE LTDA',cnpj:'00000000000100'},
];
const itagy=configured.find(row=>row.workCode==='ITAGY')!;
itagy.city='Gurupi';
itagy.uf='TO';
itagy.loteamento='LAGUNA NOVA II (ITAGY)';
assert.ok(validateCompanyWorks(configured));
saveCompanyWorks(configured);
assert.ok(memory.has(COMPANY_WORKS_SETTINGS_KEY),'Cadastro foi persistido');
assert.equal(findCompanyWork('ITAGY','workCode')?.city,'Gurupi');
assert.equal(findCompanyWork('ITAGY','workCode')?.loteamento,'LAGUNA NOVA II (ITAGY)');
assert.equal(companyWorkMetadata(findCompanyWork('ITAGY','workCode')!)['Cidade da obra'],'Gurupi');
assert.equal(companyWorkMetadata(findCompanyWork('ITAGY','workCode')!)['UF da obra'],'TO');
assert.equal(municipalityForLoteamento('LAGUNA NOVA II (ITAGY)'),'Gurupi');
assert.ok(municipalityLoteamentos('GURUPI').includes('LAGUNA NOVA II (ITAGY)'));
assert.ok(!municipalityLoteamentos('PORTO NACIONAL').includes('LAGUNA II (ITAGY)'));
assert.ok(!getLoteamentoOptions().includes('LAGUNA II (ITAGY)'),'Rótulo antigo não deve permanecer disponível após editar');
assert.ok(getLoteamentoOptions().includes('LAGUNA NOVA II (ITAGY)'));
assert.equal(municipalityForSupplier('PREFEITURA MUNICIPAL DE NOVA CIDADE','GO'),'Nova Cidade');
assert.deepEqual(municipalityLoteamentos('Nova Cidade'),['BAIRRO NOVO (NZ1)']);
assert.ok(validMunicipalLoteamento('BAIRRO NOVO (NZ1)','Nova Cidade'));
assert.ok(!validMunicipalLoteamento('BAIRRO NOVO (NZ1)','Porto Nacional'));
const workOptions=boletoObraOptions([{enterprise:'OBRA NÃO CADASTRADA'}],['OBRA EXTERNA']);
assert.ok(workOptions.some(item=>item.value==='ITAGY'&&item.label.includes('Gurupi/TO')));
assert.ok(workOptions.some(item=>item.value==='NZ1'&&item.label.includes('Nova Cidade/GO')));
assert.ok(!workOptions.some(item=>item.value==='OBRA NÃO CADASTRADA'));
assert.ok(!workOptions.some(item=>item.value==='OBRA EXTERNA'));
assert.ok(renderToStaticMarkup(<CompanyWorkSelect kind="workCode" value="ITAGY" onChange={()=>{}}/>).includes('Gurupi/TO'));
const editor=renderToStaticMarkup(<CompanyWorksSettings isAdmin/>);
assert.match(editor,/Cadastro de empreendimentos — município e obra/);
assert.match(editor,/Salvar empreendimentos e municípios/);
assert.match(editor,/Pesquisar por loteamento, cidade, código ou empresa/);
const readOnly=renderToStaticMarkup(<CompanyWorksSettings isAdmin={false}/>);
assert.match(readOnly,/fieldset disabled=""/);
assert.match(readOnly,/Nova Cidade/);
const task={id:'municipal-catalog',clientName:'PREFEITURA MUNICIPAL DE GURUPI',
 enterprise:'ITAGY',loteamento:'LAGUNA NOVA II (ITAGY)',quadra:'02',lote:'38'} as ProcessTask;
const html=renderToStaticMarkup(<MunicipalTitleFeeGenerator task={task} tasks={[task]} userId="catalog-test"/>);
const start=html.indexOf('aria-label="Loteamento / identificação"');
const selected=html.slice(start,html.indexOf('</select>',start));
assert.match(selected,/LAGUNA NOVA II \(ITAGY\)/);
assert.doesNotMatch(selected,/LAGUNA II \(ITAGY\)/);
assert.match(html,/Exibindo apenas empreendimentos de GURUPI/);

assert.throws(()=>saveCompanyWorks([...configured,configured[0]]),/repetidos/);
assert.throws(()=>saveCompanyWorks(configured.map((row,i)=>i===0?{...row,city:''}:row)),/Confira/);
assert.throws(()=>saveCompanyWorks(configured.map((row,i)=>i===0?{...row,uf:'XX0'}:row)),/Confira/);
assert.equal(findCompanyWork('ITAGY','workCode')?.city,'Gurupi','Configuração anterior preservada após erro');
memory.set(COMPANY_WORKS_SETTINGS_KEY,'{"invalid":true}');
assert.equal(getCompanyWorks().length,22,'Armazenamento inválido deve cair no catálogo original sem quebrar o app');
saveCompanyWorks(configured);
resetCompanyWorks();
assert.equal(memory.has(COMPANY_WORKS_SETTINGS_KEY),false);
assert.equal(findCompanyWork('ITAGY','workCode')?.city,'Porto Nacional');
assert.equal(getCompanyWorks().length,COMPANY_WORKS.length);

const app=readFileSync('src/components/AdvancedSettingsView.tsx','utf8');
const forms=readFileSync('src/components/FormCatalogSettings.tsx','utf8');
assert.match(app,/<CompanyWorksSettings isAdmin=\{isAdmin\}/);
assert.match(forms,/Cadastro de empreendimentos — município e obra/);
assert.doesNotMatch(forms,/Novo loteamento/);
console.log('Empreendimentos: fonte única, edição de cidade e UF, seleção por município, comentários, boleto, importações, validação e restauração OK.');

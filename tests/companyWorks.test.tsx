import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {COMPANY_WORKS,findCompanyWork,companyWorkMetadata,lookupWorkCode} from '../src/services/companyWorks';
import {CompanyWorkFields,CompanyWorkSelect} from '../src/components/CompanyWorkFields';
assert.equal(COMPANY_WORKS.length,22);
assert.equal(new Set(COMPANY_WORKS.map(row=>row.workCode)).size,22);
assert.equal(new Set(COMPANY_WORKS.map(row=>row.companyCode).filter(Boolean)).size,16);
for(const row of COMPANY_WORKS){
 assert.match(row.cnpj,/^\d{14}$/);
 assert.equal(findCompanyWork(row.workCode,'workCode'),row);
 const fields=companyWorkMetadata(row);
 assert.equal(fields['Cód. empresa'],row.companyCode);
 assert.equal(fields['CNPJ da empresa'],row.cnpj);
 assert.equal(fields['Cód. obra'],row.workCode);
}
assert.equal(lookupWorkCode('B1E02'),'B1E02','A obra física não pode virar apelido B1');
assert.equal(lookupWorkCode('B1'),'B1E02','O apelido cadastrado deve resolver a obra física');
assert.equal(lookupWorkCode('JARDIM DOS IPES (B1)'),'B1E02','Loteamento com apelido preserva chave da obra');
assert.equal(lookupWorkCode('SPE G6'),'SPEG6','O código físico de outra obra também deve ser preservado');
assert.equal(findCompanyWork(' conp ','workCode')?.cnpj,'04193768000180');
assert.equal(findCompanyWork('lagun','workCode')?.cnpj,'09523089000145');
assert.equal(findCompanyWork('  PG2 EMPREENDIMENTOS  IMOBILIARIOS LTDA ','company')?.workCode,'PG2');
assert.equal(findCompanyWork('OBRA ANTIGA','workCode'),undefined);
for(const kind of ['company','workCode'] as const){
 const html=renderToStaticMarkup(<CompanyWorkSelect kind={kind} value="VALOR LEGADO" onChange={()=>{}}/>);
 assert.match(html,/<select/);
 assert.match(html,/VALOR LEGADO \(valor existente\/importado\)/);
 for(const row of COMPANY_WORKS)assert.ok(html.includes(row[kind]));
}
let selected='';let company='';let work='';let loteamento='';
const element=CompanyWorkFields({
 company:'',work:'',loteamento:'',
 onCompanyChange:value=>company=value,
 onWorkChange:value=>work=value,
 onLoteamentoChange:value=>loteamento=value,
 onSelect:row=>selected=row.workCode
});
const children=React.Children.toArray(element.props.children) as React.ReactElement<any>[];
children[0].props.children[1].props.onChange('CAMPO BELLO LUZ (CBLUZ)');
assert.equal(selected,'CBLUZ','Selecionar loteamento resolve a empresa U2');
assert.equal(loteamento,'CAMPO BELLO LUZ (CBLUZ)');
children[1].props.children[1].props.onChange(COMPANY_WORKS[0].company);
assert.equal(selected,'A3','Selecionar empresa resolve a obra');
assert.equal(loteamento,'JARDIM DOS IPES I (A3)');
children[0].props.children[1].props.onChange('LOTEAMENTO LEGADO');
assert.equal(loteamento,'LOTEAMENTO LEGADO');
children[1].props.children[1].props.onChange('EMPRESA LEGADA');
assert.equal(company,'EMPRESA LEGADA');
const correctionButton = (values: {work:string;company:string;loteamento:string}) => renderToStaticMarkup(
 <CompanyWorkFields {...values} onCompanyChange={()=>{}} onWorkChange={()=>{}} onLoteamentoChange={()=>{}} onSelect={()=>{}}/>,
).match(/<button[^>]*>\s*Corrigir automaticamente pelo loteamento\s*<\/button>/)?.[0];
const legacy={work:'PG2',company:'PG2',loteamento:'LOTEAMENTO CAMPO BELLO LUZIMANGUES'};
assert.ok(correctionButton(legacy));
assert.doesNotMatch(correctionButton(legacy)!,/disabled=""/);
assert.match(correctionButton({...legacy,loteamento:'LOTEAMENTO DESCONHECIDO'})!,/disabled=""/);
console.log('22 empresas/obras, metadados, zeros de CNPJ, seletores vinculados e valores legados: OK');

import {isCommissionWork,resolveCompanyWorkSelection,companyWorkSelectionValue,validateCompanyWorks} from '../src/services/companyWorks';
const commissionWorks=COMPANY_WORKS.filter(isCommissionWork);
assert.equal(commissionWorks.length,6);assert.ok(validateCompanyWorks(COMPANY_WORKS));
assert.equal(findCompanyWork(commissionWorks[0].company,'company'),undefined);
for(const row of commissionWorks){assert.equal(resolveCompanyWorkSelection(companyWorkSelectionValue(row)),row);assert.equal(companyWorkMetadata(row)['Tipo de venda'],'Comissão');}
const commissionFields=renderToStaticMarkup(<CompanyWorkFields company={commissionWorks[2].company} work="FINAR" loteamento="JARDIM DOS IPES I (A3)" onCompanyChange={()=>{}} onWorkChange={()=>{}} onLoteamentoChange={()=>{}} onSelect={()=>{}}/>);
assert.match(commissionFields,/VENDA DE COMISSÃO/);assert.match(commissionFields,/FINAR/);assert.match(commissionFields,/04695914000337/);

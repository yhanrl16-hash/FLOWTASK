export type CompanyWork = {city:string; companyCode:string; workCode:string; company:string; cnpj:string};
/** Cadastro fornecido pela administração. CNPJ é texto para preservar zeros iniciais. */
export const COMPANY_WORKS: readonly CompanyWork[] = [
  {city:'Araguaína', companyCode:'9', workCode:'A3', company:'A3 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'11160893000159'},
  {city:'Araguaína', companyCode:'14', workCode:'A4', company:'A4 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'12969239000153'},
  {city:'Araguaína', companyCode:'18', workCode:'A5', company:'A5 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13188034000101'},
  {city:'Araporã', companyCode:'85', workCode:'B1E02', company:'B1 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13547983000122'},
  {city:'Gurupi', companyCode:'2', workCode:'ICONE', company:'ICONE EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10805498000113'},
  {city:'Gurupi', companyCode:'4', workCode:'FFR', company:'FFR EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10353641000183'},
  {city:'Palmas', companyCode:'1', workCode:'CONP', company:'STANCORP PARTICIPAÇÕES BRASIL LTDA', cnpj:'04193768000180'},
  {city:'Palmas', companyCode:'17', workCode:'RCJI', company:'RCJI EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10368327000174'},
  {city:'Porangatu', companyCode:'27', workCode:'P4', company:'P4 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'16925115000127'},
  {city:'Porangatu', companyCode:'37', workCode:'PG2', company:'PG2 EMPREENDIMENTOS IMOBILIÁRIOS LTDA', cnpj:'20658543000108'},
  {city:'Porto Nacional', companyCode:'5', workCode:'LAGUN', company:'LAGUNA EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'09523089000145'},
  {city:'Porto Nacional', companyCode:'7', workCode:'ITAGY', company:'ITAGYBÁ EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10742504000130'},
  {city:'Porto Nacional', companyCode:'12', workCode:'L6', company:'L6 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'12462972000187'},
  {city:'Porto Nacional', companyCode:'16', workCode:'CBLUZ', company:'U2 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13004059000108'},
  {city:'Porto Nacional', companyCode:'36', workCode:'P2', company:'P2 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'20001958000104'},
  {city:'Sorriso', companyCode:'32', workCode:'SPE G6', company:'SPE G6 EMPREENDIMENTO IMOBILIARIO LTDA', cnpj:'18578795000185'},
];
export const companyKey=(value:string)=>value.trim().replace(/\s+/g," ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
export const findCompanyWork=(value:string,kind:"company"|"workCode")=>COMPANY_WORKS.find(row=>companyKey(row[kind])===companyKey(value));
export function companyWorkMetadata(row:CompanyWork):Record<string,string>{
 return {"Cód. empresa":row.companyCode,"Cód. empresa2":row.companyCode,"Cód. obra":row.workCode,"Empresa":row.company,"CNPJ da empresa":row.cnpj,"Cidade da empresa":row.city,"Obra":row.workCode};
}

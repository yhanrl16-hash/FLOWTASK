export type CompanyWork = {city:string; uf?:string; companyCode:string; workCode:string; company:string; cnpj:string; loteamento?:string; workName?:string; officialWorkCode?:string};
export const COMPANY_WORKS_SETTINGS_KEY='flowtask_company_works_v1';
const COMMISSION_CATALOG_REVISION='flowtask_company_works_commission_v1';
export const COMPANY_WORKS_UPDATED_EVENT='flowtask-company-works-updated';
/** Cadastro fornecido pela administração. CNPJ é texto para preservar zeros iniciais. */
export const COMPANY_WORKS: readonly CompanyWork[] = [
  {city:'Araguaína', companyCode:'9', workCode:'A3', company:'A3 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'11160893000159', uf:'TO', loteamento:'JARDIM DOS IPES I (A3)', workName:"LOTEAMENTO JARDIM DOS IPÊS"},
  {city:'Araguaína', companyCode:'14', workCode:'A4', company:'A4 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'12969239000153', uf:'TO', loteamento:'JARDIM DOS IPES II (A4)', workName:"LOTEAMENTO JARDIM DOS IPÊS II"},
  {city:'Araguaína', companyCode:'18', workCode:'A5', company:'A5 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13188034000101', uf:'TO', loteamento:'JARDIM DOS IPES III (A5)', workName:"LOTEAMENTO JARDIM DOS IPÊS III"},
  {city:'Araporã', companyCode:'85', workCode:'B1E02', company:'B1 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13547983000122', uf:'MG', loteamento:'JARDIM DOS IPES (B1)', workName:"CARTEIRA DE RECEBIVEIS - JARDIM DOS IPES"},
  {city:'Gurupi', companyCode:'2', workCode:'ICONE', company:'ICONE EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10805498000113', uf:'TO', loteamento:'CAMPO BELLO (ICONE)', workName:"LOTEAMENTO CAMPO BELLO"},
  {city:'Gurupi', companyCode:'4', workCode:'FFR', company:'FFR EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10353641000183', uf:'TO', loteamento:'JARDIM BOULEVARD (FFR)', workName:"LOTEAMENTO JARDIM BOULEVARD"},
  {city:'Palmas', companyCode:'1', workCode:'CONP', company:'STANCORP PARTICIPAÇÕES BRASIL LTDA', cnpj:'04193768000180', uf:'TO', loteamento:'COND. PRIVILLEGE (CONP)', workName:"CONDOMINIO PRIVILLEGE - FIX"},
  {city:'Palmas', companyCode:'17', workCode:'RCJI', company:'RCJI EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10368327000174', uf:'TO', loteamento:'FLOR DO CERRADO (RCJI)', workName:"LOTEAMENTO FLOR DO CERRADO - ARNE 74"},
  {city:'Porangatu', companyCode:'27', workCode:'P4', company:'P4 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'16925115000127', uf:'GO', loteamento:'JARDIM EUROPA (P4)', workName:"LOTEAMENTO JARDIM EUROPA"},
  {city:'Porangatu', companyCode:'37', workCode:'PG2', company:'PG2 EMPREENDIMENTOS IMOBILIÁRIOS LTDA', cnpj:'20658543000108', uf:'GO', loteamento:'JARDIM DOS IPES (PG2)', workName:"JARDIM DOS IPÊS - PORANGATU"},
  {city:'Porto Nacional', companyCode:'5', workCode:'LAGUN', company:'LAGUNA EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'09523089000145', uf:'TO', loteamento:'LAGUNA I (LAGUN)', workName:"LOTEAMENTO LAGUNA"},
  {city:'Porto Nacional', companyCode:'7', workCode:'ITAGY', company:'ITAGYBÁ EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10742504000130', uf:'TO', loteamento:'LAGUNA II (ITAGY)', workName:"LOTEAMENTO LAGUNA II"},
  {city:'Porto Nacional', companyCode:'12', workCode:'L6', company:'L6 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'12462972000187', uf:'TO', loteamento:'LAGUNA III (L6)', workName:"LOTEAMENTO LAGUNA III"},
  {city:'Porto Nacional', companyCode:'16', workCode:'CBLUZ', company:'U2 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13004059000108', uf:'TO', loteamento:'CAMPO BELLO LUZ (CBLUZ)', workName:"LOTEAMENTO CAMPO BELLO LUZIMANGUES - PORTO NACIONAL"},
  {city:'Porto Nacional', companyCode:'36', workCode:'P2', company:'P2 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'20001958000104', uf:'TO', loteamento:'FLOR DO CERRADO (P2)', workName:"LOTEAMENTO FLOR DO CERRADO - PN"},
  {city:'Sorriso', companyCode:'32', workCode:'SPE G6', company:'SPE G6 EMPREENDIMENTO IMOBILIARIO LTDA', cnpj:'18578795000185', uf:'MT', loteamento:'JARDIM DOS IPES (G6)', workName:"JARDIM DOS IPES-SORRISO", officialWorkCode:'G6'},
  {"city":"Palmas","uf":"TO","companyCode":"","workCode":"IPARA","company":"IPARATYH EMPREENDIMENTOS IMOBILIARIOS LTDA","cnpj":"04695914000175","loteamento":"","workName":"MATRIZ - PALMAS-TO"},
  {"city":"Araporã","uf":"MG","companyCode":"","workCode":"ARAPO","company":"IPARATYH EMPREENDIMENTOS IMOBILIARIOS LTDA","cnpj":"04695914000680","loteamento":"","workName":"FILIAL ARAPORA"},
  {"city":"Araguaína","uf":"TO","companyCode":"","workCode":"FINAR","company":"IPARATYH EMPREENDIMENTOS IMOBILIARIOS LTDA","cnpj":"04695914000337","loteamento":"","workName":"FILIAL ARAGUAINA/TO"},
  {"city":"Gurupi","uf":"TO","companyCode":"","workCode":"FINGU","company":"IPARATYH EMPREENDIMENTOS IMOBILIARIOS LTDA","cnpj":"04695914000256","loteamento":"","workName":"FILIAL GURUPI/TO"},
  {"city":"Porangatu","uf":"GO","companyCode":"","workCode":"FINPO","company":"IPARATYH EMPREENDIMENTOS IMOBILIARIOS LTDA","cnpj":"04695914000418","loteamento":"","workName":"FILIAL PORANGATU/GO"},
  {"city":"Sorriso","uf":"MT","companyCode":"","workCode":"FISOR","company":"IPARATYH EMPREENDIMENTOS IMOBILIARIOS LTDA","cnpj":"04695914000507","loteamento":"","workName":"FILIAL SORRISO-MT"},
];
export const companyKey=(value:string)=>value.trim().replace(/\s+/g," ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
export function isCommissionCompany(value:string):boolean{return /^(?:IPARATYH|IPATATYH)(?:\s|$)/.test(companyKey(value));}
export const isCommissionWork=(row:CompanyWork)=>isCommissionCompany(row.company);
export const companyWorkSaleType=(row:CompanyWork)=>isCommissionWork(row)?'Comissão':'SPE';
export const companyWorkSelectionValue=(row:CompanyWork)=>isCommissionWork(row)?'commission:'+row.workCode:row.company;
export function resolveCompanyWorkSelection(value:string,rows:readonly CompanyWork[]=getCompanyWorks()){
 if(value.startsWith('commission:'))return rows.find(row=>isCommissionWork(row)&&companyKey(row.workCode)===companyKey(value.slice(11)));
 const matches=rows.filter(row=>companyKey(row.company)===companyKey(value));
 return matches.length===1?matches[0]:undefined;
}
const canonical=(value:string)=>companyKey(value).replace(/^(?:(?:LOTEAMENTO|LOT\.)\s+)+/,'');
const clean=(value:string)=>value.trim().replace(/\s+/g,' ');
/** The central, editable catalog is the runtime source of truth for all work metadata. */
export function validateCompanyWorks(rows:unknown):rows is CompanyWork[]{
 if(!Array.isArray(rows)||rows.length>500)return false;
 const ids=new Set<string>();
 const names=new Set<string>();
 for(const work of rows){
  if(!work||typeof work!=='object')return false;
  const row=work as CompanyWork;
  for(const field of ['city','workCode','company'] as const)
   if(typeof row[field]!=='string'||!row[field].trim()||row[field].length>160)return false;
  if(typeof row.companyCode!=='string'||row.companyCode.length>160||(!row.companyCode.trim()&&!isCommissionWork(row)))return false;
  if(row.workName!==undefined&&(typeof row.workName!=='string'||row.workName.length>160))return false;
  if(row.officialWorkCode!==undefined&&(typeof row.officialWorkCode!=='string'||row.officialWorkCode.length>160))return false;
  if(typeof row.cnpj!=='string'||row.cnpj.length>30||!/^\d*$/.test(row.cnpj))return false;
  if(typeof row.uf!=='string'||!/^[A-Z]{2}$/.test(row.uf))return false;
  if(typeof row.loteamento!=='string'||row.loteamento.length>160)return false;
  const id=companyKey(row.workCode);
  if(ids.has(id))return false;
  ids.add(id);
  if(row.loteamento.trim()){
   const name=canonical(row.loteamento);
   if(names.has(name))return false;
   names.add(name);
  }
 }
 return true;
}
export function getCompanyWorks():CompanyWork[]{
 try{
  if(typeof localStorage==='undefined')return [...COMPANY_WORKS];
  const raw=localStorage.getItem(COMPANY_WORKS_SETTINGS_KEY);
  if(!raw)return [...COMPANY_WORKS];
  const parsed:unknown=JSON.parse(raw);
  if(!validateCompanyWorks(parsed))return COMPANY_WORKS.map(row=>({...row}));
  if(localStorage.getItem(COMMISSION_CATALOG_REVISION))return parsed.map(row=>({...row}));
  const merged=parsed.map(row=>{
   const reference=COMPANY_WORKS.find(r=>companyKey(r.workCode)===companyKey(row.workCode));
   return reference?{...row,workName:row.workName||reference.workName,officialWorkCode:row.officialWorkCode||reference.officialWorkCode,loteamento:row.loteamento||reference.loteamento||''}:row;
  });
  for(const row of COMPANY_WORKS.filter(isCommissionWork))if(!merged.some(r=>companyKey(r.workCode)===companyKey(row.workCode)))merged.push({...row});
  if(!validateCompanyWorks(merged))return parsed.map(row=>({...row}));
  try{localStorage.setItem(COMPANY_WORKS_SETTINGS_KEY,JSON.stringify(merged));localStorage.setItem(COMMISSION_CATALOG_REVISION,'1');}catch{/* use merged in memory */}
  return merged;
 }catch{return [...COMPANY_WORKS];}
}
export function saveCompanyWorks(rows:CompanyWork[]):void{
 if(!validateCompanyWorks(rows))throw Error('Confira obra, loteamento, município, UF, empresa e códigos. Não podem existir obras ou loteamentos repetidos.');
 if(typeof localStorage==='undefined')throw Error('Armazenamento local indisponível.');
 localStorage.setItem(COMPANY_WORKS_SETTINGS_KEY,JSON.stringify(rows.map(row=>({
  city:clean(row.city),uf:row.uf,companyCode:clean(row.companyCode),workCode:clean(row.workCode),
  company:clean(row.company),cnpj:row.cnpj,loteamento:clean(row.loteamento||''),workName:clean(row.workName||''),officialWorkCode:clean(row.officialWorkCode||''),
 }))));
 localStorage.setItem(COMMISSION_CATALOG_REVISION,'1');
 if(typeof window!=='undefined'){
  window.dispatchEvent(new Event(COMPANY_WORKS_UPDATED_EVENT));
  window.dispatchEvent(new Event('flowtask-catalog-changed'));
 }
}
export function resetCompanyWorks():void{
 if(typeof localStorage==='undefined')throw Error('Armazenamento local indisponível.');
 localStorage.removeItem(COMPANY_WORKS_SETTINGS_KEY);
 if(typeof window!=='undefined'){
  window.dispatchEvent(new Event(COMPANY_WORKS_UPDATED_EVENT));
  window.dispatchEvent(new Event('flowtask-catalog-changed'));
 }
}
/** Registered aliases such as G6 (SPE G6) and B1 (B1E02) come from their configured lot name. */
export function companyWorkAlias(row:CompanyWork):string{
 return /\(([^()]*)\)\s*$/.exec(row.loteamento||'')?.[1]||'';
}
export const findCompanyWork=(value:string,kind:"company"|"workCode",rows:readonly CompanyWork[]=getCompanyWorks())=>{
 const key=companyKey(value);
 if(!key)return undefined;
 if(kind==='company')return resolveCompanyWorkSelection(value,rows);
 return rows.find(row=>companyKey(row.workCode)===key||companyKey(companyWorkAlias(row))===key||companyKey(row.officialWorkCode||'')===key);
};
/**
 * Normaliza a obra para consulta cadastral: só o código é comparado.
 * Exemplos: JARDIM DOS IPES III (A5) => A5; A5 => A5; JARDIM EUROPA (P4) => P4.
 * G6 (SPE G6) e B1 (B1E02) usam o alias definido no catálogo.
 * Não tenta comparar descrições completas de loteamento com a planilha.
 */
export function lookupWorkCode(value:unknown,rows:readonly CompanyWork[]=getCompanyWorks()):string {
 const input=companyKey(String(value??''));
 if(!input)return '';
 const aliases=new Map<string,string>();
 for(const row of rows){
  // A chave Zoho usa o código físico da obra; o apelido do loteamento é apenas entrada alternativa.
  const preferred=companyKey(row.workCode).replace(/[^A-Z0-9]/g,'');
  for(const code of [companyKey(row.workCode),companyKey(companyWorkAlias(row))].filter(Boolean))
   aliases.set(code,preferred);
 }
 const parentheses=[...input.matchAll(/\(([A-Z0-9 _-]{1,24})\)/g)]
  .map(match=>match[1].trim());
 const recognized=[...new Set(parentheses.map(code=>aliases.get(code)).filter((code):code is string=>Boolean(code)))];
 if(recognized.length>1)return ''; // Seleção ambígua: nunca adivinhar uma obra.
 if(recognized.length===1)return recognized[0];
 // Para loteamentos não catalogados, só aceita um código curto reconhecível.
 const plainCode=parentheses.filter(code=>/^[A-Z]{1,6}\d{1,6}$/.test(code));
 if(plainCode.length===1)return plainCode[0];
 if(plainCode.length>1)return '';
 const exact=aliases.get(input);
 if(exact)return exact;
 // Ex.: rótulo "A5 — ARAGUAÍNA · JARDIM DOS IPÊS" sem parênteses.
 const prefix=/^([A-Z0-9 _-]{1,16})\s*[—·]\s+/.exec(input)?.[1].trim();
 if(prefix&&aliases.has(prefix))return aliases.get(prefix)!;
 if(/^[A-Z0-9_-]{1,16}$/.test(input))return input.replace(/[^A-Z0-9]/g,'');
 return '';
}
/** Resolve a descrição inteira. O código entre parênteses só confirma um nome conhecido. */
export function findCompanyWorkByLoteamento(value:string,rows:readonly CompanyWork[]=getCompanyWorks()):CompanyWork|undefined{
 const suffix=/\s*\(([^()]*)\)\s*$/;
 const lotName=(name:string)=>{
  const key=canonical(name.replace(suffix,''));
  return key==='CAMPO BELLO LUZIMANGUES'?'CAMPO BELLO LUZ':key;
 };
 const key=lotName(value);
 if(!key)return undefined;
 const code=companyKey(value.match(suffix)?.[1]||'');
 const selected=rows.filter(row=>row.loteamento&&lotName(row.loteamento)===key&&
  (!code||[row.workCode,companyWorkAlias(row)].some(alias=>companyKey(alias)===code)));
 return selected.length===1?selected[0]:undefined;
}
/** Convert legacy descriptions into the configured canonical name only when unambiguous. */
export function canonicalCompanyLoteamento(value:string,workCode=''):string{
 const raw=clean(value).replace(/^(?:(?:LOTEAMENTO|LOT\.)\s+)+/gi,'');
 if(!raw)return '';
 const rows=getCompanyWorks().filter(row=>row.loteamento);
 const verified=findCompanyWorkByLoteamento(raw,rows);
 if(verified?.loteamento)return verified.loteamento;
 const key=canonical(raw);
 const exact=rows.find(row=>canonical(row.loteamento||'')===key);
 if(exact)return exact.loteamento||raw;
 const match=/^(.*?)\s*\(([^()]*)\)\s*$/.exec(raw);
 const name=canonical((match?.[1]||raw).trim());
 const candidates=rows.filter(row=>canonical((row.loteamento||'').replace(/\s*\([^()]*\)\s*$/,''))===name);
 const code=match?.[2]||workCode;
 if(code){
  const found=candidates.find(row=>companyKey(row.workCode)===companyKey(code)||companyKey(companyWorkAlias(row))===companyKey(code));
  if(found)return found.loteamento||raw;
  if(match)return raw; // Do not rewrite an explicit, conflicting code.
 }
 if(candidates.length===1)return candidates[0].loteamento||raw;
 return raw; // Ambiguous; never invent city or work.
}
export function companyWorkMetadata(row:CompanyWork):Record<string,string>{
 return {"Cód. empresa":row.companyCode,"Cód. empresa2":row.companyCode,"Cód. obra":row.workCode,"Empresa":row.company,"CNPJ da empresa":row.cnpj,"Cidade da empresa":row.city,"Cidade da obra":row.city,"UF da obra":row.uf||"","Loteamento cadastrado":row.loteamento||"","Obra":row.workCode,"Nome oficial da obra":row.workName||row.loteamento||"","Código oficial da obra":row.officialWorkCode||row.workCode,"Tipo de venda":companyWorkSaleType(row)};
}

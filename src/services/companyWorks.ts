export type CompanyWork = {city:string; uf?:string; companyCode:string; workCode:string; company:string; cnpj:string; loteamento?:string};
export const COMPANY_WORKS_SETTINGS_KEY='flowtask_company_works_v1';
export const COMPANY_WORKS_UPDATED_EVENT='flowtask-company-works-updated';
/** Cadastro fornecido pela administração. CNPJ é texto para preservar zeros iniciais. */
export const COMPANY_WORKS: readonly CompanyWork[] = [
  {city:'Araguaína', companyCode:'9', workCode:'A3', company:'A3 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'11160893000159', uf:'TO', loteamento:'JARDIM DOS IPES I (A3)'},
  {city:'Araguaína', companyCode:'14', workCode:'A4', company:'A4 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'12969239000153', uf:'TO', loteamento:'JARDIM DOS IPES II (A4)'},
  {city:'Araguaína', companyCode:'18', workCode:'A5', company:'A5 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13188034000101', uf:'TO', loteamento:'JARDIM DOS IPES III (A5)'},
  {city:'Araporã', companyCode:'85', workCode:'B1E02', company:'B1 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13547983000122', uf:'MG', loteamento:'JARDIM DOS IPES (B1)'},
  {city:'Gurupi', companyCode:'2', workCode:'ICONE', company:'ICONE EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10805498000113', uf:'TO', loteamento:'CAMPO BELLO (ICONE)'},
  {city:'Gurupi', companyCode:'4', workCode:'FFR', company:'FFR EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10353641000183', uf:'TO', loteamento:'JARDIM BOULEVARD (FFR)'},
  {city:'Palmas', companyCode:'1', workCode:'CONP', company:'STANCORP PARTICIPAÇÕES BRASIL LTDA', cnpj:'04193768000180', uf:'TO', loteamento:'COND. PRIVILLEGE (CONP)'},
  {city:'Palmas', companyCode:'17', workCode:'RCJI', company:'RCJI EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10368327000174', uf:'TO', loteamento:'FLOR DO CERRADO (RCJI)'},
  {city:'Porangatu', companyCode:'27', workCode:'P4', company:'P4 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'16925115000127', uf:'GO', loteamento:'JARDIM EUROPA (P4)'},
  {city:'Porangatu', companyCode:'37', workCode:'PG2', company:'PG2 EMPREENDIMENTOS IMOBILIÁRIOS LTDA', cnpj:'20658543000108', uf:'GO', loteamento:''},
  {city:'Porto Nacional', companyCode:'5', workCode:'LAGUN', company:'LAGUNA EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'09523089000145', uf:'TO', loteamento:'LAGUNA I (LAGUN)'},
  {city:'Porto Nacional', companyCode:'7', workCode:'ITAGY', company:'ITAGYBÁ EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'10742504000130', uf:'TO', loteamento:'LAGUNA II (ITAGY)'},
  {city:'Porto Nacional', companyCode:'12', workCode:'L6', company:'L6 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'12462972000187', uf:'TO', loteamento:'LAGUNA III (L6)'},
  {city:'Porto Nacional', companyCode:'16', workCode:'CBLUZ', company:'U2 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'13004059000108', uf:'TO', loteamento:'CAMPO BELLO LUZ (CBLUZ)'},
  {city:'Porto Nacional', companyCode:'36', workCode:'P2', company:'P2 EMPREENDIMENTOS IMOBILIARIOS LTDA', cnpj:'20001958000104', uf:'TO', loteamento:''},
  {city:'Sorriso', companyCode:'32', workCode:'SPE G6', company:'SPE G6 EMPREENDIMENTO IMOBILIARIO LTDA', cnpj:'18578795000185', uf:'MT', loteamento:'JARDIM DOS IPES (G6)'},
];
export const companyKey=(value:string)=>value.trim().replace(/\s+/g," ").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase();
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
  for(const field of ['city','workCode','company','companyCode'] as const)
   if(typeof row[field]!=='string'||!row[field].trim()||row[field].length>160)return false;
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
  return validateCompanyWorks(parsed)?parsed.map(row=>({...row})):COMPANY_WORKS.map(row=>({...row}));
 }catch{return [...COMPANY_WORKS];}
}
export function saveCompanyWorks(rows:CompanyWork[]):void{
 if(!validateCompanyWorks(rows))throw Error('Confira obra, loteamento, município, UF, empresa e códigos. Não podem existir obras ou loteamentos repetidos.');
 if(typeof localStorage==='undefined')throw Error('Armazenamento local indisponível.');
 localStorage.setItem(COMPANY_WORKS_SETTINGS_KEY,JSON.stringify(rows.map(row=>({
  city:clean(row.city),uf:row.uf,companyCode:clean(row.companyCode),workCode:clean(row.workCode),
  company:clean(row.company),cnpj:row.cnpj,loteamento:clean(row.loteamento||''),
 }))));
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
 return rows.find(row=>companyKey(row[kind])===key||
  (kind==='workCode'&&companyKey(companyWorkAlias(row))===key));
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
 return {"Cód. empresa":row.companyCode,"Cód. empresa2":row.companyCode,"Cód. obra":row.workCode,"Empresa":row.company,"CNPJ da empresa":row.cnpj,"Cidade da empresa":row.city,"Cidade da obra":row.city,"UF da obra":row.uf||"","Loteamento cadastrado":row.loteamento||"","Obra":row.workCode};
}

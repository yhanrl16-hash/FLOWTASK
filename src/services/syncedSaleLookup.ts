import {findCadastroVenda,getCadastroSourceConfig} from './cadastroSheets';
import type {CadastroVenda} from './cadastroSheets';
import {findCompanyWork,companyKey,lookupWorkCode} from './companyWorks';
export {lookupWorkCode} from './companyWorks';

/**
 * Consulta única do cadastro pela planilha Google autorizada.
 * Nunca mistura registros de duas fontes ou troca de origem silenciosamente após erro.
 */
export type SyncedSaleMatch={
 source:'Google Sheets';
 fields:CadastroVenda;
 sale:string;
 work:string;
 clientId:string;
 clientName:string;
 company:string;
 loteamento:string;
 quadra:string;
 lote:string;
 identifier:string;
 saleDate:string;
};
type LookupOptions={googleToken?:string|null;googleSpreadsheetId?:string|null};
export const saleWorkKey=(value:unknown)=>companyKey(String(value??'')).replace(/[^A-Z0-9]/g,'');
export const safeSheetFields=(row:CadastroVenda):CadastroVenda=>Object.fromEntries(
 Object.entries(row).filter(([key])=>!/CPF|CNPJ|TELEFONE|CELULAR|E-MAIL|EMAIL|DOCUMENTO PESSOAL/i.test(companyKey(key)))
  .map(([key,value])=>[key,String(value??'')])
);
const getField=(row:CadastroVenda,...keys:string[])=>{
 for(const key of keys){
  const found=Object.entries(row).find(([name])=>companyKey(name)===companyKey(key));
  if(found&&found[1].trim())return found[1].trim();
 }
 return '';
};
/** Cabeçalhos conhecidos são opcionais; campos não identificados permanecem apenas no registro de origem. */
export function mapSyncedSale(row:CadastroVenda,source:SyncedSaleMatch['source'],requestedWork:string,requestedSale:string):SyncedSaleMatch{
 const fields=safeSheetFields(row);
 const originalCode=getField(fields,'Cód. obra','CÓD. OBRA','Obra');
 const expectedCode=lookupWorkCode(requestedWork);
 const recordCode=originalCode?lookupWorkCode(originalCode):'';
 if(originalCode&&(!recordCode||saleWorkKey(recordCode)!==saleWorkKey(expectedCode)))
  throw Error('A obra da linha retornada pela planilha ('+originalCode+
   ') não corresponde à obra consultada ('+requestedWork+'). Nenhum cadastro foi preenchido.');
 const work=recordCode||expectedCode;
 const linkedWork=findCompanyWork(work,'workCode');
 const importedCompany=getField(fields,'Empresa','SPE');
 // A planilha não pode determinar uma SPE de outra obra (ex.: PG2 para A5).
 // E o catálogo, isoladamente, não comprova a empresa de uma venda.
 if(importedCompany&&linkedWork&&companyKey(importedCompany)!==companyKey(linkedWork.company))
  throw Error('Divergência entre a empresa da planilha ('+importedCompany+
   ') e o cadastro da obra '+work+' ('+linkedWork.company+
   '). Confira as configurações antes de preencher o processo.');
 const company=linkedWork&&importedCompany?importedCompany:'';
 // Preservar exatamente o loteamento fornecido pela planilha; não
 // sobrescrevê-lo por nome de outra fonte sem a conferência do operador.
 const lot=getField(fields,'Loteamento');
 return {
  source,fields,sale:getField(fields,'Venda','Chave')||requestedSale,
  work:work,
  clientId:getField(fields,'Cód. cliente','CÓD. CLIENTE','Código do cliente'),
  clientName:getField(fields,'Nome do cliente','NOME DO CLIENTE','Cliente'),
  company,
  loteamento:lot,
  // Não deduzir quadra/lote de Logradouro ou Identificador: podem representar outra coisa.
  quadra:getField(fields,'Quadra','QD'),
  lote:getField(fields,'Lote','LT'),
  identifier:getField(fields,'Identificador'),
  saleDate:getField(fields,'Data da venda','DATA DA VENDA'),
 };
}
export async function lookupSyncedSale(
 _category:string,work:string,sale:string,options:LookupOptions={}
):Promise<SyncedSaleMatch>{
 const code=lookupWorkCode(work);
 if(!saleWorkKey(sale)||!code)throw Error('Informe a venda e o código da obra (A5, A3, A4, P4 etc.). Se selecionar um loteamento, o código deve constar entre parênteses.');
 const source=getCadastroSourceConfig();
 const spreadsheetId=source?.spreadsheetId||options.googleSpreadsheetId||'';
 if(!spreadsheetId)throw Error('Nenhuma planilha vinculada para esta categoria. Configure o cadastro Google em Configurações → Importação de dados.');
 if(!options.googleToken)throw Error('A consulta do Google Sheets requer conexão autorizada. Conecte sua conta Google.');
 const data=await findCadastroVenda(options.googleToken,spreadsheetId,sale,code,source?.sheetName||'Dados Cadastrais');
 return mapSyncedSale(data,'Google Sheets',code,sale);
}

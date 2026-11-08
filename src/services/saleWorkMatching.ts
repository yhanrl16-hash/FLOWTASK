import {companyKey,lookupWorkCode} from './companyWorks';
import {zohoProcessKey,rowMatchesKey} from './zohoSyncKey';

/**
 * Consulta de Venda + Obra: compara apenas códigos (A5, A3, A4, P4 etc.).
 * "JARDIM DOS IPÊS III (A5)" e "A5" são equivalentes.
 * A planilha pode fornecer o código na coluna Cód. obra ou dentro de Obra.
 */
export const normalizedSaleKey=(value:unknown)=>companyKey(String(value??'')).replace(/[^A-Z0-9]/g,'');
const headerKey=(value:string)=>companyKey(value).replace(/[^A-Z0-9]/g,'');
function byHeaders(row:Record<string,unknown>,...headers:string[]):unknown[]{
 const allowed=new Set(headers.map(headerKey));
 return Object.entries(row).filter(([key])=>allowed.has(headerKey(key))).map(([,value])=>value);
}
export function saleWorkRowMatches(row:Record<string,unknown>,sale:unknown,work:unknown):boolean{
 const soughtCode=lookupWorkCode(work),soughtSale=normalizedSaleKey(sale);
 if(!soughtCode||!soughtSale)return false;
 const expected=zohoProcessKey(soughtCode,soughtSale);
 const keys=byHeaders(row,'Chave').map(normalizedSaleKey).filter(Boolean);
 // A Chave, quando disponível, é a identidade primária: nunca combine
 // uma venda de uma linha com uma obra de outra.
 if(keys.length)return keys.length===1&&keys[0]===expected&&rowMatchesKey(row,expected);
 const workValues=byHeaders(row,'Cód. obra','Cod Obra','Código Obra','Código da obra','Obra');
 const sales=byHeaders(row,'Venda','Nº Venda','Numero da Venda');
 return workValues.some(value=>lookupWorkCode(value)===soughtCode)&&
  sales.some(value=>normalizedSaleKey(value)===soughtSale);
}

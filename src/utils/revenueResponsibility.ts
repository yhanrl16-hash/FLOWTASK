/** Regra operacional: todo o exercício da venda e os anteriores não são do cliente. */
export function normalizeSaleDate(value=''):string{
 const text=value.trim();
 const br=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
 const iso=br?`${br[3]}-${br[2]}-${br[1]}`:text;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return '';
 const date=new Date(iso+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso?iso:'';
}
export function revenueYear(item:{year?:number;period?:string}):number|undefined{
 const explicit=item.year;
 if(typeof explicit==='number'&&Number.isInteger(explicit)&&explicit>=1900&&explicit<=9999)return explicit;
 const years=[...new Set(item.period?.match(/\b(?:19|20|21)\d{2}\b/g)||[])];
 return years.length===1?Number(years[0]):undefined;
}
export function isOutsideClientResponsibility(item:{year?:number;period?:string},saleDate=''):boolean{
 const date=normalizeSaleDate(saleDate),year=revenueYear(item);
 return Boolean(date&&year!==undefined&&year<=Number(date.slice(0,4)));
}

export interface AdministrativeInstallment {id:string;number:string;dueDate:string;amount:number}
const moneyCents=(n:number)=>Number.isFinite(n)?Math.round(n*100):NaN;
export function normalizeInstallmentNumber(value:string):string{
 const raw=value.trim().toLocaleUpperCase('pt-BR').replace(/^PARCELA\s*(?:N[º°.]?\s*)?/,'').replace(/^PARC\.?\s*/,'').replace(/\s+/g,'');
 return /^\d+$/.test(raw)?String(Number(raw)):raw;
}
export function validateAdministrativeInstallments(
 overdue:AdministrativeInstallment[],notice:AdministrativeInstallment[],
 options:{requireBoth?:boolean}={}
):{valid:boolean;matching:string[];error:string}{
 if(!overdue.length&&!notice.length&&!options.requireBoth)return {valid:true,matching:[],error:''};
 if(!overdue.length||!notice.length)return {valid:false,matching:[],error:'Informe parcelas em atraso e parcelas da notificação administrativa.'};
 if(overdue.some(item=>!item.number.trim()||!Number.isFinite(item.amount)||moneyCents(item.amount)<0))
  return {valid:false,matching:[],error:'Informe o número de cada parcela em atraso. Valores não são obrigatórios.'};
 if(notice.some(item=>!item.number.trim()||!Number.isFinite(item.amount)||moneyCents(item.amount)<0))
  return {valid:false,matching:[],error:'Informe o número de cada parcela da notificação; o valor é opcional.'};
 const duplicates=(items:AdministrativeInstallment[])=>{
  const keys=items.map(i=>normalizeInstallmentNumber(i.number));
  return new Set(keys).size!==keys.length;
 };
 if(duplicates(overdue)||duplicates(notice))return {valid:false,matching:[],error:'Não repita números de parcelas na mesma lista.'};
 const noticeNumbers=new Set(notice.map(i=>normalizeInstallmentNumber(i.number)));
 const matching=overdue.filter(i=>noticeNumbers.has(normalizeInstallmentNumber(i.number))).map(i=>normalizeInstallmentNumber(i.number));
 if(!matching.length)return {valid:false,matching:[],error:'Nenhuma parcela corresponde: pelo menos um número deve constar tanto nas parcelas em atraso quanto na notificação.'};
 return {valid:true,matching,error:''};
}

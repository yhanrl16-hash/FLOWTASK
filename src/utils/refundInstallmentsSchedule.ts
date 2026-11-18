/**
 * Discrimina somente prestações de restituição cujo total e quantidade estejam
 * cadastrados no processo. Não gera vencimentos ou grava agendamentos.
 * Todas as operações são feitas em centavos para preservar o saldo exato.
 */
export type RefundInstallmentRow={
 number:number;
 amount:number;
 dueDate?:string;
};
export type RefundInstallmentBreakdown={
 rows:RefundInstallmentRow[];
 warning?:string;
 source:'quantidade_cadastrada'|'valor_por_parcela'|'ausente'|'inconsistente';
 total:number;
};
const toCents=(n:number)=>Math.round(n*100);
const validDate=(s:string|undefined)=>Boolean(s&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&
 !Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);
export function buildRefundInstallmentBreakdown(input:{
 provisioned:number;
 count?:number;
 amountPerInstallment?:number;
 firstDueDate?:string;
 finalDueDate?:string;
}):RefundInstallmentBreakdown{
 const {provisioned,count,amountPerInstallment,firstDueDate,finalDueDate}=input;
 if(count===undefined||count===0)return{rows:[],source:'ausente',total:0};
 if(!Number.isInteger(count)||count<1||count>240)return{
  rows:[],source:'inconsistente',total:0,
  warning:'Quantidade de parcelas inválida; confira o cadastro antes de gerar valores.',
 };
 if(!Number.isFinite(provisioned)||provisioned<0)return{
  rows:[],source:'inconsistente',total:0,
  warning:'Não há base de restituição válida para distribuir entre as parcelas.',
 };
 const totalCents=toCents(provisioned);
 const hasFixed=typeof amountPerInstallment==='number'&&
  Number.isFinite(amountPerInstallment)&&amountPerInstallment>0;
 const fixedCents=hasFixed?toCents(amountPerInstallment):Math.floor(totalCents/count);
 if(fixedCents*(count-1)>totalCents)return{
  rows:[],source:'inconsistente',total:provisioned,
  warning:'O valor registrado de cada parcela ultrapassa o provisionado calculado. Confira antes de autorizar pagamentos.',
 };
 const rows=Array.from({length:count},(_,i)=>{
  const isLast=i===count-1;
  const date=i===0?firstDueDate:isLast?finalDueDate:undefined;
  return{
   number:i+1,
   amount:(isLast?totalCents-fixedCents*(count-1):fixedCents)/100,
   ...(validDate(date)?{dueDate:date}:{}),
  };
 });
 return{
  rows,
  source:hasFixed?'valor_por_parcela':'quantidade_cadastrada',
  total:totalCents/100,
 };
}

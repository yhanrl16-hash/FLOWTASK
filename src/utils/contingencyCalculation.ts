/** Manual arithmetic only. Never reads process data, official settings or permissions. */
export function contingencyCalculation(base:string,deductions:string,installments:string){
 const toCents=(value:string)=>{
  if(!/^\d{1,9}(?:\.\d{1,2})?$/.test(value))return null;
  const cents=Math.round(Number(value)*100);
  return Number.isSafeInteger(cents)?cents:null;
 };
 const b=toCents(base),d=toCents(deductions),n=Number(installments);
 if(b===null||d===null||!/^\d{1,3}$/.test(installments)||!Number.isInteger(n)||n<1||n>240)return null;
 const balance=b-d;
 const total=Math.max(0,balance);
 const installment=Math.floor(total/n);
 return {balance,total,installment,last:total-installment*(n-1),count:n};
}

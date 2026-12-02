export function validPaymentDay(date:string):boolean {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const d=new Date(date+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date;
}
export const validPaymentReference=(v:string|undefined)=>Boolean(v?.trim()&&!/^(?:-|0+|n\/?a|não informado|nao informado|pendente|a definir)$/i.test(v.trim()));

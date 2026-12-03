export function validPaymentDay(date:string):boolean {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const d=new Date(date+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date;
}
export const validPaymentReference=(v:string|undefined)=>Boolean(v?.trim()&&!/^(?:-|0+|n\/?a|não informado|nao informado|pendente|a definir)$/i.test(v.trim()));

/** Data civil da operação, sem conversão do vencimento para UTC local. */
export function paymentCalendarDay(now:Date=new Date()):string{
 if(!Number.isFinite(now.getTime()))return '';
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Araguaina',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const get=(type:string)=>parts.find(p=>p.type===type)?.value||'';
 return get('year')+'-'+get('month')+'-'+get('day');
}
/** Confirmação operacional pelo calendário; não é prova de liquidação. */
export function paymentDateReached(date:string|undefined,now:Date=new Date()):boolean{
 const today=paymentCalendarDay(now);
 return Boolean(today&&date&&validPaymentDay(date)&&date<=today);
}

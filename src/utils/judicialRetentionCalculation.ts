/** Cálculo de distrato judicial segundo demonstrativo de retenções por rubrica.
 * Aditivo é um cálculo independente, nunca somado automaticamente ao original. */
export type JudicialPaid = {principal?:number;interest?:number;correction?:number;addition?:number;discount?:number;cession?:number};
export type JudicialRetention = {id:string;description:string;mode:'percent'|'fixed';basis:'paid'|'free';base?:number;percent?:number;amount?:number};
export type JudicialScenario = {rows:JudicialRetention[];costs?:number;insurance?:number};
export type JudicialCalculation = {paid:JudicialPaid;original:JudicialScenario;addendum:JudicialScenario;selected:'manual'|'original'|'addendum';previousRefund?:number};
const money=(n:number|undefined,label:string)=>{
 if(typeof n!=='number'||!Number.isFinite(n)||n<0||!Number.isSafeInteger(Math.round(n*100)))throw Error('Informe '+label+' válido.');
 return Math.round(n*100);
};
export function judicialPaidCents(p:JudicialPaid){
 const principal=money(p.principal,'o principal');
 const total=principal+money(p.interest??0,'juros')+money(p.correction??0,'correção')+money(p.addition??0,'acréscimos')-money(p.discount??0,'descontos')+money(p.cession??0,'cessão');
 if(total<0||!Number.isSafeInteger(total))throw Error('Total pago inválido.');
 return total;
}
export function calculateJudicialScenario(paid:JudicialPaid,scenario:JudicialScenario){
 const total=judicialPaidCents(paid);
 if(!scenario.rows.length)throw Error('Informe pelo menos uma rubrica (inclusive zero, se não houver retenção).');
 const rows=scenario.rows.map(r=>{
  if(!r.description.trim())throw Error('Informe a descrição de cada retenção.');
  let amount:number,base:number|undefined;
  if(r.mode==='fixed')amount=money(r.amount,'o valor fixo');
  else {
   base=r.basis==='paid'?total:money(r.base,'a base livre');
   if(typeof r.percent!=='number'||!Number.isFinite(r.percent)||r.percent<0||r.percent>100||Math.abs(r.percent*100-Math.round(r.percent*100))>1e-7)throw Error('Informe percentual de 0 a 100 com até duas casas decimais.');
   const product=base*Math.round(r.percent*100);
   if(!Number.isSafeInteger(product+5000))throw Error('Base acima do limite de cálculo.');
   // Arredondamento comercial por rubrica, inclusive meio centavo.
   amount=Math.floor((product+5000)/10000);
  }
  return {...r,baseCents:base,amountCents:amount};
 });
 const retained=rows.reduce((sum,row)=>sum+row.amountCents,0);
 const costs=money(scenario.costs??0,'custas'),insurance=money(scenario.insurance??0,'seguro');
 const balance=total-retained-costs-insurance;
 if(!Number.isSafeInteger(retained)||!Number.isSafeInteger(balance))throw Error('Montante acima do limite de cálculo.');
 return {paidCents:total,retainedCents:retained,costsCents:costs,insuranceCents:insurance,balanceCents:balance,refundCents:Math.max(0,balance),rows};
}
export function selectedJudicialScenario(data:JudicialCalculation|undefined){
 if(!data||data.selected==='manual')return undefined;
 return calculateJudicialScenario(data.paid,data[data.selected]);
}

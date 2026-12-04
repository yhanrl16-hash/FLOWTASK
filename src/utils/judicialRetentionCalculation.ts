/** Cálculo de distrato judicial segundo demonstrativo de retenções por rubrica.
 * Aditivo é um cálculo independente, nunca somado automaticamente ao original. */
export type JudicialPaid = {principal?:number;interest?:number;correction?:number;addition?:number;discount?:number;cession?:number};
export type JudicialRetention = {id:string;description:string;mode:'percent'|'fixed';basis:'paid'|'free'|'subtotal';base?:number;percent?:number;amount?:number};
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
 let running=total;
 const rows=scenario.rows.map(r=>{
  if(!r.description.trim())throw Error('Informe a descrição de cada retenção.');
  let amount:number,base:number|undefined;
  if(r.mode==='fixed')amount=money(r.amount,'o valor fixo');
  else {
   base=r.basis==='paid'?total:r.basis==='subtotal'?Math.max(0,running):money(r.base,'a base livre');
   if(typeof r.percent!=='number'||!Number.isFinite(r.percent)||r.percent<0||r.percent>100||Math.abs(r.percent*100-Math.round(r.percent*100))>1e-7)throw Error('Informe percentual de 0 a 100 com até duas casas decimais.');
   const product=base*Math.round(r.percent*100);
   if(!Number.isSafeInteger(product+5000))throw Error('Base acima do limite de cálculo.');
   // Arredondamento comercial por rubrica, inclusive meio centavo.
   amount=Math.floor((product+5000)/10000);
  }
  running-=amount;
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

/** Fonte única: o demonstrativo salvo no Distrato prevalece sobre o legado do Acordo. */
export function judicialCalculationFromTask(task:Pick<import('../types').ProcessTask,'category'|'distratoData'|'agreementData'>):JudicialCalculation|undefined{
 if(task.category!=='Acordo Jurídico')return undefined;
 return task.distratoData?.judicialCalculation??task.agreementData?.judicialCalculation;
}
/** Prefill only recorded values; the legacy original balance is kept until explicit save. */
export function judicialDistratoDraft(task:Pick<import('../types').ProcessTask,'category'|'distratoData'|'agreementData'>):JudicialCalculation{
 const saved=judicialCalculationFromTask(task);if(saved)return saved;
 const d=task.distratoData;
 return {paid:d?{principal:d.paidPrincipalAmount,interest:d.contractInterestAmount,correction:d.monetaryCorrectionAmount,addition:d.additionAmount,discount:d.discountAmount,cession:d.assignmentOfRightsAmount}:{},
 original:{rows:d&&Number.isFinite(d.calculatedRetentionAmount)?[{id:'legacy-retention',description:'Retenção total anteriormente registrada — conferir rubricas',mode:'fixed',basis:'free',amount:d.calculatedRetentionAmount}]:[],...(d?.outstandingSaleCostsAmount===undefined?{}:{costs:d.outstandingSaleCostsAmount})},
 addendum:{rows:[]},selected:'manual'};
}
export function buildJudicialDistratoData(value:JudicialCalculation,previous?:import('../types').DistratoScreenData):import('../types').DistratoScreenData{
 const original=calculateJudicialScenario(value.paid,value.original);
 if(original.balanceCents<0)throw Error('Confira o saldo negativo do distrato original.');
 if(value.addendum.rows.length){const addendum=calculateJudicialScenario(value.paid,value.addendum);if(addendum.balanceCents<0)throw Error('Confira o saldo negativo do aditivo.');}
 const chosen=selectedJudicialScenario(value);
 if(chosen&&chosen.balanceCents<0)throw Error('Confira o demonstrativo selecionado.');
 const p=value.paid;
 const tax=money(previous?.outstandingIptuAmount??0,'IPTU anteriormente lançado');
 const debt=original.costsCents+original.insuranceCents+tax;
 const balance=original.balanceCents-tax;
 return {...previous,
 paidPrincipalAmount:p.principal!,contractInterestAmount:p.interest??0,monetaryCorrectionAmount:p.correction??0,
 additionAmount:p.addition??0,discountAmount:p.discount??0,assignmentOfRightsAmount:p.cession??0,
 totalPaidAmount:original.paidCents/100,retentionPercentage:original.paidCents?original.retainedCents/original.paidCents*100:0,
 retentionMode:'fixed',fixedRetentionAmount:original.retainedCents/100,retentionEntries:[],
 calculatedRetentionAmount:original.retainedCents/100,outstandingSaleCostsAmount:(original.costsCents+original.insuranceCents)/100,
 outstandingDebtAmount:debt/100,totalToReceive:Math.max(0,balance)/100,balanceDueAmount:Math.max(0,-balance)/100,
 judicialCalculation:JSON.parse(JSON.stringify(value)) as JudicialCalculation};
}

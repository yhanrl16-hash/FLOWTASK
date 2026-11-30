export const DISTRATO_DISTRIBUTION_CATEGORIES=[
 {key:'retention',label:'Retenção',color:'#6366f1'},
 {key:'iptu',label:'IPTU',color:'#f59e0b'},
 {key:'costs',label:'Custas',color:'#ef4444'},
 {key:'net',label:'Restituição',color:'#16a34a'},
] as const;
type Totals={totalPaidAmount:number;calculatedRetentionAmount:number;totalToReceive:number;outstandingDebtAmount:number;balanceDueAmount:number};
const cents=(n:number)=>Math.round(n*100);
/** Presentation only, using the same canonical totals and linked amounts as the form.
 * Percentages always refer to the original paid base, even when debts exceed it. */
export function distratoPaidDistribution(totals:Totals,iptu:number,costs:number){
 const amounts=[totals.calculatedRetentionAmount,iptu,costs,totals.totalToReceive];
 const values=[totals.totalPaidAmount,totals.outstandingDebtAmount,totals.balanceDueAmount,...amounts];
 if(values.some(v=>!Number.isFinite(v)||v<0))return {status:'invalid' as const,rows:[],baseMarker:null,excess:0};
 const base=cents(totals.totalPaidAmount),debt=cents(totals.outstandingDebtAmount),excess=cents(totals.balanceDueAmount);
 const parts=amounts.map(cents),sum=parts.reduce((a,b)=>a+b,0);
 const balanced=parts[1]+parts[2]===debt&&sum===base+excess&&!(parts[3]>0&&excess>0);
 const scale=Math.max(base,sum);
 let cursor=0;
 const rows=DISTRATO_DISTRIBUTION_CATEGORIES.map((category,i)=>{
  const width=scale>0?parts[i]/scale*100:0;
  const row={...category,amount:parts[i]/100,percentage:base>0?parts[i]/base*100:null,start:cursor,width};
  cursor+=width;
  return row;
 });
 return {status:!balanced?'mismatch' as const:base===0?'empty' as const:'ready' as const,rows,baseMarker:balanced&&base>0&&sum>base?base/sum*100:null,excess:excess/100};
}

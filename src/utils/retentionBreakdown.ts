/** Retenções legadas mantêm a base original. Novas rubricas podem usar
 * o subtotal após os descontos anteriores, com incidência explícita.
 * A coluna retentionPercentage permanece compatível com processos antigos.
 */
export type RetentionEntry={id:string;label:string;percentage:number;mode?:'percentage'|'fixed';fixedAmount?:number;coefficient?:number;basis?:'original'|'subtotal'};
export const retentionPercent=(value:unknown):number =>
 typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100?value:NaN;
/** Coeficiente padrão 1 preserva todos os descontos legados.
 * A multiplicação decimal precede o arredondamento monetário do total. */
export function retentionEntryPercent(entry:RetentionEntry):number{
 if(entry.mode==='fixed')return 0;
 const coefficient=entry.coefficient??1;
 if(!Number.isSafeInteger(coefficient)||coefficient<1||!Number.isFinite(retentionPercent(entry.percentage)))return NaN;
 const [mantissa,exponent='0']=String(entry.percentage).split('e');
 const [whole,fraction='']=mantissa.split('.');
 const scale=fraction.length-Number(exponent);
 return Number((BigInt(whole+fraction)*BigInt(coefficient)).toString()+'e'+String(-scale));
}
export function totalRetentionPercent(primary:number,entries:readonly RetentionEntry[]|undefined):number{
 // The original field may contain legacy precision beyond three decimal
 // places (e.g. 33.333%). Never invalidate or silently round these records.
 if(!Number.isFinite(retentionPercent(primary)))return NaN;
 const percentages=(entries||[]).map(retentionEntryPercent);
 if(percentages.some(value=>!Number.isFinite(retentionPercent(value))))return NaN;
 const ids=(entries||[]).map(e=>e.id);
 if(ids.some(id=>!id||typeof id!=='string')||new Set(ids).size!==ids.length)return NaN;
 const values=[primary,...percentages.filter((_,i)=>(entries||[])[i].basis!=='subtotal')].map(value=>{
  const [mantissa,exponent='0']=String(value).split('e');
  const [whole,fraction='']=mantissa.split('.');
  return {digits:BigInt(whole+fraction),scale:fraction.length-Number(exponent)};
 });
 const scale=Math.max(...values.map(value=>value.scale));
 const sum=values.reduce((total,value)=>total+value.digits*10n**BigInt(scale-value.scale),0n);
 return sum<=100n*10n**BigInt(scale)?Number(sum.toString()+'e-'+scale):NaN;
}
export function validateRetentionBreakdown(primary:number,entries:readonly RetentionEntry[]|undefined):string|undefined{
 if(!Number.isFinite(totalRetentionPercent(primary,entries)))return 'A soma dos percentuais de retenção deve estar entre 0% e 100% e os identificadores devem ser únicos.';
 return undefined;
}

/** Percentual equivalente sobre a base original; nunca recalcular o valor fixo
 * a partir de um percentual formatado/arredondado. */
export function retentionEquivalentPercent(totalPaid:number,retained:number):number|null{
 if(!Number.isFinite(totalPaid)||totalPaid<=0||!Number.isFinite(retained)||retained<0||retained>totalPaid)return null;
 return retained/totalPaid*100;
}
export function validateFixedRetention(totalPaid:number,amount:number):string|undefined{
 if(!Number.isFinite(amount)||amount<0||!Number.isFinite(totalPaid)||totalPaid<0||amount>totalPaid)
  return 'Retenção fixa deve estar entre zero e o total pago.';
}
export function effectiveRetentionPercent(data:{retentionMode?:'percentage'|'fixed';retentionPercentage:number;retentionEntries?:RetentionEntry[];totalPaidAmount:number;calculatedRetentionAmount:number}):number|null{
 return data.retentionMode==='fixed'||data.retentionEntries?.some(e=>e.mode==='fixed'||e.basis==='subtotal')?retentionEquivalentPercent(data.totalPaidAmount,data.calculatedRetentionAmount):totalRetentionPercent(data.retentionPercentage,data.retentionEntries);
}
/** Ao trocar a modalidade, preservar o total quando os percentuais adicionais
 * cabem no equivalente. Não apagar as retenções detalhadas. */
export function primaryForEquivalentRetention(totalPaid:number,retained:number,entries:readonly RetentionEntry[]|undefined):number|null{
 if(entries?.some(e=>e.mode!=='fixed'&&e.basis==='subtotal'))return primaryForSubtotalTarget(totalPaid,retained,entries);
 const fixed=fixedEntryAmount(entries);
 const equivalent=retentionEquivalentPercent(totalPaid,retained-fixed);
 const extra=totalRetentionPercent(0,entries);
 if(!Number.isFinite(extra))return null;
 if(totalPaid===0&&retained===0&&extra===0&&fixed===0)return 0;
 if(equivalent===null||equivalent<extra)return null;
 const primary=equivalent-extra;
 return Number.isFinite(totalRetentionPercent(primary,entries))?primary:null;
}

export const fixedEntryAmount=(entries:readonly RetentionEntry[]|undefined):number=>{
 const rows=(entries||[]).filter(e=>e.mode==='fixed');
 if(rows.some(e=>typeof e.fixedAmount!=='number'||!Number.isFinite(e.fixedAmount)||e.fixedAmount<0))return NaN;
 return rows.reduce((sum,e)=>sum+Math.round(e.fixedAmount!*100),0)/100;
};
export function validateMixedRetention(totalPaid:number,primary:number,entries:readonly RetentionEntry[]|undefined):string|undefined{
 const issue=validateRetentionBreakdown(primary,entries);
 if(issue)return issue;
 const fixed=fixedEntryAmount(entries);
 if(!Number.isFinite(fixed)||fixed<0)return 'Informe valores fixos válidos e não negativos.';
 if(!Number.isFinite(totalPaid)||totalPaid<0)return 'Base da retenção inválida.';
 const result=retentionBreakdownAmounts(totalPaid,primary,entries);
 if(result.totalCents>Math.round(totalPaid*100))return 'A soma dos descontos não pode ultrapassar o total pago.';
}

type BilateralRetentionData={bilateralRetention?:{contractAmount:number;fruitionAmount:number;base?:'contract'|'paid'}};
export function distratoRetentionBase(data:BilateralRetentionData,totalPaid:number):number{
 return data.bilateralRetention&&data.bilateralRetention.base!=='paid'?Math.max(0,Number(data.bilateralRetention.contractAmount)||0):totalPaid;
}
export function distratoFruition(data:BilateralRetentionData):number{
 return data.bilateralRetention?Math.round(Math.max(0,Number(data.bilateralRetention.fruitionAmount)||0)*100)/100:0;
}
export function contractualRetentionAmount(data:BilateralRetentionData,totalRetention:number):number{
 return Math.round((totalRetention-distratoFruition(data))*100)/100;
}
export function validateBilateralRetention(data:BilateralRetentionData):string|undefined{
 if(!data.bilateralRetention)return;
 const {contractAmount,fruitionAmount}=data.bilateralRetention;
 if(data.bilateralRetention.base!=='paid'&&(!Number.isFinite(contractAmount)||contractAmount<=0))return 'Informe o valor do contrato para calcular a retenção bilateral.';
 if(!Number.isFinite(fruitionAmount)||fruitionAmount<0)return 'Informe um valor de fruição válido e não negativo.';
}

/** The fixed amount never changes. Its displayed equivalent uses the subtotal
 * by default; old percentage entries with no basis preserve original incidence. */
export const retentionEntryBasis=(entry:RetentionEntry):'original'|'subtotal'=>entry.basis??(entry.mode==='fixed'?'subtotal':'original');
export const hasSubtotalPercent=(entries:readonly RetentionEntry[]|undefined)=>Boolean(entries?.some(e=>e.mode!=='fixed'&&e.basis==='subtotal'));
export function retentionBreakdownAmounts(base:number,primary:number,entries:readonly RetentionEntry[]|undefined){
 const baseCents=Math.round(base*100);
 let originalPct=primary;
 let originalCents=Math.round(baseCents*primary/100);
 let totalCents=originalCents;
 const rows=(entries||[]).map(entry=>{
  const subtotalCents=Math.max(0,baseCents-totalCents);
  const basisCents=retentionEntryBasis(entry)==='subtotal'?subtotalCents:baseCents;
  let amountCents:number;
  if(entry.mode==='fixed')amountCents=Math.round((entry.fixedAmount??0)*100);
  else if(retentionEntryBasis(entry)==='subtotal')amountCents=Math.round(basisCents*retentionEntryPercent(entry)/100+1e-9);
  else{
   originalPct+=retentionEntryPercent(entry);
   const next=Math.round(baseCents*originalPct/100+1e-9);
   amountCents=next-originalCents;originalCents=next;
  }
  totalCents+=amountCents;
  return {basisCents,subtotalCents,amountCents,remainingCents:baseCents-totalCents};
 });
 // Preserve the legacy aggregate rounding when no subtotal percentage exists.
 if(!hasSubtotalPercent(entries))totalCents=Math.round(base*totalRetentionPercent(primary,entries))+Math.round(fixedEntryAmount(entries)*100);
 return {totalCents,rows};
}
function primaryForSubtotalTarget(base:number,target:number,entries:readonly RetentionEntry[]):number|null{
 if(!Number.isFinite(base)||base<=0||!Number.isFinite(target)||target<0||target>base)return null;
 const max=100-totalRetentionPercent(0,entries);
 if(!Number.isFinite(max)||max<0)return null;
 const wanted=Math.round(target*100);
 let lo=0,hi=max;
 for(let i=0;i<65;i++){
  const mid=(lo+hi)/2;
  const amount=retentionBreakdownAmounts(base,mid,entries).totalCents;
  if(amount===wanted)return mid;
  if(amount<wanted)lo=mid;else hi=mid;
 }
 for(const p of [lo,hi,0,max])if(retentionBreakdownAmounts(base,p,entries).totalCents===wanted)return p;
 return null;
}

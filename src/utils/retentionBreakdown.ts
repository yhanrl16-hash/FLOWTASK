/** Percentuais somados sobre uma base comum, original ou após retenções fixas.
 * A coluna retentionPercentage permanece compatível com processos antigos.
 */
export type RetentionEntry={id:string;label:string;percentage:number;mode?:'percentage'|'fixed';fixedAmount?:number;coefficient?:number};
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
 const values=[primary,...percentages].map(value=>{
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
 return data.retentionMode==='fixed'||data.retentionEntries?.some(e=>e.mode==='fixed')?retentionEquivalentPercent(data.totalPaidAmount,data.calculatedRetentionAmount):totalRetentionPercent(data.retentionPercentage,data.retentionEntries);
}
/** Ao trocar a modalidade, preservar o total quando os percentuais adicionais
 * cabem no equivalente. Não apagar as retenções detalhadas. */
export function primaryForEquivalentRetention(totalPaid:number,retained:number,entries:readonly RetentionEntry[]|undefined,subtotal=false):number|null{
 const fixed=fixedEntryAmount(entries);
 const equivalent=retentionEquivalentPercent(subtotal?Math.max(0,totalPaid-fixed):totalPaid,retained-fixed);
 const extra=totalRetentionPercent(0,entries);
 if(!Number.isFinite(extra))return null;
 if((totalPaid===0&&retained===0&&extra===0&&fixed===0)||(subtotal&&totalPaid===fixed&&retained===fixed&&extra===0))return 0;
 if(equivalent===null||equivalent<extra)return null;
 const primary=equivalent-extra;
 return Number.isFinite(totalRetentionPercent(primary,entries))?primary:null;
}

export const fixedEntryAmount=(entries:readonly RetentionEntry[]|undefined):number=>{
 const rows=(entries||[]).filter(e=>e.mode==='fixed');
 if(rows.some(e=>typeof e.fixedAmount!=='number'||!Number.isFinite(e.fixedAmount)||e.fixedAmount<0))return NaN;
 return rows.reduce((sum,e)=>sum+Math.round(e.fixedAmount!*100),0)/100;
};
export function validateMixedRetention(totalPaid:number,primary:number,entries:readonly RetentionEntry[]|undefined,subtotal=false):string|undefined{
 const issue=validateRetentionBreakdown(primary,entries);
 if(issue)return issue;
 const fixed=fixedEntryAmount(entries);
 if(!Number.isFinite(fixed)||fixed<0)return 'Informe valores fixos válidos e não negativos.';
 if(!Number.isFinite(totalPaid)||totalPaid<0)return 'Base da retenção inválida.';
 const pct=totalRetentionPercent(primary,entries);
 if(fixed>totalPaid||Math.round((subtotal?Math.max(0,totalPaid-fixed):totalPaid)*pct+1e-8)+Math.round(fixed*100)>Math.round(totalPaid*100))return 'A soma dos descontos não pode ultrapassar o total pago.';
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

/** Subtotal em centavos após as retenções fixas. */
export const retentionSubtotal=(base:number,entries:readonly RetentionEntry[]|undefined)=>Math.max(0,Math.round(base*100)-Math.round(fixedEntryAmount(entries)*100))/100;

/** Regra UAU: retenções fixas antecedem os percentuais quando a base é o valor pago.
 * A configuração original antiga não pode impedir a regra. Base contratual bilateral
 * continua separada, pois não equivale aos valores pagos. */
export function resolveRetentionCalculationMode(data:{retentionCalculationMode?:'auto'|'original'|'subtotal';retentionEntries?:readonly RetentionEntry[];bilateralRetention?:{base?:'contract'|'paid'}}):'original'|'subtotal'{
 const paidBasis=!data.bilateralRetention||data.bilateralRetention.base==='paid';
 if(paidBasis&&data.retentionEntries?.some(entry=>entry.mode==='fixed'&&(entry.fixedAmount??0)>0))return 'subtotal';
 return data.retentionCalculationMode==='subtotal'?'subtotal':'original';
}

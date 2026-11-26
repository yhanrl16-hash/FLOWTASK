/** Retenções independentes sobre a mesma base: nunca aplicar percentual sobre
 * saldo já reduzido nem acumular arredondamentos de cada linha no total.
 * A coluna retentionPercentage permanece compatível com processos antigos.
 */
export type RetentionEntry={id:string;label:string;percentage:number};
export const retentionPercent=(value:unknown):number =>
 typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100?value:NaN;
export function totalRetentionPercent(primary:number,entries:readonly RetentionEntry[]|undefined):number{
 // The original field may contain legacy precision beyond three decimal
 // places (e.g. 33.333%). Never invalidate or silently round these records.
 if(!Number.isFinite(retentionPercent(primary)))return NaN;
 const percentages=(entries||[]).map(e=>e.percentage);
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

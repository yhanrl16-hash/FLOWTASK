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
 const thousandths=percentages.map(v=>Math.round(v*1000));
 if(percentages.some((value,i)=>Math.abs(value*1000-thousandths[i])>0.000001))return NaN;
 const combined=primary+thousandths.reduce((sum,value)=>sum+value,0)/1000;
 return combined<=100+1e-9?combined:NaN;
}
export function validateRetentionBreakdown(primary:number,entries:readonly RetentionEntry[]|undefined):string|undefined{
 if(!Number.isFinite(totalRetentionPercent(primary,entries)))return 'A soma dos percentuais de retenção deve estar entre 0% e 100%, com até três casas decimais e identificadores únicos.';
 return undefined;
}

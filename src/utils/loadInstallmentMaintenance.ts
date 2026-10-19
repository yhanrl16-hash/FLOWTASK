import type {InstallmentMaintenanceData} from '../types';
import {simulateInstallmentMaintenance} from './installmentMaintenance';
export function loadInstallmentMaintenance(data?:InstallmentMaintenanceData){
 if(!data)return {amount:'',count:'',fixed:{} as Record<number,number>};
 const fixed=data.fixedCents??Object.fromEntries((data.rows||[]).filter(row=>row.isFixed).map(row=>[row.number,row.amountCents]));
 simulateInstallmentMaintenance(data.totalAmount,data.count,fixed);
 return {amount:data.totalAmount.toFixed(2),count:String(data.count),fixed:{...fixed}};
}

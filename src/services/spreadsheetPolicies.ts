import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';

export type SheetMode='read'|'read_write'|'write'|'disabled';
export type SheetPurpose='clients'|'processes'|'reference'|'reports';
export type SheetPolicy={id:string;name:string;purpose:SheetPurpose;mode:SheetMode};
const ref=doc(accessDb,'flowtaskSettings','spreadsheets');
export function watchSpreadsheetPolicies(next:(policies:SheetPolicy[])=>void,fail:(e:Error)=>void){
 return onSnapshot(ref,s=>next(s.exists()&&Array.isArray(s.data().policies)?s.data().policies:[]),fail);
}
export async function saveSpreadsheetPolicies(policies:SheetPolicy[]){
 await setDoc(ref,{policies,updatedAt:new Date().toISOString()});
}
export const canSheetRead=(p:SheetPolicy|undefined)=>!!p&&(p.mode==='read'||p.mode==='read_write');
export const canSheetWrite=(p:SheetPolicy|undefined)=>!!p&&(p.mode==='write'||p.mode==='read_write');

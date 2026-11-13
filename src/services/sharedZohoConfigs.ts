import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {ZohoEditSetting} from './zohoEditSync';
import {permittedZohoColumn,permittedZohoField,saveZohoEditSetting} from './zohoEditSync';
import {extractZohoResourceId} from './zohoSheet';

export const SHARED_ZOHO_CATEGORIES={
 'Distrato Unilateral':'unilateral',
 'Distrato Bilateral':'bilateral',
 'Acordo Jurídico':'acordo',
} as const;
export type ZohoCategory=keyof typeof SHARED_ZOHO_CATEGORIES;
export type ZohoSharedTarget={category:string;link:string;worksheet:string;headerRow:number;statusColumn:'STATUS DO PROCESSO'|'STATUS DO PROCESSO DE DISTRATO'};
export type ZohoSharedConfig={category:ZohoCategory;target:ZohoSharedTarget|null;setting:ZohoEditSetting};

/** A configuração é compartilhada; tokens OAuth nunca são incluídos no documento. */
export function watchSharedZohoConfigs(onChange:(configs:ZohoSharedConfig[])=>void,onError:(error:Error)=>void){
 const configs=new Map<ZohoCategory,ZohoSharedConfig>();
 const initialized=new Set<ZohoCategory>();
 const stops=(Object.entries(SHARED_ZOHO_CATEGORIES) as [ZohoCategory,string][]).map(([category,id])=>
  onSnapshot(doc(accessDb,'flowtaskZohoConfigs',id),snapshot=>{
   if(!snapshot.exists())configs.delete(category);
   else{
    const data=snapshot.data();
    if(data.category!==category||!data.setting||typeof data.setting.enabled!=='boolean'||!data.setting.columns||typeof data.setting.columns!=='object'){
     onError(new Error('Configuração Zoho compartilhada inválida. Valores locais preservados.'));return;
    }
    const setting:ZohoEditSetting={category,enabled:data.setting.enabled,columns:data.setting.columns,financialColumns:data.setting.financialColumns||{}};
    if(Object.entries(setting.columns).some(([field,column])=>!permittedZohoField(field)||typeof column!=='string'||!permittedZohoColumn(column))){
     onError(new Error('Mapeamento Zoho compartilhado contém coluna protegida ou inválida.'));return;
    }
    const target=data.target as ZohoSharedTarget|null;
    if(target&&(target.category!==category||typeof target.link!=='string'||typeof target.worksheet!=='string'||!target.worksheet.trim()||!Number.isInteger(target.headerRow)||target.headerRow<1||target.headerRow>1000)){
     onError(new Error('Vínculo Zoho compartilhado inválido.'));return;
    }
    configs.set(category,{category,target,setting});
   }
   initialized.add(category);
   if(initialized.size===Object.keys(SHARED_ZOHO_CATEGORIES).length)onChange([...configs.values()]);
  },onError)
 );
 return ()=>stops.forEach(stop=>stop());
}

export async function saveSharedZohoConfig(config:ZohoSharedConfig,actorId:string){
 if(!Object.hasOwn(SHARED_ZOHO_CATEGORIES,config.category)||!actorId.trim())throw Error('Categoria ou usuário inválido.');
 if(config.setting.category!==config.category)throw Error('Categoria do mapeamento divergente.');
 if(Object.entries(config.setting.columns).some(([field,column])=>!permittedZohoField(field)||typeof column!=='string'||!permittedZohoColumn(column)))throw Error('Mapeamento Zoho contém campos protegidos ou inválidos.');
 if(config.target){
  extractZohoResourceId(config.target.link);
  if(config.target.category!==config.category||!config.target.worksheet.trim()||!Number.isInteger(config.target.headerRow)||config.target.headerRow<1||config.target.headerRow>1000)throw Error('Vínculo de planilha inválido.');
 }
 await setDoc(doc(accessDb,'flowtaskZohoConfigs',SHARED_ZOHO_CATEGORIES[config.category]),{
  category:config.category,target:config.target,setting:config.setting,updatedBy:actorId,updatedAt:new Date().toISOString(),
 });
}
export function cacheSharedZohoConfigs(configs:ZohoSharedConfig[]){
 let targets:ZohoSharedTarget[]=[];
 try{
  const stored:unknown=JSON.parse(localStorage.getItem('flowtask_zoho_targets_v1')||'[]');
  if(Array.isArray(stored))targets=stored.filter((item):item is ZohoSharedTarget=>Boolean(item&&typeof item.category==='string'&&typeof item.link==='string'&&typeof item.worksheet==='string'));
 }catch{/* Cadastro legado local malformado não deve impedir a carga remota. */}

 const mergedTargets=Array.isArray(targets)?targets.filter(target=>!configs.some(c=>c.category===target.category)):[];
 for(const config of configs){
  if(config.target)mergedTargets.push(config.target);
 }
 localStorage.setItem('flowtask_zoho_targets_v1',JSON.stringify(mergedTargets));
 for(const config of configs)saveZohoEditSetting(config.setting);
}

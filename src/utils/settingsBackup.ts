import {readAdministrativeCsv} from './administrativeCsv';

export type SettingsBackupRow={scope:'shared'|'local'|'reference'|'notice';path:string;value:unknown};
export const SETTINGS_BACKUP_PROMPT='Restaure as configurações desta planilha preservando IDs, tipos, valores e vínculos. Compare com o ambiente atual e apresente divergências antes de aplicar. Não invente valores, não altere processos, não importe credenciais nem conceda permissões automaticamente. Itens de referência exigem revisão no módulo oficial correspondente.';
export const LOCAL_SETTINGS_KEYS=['flowtask_layout_colors_v1','flowtask_custom_wallpapers_v1','flowtask_advanced_settings_v1','flowtask_official_formulas_v1','flowtask_client_block_catalog_v1','flowtask_company_works_v1','flowtask_form_catalog_v1','flowtask_brand_image_v1','flowtask_boleto_receita_settings_v1','flowtask_report_logo_v1','distratoflow_calc_settings','gestaofluxo_sheets_id','gestaofluxo_sheets_title','gestaofluxo_sheets_autosync','flowtask_zoho_targets_v1'] as const;
export function localBackupKeys(uid:string){return [...LOCAL_SETTINGS_KEYS,'flowtask:navigation-studio:v1:'+encodeURIComponent(uid),'flowtask_hide_seasonal_decorations_'+uid];}
export const SHARED_RESTORE_FIELDS:Record<string,readonly string[]> = {
 'flowtaskSettings/preferences':['options'],
 'flowtaskSettings/slaWorkSchedule':['schedule'],
 'flowtaskSettings/seasonalThemes':['periods'],
 'flowtaskSettings/dashboardLayout':['windows'],
 'flowtaskSettings/spreadsheets':['policies'],
 'flowtaskSettings/audit':['enabled'],
};
export const SHARED_REFERENCE_PATHS=['flowtaskSettings/stages','flowtaskSettings/flowDesignerWorkspace','flowtaskSettings/identityPlan','flowtaskSettings/protectedAdministratorDepartment','flowtaskSettings/processAssignees','flowtaskZohoConfigs/unilateral','flowtaskZohoConfigs/bilateral','flowtaskZohoConfigs/acordo'] as const;
const quote=(v:string)=>'"'+v.replace(/"/g,'""')+'"';
export function encodeSettingsBackup(rows:SettingsBackupRow[]):string{
 const result=[['FLOWTASK_CONFIG_V1','Origem','Identificador','Parte','Total','Dados JSON']];
 for(const row of rows){
  const json=JSON.stringify(row.value); if(json===undefined)throw Error('Valor de backup inválido.');
  const points=Array.from(json),parts:string[]=[];
  for(let i=0;i<points.length;i+=14000)parts.push(points.slice(i,i+14000).join(''));
  parts.forEach((part,i)=>result.push(['REGISTRO',row.scope,'ID:'+row.path,String(i+1),String(parts.length),'JSON:'+part]));
 }
 result.push(['INSTRUCOES','notice','ID:prompt','1','1','JSON:'+JSON.stringify(SETTINGS_BACKUP_PROMPT)]);
 return '\uFEFF'+result.map(row=>row.map(quote).join(';')).join('\r\n');
}
export function decodeSettingsBackup(text:string):SettingsBackupRow[]{
 if(text.length>40000000)throw Error('Planilha excede 40 MB.');
 const [head,...body]=readAdministrativeCsv(text,';');
 if(head?.[0]!=='FLOWTASK_CONFIG_V1')throw Error('Utilize a planilha CSV de configurações exportada pelo FLOWTASK.');
 const groups=new Map<string,{scope:SettingsBackupRow['scope'];path:string;total:number;parts:Map<number,string>}>();
 for(const row of body){
  if(row[0]==='INSTRUCOES')continue;
  const [tag,scope,path,part,total,data]=row;
  if(row.length!==6||tag!=='REGISTRO'||!['shared','local','reference','notice'].includes(scope)||!path.startsWith('ID:')||!data.startsWith('JSON:'))throw Error('Linha de backup inválida.');
  const n=Number(part),max=Number(total);if(!Number.isInteger(n)||!Number.isInteger(max)||n<1||n>max||max>3000)throw Error('Parte inválida.');
  const key=scope+'|'+path;const g=groups.get(key)||{scope:scope as SettingsBackupRow['scope'],path:path.slice(3),total:max,parts:new Map<number,string>()};
  if(g.total!==max||g.parts.has(n))throw Error('Partes duplicadas ou divergentes.');
  g.parts.set(n,data.slice(5));groups.set(key,g);
 }
 if(groups.size>5000)throw Error('Quantidade de registros excedida.');
 return [...groups.values()].map(g=>{if(g.parts.size!==g.total)throw Error('Dados incompletos: '+g.path);const value=JSON.parse(Array.from({length:g.total},(_,i)=>g.parts.get(i+1)).join(''));return {scope:g.scope,path:g.path,value};});
}
export function canRestoreSettingsRow(row:SettingsBackupRow,uid:string):boolean{
 if(row.scope==='local')return localBackupKeys(uid).includes(row.path)&&typeof row.value==='string';
 if(row.scope==='shared'&&Object.prototype.hasOwnProperty.call(SHARED_RESTORE_FIELDS,row.path)&&row.value&&typeof row.value==='object'&&!Array.isArray(row.value)){
  return SHARED_RESTORE_FIELDS[row.path].every(key=>Object.prototype.hasOwnProperty.call(row.value,key));
 }
 return false;
}

/** A portable prompt contains the exact versioned CSV, not free-form executable instructions. */
export const SETTINGS_PROMPT_PREFIX='FLOWTASK_RESTORE_V1\n';
export function encodeSettingsRestorePrompt(rows:SettingsBackupRow[]):string{
 return SETTINGS_PROMPT_PREFIX+JSON.stringify({instructions:SETTINGS_BACKUP_PROMPT,backupCsv:encodeSettingsBackup(rows)},null,2);
}
export function decodeSettingsImport(text:string):SettingsBackupRow[]{
 const normalized=text.replace(/^\uFEFF/,'');
 if(!normalized.startsWith(SETTINGS_PROMPT_PREFIX))return decodeSettingsBackup(text);
 if(normalized.length>90000000)throw Error('Prompt excede o tamanho permitido.');
 let envelope:unknown;
 try{envelope=JSON.parse(normalized.slice(SETTINGS_PROMPT_PREFIX.length));}catch{throw Error('Prompt estruturado inválido. Copie o conteúdo integral gerado pelo FLOWTASK.');}
 if(!envelope||typeof envelope!=='object'||Array.isArray(envelope)||typeof (envelope as {backupCsv?:unknown}).backupCsv!=='string')throw Error('Prompt sem planilha de configuração válida.');
 // Instructions are informational only. All restoration uses the original CSV validator.
 return decodeSettingsBackup((envelope as {backupCsv:string}).backupCsv);
}

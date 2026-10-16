import type { ProcessCategory, AdditionalRevenue } from '../types';

export type CostType = { id: string; label: string; group: 'iptu' | 'custas'; calculationMode: 'annual_proportional' | 'integral'; active: boolean; inspection?: boolean };
export type ExtraField = { id: string; label: string; kind: 'text' | 'number' | 'date' | 'select'; options: string[]; active: boolean; categories: ProcessCategory[] };
export type FormCatalog = { costTypes: CostType[]; options: Record<string, string[]>; fields: ExtraField[] };
export const FORM_CATALOG_KEY = 'flowtask_form_catalog_v1';
export const CATEGORIES: ProcessCategory[] = ['Distrato Unilateral', 'Distrato Bilateral', 'Acordo Jurídico'];
export const FORM_OPTION_FIELDS: Record<string, string> = {
  enterprise: 'Obra / empreendimento', lookupWork: 'Código / nome da obra para consulta', loteamento: 'Loteamento', companySpe: 'Empresa / SPE', department: 'Departamento', terminationReason: 'Motivo do cancelamento', taskName: 'Nome da tarefa / processo', quadra: 'Quadra', lote: 'Lote', sublote: 'Sublote / etapa', cartorioName: 'Cartório',cartorioNumber:'Número da notificação', cartorioStatus: 'Situação da notificação', clientId: 'Código do cliente', clientName: 'Nome do cliente', clientDoc: 'CPF / CNPJ', saleNumber: 'Número da venda', processNumber: 'Número do processo', iptuPeriod: 'Período do IPTU no acordo'
};
export const DEFAULT_FORM_CATALOG: FormCatalog = { options: {}, fields: [], costTypes: [
  {id:'iptu', label:'IPTU', group:'iptu', calculationMode:'annual_proportional',active:true},
  {id:'iptu-cost',label:'Custas de IPTU',group:'iptu',calculationMode:'integral',active:true},
  {id:'notificacao-cartorio',label:'Notificação via cartório',group:'custas',calculationMode:'integral',active:true},
  {id:'inspection',label:'Taxa de vistoria',group:'custas',calculationMode:'integral',active:true,inspection:true},
  {id:'carta-cobranca-adm',label:'Carta de cobrança ADM',group:'custas',calculationMode:'integral',active:true},
]};
export function validateFormCatalog(value: unknown): value is FormCatalog {
  if(!value || typeof value !== 'object')return false;
  const v=value as FormCatalog;
  if(!Array.isArray(v.costTypes)||!Array.isArray(v.fields)||!v.options||typeof v.options!=='object'||Array.isArray(v.options))return false;
  const unique=(rows:{id:string}[])=>rows.every(r=>r&&typeof r.id==='string'&&r.id.length>0)&&new Set(rows.map(r=>r.id)).size===rows.length;
  return unique(v.costTypes)&&unique(v.fields)&&v.costTypes.every(r=>typeof r.label==='string'&&r.label.trim()&&['iptu','custas'].includes(r.group)&&['annual_proportional','integral'].includes(r.calculationMode)&&typeof r.active==='boolean')&&v.fields.every(r=>typeof r.label==='string'&&r.label.trim()&&['text','number','date','select'].includes(r.kind)&&Array.isArray(r.options)&&r.options.every(x=>typeof x==='string')&&typeof r.active==='boolean'&&Array.isArray(r.categories)&&r.categories.every(c=>CATEGORIES.includes(c)))&&Object.entries(v.options).every(([key,rows])=>Object.hasOwn(FORM_OPTION_FIELDS,key)&&Array.isArray(rows)&&rows.every(x=>typeof x==='string'));
}
export function loadFormCatalog(): FormCatalog {
  try { const raw=typeof localStorage==='undefined'?null:JSON.parse(localStorage.getItem(FORM_CATALOG_KEY)||'null');return validateFormCatalog(raw)?raw:structuredClone(DEFAULT_FORM_CATALOG); }catch{return structuredClone(DEFAULT_FORM_CATALOG);}
}
export function saveFormCatalog(value: FormCatalog) {
  if(!validateFormCatalog(value))throw Error('Revise nomes, tipos e opções do cadastro.');
  localStorage.setItem(FORM_CATALOG_KEY,JSON.stringify(value));
  if(typeof window!=='undefined')window.dispatchEvent(new Event('flowtask-catalog-changed'));
}
export function costIsInspection(item: {costTypeId?: string; description?: string}, catalog=loadFormCatalog()) {
  return item.costTypeId==='inspection'||Boolean(catalog.costTypes.find(t=>t.id===item.costTypeId)?.inspection)||/vistoria/i.test(item.description||'');
}
export const allowedCostItems=<T extends {costTypeId?:string;description?:string}>(items: T[],category: ProcessCategory):T[]=>category==='Distrato Bilateral'?items.filter(item=>!costIsInspection(item)):items;
export const allowedCostTypes=(group: CostType['group'],category?:ProcessCategory,catalog=loadFormCatalog())=>catalog.costTypes.filter(t=>t.active&&t.group===group&&(category!=='Distrato Bilateral'||!costIsInspection({costTypeId:t.id,description:t.label},catalog)));
export function snapshotFieldLabels(catalog=loadFormCatalog()): Record<string,string> {return Object.fromEntries(catalog.fields.map(f=>['extra:'+f.id,f.label]));}
export const catalogListId=(key:string)=>'flowtask-option-'+key;

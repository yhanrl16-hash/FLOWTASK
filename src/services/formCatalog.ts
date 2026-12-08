import {canonicalCompanyLoteamento,getCompanyWorks} from './companyWorks';
import type { ProcessCategory, AdditionalRevenue } from '../types';

export type CostType = { id: string; label: string; group: 'iptu' | 'custas'; calculationMode: 'annual_proportional' | 'integral'; active: boolean; inspection?: boolean };
export type ExtraField = { id: string; label: string; kind: 'text' | 'number' | 'date' | 'select'; options: string[]; active: boolean; categories: ProcessCategory[] };
export type FormCatalog = { costTypes: CostType[]; options: Record<string, string[]>; fields: ExtraField[] };
export const FORM_CATALOG_KEY = 'flowtask_form_catalog_v1';
export const CATEGORIES: ProcessCategory[] = ['Distrato Unilateral', 'Distrato Bilateral', 'Acordo Jurídico'];
export const DEFAULT_LOTEAMENTOS = [
  'CAMPO BELLO (ICONE)',
  'CAMPO BELLO LUZ (CBLUZ)',
  'COND. PRIVILLEGE (CONP)',
  'FLOR DO CERRADO (P2)',
  'FLOR DO CERRADO (RCJI)',
  'JARDIM BOULEVARD (FFR)',
  'JARDIM DOS IPES (B1)',
  'JARDIM DOS IPES (G6)',
  'JARDIM DOS IPES (PG2)',
  'JARDIM DOS IPES I (A3)',
  'JARDIM DOS IPES II (A4)',
  'JARDIM DOS IPES III (A5)',
  'JARDIM EUROPA (P4)',
  'LAGUNA I (LAGUN)',
  'LAGUNA II (ITAGY)',
  'LAGUNA III (L6)',
] as const;

/** Igualdade sem diferenças de espaços, acentuação ou caixa. */
export const loteamentoKey = (value:string):string =>
  value.trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleUpperCase('pt-BR');

/** Lista padrão + opções cadastradas, sem duplicatas nem eliminação de dados anteriores. */
export function getLoteamentoOptions(catalog:Pick<FormCatalog,'options'> = loadFormCatalog()):string[] {
  // Apenas o catálogo central define opções novas. Valores antigos que já estão
  // nos processos são preservados, mas não entram na lista sem cidade cadastrada.
  const names=getCompanyWorks().map(row=>row.loteamento||'').filter(Boolean);
  const seen=new Set<string>();
  return names.map(n=>canonicalCompanyLoteamento(n)).filter(n=>{
    if(!n)return false;
    const key=loteamentoKey(n);
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  }).sort((a,b)=>a.localeCompare(b,'pt-BR'));
}

export function resolveLoteamentoOption(value:string, catalog:Pick<FormCatalog,'options'> = loadFormCatalog()):string {
  const key=loteamentoKey(value);
  return getLoteamentoOptions(catalog).find(candidate=>loteamentoKey(candidate)===key)||value.trim();
}

export function isConfiguredLoteamento(value:string,catalog:Pick<FormCatalog,'options'> = loadFormCatalog()):boolean {
  return !value.trim() || getLoteamentoOptions(catalog).some(candidate=>loteamentoKey(candidate)===loteamentoKey(value));
}

export const FORM_OPTION_FIELDS: Record<string, string> = {
  processNoteCategory: 'Categorias de notas dos processos',
  enterprise: 'Obra / empreendimento', lookupWork: 'Código / nome da obra para consulta', loteamento: 'Loteamento', companySpe: 'Empresa / SPE', department: 'Departamento', terminationReason: 'Motivo do distrato', taskName: 'Nome da tarefa / processo', quadra: 'Quadra', lote: 'Lote', sublote: 'Sublote / etapa', cartorioName: 'Cartório',cartorioNumber:'Número da notificação', cartorioStatus: 'Situação da notificação', clientId: 'Código do cliente', clientName: 'Nome do cliente', clientDoc: 'CPF / CNPJ', saleNumber: 'Número da venda', processNumber: 'Número do processo', iptuPeriod: 'Período do IPTU no acordo'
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

export const DEFAULT_PROCESS_NOTE_CATEGORIES=['Dúvidas','Observações','Pendências','Jurídico','Financeiro','Conferência de cálculos','Tributário','Documentação','Orientações','Acompanhamento','Inconsistências','Deliberações','Lembretes','Atendimento'];
export function processNoteCategories(catalog=loadFormCatalog()):string[]{
 const values=catalog.options.processNoteCategory??DEFAULT_PROCESS_NOTE_CATEGORIES;
 const seen=new Set<string>();return values.map(v=>v.trim()).filter(v=>{const k=loteamentoKey(v);if(!k||seen.has(k))return false;seen.add(k);return true;});
}

/** A ordem configurada é preservada; diferenças de caixa, acento e espaços não duplicam opções. */
export function terminationReasonOptions(catalog:Pick<FormCatalog,'options'>=loadFormCatalog()):string[]{
 const seen=new Set<string>();
 return (catalog.options.terminationReason||[]).map(v=>v.trim().replace(/\s+/g,' ')).filter(v=>{const key=loteamentoKey(v);if(!key||seen.has(key))return false;seen.add(key);return true;});
}

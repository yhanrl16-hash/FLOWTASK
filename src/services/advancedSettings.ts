import {withOfficialDebtDescription} from '../utils/officialCompanyDebtDescription';
import {DEFAULT_FILTER_PATTERNS,type AdvancedFilterPattern} from '../utils/advancedFilter';
import { ProcessTask } from '../types';

export type ProcessKind = ProcessTask['category'];
export type CommentKind = 'process' | 'payment';
export type MathOperation = '+' | '-' | '*' | '/';
export interface CalculationRule { id: string; name: string; left: string; operation: MathOperation; right: string; }
export interface EditableSettings {
 iptuAdminRate?:number;
 queryPatterns?:AdvancedFilterPattern[];
 rules:CalculationRule[];
 templates:Record<ProcessKind,Record<CommentKind,string>>;
 /** Overrides for the eleven financial/accounting models (by stable template id). */
 financialTemplates?:Record<string,string>;
 /** Overrides for simulator model ids; blank means the original model. */
 generatorTemplates?:Record<string,string>;
 /** Payment generator: public, payable(36), paid(24) and file name. */
 municipalTemplates?:Record<string,string>;
}
export const SETTINGS_KEY = 'flowtask_advanced_settings_v1';
export const PROCESS_KINDS: ProcessKind[] = ['Distrato Unilateral', 'Distrato Bilateral', 'Acordo Jurídico'];
export const VARIABLES: { key: string; label: string; numeric?: boolean }[] = [
  { key: 'PGTO_NUMNF', label: 'Número da nota fiscal (pagamento)' },
  { key: 'PGTO_NOMEFORNECEDOR', label: 'Nome do fornecedor (pagamento)' },
  { key: 'processNumber', label: 'Número do processo' }, { key: 'taskName', label: 'Nome do processo' },
  { key: 'category', label: 'Tipo do processo' }, { key: 'clientId', label: 'ID do cliente' },
  { key: 'clientName', label: 'Nome do cliente' }, { key: 'clientDoc', label: 'CPF/CNPJ' },
  { key: 'enterprise', label: 'Obra' }, { key: 'loteamento', label: 'Loteamento' },
  { key: 'quadra', label: 'Quadra' }, { key: 'lote', label: 'Lote' },
  { key: 'companySpe', label: 'Empresa/SPE' }, { key: 'currentAssignee', label: 'Responsável' },
  { key: 'openedAt', label: 'Data de abertura' },
  { key: 'paymentProcessNumber', label: 'Número(s) dos processos de pagamento' },
  { key: 'paymentDate', label: 'Data prevista de pagamento' },
  { key: 'distratoData.paidPrincipalAmount', label: 'Principal pago', numeric: true },
  { key: 'distratoData.contractInterestAmount', label: 'Juros contratuais', numeric: true },
  { key: 'distratoData.monetaryCorrectionAmount', label: 'Correção monetária', numeric: true },
  { key: 'adminCancellationData.iptuBaseValue', label: 'IPTU anual', numeric: true },
  { key: 'adminCancellationData.iptuPendingAmount', label: 'IPTU proporcional', numeric: true },
  { key: 'agreementData.agreementAmount', label: 'Valor do acordo', numeric: true },
];
export const DEFAULT_ADVANCED_SETTINGS: EditableSettings = {
  iptuAdminRate:10,
  rules: [],
  queryPatterns: DEFAULT_FILTER_PATTERNS,
  financialTemplates:{},generatorTemplates:{},municipalTemplates:{},
  templates: {
    'Distrato Unilateral': { process: '', payment: '' },
    'Distrato Bilateral': { process: '', payment: '' },
    'Acordo Jurídico': { process: '', payment: '' },
  },
};
/** Compatibilidade com versões antigas e proteção contra conteúdo incorreto em armazenamento local. */
export function validCommentOverrides(value:unknown):Record<string,string> {
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 return Object.fromEntries(
  Object.entries(value).filter(([key,text])=>key.length<=80&&typeof text==='string'&&text.length<=30000)
 ) as Record<string,string>;
}
export function configuredFinancialTemplate(id:string,fallback:string,settings=loadAdvancedSettings()):string {
 return settings.financialTemplates?.[id]||fallback;
}
export function configuredGeneratorTemplate(id:string,fallback:string,settings=loadAdvancedSettings()):string {
 return settings.generatorTemplates?.[id]||fallback;
}
export function configuredMunicipalTemplate(id:string,settings=loadAdvancedSettings()):string {
 return settings.municipalTemplates?.[id]||'';
}

export function loadAdvancedSettings(): EditableSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (!raw || !Array.isArray(raw.rules) || !raw.templates) return structuredClone(DEFAULT_ADVANCED_SETTINGS);
    return {
      iptuAdminRate:validIptuAdminRate(raw.iptuAdminRate),
      queryPatterns:Array.isArray(raw.queryPatterns)?raw.queryPatterns:structuredClone(DEFAULT_FILTER_PATTERNS),
      rules: raw.rules.filter((r: CalculationRule) => r && typeof r.id === 'string'),
      financialTemplates:validCommentOverrides(raw.financialTemplates),
      generatorTemplates:validCommentOverrides(raw.generatorTemplates),
      municipalTemplates:validCommentOverrides(raw.municipalTemplates),
      templates: Object.fromEntries(PROCESS_KINDS.map(kind => [kind, {
        process: String(raw.templates?.[kind]?.process || ''),
        payment: String(raw.templates?.[kind]?.payment || ''),
      }])) as EditableSettings['templates'],
    };
  } catch { return structuredClone(DEFAULT_ADVANCED_SETTINGS); }
}
export function getVariable(task: ProcessTask, key: string): string | number {
  if (key === 'paymentDate') {
    const date = task.paymentDate || '';
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    return match ? `${match[3]}/${match[2]}/${match[1]}` : date;
  }
  // Os identificadores PGTO_ são colunas do cadastro importado, não campos do processo.
  // Aceita variações de maiúsculas e espaços sem alterar os dados armazenados.
  if (key === 'PGTO_NUMNF' || key === 'PGTO_NOMEFORNECEDOR') {
    const wanted = key.toUpperCase();
    const entry = Object.entries(task.customFields || {}).find(([field]) => field.trim().toUpperCase() === wanted);
    return entry?.[1]?.trim() || '';
  }
  if (key.startsWith('cadastro.')) return task.customFields?.[key.slice(9)] || '';
  if (!VARIABLES.some(v => v.key === key)) return '';
  const value = key.split('.').reduce<unknown>((obj, part) => obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[part] : undefined, task);
  return typeof value === 'string' || typeof value === 'number' ? value : '';
}
export function calculateConfiguredRule(rule: CalculationRule, task: ProcessTask): number | null {
  const numberFor = (key: string) => {
    if (key.startsWith('const:')) return Number(key.slice(6));
    const variable = VARIABLES.find(v => v.key === key);
    if (!variable?.numeric) return NaN;
    const value = getVariable(task, key);
    return value === '' ? NaN : Number(value);
  };
  const left = numberFor(rule.left), right = numberFor(rule.right);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
  if (rule.operation === '/' && right === 0) return null;
  const result = rule.operation === '+' ? left + right : rule.operation === '-' ? left - right : rule.operation === '*' ? left * right : left / right;
  return Number.isFinite(result) ? Number(result.toFixed(2)) : null;
}
export function renderConfiguredTemplate(template: string, task: ProcessTask, settings = loadAdvancedSettings()): string {
  return template.replace(/\[([^\[\]\n]+)\]/g, (original, key: string) => {
    const name = key.trim();
    const rule = settings.rules.find(r => 'calculo.' + r.id === name);
    if (rule) {
      const result = calculateConfiguredRule(rule, task);
      return result === null ? original : result.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (!name.startsWith('cadastro.') && !VARIABLES.some(v => v.key === name)) return original;
    const value = getVariable(task, name);
    return value === '' ? original : String(value);
  });
}
export function configuredComment(task: ProcessTask, kind: CommentKind, fallback: string): string {
  const settings = loadAdvancedSettings();
  const template = settings.templates[task.category]?.[kind];
  const text=template?.trim()?renderConfiguredTemplate(template,task,settings):fallback;
  return kind==='process'?withOfficialDebtDescription(task,text):text;
}

/** Percentual central; configurações antigas recebem o padrão de 10%. */
export function validIptuAdminRate(value:unknown):number{return typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=100?Math.round(value*100)/100:10;}
export function configuredIptuAdminRate():number{return validIptuAdminRate(loadAdvancedSettings().iptuAdminRate);}

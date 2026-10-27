import {DEFAULT_FILTER_PATTERNS,type AdvancedFilterPattern} from '../utils/advancedFilter';
import { ProcessTask } from '../types';

export type ProcessKind = ProcessTask['category'];
export type CommentKind = 'process' | 'payment';
export type MathOperation = '+' | '-' | '*' | '/';
export interface CalculationRule { id: string; name: string; left: string; operation: MathOperation; right: string; }
export interface EditableSettings { queryPatterns?:AdvancedFilterPattern[]; rules: CalculationRule[]; templates: Record<ProcessKind, Record<CommentKind, string>>; }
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
  { key: 'distratoData.paidPrincipalAmount', label: 'Principal pago', numeric: true },
  { key: 'distratoData.contractInterestAmount', label: 'Juros contratuais', numeric: true },
  { key: 'distratoData.monetaryCorrectionAmount', label: 'Correção monetária', numeric: true },
  { key: 'adminCancellationData.iptuBaseValue', label: 'IPTU anual', numeric: true },
  { key: 'adminCancellationData.iptuPendingAmount', label: 'IPTU proporcional', numeric: true },
  { key: 'agreementData.agreementAmount', label: 'Valor do acordo', numeric: true },
];
export const DEFAULT_ADVANCED_SETTINGS: EditableSettings = {
  rules: [],
  queryPatterns: DEFAULT_FILTER_PATTERNS,
  templates: {
    'Distrato Unilateral': { process: '', payment: '' },
    'Distrato Bilateral': { process: '', payment: '' },
    'Acordo Jurídico': { process: '', payment: '' },
  },
};
export function loadAdvancedSettings(): EditableSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (!raw || !Array.isArray(raw.rules) || !raw.templates) return structuredClone(DEFAULT_ADVANCED_SETTINGS);
    return {
      queryPatterns:Array.isArray(raw.queryPatterns)?raw.queryPatterns:structuredClone(DEFAULT_FILTER_PATTERNS),
      rules: raw.rules.filter((r: CalculationRule) => r && typeof r.id === 'string'),
      templates: Object.fromEntries(PROCESS_KINDS.map(kind => [kind, {
        process: String(raw.templates?.[kind]?.process || ''),
        payment: String(raw.templates?.[kind]?.payment || ''),
      }])) as EditableSettings['templates'],
    };
  } catch { return structuredClone(DEFAULT_ADVANCED_SETTINGS); }
}
export function getVariable(task: ProcessTask, key: string): string | number {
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
      return result === null ? '[dado indisponível]' : result.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (!name.startsWith('cadastro.') && !VARIABLES.some(v => v.key === name)) return original;
    const value = getVariable(task, name);
    return value === '' ? '[não informado]' : String(value);
  });
}
export function configuredComment(task: ProcessTask, kind: CommentKind, fallback: string): string {
  const settings = loadAdvancedSettings();
  const template = settings.templates[task.category]?.[kind];
  return template?.trim() ? renderConfiguredTemplate(template, task, settings) : fallback;
}

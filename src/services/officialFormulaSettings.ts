/**
 * Operações oficiais configuráveis por etapa. Não executa JavaScript arbitrário.
 * Persistência local: configurações financeiras não são compartilhadas entre dispositivos.
 */
export type FormulaOperator = '+' | '-' | '*' | '/';
export interface FormulaStep { field: string; operator: FormulaOperator; }
export interface OfficialFormula { id: string; title: string; steps: FormulaStep[]; }
export const OFFICIAL_FORMULAS_KEY = 'flowtask_official_formulas_v1';
export const OFFICIAL_FIELDS: Record<string, { label: string; fields: { id: string; label: string }[] }> = {
  totalPaid: { label: 'Valor total pago', fields: [
    { id: 'principal', label: 'Valor principal' }, { id: 'interest', label: 'Juros contratuais' },
    { id: 'correction', label: 'Correção monetária' }, { id: 'addition', label: 'Acréscimos' },
    { id: 'discount', label: 'Descontos' }, { id: 'cession', label: 'Cessão de direitos' },
  ] },
  retention: { label: 'Retenção', fields: [
    { id: 'totalPaid', label: 'Total pago' }, { id: 'retentionFraction', label: 'Percentual de retenção ÷ 100' },
  ] },
  debt: { label: 'Débitos em aberto', fields: [
    { id: 'iptu', label: 'IPTU em aberto' }, { id: 'saleCosts', label: 'Custas de venda' },
  ] },
  balance: { label: 'Saldo líquido', fields: [
    { id: 'totalPaid', label: 'Total pago' }, { id: 'retention', label: 'Retenção' }, { id: 'debt', label: 'Débitos em aberto' },
  ] },
  compensationBase: { label: 'Base de indenização', fields: [
    { id: 'refund', label: 'Valor a receber do distrato' }, { id: 'addendum', label: 'Valor do aditivo' },
  ] },
  compensation: { label: 'Diferença para indenização', fields: [
    { id: 'agreement', label: 'Valor do acordo' }, { id: 'base', label: 'Base de indenização' },
  ] },
  iptuProportional: { label: 'IPTU proporcional (por dias)', fields: [
    { id: 'annualBase', label: 'IPTU anual' }, { id: 'yearDays', label: 'Base do ano comercial (360)' }, { id: 'elapsedDays', label: 'Dias proporcionais desde 01/01' },
  ] },
  iptuFee: { label: 'Taxa administrativa de IPTU', fields: [
    { id: 'proportional', label: 'IPTU proporcional' }, { id: 'rateFraction', label: 'Taxa administrativa ÷ 100' },
  ] },
  iptuTotal: { label: 'Total IPTU + taxa', fields: [
    { id: 'proportional', label: 'IPTU proporcional' }, { id: 'fee', label: 'Taxa administrativa' },
  ] },
};
const step = (field: string, operator: FormulaOperator = '+'): FormulaStep => ({ field, operator });
export const DEFAULT_OFFICIAL_FORMULAS: OfficialFormula[] = [
  { id: 'totalPaid', title: 'Valor total pago', steps: [step('principal'), step('interest'), step('correction'), step('addition'), step('discount', '-'), step('cession')] },
  { id: 'retention', title: 'Retenção', steps: [step('totalPaid'), step('retentionFraction', '*')] },
  { id: 'debt', title: 'Débitos em aberto', steps: [step('iptu'), step('saleCosts')] },
  { id: 'balance', title: 'Saldo líquido', steps: [step('totalPaid'), step('retention', '-'), step('debt', '-')] },
  { id: 'compensationBase', title: 'Base de indenização', steps: [step('refund'), step('addendum')] },
  { id: 'compensation', title: 'Diferença para indenização', steps: [step('agreement'), step('base', '-')] },
  { id: 'iptuProportional', title: 'IPTU proporcional (por dias)', steps: [step('annualBase'), step('yearDays', '/'), step('elapsedDays', '*')] },
  { id: 'iptuFee', title: 'Taxa administrativa de IPTU', steps: [step('proportional'), step('rateFraction', '*')] },
  { id: 'iptuTotal', title: 'Total IPTU + taxa', steps: [step('proportional'), step('fee')] },
];
const OPS = ['+', '-', '*', '/'];
export function validOfficialFormula(formula: OfficialFormula): boolean {
  const fields = OFFICIAL_FIELDS[formula.id]?.fields.map(f => f.id);
  return !!fields && Array.isArray(formula.steps) && formula.steps.length > 0 && formula.steps.length <= 30 &&
    formula.steps.every((s, i) => fields.includes(s.field) && OPS.includes(s.operator) && (i > 0 || s.operator === '+'));
}
export function loadOfficialFormulas(): OfficialFormula[] {
  const defaults = DEFAULT_OFFICIAL_FORMULAS.map(f => ({ ...f, steps: f.steps.map(s => ({ ...s })) }));
  try {
    const raw = JSON.parse(localStorage.getItem(OFFICIAL_FORMULAS_KEY) || 'null');
    if (!Array.isArray(raw)) return defaults;
    return defaults.map(f => {
      const override = raw.find((x: OfficialFormula) => x?.id === f.id);
      return override && validOfficialFormula(override) ? { ...f, steps: override.steps } : f;
    });
  } catch { return defaults; }
}
export function evaluateOfficialFormula(id: string, values: Record<string, number>): number | null {
  const formula = loadOfficialFormulas().find(f => f.id === id);
  if (!formula) return null;
  let result = 0;
  for (const [index, step] of formula.steps.entries()) {
    const value = values[step.field];
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    if (index === 0) { result = value; continue; }
    if (step.operator === '+') result += value;
    if (step.operator === '-') result -= value;
    if (step.operator === '*') result *= value;
    if (step.operator === '/') {
      if (value === 0) return null;
      result /= value;
    }
    if (!Number.isFinite(result)) return null;
  }
  if (id === 'retention') {
    // Neutraliza o erro binário imediatamente abaixo de meio centavo.
    const cents = Math.abs(result) * 100;
    const midpoint = Math.floor(cents) + 0.5;
    const tolerance = cents * Number.EPSILON;
    const rounded = Math.round(Math.abs(cents - midpoint) <= tolerance ? midpoint : cents);
    return Math.sign(result) * rounded / 100;
  }
  return Number(result.toFixed(2));
}


import React, { useRef, useState } from 'react';
import { CalculationRule, DEFAULT_ADVANCED_SETTINGS, EditableSettings, loadAdvancedSettings, PROCESS_KINDS, SETTINGS_KEY, VARIABLES } from '../services/advancedSettings';
import { ProcessTask } from '../types';

const OPERATIONS = ['+', '-', '*', '/'] as const;
const NUMERIC = VARIABLES.filter(v => v.numeric);
const empty = () => JSON.parse(JSON.stringify(DEFAULT_ADVANCED_SETTINGS)) as EditableSettings;

export const AdvancedSettingsView: React.FC<{ tasks: ProcessTask[]; isAdmin: boolean }> = ({ tasks, isAdmin }) => {
  const [settings, setSettings] = useState<EditableSettings>(loadAdvancedSettings);
  const [category, setCategory] = useState<ProcessTask['category']>('Distrato Unilateral');
  const [kind, setKind] = useState<'process' | 'payment'>('process');
  const [notice, setNotice] = useState('');
  const [variableSearch, setVariableSearch] = useState('');
  const [showVariables, setShowVariables] = useState(false);
  const [sampleId, setSampleId] = useState('');
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const template = settings.templates[category][kind];
  const sample = tasks.find(t => t.id === sampleId && t.category === category) || tasks.find(t => t.category === category);
  const setTemplate = (value: string) => setSettings(prev => ({
    ...prev, templates: { ...prev.templates, [category]: { ...prev.templates[category], [kind]: value } },
  }));
  const addVariable = (key: string) => {
    const input = editorRef.current;
    const pos = input?.selectionStart ?? template.length;
    const before = template.slice(0, pos);
    const after = template.slice(input?.selectionEnd ?? pos);
    // Se o usuário acabou de digitar [, completa o marcador sem duplicar o colchete.
    const inserted = before.endsWith('[') ? key + ']' : '[' + key + ']';
    setTemplate(before + inserted + after);
    setShowVariables(false);
    requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(pos + inserted.length, pos + inserted.length); });
  };
  const updateRule = (id: string, patch: Partial<CalculationRule>) => setSettings(prev => ({
    ...prev, rules: prev.rules.map(rule => rule.id === id ? { ...rule, ...patch } : rule),
  }));
  const addRule = () => setSettings(prev => ({
    ...prev, rules: [...prev.rules, { id: 'r' + Date.now(), name: 'Novo cálculo', left: NUMERIC[0].key, operation: '+', right: 'const:0' }],
  }));
  const save = () => {
    if (!isAdmin) return;
    const invalid = settings.rules.find(r => !r.name.trim() || !r.left || !r.right || (r.left.startsWith('const:') && !Number.isFinite(Number(r.left.slice(6)))) || (r.right.startsWith('const:') && !Number.isFinite(Number(r.right.slice(6)))));
    if (invalid) { setNotice('Revise os campos da regra ' + invalid.name); return; }
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); setNotice('Configurações salvas neste navegador.'); }
    catch { setNotice('Falha ao salvar. Verifique o espaço do navegador.'); }
  };
  const options = (selected: string) => <><option value="const:0">Constante (0)</option>{NUMERIC.map(v => <option key={v.key} value={v.key}>{v.label}</option>)}{selected.startsWith('const:') && selected !== 'const:0' && <option value={selected}>Constante personalizada</option>}</>;
  const selectedTasks = tasks.filter(t => t.category === category);
  const preview = sample ? template.replace(/\[([^\[\]\n]+)\]/g, (whole, key: string) => {
    const name = key.trim();
    const rule = settings.rules.find(r => 'calculo.' + r.id === name);
    if (rule) {
      const read = (source: string) => {
        if (source.startsWith('const:')) return Number(source.slice(6));
        const parts = source.split('.');
        const val = parts.reduce<unknown>((obj, part) => obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[part] : undefined, sample);
        return val === '' || val == null ? NaN : Number(val);
      };
      const l = read(rule.left), r = read(rule.right);
      const result = rule.operation === '+' ? l + r : rule.operation === '-' ? l - r : rule.operation === '*' ? l * r : r === 0 ? NaN : l / r;
      return Number.isFinite(result) ? result.toFixed(2) : '[dado indisponível]';
    }
    if (name.startsWith('cadastro.')) return sample.customFields?.[name.slice(9)] || '[não informado]';
    if (!VARIABLES.some(v => v.key === name)) return whole;
    const value = name.split('.').reduce<unknown>((obj, part) => obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[part] : undefined, sample);
    return value == null || value === '' ? '[não informado]' : String(value);
  }) : 'Selecione um processo cadastrado para visualizar o texto preenchido.';
  return <div className="max-w-5xl space-y-6 pb-12">
    <div><h1 className="text-2xl font-bold">Configurações de Cálculos e Textos</h1><p className="text-sm text-slate-600">Defina operações entre dados do sistema e modelos de comentários por tipo de processo.</p></div>
    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">As regras configuradas calculam valores para uso nos textos, mas não substituem os cálculos financeiros oficiais nem alteram valores gravados nos processos. Configurações armazenadas somente neste navegador. A permissão administrativa exibida depende do perfil da interface, não de autenticação segura.</div>
    <section className="bg-white border rounded-xl p-4 space-y-3">
      <h2 className="font-bold">1. Regras de operações</h2>
      <p className="text-sm text-slate-600">Escolha os dois valores e a operação. Use constantes para percentuais (ex.: 0,10 para 10%). Cada regra poderá ser inserida no comentário.</p>
      {settings.rules.map(rule => <div key={rule.id} className="border rounded-lg p-3 space-y-2">
        <div className="flex gap-2"><input aria-label="Nome da regra" disabled={!isAdmin} className="border rounded px-2 py-1 flex-1" value={rule.name} onChange={e => updateRule(rule.id, { name: e.target.value })}/><button type="button" disabled={!isAdmin} onClick={() => setSettings(prev => ({ ...prev, rules: prev.rules.filter(r => r.id !== rule.id) }))} className="text-rose-700 text-sm">Excluir</button></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(['left', 'right'] as const).map((side, i) => <div key={side} className={i === 1 ? 'sm:col-start-3' : ''}><select disabled={!isAdmin} aria-label={side === 'left' ? 'Primeiro valor' : 'Segundo valor'} className="border rounded px-2 py-2 w-full text-sm" value={rule[side]} onChange={e => updateRule(rule.id, { [side]: e.target.value })}>{options(rule[side])}</select>{rule[side].startsWith('const:') && <input disabled={!isAdmin} aria-label="Valor constante" type="number" step="any" className="border rounded p-2 mt-1 w-full text-sm" value={rule[side].slice(6)} onChange={e => updateRule(rule.id, { [side]: 'const:' + e.target.value })}/>}</div>)}
          <select disabled={!isAdmin} aria-label="Operação" className="border rounded px-2 py-2 text-sm sm:col-start-2 sm:row-start-1" value={rule.operation} onChange={e => updateRule(rule.id, { operation: e.target.value as CalculationRule['operation'] })}>{OPERATIONS.map(op => <option key={op} value={op}>{op}</option>)}</select>
        </div><p className="text-xs text-slate-600">Variável: <code>[calculo.{rule.id}]</code></p>
      </div>)}
      <button disabled={!isAdmin} onClick={addRule} className="border border-indigo-500 text-indigo-700 rounded px-3 py-2 text-sm disabled:opacity-50">+ Adicionar operação</button>
    </section>
    <section className="bg-white border rounded-xl p-4 space-y-3">
      <h2 className="font-bold">2. Modelos de comentários</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm">Tipo de processo<select className="block w-full border rounded p-2 mt-1" value={category} onChange={e => setCategory(e.target.value as ProcessTask['category'])}>{PROCESS_KINDS.map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="text-sm">Tipo de comentário<select className="block w-full border rounded p-2 mt-1" value={kind} onChange={e => setKind(e.target.value as 'process' | 'payment')}><option value="process">Comentário do processo</option><option value="payment">Comentário de pagamento</option></select></label>
      </div>
      <p className="text-sm text-slate-600">Digite o texto livremente. Ao escrever <code>[</code>, escolha uma variável no catálogo abaixo para inserir automaticamente.</p>
      <textarea ref={editorRef} disabled={!isAdmin} value={template} onChange={e => { setTemplate(e.target.value); if (e.target.value.endsWith('[')) setShowVariables(true); }} rows={9} className="w-full border rounded p-3 font-mono text-sm" placeholder="Ex.: Processo [processNumber], cliente [clientName], ID [clientId]."/>
      <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => setShowVariables(!showVariables)} className="border rounded px-3 py-2 text-sm">Inserir variável [ ]</button><span className="text-xs text-slate-500">Deixe o modelo vazio para manter o comentário padrão do aplicativo.</span></div>
      {showVariables && <div className="border rounded-lg p-3 space-y-2"><input value={variableSearch} onChange={e => setVariableSearch(e.target.value)} placeholder="Pesquisar cliente, obra, ID..." className="border rounded p-2 w-full text-sm"/><div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">{[...VARIABLES, ...settings.rules.map(r => ({ key: 'calculo.' + r.id, label: 'Cálculo: ' + r.name }))].filter(v => (v.label + v.key).toLowerCase().includes(variableSearch.toLowerCase())).map(v => <button key={v.key} disabled={!isAdmin} type="button" onClick={() => addVariable(v.key)} className="text-xs border rounded px-2 py-1 hover:bg-indigo-50">{v.label}</button>)}</div><p className="text-xs text-slate-500">Dados da planilha: também é possível usar [cadastro.Nome exato da coluna], por exemplo [cadastro.Venda].</p></div>}
      <label className="text-sm">Prévia com dados de um processo<select value={sample?.id || ''} onChange={e => setSampleId(e.target.value)} className="block border rounded p-2 mt-1 w-full"><option value="">Primeiro processo disponível</option>{selectedTasks.map(t => <option key={t.id} value={t.id}>{t.processNumber} — {t.clientName}</option>)}</select></label>
      <pre className="whitespace-pre-wrap break-words bg-slate-900 text-emerald-200 rounded-lg p-3 text-xs min-h-20">{preview}</pre>
    </section>
    <div className="flex flex-wrap gap-2 items-center"><button disabled={!isAdmin} onClick={save} className="bg-indigo-700 text-white rounded px-5 py-2 font-semibold disabled:opacity-50">Salvar configurações</button><button disabled={!isAdmin} onClick={() => { if (window.confirm('Restaurar regras e modelos vazios?')) setSettings(empty()); }} className="border rounded px-4 py-2 disabled:opacity-50">Restaurar padrões</button>{notice && <span role="status" className="text-sm">{notice}</span>}</div>
  </div>;
};

import {AdvancedFilterSettings} from './AdvancedFilterSettings';
import {DEFAULT_FILTER_PATTERNS,validateFilterPattern} from '../utils/advancedFilter';
import {SearchableSelect} from './SearchableSelect';
import { B1_CLIENT_BLOCKS, isB1ClientBlock, loadClientBlockCatalog, saveClientBlockCatalog } from '../services/clientBlocks';
import {FormCatalogSettings} from './FormCatalogSettings';
import {CompanyWorksSettings} from './CompanyWorksSettings';
import {CommentPatternSettings} from './CommentPatternSettings';
import {BoletoReceitaTemplateSettings} from './BoletoReceitaTemplateSettings';
import React, { useRef, useState } from 'react';
import { CalculationRule, DEFAULT_ADVANCED_SETTINGS, EditableSettings, loadAdvancedSettings, PROCESS_KINDS, SETTINGS_KEY, VARIABLES } from '../services/advancedSettings';
import { ProcessTask, Stage } from '../types';
import {SystemNotesSettings} from './SystemNotesSettings';
import { DEFAULT_OFFICIAL_FORMULAS, FormulaOperator, FormulaStep, loadOfficialFormulas, OFFICIAL_FIELDS, OFFICIAL_FORMULAS_KEY, validOfficialFormula } from '../services/officialFormulaSettings';


// Catálogo fiel às funções existentes em src/utils/processCalculations.ts.
// A visualização é somente leitura; as regras personalizadas continuam independentes.
const EXISTING_CALCULATIONS = [
  { group: 'Distrato', title: 'Valor total pago', formula: 'Principal + Juros + Correção monetária + Acréscimos − Descontos + Cessão de direitos', details: 'O resultado negativo é limitado a zero.', fields: ['distratoData.paidPrincipalAmount', 'distratoData.contractInterestAmount', 'distratoData.monetaryCorrectionAmount', 'distratoData.additionAmount', 'distratoData.discountAmount', 'distratoData.assignmentOfRightsAmount'] },
  { group: 'Distrato', title: 'Retenção', formula: 'Total pago × (Percentual de retenção ÷ 100)', details: 'O percentual é limitado ao intervalo de 0% a 100%.', fields: ['distratoData.retentionPercentage'] },
  { group: 'Distrato', title: 'Débitos em aberto', formula: 'IPTU em aberto + Custas da venda', details: 'Valores negativos são tratados como zero.', fields: ['distratoData.outstandingIptuAmount', 'distratoData.outstandingSaleCostsAmount'] },
  { group: 'Distrato', title: 'Saldo líquido', formula: 'Total pago − Retenção − Débitos em aberto', details: 'Valor a restituir = máximo(0, saldo). Saldo devedor = máximo(0, −saldo).', fields: [] },
  { group: 'Acordo jurídico', title: 'Base da indenização', formula: 'Total a receber no distrato + Valor do aditivo', details: 'A base é limitada a zero.', fields: ['distratoData.totalToReceive'] },
  { group: 'Acordo jurídico', title: 'Indenização', formula: 'Valor do acordo − (Total a receber no distrato + Aditivo)', details: 'A indenização só é acionada quando a diferença é superior a R$ 0,01.', fields: ['agreementData.agreementAmount', 'distratoData.totalToReceive'] },
  { group: 'Pagamento', title: 'Parcelamento', formula: 'Total do acordo ÷ Quantidade de parcelas', details: 'As parcelas-base são truncadas em centavos; a última absorve o resíduo.', fields: ['agreementData.agreementAmount'] },
  { group: 'IPTU', title: 'Dias proporcionais', formula: 'Data informada − 01/01 do ano da data informada + 1 dia', details: 'Contagem de dias corridos inclusivos; divisor editável por processo, com padrão 360 dias.', fields: ['adminCancellationData.calculationDate'] },
  { group: 'IPTU', title: 'IPTU proporcional', formula: '(IPTU anual ÷ divisor informado) × Dias proporcionais', details: 'Arredondamento para 2 casas decimais.', fields: ['adminCancellationData.iptuBaseValue'] },
  { group: 'IPTU', title: 'Taxa administrativa e total', formula: 'Taxa = IPTU proporcional × (Percentual administrativo ÷ 100); Total = IPTU proporcional + Taxa', details: 'O percentual é definido nas Configurações; padrão de 10%. O processo salva o percentual aplicado para auditoria.', fields: ['adminCancellationData.iptuAdminRate'] },
] as const;

const OPERATIONS = ['+', '-', '*', '/'] as const;
const NUMERIC = VARIABLES.filter(v => v.numeric);
const empty = () => JSON.parse(JSON.stringify(DEFAULT_ADVANCED_SETTINGS)) as EditableSettings;

export const AdvancedSettingsView: React.FC<{ tasks: ProcessTask[]; isAdmin: boolean; accessToken?: string | null; stages?: Stage[]; adminUid?: string; notesReady?: boolean }> = ({ tasks, isAdmin, accessToken, stages = [], adminUid = '', notesReady = false }) => {
  const [settings, setSettings] = useState<EditableSettings>(loadAdvancedSettings);
  const [rateDraft,setRateDraft]=useState(String(settings.iptuAdminRate??10));
  const [rateNotice,setRateNotice]=useState('');
  const [blockOptions, setBlockOptions] = useState<string[]>(loadClientBlockCatalog);
  const [newBlockOption, setNewBlockOption] = useState('');
  const [blockNotice, setBlockNotice] = useState('');
  const [official, setOfficial] = useState(loadOfficialFormulas);
  const [officialNotice, setOfficialNotice] = useState('');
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
    try { (settings.queryPatterns||DEFAULT_FILTER_PATTERNS).forEach(validateFilterPattern); localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); window.dispatchEvent(new Event('flowtask-comment-templates-updated')); setNotice('Configurações e padrões de comentários salvos neste navegador.'); }
    catch(error) { setNotice(error instanceof Error?error.message:'Falha ao salvar. Verifique o espaço do navegador.'); }
  };
  const updateOfficialSteps = (id: string, steps: FormulaStep[]) => setOfficial(prev => prev.map(f => f.id === id ? { ...f, steps } : f));
  const saveOfficial = () => {
    if (!isAdmin) return;
    if (!official.every(validOfficialFormula)) { setOfficialNotice('Há uma operação inválida. Revise os campos.'); return; }
    try {
      localStorage.setItem(OFFICIAL_FORMULAS_KEY, JSON.stringify(official));
      setOfficialNotice('Operações oficiais salvas neste navegador. Reabra o processo para recalcular os valores.');
    } catch { setOfficialNotice('Não foi possível salvar as operações.'); }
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
      <h2 className="font-bold text-lg">Bloqueios do titular</h2>
      <p className="text-sm text-slate-600">Configure as opções disponíveis para marcação na edição dos processos. A remoção de uma opção não apaga bloqueios já registrados.</p>
      <div className="text-xs font-semibold text-slate-600">Somente B1 (B1E02)</div>
      <div className="flex flex-wrap gap-2">{B1_CLIENT_BLOCKS.map(block=><span key={block} className="rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-800">{block}</span>)}</div>
      <div className="text-xs font-semibold text-slate-600">Demais obras</div>
      <div className="flex flex-wrap gap-2">
        {blockOptions.map(block => <span key={block} className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs">
          {block}
          <button type="button" disabled={!isAdmin} aria-label={`Remover ${block}`} className="text-rose-700 disabled:opacity-40" onClick={() => setBlockOptions(prev => prev.filter(x => x !== block))}>×</button>
        </span>)}
      </div>
      <div className="flex gap-2">
        <input aria-label="Novo tipo de bloqueio" disabled={!isAdmin} value={newBlockOption} onChange={e => setNewBlockOption(e.target.value)} className="flex-1 rounded border p-2 text-sm" placeholder="Novo tipo de bloqueio" maxLength={120}/>
        <button type="button" disabled={!isAdmin || !newBlockOption.trim() || isB1ClientBlock(newBlockOption)} className="rounded bg-indigo-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" onClick={() => {setBlockOptions(prev => [...new Set([...prev,newBlockOption.trim()])]);setNewBlockOption('');}}>Adicionar</button>
      </div>
      <button type="button" disabled={!isAdmin} className="rounded border border-indigo-700 px-3 py-2 text-xs font-semibold text-indigo-700 disabled:opacity-50" onClick={() => {try {saveClientBlockCatalog(blockOptions);setBlockNotice('Bloqueios salvos neste navegador.');} catch {setBlockNotice('Não foi possível salvar os bloqueios.');}}}>Salvar opções de bloqueio</button>
      {blockNotice && <p role="status" className="text-xs text-slate-600">{blockNotice}</p>}
    </section>
    <SystemNotesSettings tasks={tasks} stages={stages} isAdmin={isAdmin} adminUid={adminUid} ready={notesReady}/>
    <CompanyWorksSettings isAdmin={isAdmin}/>
    <FormCatalogSettings isAdmin={isAdmin}/>
    <section className="bg-white border rounded-xl p-4 space-y-3">
      <h2 className="font-bold text-lg">IPTU — Taxa administrativa</h2>
      <p className="text-sm">Padrão de 10%. Alteração exclusiva do administrador nas configurações. Aplica-se aos próximos cálculos e salvamentos; não regrava processos históricos automaticamente.</p>
      <label className="block text-sm">Taxa administrativa (%)
        <input aria-label="Configurar taxa administrativa do IPTU" type="number" min="0" max="100" step="0.01" disabled={!isAdmin} value={rateDraft} onChange={e=>setRateDraft(e.target.value)} className="block rounded border p-2"/>
      </label>
      <button type="button" disabled={!isAdmin} onClick={()=>{const rate=Number(rateDraft);if(!rateDraft.trim()||!Number.isFinite(rate)||rate<0||rate>100){setRateNotice('Informe um percentual entre 0 e 100.');return;}try{const iptuAdminRate=Math.round(rate*100)/100;localStorage.setItem(SETTINGS_KEY,JSON.stringify({...loadAdvancedSettings(),iptuAdminRate}));setSettings(old=>({...old,iptuAdminRate}));setRateNotice('Taxa salva neste navegador.');}catch{setRateNotice('Não foi possível salvar a taxa.');}}} className="rounded bg-indigo-700 px-3 py-2 text-white">Salvar taxa administrativa</button>
      {rateNotice&&<p role="status">{rateNotice}</p>}
    </section>
    <BoletoReceitaTemplateSettings isAdmin={isAdmin}/>
    <section className="bg-white border rounded-xl p-4 space-y-4">
      <div><h2 className="font-bold text-lg">1. Operações oficiais editáveis</h2>
        <p className="text-sm text-slate-600">Selecione os campos e os sinais de cada etapa. As operações são executadas na ordem exibida, de cima para baixo, sem precedência matemática automática. Ex.: Principal + Juros + Correção − Descontos.</p>
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2 mt-2">A alteração muda os resultados dos cálculos oficiais neste navegador. Revise os valores antes de salvar. Divisão por zero ou operação inválida produz resultado indisponível (0 no cálculo do processo). O IPTU permanece proporcional aos dias desde 01/01; altere apenas a sequência financeira, não a contagem de dias.</p>
      </div>
      {official.map(formula => <div key={formula.id} className="border rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h3 className="font-semibold">{OFFICIAL_FIELDS[formula.id].label}</h3>
          <button type="button" disabled={!isAdmin} className="text-xs text-indigo-700 underline disabled:opacity-50" onClick={() => {
            const original = DEFAULT_OFFICIAL_FORMULAS.find(f => f.id === formula.id);
            if (original) updateOfficialSteps(formula.id, original.steps.map(st => ({ ...st })));
          }}>Restaurar esta fórmula</button>
        </div>
        {formula.steps.map((st, index) => <div key={index} className="flex flex-wrap gap-2 items-center">
          <span className="w-5 text-xs text-slate-500">{index + 1}.</span>
          {index === 0 ? <span className="w-14 text-xs text-slate-500">Início</span> :
            <SearchableSelect aria-label={`Operação ${index + 1} de ${formula.title}`} disabled={!isAdmin} value={st.operator} className="border rounded p-2 w-14 text-sm" onChange={e => updateOfficialSteps(formula.id, formula.steps.map((x, i) => i === index ? { ...x, operator: e.target.value as FormulaOperator } : x))}>
              {OPERATIONS.map(op => <option key={op} value={op}>{op}</option>)}
            </SearchableSelect>}
          <SearchableSelect aria-label={`Campo ${index + 1} de ${formula.title}`} disabled={!isAdmin} value={st.field} className="border rounded p-2 text-sm flex-1 min-w-40" onChange={e => updateOfficialSteps(formula.id, formula.steps.map((x, i) => i === index ? { ...x, field: e.target.value } : x))}>
            {OFFICIAL_FIELDS[formula.id].fields.map(field => <option key={field.id} value={field.id}>{field.label}</option>)}
          </SearchableSelect>
          <button type="button" disabled={!isAdmin || formula.steps.length <= 1} className="text-xs border rounded px-2 py-2 disabled:opacity-30" onClick={() => updateOfficialSteps(formula.id, formula.steps.filter((_, i) => i !== index).map((x, i) => i === 0 ? { ...x, operator: '+' } : x))}>Remover</button>
          <button type="button" disabled={!isAdmin || index === 0} className="text-xs border rounded px-2 py-2 disabled:opacity-30" onClick={() => {
            const next = [...formula.steps]; [next[index - 1], next[index]] = [next[index], next[index - 1]];
            next[0] = { ...next[0], operator: '+' }; updateOfficialSteps(formula.id, next);
          }}>↑</button>
        </div>)}
        <button type="button" disabled={!isAdmin || formula.steps.length >= 30} className="text-xs border border-indigo-400 text-indigo-700 rounded px-3 py-2 disabled:opacity-50" onClick={() => updateOfficialSteps(formula.id, [...formula.steps, { field: OFFICIAL_FIELDS[formula.id].fields[0].id, operator: '+' }])}>+ Adicionar operação</button>
        <div className="text-xs text-slate-600">Sequência: {formula.steps.map((st, i) => (i ? st.operator + ' ' : '') + (OFFICIAL_FIELDS[formula.id].fields.find(f => f.id === st.field)?.label || st.field)).join(' ')}</div>
      </div>)}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!isAdmin} onClick={saveOfficial} className="bg-indigo-700 text-white rounded px-4 py-2 text-sm font-semibold disabled:opacity-50">Salvar operações oficiais</button>
        <button type="button" disabled={!isAdmin} onClick={() => { if (window.confirm('Restaurar todas as fórmulas oficiais?')) setOfficial(DEFAULT_OFFICIAL_FORMULAS.map(f => ({ ...f, steps: f.steps.map(x => ({ ...x })) }))); }} className="border rounded px-3 py-2 text-sm disabled:opacity-50">Restaurar todas</button>
        {officialNotice && <span role="status" className="text-xs">{officialNotice}</span>}
      </div>
    </section>
    <section className="bg-white border rounded-xl p-4 space-y-3">
      <h2 className="font-bold">2. Regras de operações personalizadas</h2>
      <p className="text-sm text-slate-600">Escolha os dois valores e a operação. Use constantes para percentuais (ex.: 0,10 para 10%). Cada regra poderá ser inserida no comentário.</p>
      {settings.rules.map(rule => <div key={rule.id} className="border rounded-lg p-3 space-y-2">
        <div className="flex gap-2"><input aria-label="Nome da regra" disabled={!isAdmin} className="border rounded px-2 py-1 flex-1" value={rule.name} onChange={e => updateRule(rule.id, { name: e.target.value })}/><button type="button" disabled={!isAdmin} onClick={() => setSettings(prev => ({ ...prev, rules: prev.rules.filter(r => r.id !== rule.id) }))} className="text-rose-700 text-sm">Excluir</button></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(['left', 'right'] as const).map((side, i) => <div key={side} className={i === 1 ? 'sm:col-start-3' : ''}><SearchableSelect disabled={!isAdmin} aria-label={side === 'left' ? 'Primeiro valor' : 'Segundo valor'} className="border rounded px-2 py-2 w-full text-sm" value={rule[side]} onChange={e => updateRule(rule.id, { [side]: e.target.value })}>{options(rule[side])}</SearchableSelect>{rule[side].startsWith('const:') && <input disabled={!isAdmin} aria-label="Valor constante" type="number" step="any" className="border rounded p-2 mt-1 w-full text-sm" value={rule[side].slice(6)} onChange={e => updateRule(rule.id, { [side]: 'const:' + e.target.value })}/>}</div>)}
          <SearchableSelect disabled={!isAdmin} aria-label="Operação" className="border rounded px-2 py-2 text-sm sm:col-start-2 sm:row-start-1" value={rule.operation} onChange={e => updateRule(rule.id, { operation: e.target.value as CalculationRule['operation'] })}>{OPERATIONS.map(op => <option key={op} value={op}>{op}</option>)}</SearchableSelect>
        </div><p className="text-xs text-slate-600">Variável: <code>[calculo.{rule.id}]</code></p>
      </div>)}
      <button disabled={!isAdmin} onClick={addRule} className="border border-indigo-500 text-indigo-700 rounded px-3 py-2 text-sm disabled:opacity-50">+ Adicionar operação</button>
    </section>
    <section className="bg-white border rounded-xl p-4 space-y-3">
      <h2 className="font-bold">3. Modelos de comentários</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm">Tipo de processo<SearchableSelect className="block w-full border rounded p-2 mt-1" value={category} onChange={e => setCategory(e.target.value as ProcessTask['category'])}>{PROCESS_KINDS.map(c => <option key={c}>{c}</option>)}</SearchableSelect></label>
        <label className="text-sm">Tipo de comentário<SearchableSelect className="block w-full border rounded p-2 mt-1" value={kind} onChange={e => setKind(e.target.value as 'process' | 'payment')}><option value="process">Comentário do processo</option><option value="payment">Comentário de pagamento</option></SearchableSelect></label>
      </div>
      <p className="text-sm text-slate-600">Digite o texto livremente. Ao escrever <code>[</code>, escolha uma variável no catálogo abaixo para inserir automaticamente.</p>
      <textarea ref={editorRef} disabled={!isAdmin} value={template} onChange={e => { setTemplate(e.target.value); if (e.target.value.endsWith('[')) setShowVariables(true); }} rows={9} className="w-full border rounded p-3 font-mono text-sm" placeholder="Ex.: Processo [processNumber], cliente [clientName], ID [clientId]."/>
      <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => setShowVariables(!showVariables)} className="border rounded px-3 py-2 text-sm">Inserir variável [ ]</button><span className="text-xs text-slate-500">Deixe o modelo vazio para manter o comentário padrão do aplicativo.</span></div>
      {showVariables && <div className="border rounded-lg p-3 space-y-2"><input value={variableSearch} onChange={e => setVariableSearch(e.target.value)} placeholder="Pesquisar cliente, obra, ID..." className="border rounded p-2 w-full text-sm"/><div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">{[...VARIABLES, ...settings.rules.map(r => ({ key: 'calculo.' + r.id, label: 'Cálculo: ' + r.name }))].filter(v => (v.label + v.key).toLowerCase().includes(variableSearch.toLowerCase())).map(v => <button key={v.key} disabled={!isAdmin} type="button" onClick={() => addVariable(v.key)} className="text-xs border rounded px-2 py-1 hover:bg-indigo-50">{v.label}</button>)}</div><p className="text-xs text-slate-500">Dados da planilha: também é possível usar [cadastro.Nome exato da coluna], por exemplo [cadastro.Venda].</p></div>}
      <label className="text-sm">Prévia com dados de um processo<SearchableSelect value={sample?.id || ''} onChange={e => setSampleId(e.target.value)} className="block border rounded p-2 mt-1 w-full"><option value="">Primeiro processo disponível</option>{selectedTasks.map(t => <option key={t.id} value={t.id}>{t.processNumber} — {t.clientName}</option>)}</SearchableSelect></label>
      <pre className="whitespace-pre-wrap break-words bg-slate-900 text-emerald-200 rounded-lg p-3 text-xs min-h-20">{preview}</pre>
    </section>
    <CommentPatternSettings settings={settings} setSettings={setSettings} tasks={tasks} isAdmin={isAdmin} onSave={save}/>
    <AdvancedFilterSettings patterns={settings.queryPatterns||DEFAULT_FILTER_PATTERNS} disabled={!isAdmin} onChange={queryPatterns=>setSettings(prev=>({...prev,queryPatterns}))}/>
    <div className="flex flex-wrap gap-2 items-center"><button disabled={!isAdmin} onClick={save} className="bg-indigo-700 text-white rounded px-5 py-2 font-semibold disabled:opacity-50">Salvar configurações</button><button disabled={!isAdmin} onClick={() => { if (window.confirm('Restaurar regras e modelos vazios?')) setSettings(empty()); }} className="border rounded px-4 py-2 disabled:opacity-50">Restaurar padrões</button>{notice && <span role="status" className="text-sm">{notice}</span>}</div>
  </div>;
};


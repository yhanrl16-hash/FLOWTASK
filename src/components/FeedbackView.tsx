import React, { useState } from 'react';
import { User } from '../types';

export interface FeedbackEntry {
  id: string;
  createdAt: string;
  author: string;
  title: string;
  description: string;
  expected: string;
  status: 'pendente' | 'aprovado';
  approval?: { by: string; at: string };
}
export const FEEDBACK_STORAGE_KEY = 'flowtask_feedback_v1';

export const readFeedback = (): FeedbackEntry[] => {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(FEEDBACK_STORAGE_KEY) || '[]');
    return Array.isArray(data) ? data as FeedbackEntry[] : [];
  } catch { return []; }
};

const exportLog = (entries: FeedbackEntry[]) => {
  const lines = ['# LOG DE FEEDBACK — FLOWTASK-PRO', '', 'Este arquivo registra solicitações. Aprovações feitas na interface não substituem autenticação segura e revisão do administrador no GitHub.', ''];
  entries.forEach(entry => {
    lines.push('## ' + entry.id + ' — ' + entry.title, '- Registrado: ' + entry.createdAt, '- Solicitante: ' + entry.author, '- Status: ' + entry.status, '- Aprovação na interface: ' + (entry.approval ? entry.approval.by + ' em ' + entry.approval.at : 'não aprovada'), '', '### Problema', entry.description, '', '### Resultado esperado', entry.expected, '');
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'FEEDBACK_LOG.md'; a.click();
  URL.revokeObjectURL(url);
};

export const FeedbackView: React.FC<{ currentUser: User }> = ({ currentUser }) => {
  const [entries, setEntries] = useState<FeedbackEntry[]>(readFeedback);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expected, setExpected] = useState('');
  const save = (next: FeedbackEntry[]) => {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(next));
    setEntries(next);
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !description.trim() || !expected.trim()) return;
    save([{ id: 'FB-' + Date.now(), createdAt: new Date().toISOString(), author: currentUser.name, title: title.trim(), description: description.trim(), expected: expected.trim(), status: 'pendente' }, ...entries]);
    setTitle(''); setDescription(''); setExpected('');
  };
  const approve = (id: string) => {
    if (currentUser.role !== 'Administrador') return;
    if (!window.confirm('Registrar aprovação para análise do editor? Isto NÃO altera código nem autoriza publicação.')) return;
    save(entries.map(entry => entry.id === id ? { ...entry, status: 'aprovado', approval: { by: currentUser.name, at: new Date().toISOString() } } : entry));
  };
  return <div className="space-y-5 max-w-4xl">
    <div><h1 className="text-2xl font-bold text-slate-900">Feedback e Correções</h1><p className="text-sm text-slate-600">Registre problemas e exporte o log para revisão do editor do código.</p></div>
    <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-sm text-amber-900">Os registros são salvos apenas neste navegador. A aprovação exibida aqui depende do perfil selecionado na interface e não comprova a identidade do administrador. Nenhum feedback modifica automaticamente o GitHub. A autorização efetiva deve ser validada por um administrador autenticado na revisão do pull request.</div>
    <form onSubmit={submit} className="bg-white rounded-xl border p-4 space-y-3">
      <h2 className="font-bold">Novo feedback</h2>
      <label className="block text-sm font-semibold">Título<input className="block w-full border rounded p-2 mt-1" maxLength={150} value={title} onChange={e => setTitle(e.target.value)} required /></label>
      <label className="block text-sm font-semibold">Problema encontrado<textarea className="block w-full border rounded p-2 mt-1" rows={4} maxLength={5000} value={description} onChange={e => setDescription(e.target.value)} required /></label>
      <label className="block text-sm font-semibold">Resultado esperado<textarea className="block w-full border rounded p-2 mt-1" rows={3} maxLength={5000} value={expected} onChange={e => setExpected(e.target.value)} required /></label>
      <button className="bg-indigo-700 text-white rounded px-4 py-2 font-semibold" type="submit">Salvar feedback</button>
    </form>
    <div className="flex items-center justify-between gap-3"><h2 className="font-bold">Solicitações ({entries.length})</h2><button type="button" disabled={!entries.length} onClick={() => exportLog(entries)} className="bg-slate-900 disabled:opacity-50 text-white rounded px-4 py-2 text-sm">Exportar log (.md)</button></div>
    {entries.map(entry => <article key={entry.id} className="bg-white rounded-xl border p-4 space-y-2">
      <div className="flex justify-between gap-2"><strong>{entry.title}</strong><span className="text-xs">{entry.status}</span></div>
      <p className="text-xs text-slate-500">{entry.id} · {entry.author} · {new Date(entry.createdAt).toLocaleString('pt-BR')}</p>
      <p className="text-sm whitespace-pre-wrap">{entry.description}</p><p className="text-sm whitespace-pre-wrap"><strong>Esperado:</strong> {entry.expected}</p>
      {entry.approval && <p className="text-xs">Aprovação na interface: {entry.approval.by}</p>}
      {currentUser.role === 'Administrador' && entry.status === 'pendente' && <button type="button" onClick={() => approve(entry.id)} className="border border-indigo-600 text-indigo-700 rounded px-3 py-1 text-sm">Marcar como aprovado para análise</button>}
    </article>)}
    {!entries.length && <p className="text-sm text-slate-500">Nenhum feedback registrado neste navegador.</p>}
  </div>;
};

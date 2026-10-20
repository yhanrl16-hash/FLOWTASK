import React, { useEffect, useState } from 'react';
import { collection, addDoc, doc, onSnapshot, query, where, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { auth } from '../services/googleAuth';
import { accessDb } from '../services/accountAccess';
import { User } from '../types';
import { INITIAL_ADMIN_EMAIL } from '../services/accessPolicy';

type Status = 'pendente' | 'em_analise' | 'resolvido';
type FeedbackEntry = {
  id: string; authorId: string; author: string; title: string; description: string;
  expected: string; category: string; status: Status; adminResponse: string;
  createdAt?: Timestamp;
};
const statuses: Status[] = ['pendente', 'em_analise', 'resolvido'];
const statusLabels: Record<Status, string> = { pendente: 'Pendente', em_analise: 'Em análise', resolvido: 'Resolvido' };
const feedbackCollection = collection(accessDb, 'flowtaskFeedbacks');

export const FeedbackView: React.FC<{ currentUser: User }> = ({ currentUser }) => {
  const isAdmin = currentUser.role === 'Administrador';
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expected, setExpected] = useState('');
  const [category, setCategory] = useState('Sugestão');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setError('Faça login para acessar os feedbacks.'); return; }
    const source = isAdmin ? feedbackCollection : query(feedbackCollection, where('authorId', '==', uid));
    return onSnapshot(source, snapshot => {
      setEntries(snapshot.docs.map(item => ({ ...item.data(), id: item.id } as FeedbackEntry))
        .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0)));
      setError('');
    }, err => setError('Não foi possível carregar os feedbacks: ' + err.message));
  }, [isAdmin]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const user = auth.currentUser;
    if (!user || !title.trim() || !description.trim() || !expected.trim()) return;
    setBusy(true); setError(''); setNotice('');
    const subject = `[FLOWTASK] ${category} — ${title.trim()}`;
    const body = [
      'Novo feedback do FLOWTASK',
      '',
      `Solicitante: ${currentUser.name}`,
      `E-mail do solicitante: ${user.email || 'Não informado'}`,
      `Categoria: ${category}`,
      `Título: ${title.trim()}`,
      '',
      'Descrição:',
      description.trim(),
      '',
      'Resultado esperado:',
      expected.trim()
    ].join('\\n');
    const mailto = `mailto:${INITIAL_ADMIN_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    // Open the user's mail handler immediately, independent of Firestore permissions.
    window.location.href = mailto;
    try {
      await addDoc(feedbackCollection, {
        authorId: user.uid, author: currentUser.name, title: title.trim(),
        description: description.trim(), expected: expected.trim(), category,
        status: 'pendente', adminResponse: '', createdAt: serverTimestamp()
      });
      setTitle(''); setDescription(''); setExpected('');
      setNotice('E-mail preparado para o administrador e feedback salvo no Firebase. Confirme o envio no aplicativo de e-mail.');
    } catch (err) {
      setError('O e-mail foi preparado, mas não foi possível salvar o feedback no Firebase. Verifique as regras do Firestore. Detalhes: ' + (err instanceof Error ? err.message : String(err)));
    }    } finally { setBusy(false); }
  };

  const update = async (entry: FeedbackEntry, status: Status, response: string) => {
    if (!isAdmin) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await updateDoc(doc(accessDb, 'flowtaskFeedbacks', entry.id), { status, adminResponse: response.trim() });
      setNotice('Feedback atualizado.');
    } catch (err) {
      setError('Falha ao atualizar: ' + (err instanceof Error ? err.message : String(err)));
    } finally { setBusy(false); }
  };

  const pendingCount = entries.filter(entry => entry.status === 'pendente').length;
  return <div className="space-y-5 max-w-4xl">
    <div><h1 className="text-2xl font-bold text-slate-900">{isAdmin ? 'Central de Feedbacks' : 'Feedback e Correções'}</h1>
      <p className="text-sm text-slate-600">{isAdmin ? `Recebidos em tempo real · ${pendingCount} pendente(s)` : 'Registre sugestões no Firebase e abra seu e-mail com a mensagem endereçada ao administrador. O envio do e-mail precisa ser confirmado por você.'}</p></div>
    {error && <div role="alert" className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="rounded-lg bg-green-50 border border-green-200 p-3 text-sm text-green-800">{notice}</div>}
    <form onSubmit={submit} className="bg-white rounded-xl border p-4 space-y-3">
      <h2 className="font-bold">Enviar novo feedback</h2>
      <label className="block text-sm font-semibold">Categoria<select className="block w-full border rounded p-2 mt-1" value={category} onChange={e => setCategory(e.target.value)}><option>Sugestão</option><option>Erro</option><option>Nova funcionalidade</option><option>Outro</option></select></label>
      <label className="block text-sm font-semibold">Título<input className="block w-full border rounded p-2 mt-1" maxLength={150} value={title} onChange={e => setTitle(e.target.value)} required /></label>
      <label className="block text-sm font-semibold">Problema ou sugestão<textarea className="block w-full border rounded p-2 mt-1" rows={4} maxLength={5000} value={description} onChange={e => setDescription(e.target.value)} required /></label>
      <label className="block text-sm font-semibold">Resultado esperado<textarea className="block w-full border rounded p-2 mt-1" rows={3} maxLength={5000} value={expected} onChange={e => setExpected(e.target.value)} required /></label>
      <button disabled={busy} className="bg-indigo-700 disabled:opacity-50 text-white rounded px-4 py-2 font-semibold" type="submit">{busy ? 'Enviando...' : 'Enviar ao administrador'}</button>
    </form>
    <h2 className="font-bold">{isAdmin ? 'Todos os feedbacks' : 'Meus feedbacks'} ({entries.length})</h2>
    {entries.map(entry => <article key={entry.id} className="bg-white rounded-xl border p-4 space-y-2">
      <div className="flex justify-between gap-2"><strong>{entry.title}</strong><span className="text-xs">{statusLabels[entry.status] || entry.status}</span></div>
      <p className="text-xs text-slate-500">{entry.category} · {entry.author} · {entry.createdAt?.toDate().toLocaleString('pt-BR') || 'Registrando...'}</p>
      <p className="text-sm whitespace-pre-wrap">{entry.description}</p>
      <p className="text-sm whitespace-pre-wrap"><strong>Esperado:</strong> {entry.expected}</p>
      {entry.adminResponse && <p className="text-sm whitespace-pre-wrap bg-indigo-50 p-3 rounded"><strong>Resposta do administrador:</strong> {entry.adminResponse}</p>}
      {isAdmin && <div className="space-y-2 border-t pt-3">
        <label className="block text-sm font-semibold">Resposta<textarea className="block w-full border rounded p-2 mt-1" rows={2} maxLength={5000} value={drafts[entry.id] ?? entry.adminResponse ?? ''} onChange={e => setDrafts(prev => ({ ...prev, [entry.id]: e.target.value }))}/></label>
        <div className="flex flex-wrap gap-2">{statuses.map(status => <button key={status} type="button" disabled={busy} onClick={() => update(entry, status, drafts[entry.id] ?? entry.adminResponse ?? '')} className="border border-indigo-600 text-indigo-700 disabled:opacity-50 rounded px-3 py-1 text-sm">{statusLabels[status]}</button>)}</div>
      </div>}
    </article>)}
    {!entries.length && <p className="text-sm text-slate-500">Nenhum feedback encontrado.</p>}
  </div>;
};

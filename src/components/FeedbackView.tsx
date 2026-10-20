import React, { useState } from 'react';
import { APP_VERSION, RELEASE_NOTES } from '../services/releaseNotes';
import type { User } from '../types';
import { INITIAL_ADMIN_EMAIL } from '../services/accessPolicy';

/**
 * Feedback por e-mail: não depende de permissões ou gravações no Firestore.
 * O navegador abre o cliente de e-mail configurado; o usuário confirma o envio.
 */
export const FeedbackView: React.FC<{ currentUser: User }> = ({ currentUser }) => {
  const [recipient, setRecipient] = useState(INITIAL_ADMIN_EMAIL);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const send = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const destination = recipient.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) {
      setError('Informe um e-mail de destino válido.');
      return;
    }
    if (!subject.trim() || !message.trim()) {
      setError('Preencha o assunto e a mensagem.');
      return;
    }
    setError('');
    const body = [
      message.trim(),
      '',
      '---',
      'Enviado pelo FLOWTASK',
      `Usuário: ${currentUser.name}`,
      `E-mail: ${currentUser.email || 'Não informado'}`
    ].join('\n');
    window.location.href = `mailto:${destination}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(body)}`;
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Feedback e Correções</h1>
        <p className="mt-1 text-sm text-slate-600">
          Informe para qual e-mail deseja encaminhar sua mensagem. Ao continuar,
          seu aplicativo de e-mail será aberto com o texto preenchido.
        </p>
      </div>
      <section className="rounded-xl border border-indigo-100 bg-white p-5 space-y-4" aria-label="Versão e atualizações">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">Versão e atualizações</h2>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">v{APP_VERSION}</span>
        </div>
        <p className="text-xs text-slate-500">Histórico das atualizações registradas para o aplicativo. A versão exibida corresponde ao código desta publicação.</p>
        <div className="space-y-4">
          {RELEASE_NOTES.map(release => (
            <div key={release.version} className="border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-sm text-slate-900">v{release.version}</strong>
                <span className="text-xs text-slate-500">{release.date}</span>
                {release.version === APP_VERSION && <span className="text-xs text-emerald-700 font-semibold">Versão atual</span>}
              </div>
              <ul className="mt-2 list-disc pl-5 text-sm text-slate-700 space-y-1">
                {release.changes.map(change => <li key={change}>{change}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <form onSubmit={send} className="bg-white rounded-xl border p-5 space-y-4">
        <label className="block text-sm font-semibold">
          E-mail de destino
          <input type="email" required className="block w-full border rounded p-2 mt-1"
            placeholder="administrador@empresa.com.br" value={recipient}
            onChange={e => setRecipient(e.target.value)} />
        </label>
        <label className="block text-sm font-semibold">
          Assunto
          <input required maxLength={150} className="block w-full border rounded p-2 mt-1"
            placeholder="Assunto do feedback" value={subject}
            onChange={e => setSubject(e.target.value)} />
        </label>
        <label className="block text-sm font-semibold">
          Mensagem
          <textarea required rows={6} maxLength={5000}
            className="block w-full border rounded p-2 mt-1"
            placeholder="Descreva sua sugestão ou problema" value={message}
            onChange={e => setMessage(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" className="bg-indigo-700 text-white rounded px-4 py-2 font-semibold">
          Abrir e-mail
        </button>
        <p className="text-xs text-slate-500">
          A mensagem não é enviada automaticamente nem armazenada no Firebase.
          Confira os dados e clique em Enviar no aplicativo de e-mail.
        </p>
      </form>
    </div>
  );
};

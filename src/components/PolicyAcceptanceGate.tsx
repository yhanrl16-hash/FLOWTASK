import React, { useState } from 'react';
import {HoloGlobe} from './holograms/HoloGlobe';
import { ChevronDown, FileText, LockKeyhole, ShieldCheck, LogOut } from 'lucide-react';
import {
  FLOWTASK_POLICIES,
  POLICY_ACCEPTANCE_VERSION,
  POLICY_UPDATED_AT,
} from '../content/flowtaskPolicies';

interface Props {
  email: string;
  busy: boolean;
  error?: string;
  onAccept: () => void;
  onDecline: () => void;
  onRetry: () => void;
}

export function PolicyAcceptanceGate({ email, busy, error, onAccept, onDecline, onRetry }: Props) {
  const [acknowledged, setAcknowledged] = useState(false);
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#081a30] px-4 py-6 text-white sm:py-10">
      <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center opacity-20" aria-hidden="true"><HoloGlobe size={520}/></div>
      <div className="relative z-10 mx-auto max-w-3xl overflow-hidden rounded-2xl border border-white/15 bg-[#102747] shadow-2xl">
        <header className="border-b border-white/10 p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 shrink-0 text-sky-300" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-extrabold">FLOWTASK — Políticas e privacidade</h1>
              <p className="mt-1 text-sm text-slate-300">Etapa obrigatória após o login, antes de entrar no sistema.</p>
            </div>
          </div>
          <p className="mt-4 break-all text-xs text-slate-300">Conta conectada: {email}</p>
          <p className="mt-2 text-sm leading-6 text-slate-200">
            Leia as políticas abaixo e manifeste sua ciência e concordância com as condições de uso.
            Sem o aceite, o acesso ao FLOWTASK não será liberado.
          </p>
        </header>

        <section className="max-h-[48vh] space-y-3 overflow-y-auto p-4 sm:p-6" aria-label="Políticas para leitura">
          {FLOWTASK_POLICIES.map(section => (
            <details key={section.id} className="group rounded-xl border border-white/15 bg-black/20 open:border-sky-400/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
                  <span className="text-sm font-semibold">{section.title}</span>
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="space-y-5 border-t border-white/10 px-4 py-4">
                <p className="text-xs text-slate-400">{section.description}</p>
                {section.topics.map(topic => (
                  <article key={topic.heading} className="space-y-2">
                    <h2 className="text-sm font-bold text-sky-200">{topic.heading}</h2>
                    {topic.paragraphs.map((paragraph, i) => (
                      <p key={i} className="text-sm leading-6 text-slate-200">{paragraph}</p>
                    ))}
                    {topic.bullets && (
                      <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-200">
                        {topic.bullets.map(bullet => <li key={bullet}>{bullet}</li>)}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            </details>
          ))}
        </section>

        <form onSubmit={e => { e.preventDefault(); if (acknowledged && !busy) onAccept(); }} className="space-y-4 border-t border-white/10 bg-[#102747] p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <input
              id="flowtask-policy-acknowledgement"
              type="checkbox"
              checked={acknowledged}
              disabled={busy}
              onChange={e => setAcknowledged(e.target.checked)}
              className="mt-1 h-5 w-5 shrink-0 accent-sky-500"
              required
            />
            <label htmlFor="flowtask-policy-acknowledgement" className="cursor-pointer text-sm leading-6 text-slate-100">
              Declaro que tive acesso às Políticas de Privacidade, Segurança e aos Termos de Uso
              do FLOWTASK e concordo com as condições de utilização apresentadas.
            </label>
          </div>
          <p className="text-xs leading-5 text-slate-300">
            O registro contém a conta, a edição do documento ({POLICY_ACCEPTANCE_VERSION}) e a data/hora
            gerada pelo servidor. O aceite dos termos de uso não substitui as bases legais exigidas pela LGPD.
            Atualização do documento: {POLICY_UPDATED_AT}.
          </p>
          {error && <div role="alert" className="rounded-lg border border-red-400/40 bg-red-950/40 p-3 text-sm text-red-100">
            <p>{error}</p>
            <button type="button" disabled={busy} onClick={onRetry} className="mt-2 text-xs font-bold text-sky-200 underline disabled:opacity-50">Verificar novamente</button>
          </div>}
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="submit"
              disabled={busy || !acknowledged}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 p-3 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <LockKeyhole className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Registrando aceite...' : 'Aceitar e acessar o FLOWTASK'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onDecline}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 p-3 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Não aceito / sair
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

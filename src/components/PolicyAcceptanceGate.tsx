import React, { useState } from 'react';
import {HoloGlobe} from './holograms/HoloGlobe';
import { LockKeyhole, ShieldCheck, LogOut } from 'lucide-react';
import {
  POLICY_ACCEPTANCE_VERSION,
  POLICY_UPDATED_AT,
} from '../content/flowtaskPolicies';

import {PolicyDocumentReader} from './PolicyDocumentReader';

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
  const [privacyAcknowledged,setPrivacyAcknowledged]=useState(false);
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#081a30] px-4 py-6 text-white sm:py-10">
      <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center opacity-20" aria-hidden="true"><HoloGlobe size={520}/></div>
      <div className="relative z-10 mx-auto max-w-5xl overflow-hidden rounded-2xl border border-white/15 bg-[#102747] shadow-2xl">
        <header className="border-b border-white/10 p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 shrink-0 text-sky-300" aria-hidden="true" />
            <div>
              <h1 className="text-xl font-extrabold">FLOWTASK — Termos de Uso e Privacidade</h1>
              <p className="mt-1 text-sm text-slate-300">Etapa obrigatória após o login, antes de entrar no sistema.</p>
            </div>
          </div>
          <p className="mt-4 break-all text-xs text-slate-300">Conta conectada: {email}</p>
          <p className="mt-2 text-sm leading-6 text-slate-200">
            Consulte os documentos na íntegra. Confirme separadamente as condições de uso e a ciência sobre o tratamento de dados.
            Sem o aceite, o acesso ao FLOWTASK não será liberado.
          </p>
        </header>

        <section className="max-h-[55vh] overflow-y-auto p-3 sm:p-5" aria-label="Políticas para leitura">
          <PolicyDocumentReader idPrefix="gate-policy"/>
        </section>

        <form onSubmit={e => { e.preventDefault(); if (acknowledged && privacyAcknowledged && !busy) onAccept(); }} className="space-y-4 border-t border-white/10 bg-[#102747] p-5 sm:p-7">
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
              <strong>Declaro minha concordância expressa com o Termo de Adesão, Responsabilidade, Confidencialidade, Segurança da Informação e Uso do FLOWTASK.</strong> Declaro ter acesso ao documento integral e às nove declarações individuais.
            </label>
          </div>
          <div className="flex items-start gap-3">
            <input id="flowtask-privacy-acknowledgement" type="checkbox" checked={privacyAcknowledged} disabled={busy} onChange={e=>setPrivacyAcknowledged(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-sky-500" required/>
            <label htmlFor="flowtask-privacy-acknowledgement" className="cursor-pointer text-sm leading-6 text-slate-100"><strong>Declaro ciência da Política de Privacidade e dos direitos relativos ao tratamento de dados pessoais.</strong> Esta manifestação não constitui consentimento genérico para tratamento de dados pessoais.</label>
          </div>
          <p className="text-xs leading-5 text-slate-300">
            A confirmação conjunta é registrada com a conta, a edição do documento ({POLICY_ACCEPTANCE_VERSION}) e a data/hora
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
              disabled={busy || !acknowledged || !privacyAcknowledged}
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

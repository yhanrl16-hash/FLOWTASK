import React from 'react';
import { Mail, Info, ShieldCheck, AlertTriangle } from 'lucide-react';
import { INITIAL_ADMIN_EMAIL } from '../services/accessPolicy';

/** Informações e suporte — sem formulário, gravação ou envio automático. */
export const FeedbackView: React.FC = () => (
  <div className="max-w-3xl space-y-6">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Sobre o FLOWTASK</h1>
      <p className="mt-1 text-sm text-slate-600">Informações sobre o sistema e canais de suporte.</p>
    </div>
    <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex items-center gap-3">
        <Info className="w-6 h-6 text-indigo-700" />
        <h2 className="text-lg font-bold text-slate-900">FLOWTASK</h2>
      </div>
      <p className="text-sm text-slate-700">
        Sistema de gestão de processos, acompanhamento de atividades e organização de fluxos de trabalho.
      </p>
      <p className="text-sm text-slate-700"><strong>Responsável pelo suporte:</strong> Administração do FLOWTASK.</p>
    </section>
    <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-6 h-6 text-amber-600" />
        <h2 className="text-lg font-bold text-slate-900">Erros, dúvidas e sugestões</h2>
      </div>
      <p className="text-sm text-slate-700">
        Em caso de erro, dificuldade de acesso, falha no funcionamento ou sugestão de melhoria,
        entre em contato com o administrador do sistema.
      </p>
      <div className="flex items-center gap-2 text-sm text-slate-700">
        <Mail className="w-4 h-4 text-indigo-700" />
        <span><strong>E-mail do administrador:</strong> <a className="text-indigo-700 hover:underline break-all" href={`mailto:${INITIAL_ADMIN_EMAIL}`}>{INITIAL_ADMIN_EMAIL}</a></span>
      </div>
      <p className="text-xs text-slate-500">
        Ao relatar um problema, informe a tela em que ocorreu, o horário aproximado e uma descrição do erro.
        Não compartilhe senhas ou informações sigilosas por e-mail.
      </p>
    </section>
    <div className="flex items-center gap-2 text-xs text-slate-500">
      <ShieldCheck className="w-4 h-4" />
      <span>O suporte é realizado pelos administradores autorizados do FLOWTASK.</span>
    </div>
  </div>
);

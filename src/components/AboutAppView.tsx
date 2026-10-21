import React from 'react';
import { APP_VERSION, RELEASE_NOTES } from '../services/releaseNotes';

export const AboutAppView: React.FC = () => (
  <main className="mx-auto max-w-4xl space-y-5">
    <header className="rounded-xl border bg-white p-6">
      <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-extrabold text-blue-950">Sobre o FLOWTASK</h1><span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">v{APP_VERSION}</span></div>
      <p className="mt-3 text-sm text-slate-600">Sistema de gestão de processos de distrato imobiliário, cancelamentos administrativos, acordos jurídicos, conferências e acompanhamento operacional.</p>
    </header>
    <section className="rounded-xl border bg-white p-6 space-y-3">
      <h2 className="text-lg font-bold text-blue-950">Organização e segurança</h2>
      <p className="text-sm text-slate-700">As permissões dos usuários são administradas em Configurações → Usuários e departamentos. Cada ação de criação, edição, exclusão, aprovação e transferência deve respeitar a autorização correspondente.</p>
      <p className="text-sm text-slate-700">Os bloqueios cadastrais do titular são informações do processo e não substituem as permissões de acesso do usuário.</p>
      <p className="text-xs text-amber-800">Importante: as restrições de interface não substituem validações no serviço de dados. Novas funcionalidades precisam ser integradas aos controles de acesso antes da publicação.</p>
    </section>
    <section className="rounded-xl border bg-white p-6 space-y-3">
      <h2 className="text-lg font-bold text-blue-950">Autoria e créditos</h2>
      <p className="text-sm text-slate-700"><strong>FLOWTASK | Sistema Inteligente de Gestão de Processos</strong></p>
      <p className="text-sm text-slate-700">O FLOWTASK é um sistema idealizado e desenvolvido por <strong>Yhan Lopes</strong>, com apoio de ferramentas de Inteligência Artificial (IA) no planejamento, desenvolvimento, aprimoramento e implementação de funcionalidades.</p>
      <p className="text-sm text-slate-700"><strong>Idealização, autoria do projeto, concepção funcional e regras de negócio:</strong> Yhan Lopes.</p>
      <p className="text-sm text-slate-700"><strong>Desenvolvimento e implementação:</strong> Yhan Lopes, com assistência de Inteligência Artificial. <strong>Apoio tecnológico:</strong> ChatGPT, da OpenAI.</p>
      <p className="text-sm text-slate-700">A utilização de Inteligência Artificial como ferramenta de apoio não implica, por si só, transferência da autoria humana do projeto para a tecnologia utilizada.</p>
      <p className="text-sm text-slate-700">A reprodução, distribuição e utilização do código-fonte devem respeitar os direitos aplicáveis e as licenças dos componentes utilizados.</p>
      <p className="text-sm font-semibold text-indigo-700">FLOWTASK — Inteligência, inovação e eficiência na gestão de processos.</p>
      <p className="text-xs text-slate-500">© 2026 Yhan Lopes. Todos os direitos reservados sobre os elementos de sua titularidade.</p>
    </section>
    <section className="rounded-xl border bg-white p-6 space-y-4">
      <h2 className="text-lg font-bold text-blue-950">Histórico de versões</h2>
      {RELEASE_NOTES.map(release => <article key={release.version} className="border-t pt-3">
        <div className="flex items-center gap-3"><strong className="text-sm">v{release.version}</strong><span className="text-xs text-slate-500">{release.date}</span></div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">{release.changes.map(change => <li key={change}>{change}</li>)}</ul>
      </article>)}
    </section>
  </main>
);

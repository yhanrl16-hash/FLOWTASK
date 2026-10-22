import React from 'react';
import { ChevronDown, FileText, ShieldCheck, LockKeyhole, Scale, Users, AlertTriangle, ExternalLink } from 'lucide-react';
import { FLOWTASK_POLICIES, POLICY_UPDATED_AT } from '../content/flowtaskPolicies';

/**
 * Tela institucional: política integral por seções expansíveis.
 * A apresentação do termo NÃO equivale a registro de aceite.
 */
export const AboutAppView: React.FC = () => (
  <main className="mx-auto w-full max-w-5xl pb-8">
    <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 text-neutral-100 shadow-lg sm:p-7">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Sobre o FLOWTASK</h1>
          <p className="mt-1 text-sm text-neutral-400">Informações institucionais e políticas do sistema</p>
        </div>
        <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-indigo-300" aria-hidden="true" />
      </header>

      <section aria-labelledby="authorship-heading" className="mt-7 rounded-xl border border-neutral-800 bg-neutral-900/50 p-4 sm:p-5">
        <h2 id="authorship-heading" className="text-base font-semibold text-white">Autoria e informações institucionais</h2>
        <p className="mt-2 text-sm leading-6 text-neutral-300">
          O <strong className="text-white">FLOWTASK</strong> é uma plataforma de gestão de distratos, cancelamentos administrativos,
          acordos jurídicos e demais processos operacionais.
        </p>
        <p className="mt-2 text-sm leading-6 text-neutral-300">
          Idealização e concepção funcional: <strong className="text-white">Yhan Lopes</strong>.
          Desenvolvimento e aprimoramento com auxílio de ferramentas de inteligência artificial, incluindo o ChatGPT, da OpenAI.
        </p>
        <p className="mt-2 text-xs leading-5 text-neutral-400">
          © 2026 Yhan Lopes, quanto aos elementos de sua titularidade, respeitados contratos, licenças de terceiros e direitos aplicáveis.
        </p>
      </section>

      <section className="mt-6" aria-labelledby="policies-heading">
        <div className="mb-3 flex items-center gap-2">
          <LockKeyhole className="h-4 w-4 text-indigo-300" aria-hidden="true" />
          <h2 id="policies-heading" className="text-base font-semibold text-white">Políticas, privacidade e proteção</h2>
        </div>
        <p className="mb-4 text-sm leading-6 text-neutral-400">
          Consulte cada tópico para conhecer as diretrizes de segurança, proteção de dados, reprodução e uso responsável do FLOWTASK.
        </p>

        <div className="space-y-3">
          {FLOWTASK_POLICIES.map(section => (
            <details key={section.id} className="group overflow-hidden rounded-xl border border-neutral-800 bg-black/30 open:border-indigo-500/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-indigo-400 [&::-webkit-details-marker]:hidden">
                <span className="flex min-w-0 items-center gap-3">
                  <FileText className="h-4 w-4 shrink-0 text-neutral-300" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-white sm:text-base">{section.title}</span>
                    <span className="mt-1 block text-xs text-neutral-400">{section.description}</span>
                  </span>
                </span>
                <ChevronDown className="h-5 w-5 shrink-0 text-neutral-300 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="space-y-5 border-t border-neutral-800 px-4 py-5 sm:px-6">
                {section.topics.map(topic => (
                  <article key={topic.heading} className="space-y-2">
                    <h3 className="text-sm font-semibold text-indigo-200">{topic.heading}</h3>
                    {topic.paragraphs.map((paragraph, index) => (
                      <p key={index} className="text-sm leading-7 text-neutral-300">{paragraph}</p>
                    ))}
                    {topic.bullets && (
                      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-neutral-300">
                        {topic.bullets.map(bullet => <li key={bullet}>{bullet}</li>)}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="review-heading" className="mt-5 rounded-xl border border-amber-700/30 bg-amber-950/20 p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <div>
            <h2 id="review-heading" className="text-sm font-semibold text-amber-100">Informações institucionais a confirmar</h2>
            <p className="mt-1 text-xs leading-6 text-neutral-300">
              Esta política é uma minuta informativa. Para sua adoção oficial, a organização responsável deve informar o
              controlador dos dados, o canal de atendimento aos titulares, os prazos de retenção e as integrações efetivamente utilizadas.
              Os controles citados como recomendação dependem de implementação técnica específica.
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-5 space-y-2 border-t border-neutral-800 pt-4 text-xs leading-5 text-neutral-400">
        <p>Documento atualizado em {POLICY_UPDATED_AT}. A simples visualização não constitui aceite eletrônico ou consentimento para tratamento de dados.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <a
            href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-indigo-300 underline-offset-4 hover:underline"
          >
            <Scale className="h-3.5 w-3.5" aria-hidden="true" /> Lei Geral de Proteção de Dados
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
          <a
            href="https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-indigo-300 underline-offset-4 hover:underline"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" /> Direitos dos titulares — ANPD
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  </main>
);

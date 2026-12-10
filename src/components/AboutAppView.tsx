import {InstallFlowtask} from './InstallFlowtask';
import React, { useState } from 'react';
import { ChevronDown, FileText, ShieldCheck, LockKeyhole, Scale, Users, ExternalLink, Layers3, Anchor, Download } from 'lucide-react';
import { FLOWTASK_POLICIES, POLICY_UPDATED_AT } from '../content/flowtaskPolicies';
import {SystemUpdatesView} from './SystemUpdatesView';
import {GitHistoryView} from './GitHistoryView';
import {AUTHORSHIP_DOCUMENTS,INPI_REGISTRATION_URL,SOFTWARE_LAW_URL,downloadAuthorshipDocument,type AuthorshipDocumentId} from '../utils/authorshipDocuments';

/**
 * Tela institucional: política integral por seções expansíveis.
 * A apresentação do termo NÃO equivale a registro de aceite.
 */
export const AboutAppView: React.FC<{onDecline:()=>Promise<void>;confirmed:boolean;onConfirm:()=>void}> = ({onDecline,confirmed,onConfirm}) => {
  // Close immediately on acceptance, even if the parent is refreshed by auth data.
  const [acceptedHere,setAcceptedHere]=useState(false);
  const [activeTab,setActiveTab]=useState<'info'|'history'|'updates'>('info');
  const [busy,setBusy]=useState(false);
  const accept=()=>{
    if(busy)return;
    setAcceptedHere(true);
    onConfirm();
  };
  const [error,setError]=useState('');
  const [documentError,setDocumentError]=useState('');
  const downloadDocument=(id:AuthorshipDocumentId)=>{setDocumentError('');try{downloadAuthorshipDocument(id);}catch(e){setDocumentError(e instanceof Error?e.message:'Não foi possível gerar o documento.');}};
  const decline=async()=>{
    if(busy)return;
    setBusy(true);setError('');
    try{await onDecline();}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível encerrar a sessão.');setBusy(false);}
  };
  return (
  <main className="mx-auto w-full max-w-5xl pb-8">
    {!confirmed && !acceptedHere && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 px-4" role="dialog" aria-modal="true" aria-labelledby="policy-reconfirm-title">
      <section className="w-full max-w-lg rounded-2xl border border-indigo-400/40 bg-[#102747] p-6 text-white shadow-2xl">
        <h2 id="policy-reconfirm-title" className="text-lg font-bold">Confirmação dos termos de uso e privacidade</h2>
        <p className="mt-3 text-sm leading-6 text-slate-200">Para continuar no FLOWTASK, confirme novamente que leu e concorda com as Políticas de Privacidade, Segurança e os Termos de Uso. Se não concordar, sua sessão será encerrada.</p>
        {error && <p role="alert" className="mt-3 text-sm text-red-200">{error}</p>}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={accept} disabled={busy} className="flex-1 rounded-lg bg-indigo-500 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-400 disabled:opacity-50">Aceito os termos</button>
          <button type="button" onClick={()=>void decline()} disabled={busy} className="flex-1 rounded-lg border border-white/30 px-4 py-3 text-sm font-bold text-white hover:bg-white/10 disabled:opacity-50">{busy?'Encerrando sessão...':'Não aceito / sair'}</button>
        </div>
      </section>
    </div>}
    <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-4 text-neutral-100 shadow-lg sm:p-7">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Sobre o FLOWTASK</h1>
          <p className="mt-1 text-sm text-neutral-400">Informações institucionais e políticas do sistema</p>
        </div>
        <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-indigo-300" aria-hidden="true" />
      </header>

      <nav role="tablist" aria-label="Guias da página Sobre o FLOWTASK" className="mt-6 flex flex-wrap gap-2 border-b border-neutral-700 pb-3">
        <button type="button" role="tab" id="about-tab-info" aria-controls="about-panel-info" aria-selected={activeTab==='info'} onClick={()=>setActiveTab('info')}
          className={'rounded-lg px-4 py-2 text-sm font-semibold transition '+(activeTab==='info'?'bg-indigo-600 text-white':'border border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800')}>
          Informações e políticas
        </button>
        <button type="button" role="tab" id="about-tab-history" aria-controls="about-panel-history" aria-selected={activeTab==='history'} onClick={()=>setActiveTab('history')}
          className={'rounded-lg px-4 py-2 text-sm font-semibold transition '+(activeTab==='history'?'bg-indigo-600 text-white':'border border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800')}>
          Histórico de alterações
        </button>
        <button type="button" role="tab" id="about-tab-updates" aria-controls="about-panel-updates" aria-selected={activeTab==='updates'} onClick={()=>setActiveTab('updates')} className={'rounded-lg px-4 py-2 text-sm font-semibold '+(activeTab==='updates'?'bg-indigo-600 text-white':'border border-neutral-700 bg-neutral-900 text-neutral-200')}>Atualizações do sistema</button>
      </nav>
      {activeTab==='updates'? <div role="tabpanel" id="about-panel-updates" aria-labelledby="about-tab-updates" className="mt-6"><SystemUpdatesView/></div>:activeTab==='history'
        ? <div role="tabpanel" id="about-panel-history" aria-labelledby="about-tab-history" className="mt-6"><GitHistoryView/></div>
        : <div role="tabpanel" id="about-panel-info" aria-labelledby="about-tab-info">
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

      <InstallFlowtask/>
      <section aria-labelledby="institutional-documents-heading" className="mt-5 rounded-xl border border-neutral-700 bg-neutral-900/50 p-4 sm:p-5">
        <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-indigo-300" aria-hidden="true"/><h2 id="institutional-documents-heading" className="text-base font-semibold text-white">Documentação de autoria e desenvolvimento</h2></div>
        <p className="mt-2 text-sm leading-6 text-neutral-300">Documentos institucionais do FLOWTASK, com identificação de Yhan Lopes como idealizador e responsável pela concepção funcional.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {AUTHORSHIP_DOCUMENTS.map(item=><article key={item.id} className="flex min-w-0 flex-col gap-2 rounded-lg border border-neutral-700 bg-neutral-950 p-4">
            <h3 className="text-sm font-bold text-white">{item.title}</h3>
            <p className="flex-1 text-xs leading-5 text-neutral-300">{item.description}</p>
            <span className="text-xs text-neutral-400">PDF · {item.id==='authorship'?'Minuta para assinatura':'Memorial institucional'}</span>
            <button type="button" onClick={()=>downloadDocument(item.id)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-indigo-400/60 bg-indigo-700 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-600"><Download size={15} aria-hidden="true"/> Baixar PDF</button>
          </article>)}
        </div>
        {documentError&&<p role="alert" className="mt-3 text-sm text-red-300">{documentError}</p>}
        <div className="mt-4 rounded-lg border border-neutral-700 p-3">
          <h3 className="text-sm font-semibold text-white">Registro oficial de programa de computador — INPI</h3>
          <p className="mt-2 text-xs leading-5 text-neutral-300">Nenhum certificado oficial foi disponibilizado nesta seção. Os PDFs acima são documentos particulares, não assinados digitalmente, e não substituem o registro do INPI nem sua Declaração de Veracidade. Autoria e titularidade patrimonial são distintas; contratos, vínculos profissionais e licenças devem ser observados.</p>
          <div className="mt-3 flex flex-wrap gap-3 text-xs"><a href={INPI_REGISTRATION_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-indigo-200 underline">Solicitar registro no INPI <ExternalLink size={12}/></a><a href={SOFTWARE_LAW_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-indigo-200 underline">Lei nº 9.609/1998 <ExternalLink size={12}/></a></div>
        </div>
      </section>

      <section aria-labelledby="maintenance-modes-heading" className="mt-6 space-y-4">
        <div className="space-y-1">
          <h2 id="maintenance-modes-heading" className="text-base font-semibold text-white">Métodos de manutenção segura do FLOWTASK</h2>
          <p className="text-sm leading-6 text-neutral-400">
            Diretrizes de revisão do código, destinadas a preservar funcionalidades, correções anteriores e a estabilidade do sistema.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <article className="rounded-xl border border-indigo-400/40 bg-[#17243a] p-4 text-slate-100">
            <div className="flex items-center gap-2">
              <Layers3 className="h-5 w-5 text-indigo-300" aria-hidden="true"/>
              <h3 className="text-sm font-bold text-white">Sistema Castelo de Cartas</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-200">
              Antes de modificar uma funcionalidade, analisar como ela se conecta às demais para evitar efeitos em cascata.
            </p>
            <p className="mt-3 text-xs font-semibold text-indigo-200">Ciclo C-A-S-T-E-L-O</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-200">
              <li>Contextualizar a solicitação e analisar dependências.</li>
              <li>Separar riscos e testar a causa da falha.</li>
              <li>Editar o mínimo necessário, localizar regressões e oferecer rastreabilidade.</li>
            </ul>
          </article>
          <article className="rounded-xl border border-cyan-400/40 bg-[#142d38] p-4 text-slate-100">
            <div className="flex items-center gap-2">
              <Anchor className="h-5 w-5 text-cyan-200" aria-hidden="true"/>
              <h3 className="text-sm font-bold text-white">Sistema Âncora</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-200">
              Antes de alterar uma área que já recebeu correção, confirmar o comportamento protegido no código atual e nos testes.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-200">
              <li>Consultar o registro das correções anteriores e seus testes.</li>
              <li>Preservar comportamentos existentes durante novas melhorias.</li>
              <li>Se uma mudança alterar uma regra protegida, solicitar confirmação explícita do responsável antes de executá-la.</li>
              <li>Registrar a decisão, executar testes e documentar o resultado.</li>
            </ul>
          </article>
          <article className="rounded-xl border border-emerald-400/40 bg-[#15372f] p-4 text-slate-100">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-200" aria-hidden="true"/>
              <h3 className="text-sm font-bold text-white">Sistema Corrente</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-200">
              Trabalhar com uma única fonte de informação e conferir efeitos em todas as abas e serviços relacionados.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-200">
              <li>Procurar falhas semelhantes em outros campos e telas.</li>
              <li>Manter consistentes processos, comentários, relatórios e integrações pertinentes.</li>
              <li>Corrigir com segurança o contraste de campos visíveis e preservar dados e permissões.</li>
              <li>Executar verificações de consistência e testes de regressão.</li>
            </ul>
            <a href="https://github.com/yhanlopes23-arch/FLOWTASK/blob/main/docs/MODO_CORRENTE.md" target="_blank" rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs text-emerald-200 underline underline-offset-2 hover:text-white">
              Consultar o Sistema Corrente <ExternalLink className="h-3 w-3" aria-hidden="true"/>
            </a>
          </article>
        </div>
        <div role="note" className="rounded-xl border border-slate-600 bg-slate-900/80 px-4 py-3 text-xs leading-6 text-slate-300">
          <strong className="text-white">Alcance dos modos:</strong> são orientações de manutenção e revisão aplicáveis a mudanças no código.
          Não constituem bloqueio automático de alterações, garantia de ausência de falhas nem substituem testes,
          revisão humana, permissões do GitHub ou controles de segurança. A verificação automatizada protege apenas os contratos cobertos por testes.
          <a href="https://github.com/yhanlopes23-arch/FLOWTASK/blob/main/docs/MODO_ANCORA.md" target="_blank" rel="noopener noreferrer"
            className="ml-1 inline-flex items-center gap-1 text-cyan-200 underline underline-offset-2 hover:text-white">
            Consultar registro de âncoras <ExternalLink className="h-3 w-3" aria-hidden="true"/>
          </a>
        </div>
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

      <footer className="mt-5 space-y-2 border-t border-neutral-800 pt-4 text-xs leading-5 text-neutral-400">
        <p>Documento atualizado em {POLICY_UPDATED_AT}. Para entrar no FLOWTASK, o usuário deve ter confirmado, na etapa obrigatória de acesso, sua ciência e concordância com as Políticas de Privacidade, Segurança e os Termos de Uso. Esse aceite não substitui as bases legais exigidas pela LGPD para o tratamento de dados.</p>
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
      </div>}
    </div>
  </main>
  );
};

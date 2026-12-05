import React, {useState} from 'react';
import {FLOWTASK_POLICIES, POLICY_ACCEPTANCE_VERSION, POLICY_UPDATED_AT} from '../content/flowtaskPolicies';

export function PolicyDocumentReader({idPrefix}:{idPrefix:string}){
 const [active,setActive]=useState(FLOWTASK_POLICIES[0].id);
 const section=FLOWTASK_POLICIES.find(item=>item.id===active)||FLOWTASK_POLICIES[0];
 const sectionIndex=FLOWTASK_POLICIES.indexOf(section);
 return <div className="rounded-xl border border-slate-500/50 bg-[#101c2d] text-slate-100">
  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-500/40 px-4 py-3 text-xs">
   <strong className="text-white">DOCUMENTOS NORMATIVOS · FLOWTASK</strong>
   <span>Revisão {POLICY_ACCEPTANCE_VERSION} · {POLICY_UPDATED_AT}</span>
  </div>
  <div className="grid min-w-0 gap-0 md:grid-cols-[200px_minmax(0,1fr)]">
   <nav aria-label="Índice de documentos" className="flex min-w-0 flex-col gap-1 border-b border-slate-500/40 p-3 md:border-b-0 md:border-r">
    {FLOWTASK_POLICIES.map((item,index)=><button key={item.id} type="button" aria-current={active===item.id?'true':undefined} aria-controls={idPrefix+'-document'} onClick={()=>setActive(item.id)} className={'rounded-md px-3 py-2 text-left text-xs leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300 '+(active===item.id?'bg-emerald-900 text-white font-bold':'text-slate-200 hover:bg-slate-700')}>
      {String(index+1).padStart(2,'0')} · {item.shortTitle||item.title}
    </button>)}
   </nav>
   <section key={section.id} id={idPrefix+'-document'} aria-labelledby={idPrefix+'-title'} className="min-w-0 space-y-5 p-4 sm:p-6">
    <header className="border-b border-slate-500/40 pb-3">
     <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Documento {String(sectionIndex+1).padStart(2,'0')}</p>
     <h2 id={idPrefix+'-title'} className="mt-1 text-lg font-bold text-white">{section.title}</h2>
     <p className="mt-1 text-sm text-slate-300">{section.description}</p>
    </header>
    {section.preamble&&<article className="space-y-2 border-b border-slate-500/40 pb-4"><h3 className="text-sm font-bold text-emerald-200">Preâmbulo</h3>{section.preamble.map((paragraph,i)=><p key={i} className="text-sm leading-7 text-slate-100">{paragraph}</p>)}</article>}
    <div className="space-y-5">
     {section.topics.map((topic,index)=><article key={topic.heading} className="space-y-2 border-b border-slate-500/25 pb-4">
      <h3 className="text-sm font-bold leading-6 text-emerald-200">{topic.clauseNumber ? topic.heading : `${sectionIndex+1}.${index+1} · ${topic.heading.replace(/^\d+\.\s*/,'')}`}</h3>
      {topic.paragraphs.map((paragraph,i)=><p key={i} className="break-words text-sm leading-7 text-slate-100">{paragraph}</p>)}
      {topic.bullets&&<ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-slate-100">{topic.bullets.map(bullet=><li key={bullet}>{bullet}</li>)}</ul>}
     </article>)}
    </div>
    {section.declarations&&<article className="space-y-3 border border-slate-500/50 rounded-lg p-4"><h3 className="text-sm font-bold text-emerald-200">Declaração individual de adesão e responsabilidade</h3><p className="text-sm leading-6">Ao confirmar eletronicamente este instrumento, declaro expressamente que:</p>{section.declarations.map((declaration,i)=><p key={i} className="text-sm leading-6 text-slate-100">{declaration}</p>)}</article>}
    <div className="flex flex-wrap justify-between gap-2 text-xs">
     <button type="button" disabled={sectionIndex===0} onClick={()=>setActive(FLOWTASK_POLICIES[sectionIndex-1].id)} className="rounded-md border border-slate-500 px-3 py-2 disabled:opacity-40">Anterior</button>
     <button type="button" disabled={sectionIndex===FLOWTASK_POLICIES.length-1} onClick={()=>setActive(FLOWTASK_POLICIES[sectionIndex+1].id)} className="rounded-md border border-slate-500 px-3 py-2 disabled:opacity-40">Próximo documento</button>
    </div>
   </section>
  </div>
 </div>;
}

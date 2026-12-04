import {SearchableSelect} from './SearchableSelect';
import {recordTechnicalFailure} from '../utils/technicalLogs';
import {ProcessAssigneeSettings} from './ProcessAssigneeSettings';
import type {AccountProfile} from '../services/accessPolicy';
import React, {useEffect,useState} from 'react';
import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from '../services/accountAccess';

type Options = {
  theme:'light'|'dark'; notifications:boolean; slaHours:number;
  defaultDivisor:360|365; defaultRetention:number; administrativeRate:number;
  requireChecklist:boolean; requireApproval:boolean; allowCustomRevenues:boolean;
  notifyOverdue:boolean; auditReviewDays:number; auditExportEnabled:boolean;
  reportsIncludeSubtotals:boolean; reportsIncludeProvisioned:boolean;
  sheetsConflictPolicy:'manual'|'firestore'; backupReminderDays:number;
};
const defaults:Options={
  theme:'light',notifications:true,slaHours:48,defaultDivisor:360,defaultRetention:0,administrativeRate:0,
  requireChecklist:true,requireApproval:true,allowCustomRevenues:true,notifyOverdue:true,
  auditReviewDays:30,auditExportEnabled:false,reportsIncludeSubtotals:true,
  reportsIncludeProvisioned:true,sheetsConflictPolicy:'manual',backupReminderDays:7
};
const groups=[
  {name:'Geral',description:'Preferências visuais e notificações',fields:['theme','notifications']},
  {name:'Processos',description:'Prazos, validações e responsáveis por função definidos por categoria de distrato',fields:['slaHours','requireApproval']},
  {name:'Financeiro',description:'Parâmetros padrão para novos cálculos',fields:['defaultDivisor','defaultRetention','administrativeRate']},
  {name:'Receitas e custas',description:'Catálogo de receitas',fields:['allowCustomRevenues']},
  {name:'Checklists',description:'Conferência documental',fields:['requireChecklist']},
  {name:'Notificações',description:'Alertas de prazo',fields:['notifyOverdue']},
  {name:'Auditoria',description:'Revisão e exportação dos registros',fields:['auditReviewDays','auditExportEnabled']},
  {name:'Relatórios',description:'Estrutura dos demonstrativos',fields:['reportsIncludeSubtotals','reportsIncludeProvisioned']},
  {name:'Google Sheets',description:'Tratamento de divergências de sincronização',fields:['sheetsConflictPolicy']},
  {name:'Segurança e backup',description:'Periodicidade de revisão de cópias de segurança',fields:['backupReminderDays']}
] as const;
const labels:Record<keyof Options,string>={
 theme:'Tema preferencial',notifications:'Habilitar notificações',slaHours:'Prazo padrão por etapa (horas)',
 defaultDivisor:'Divisor de ano',defaultRetention:'Retenção padrão (%)',administrativeRate:'Taxa administrativa padrão (%)',
 requireChecklist:'Exigir checklist na conferência',requireApproval:'Exigir aprovação',allowCustomRevenues:'Permitir receitas adicionais',
 notifyOverdue:'Alertar sobre vencimentos',auditReviewDays:'Revisar auditoria a cada (dias)',auditExportEnabled:'Permitir exportação de auditoria',
 reportsIncludeSubtotals:'Mostrar subtotais por receita',reportsIncludeProvisioned:'Mostrar valor provisionado',
 sheetsConflictPolicy:'Resolução de conflito',backupReminderDays:'Lembrar revisão do backup a cada (dias)'
};
const numeric:Partial<Record<keyof Options,[number,number]>>={
 slaHours:[1,720],defaultRetention:[0,100],administrativeRate:[0,100],
 auditReviewDays:[1,365],backupReminderDays:[1,365]
};
const ref=doc(accessDb,'flowtaskSettings','preferences');
export const SystemPreferencesView:React.FC<{isAdmin:boolean;actor:AccountProfile;users:AccountProfile[]}>=({isAdmin,actor,users})=>{
 const [value,setValue]=useState<Options>(defaults);
 const [ready,setReady]=useState(false);
 const [saving,setSaving]=useState(false);
 const [notice,setNotice]=useState('');
 const [selected,setSelected]=useState('Geral');
 useEffect(()=>onSnapshot(ref,s=>{
  const data=s.data()?.options as Partial<Options>|undefined;
  setValue({...defaults,...(data||{})});setReady(true);
 },e=>{setNotice('Falha ao consultar Firestore: '+e.message);setReady(false);}),[]);
 const save=async()=>{
  if(!isAdmin||!ready)return;
  setSaving(true);setNotice('');
  try{
   await setDoc(ref,{options:value,updatedAt:new Date().toISOString()});
   setNotice('Preferências salvas no Firestore. Algumas opções dependem de integração com os módulos operacionais.');
  }catch(e){recordTechnicalFailure(actor.id,'settings/preferences','preferences-save',e);setNotice('Falha ao salvar: '+String(e));}
  finally{setSaving(false);}
 };
 const group=groups.find(g=>g.name===selected)||groups[0];
 const change=(key:keyof Options,next:Options[keyof Options])=>setValue(p=>({...p,[key]:next}));
 return <section className="ft-system-preferences space-y-4 rounded-xl border bg-white p-5">
  <h2 className="text-lg font-bold text-slate-900">Preferências administrativas compartilhadas</h2>
  <p className="text-sm text-slate-600">Configurações centralizadas no Firestore. Os módulos já existentes continuam com suas regras próprias até que cada preferência seja integrada. Não substitui regras de segurança, backups ou a configuração de Google Sheets.</p>
  <div className="ft-preference-tabs flex flex-wrap gap-2" role="tablist" aria-label="Categorias de preferências administrativas">{groups.map(g=><button type="button" key={g.name} onClick={()=>setSelected(g.name)} role="tab" aria-selected={selected===g.name} className={`ft-preference-tab ft-navigation-tab rounded-lg border px-3 py-2 text-xs font-semibold ${selected===g.name?'bg-indigo-700 text-white':'bg-slate-50 text-slate-700'}`}>{g.name}</button>)}</div>
  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-4">
   <div><h3 className="font-semibold">{group.name}</h3><p className="text-xs text-slate-500">{group.description}</p></div>
   {group.fields.map(key=>{
    const current=value[key];
    const options=key==='theme'?[['light','Claro'],['dark','Escuro']]:key==='defaultDivisor'?[[360,'360 dias'],[365,'365 dias']]:key==='sheetsConflictPolicy'?[['manual','Revisão manual'],['firestore','Priorizar Firestore']]:null;
    return <label key={key} className="block text-sm font-medium text-slate-700">{labels[key]}
     {typeof current==='boolean'?<input className="ml-3 h-4 w-4 align-middle" type="checkbox" checked={current} disabled={!isAdmin||!ready} onChange={e=>change(key,e.target.checked)}/>:
      options?<SearchableSelect className="mt-1 block w-full rounded border bg-white p-2" value={String(current)} disabled={!isAdmin||!ready} onChange={e=>change(key,key==='defaultDivisor'?Number(e.target.value) as 360|365:e.target.value as Options[keyof Options])}>{options.map(([v,label])=><option key={v} value={v}>{label}</option>)}</SearchableSelect>:
      <input className="mt-1 block w-full rounded border bg-white p-2" type="number" min={numeric[key]?.[0]} max={numeric[key]?.[1]} value={Number(current)} disabled={!isAdmin||!ready} onChange={e=>{const range=numeric[key];const n=Number(e.target.value);if(range&&Number.isFinite(n))change(key,Math.min(range[1],Math.max(range[0],n)));}}/>}
    </label>;
   })}
   {group.name==='Processos'&&<ProcessAssigneeSettings actor={actor} users={users}/>}
  </div>
  <button type="button" disabled={!isAdmin||!ready||saving} onClick={save} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving?'Salvando...':'Salvar preferências no Firestore'}</button>
  {!isAdmin&&<p className="text-xs text-amber-700">Somente administradores podem editar.</p>}
  {notice&&<p role="status" className="text-sm text-slate-700">{notice}</p>}
 </section>;
};

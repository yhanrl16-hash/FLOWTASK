import React,{useEffect,useState} from 'react';
import {Wallet,Search,Save,RefreshCw} from 'lucide-react';
import {usePersonDirectory} from './PersonDirectoryContext';
import {directoryPersonLabel} from '../utils/processAssigneeRouting';
import {PAYMENT_RESPONSIBILITY_COMPANIES,PAYMENT_COORDINATOR,normalizeFinanceSearch,type PaymentResponsibilityRow,type PaymentResponsibility} from '../content/paymentResponsibilities';
import {watchPaymentResponsibilities,savePaymentResponsibility} from '../services/paymentResponsibilities';
import {recordTechnicalFailure} from '../utils/technicalLogs';

export function PaymentResponsibilitiesView({uid,isAdmin}:{uid:string;isAdmin:boolean}){
 const people=usePersonDirectory();
 const [records,setRecords]=useState<Record<string,PaymentResponsibility>>({});
 const [ready,setReady]=useState(false),[error,setError]=useState('');
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 const [drafts,setDrafts]=useState<Record<string,string>>({}),[saving,setSaving]=useState<string|null>(null),[feedback,setFeedback]=useState('');
 useEffect(()=>{setReady(false);setRecords({});setDrafts({});return watchPaymentResponsibilities(rows=>{setRecords(rows);setReady(true);setError('');},err=>{setReady(false);setError('Não foi possível carregar os vínculos compartilhados.');recordTechnicalFailure(uid,'calendar/finance','responsibility-load',err);});},[uid]);
 const directory=people?.directory||[];
 const active=directory.filter(person=>person.active===true).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 const canEdit=isAdmin&&ready&&Boolean(people?.ready)&&!people?.error;
 const confirmed=(row:PaymentResponsibilityRow)=>Boolean(ready&&people?.ready&&records[row.id]?.responsibleId&&active.some(p=>p.id===records[row.id].responsibleId));
 const candidate=(row:PaymentResponsibilityRow)=>{
  const name=normalizeFinanceSearch(row.referenceName);
  const matches=active.filter(p=>normalizeFinanceSearch(p.name)===name||normalizeFinanceSearch(p.name).startsWith(name+' '));
  return matches.length===1?matches[0]:undefined;
 };
 const save=async(row:PaymentResponsibilityRow)=>{
  const id=drafts[row.id]??records[row.id]?.responsibleId??candidate(row)?.id??'';
  if(!canEdit||saving||id&&!active.some(p=>p.id===id))return;
  setSaving(row.id);setFeedback('');
  try{await savePaymentResponsibility(row.id,id,uid);setDrafts(prev=>{const next={...prev};delete next[row.id];return next;});setFeedback('Vínculo salvo: '+row.name+'.');}
  catch(err){recordTechnicalFailure(uid,'calendar/finance','responsibility-save',err);setFeedback('Não foi possível salvar o vínculo. Confira as permissões e a conexão.');}
  finally{setSaving(null);}
 };
 const visible=PAYMENT_RESPONSIBILITY_COMPANIES.filter(row=>{
  const person=directory.find(p=>p.id===records[row.id]?.responsibleId);
  const text=normalizeFinanceSearch([row.name,row.referenceName,person?.name||''].join(' '));
  return text.includes(normalizeFinanceSearch(query))&&(filter==='all'||(filter==='confirmed'?confirmed(row):!confirmed(row)));
 });
 const renderRow=(row:PaymentResponsibilityRow)=>{
  const record=records[row.id],person=active.find(p=>p.id===record?.responsibleId);
  const suggested=!record?candidate(row):undefined;
  const value=drafts[row.id]??record?.responsibleId??suggested?.id??'';
  const unknown=Boolean(value&&!active.some(p=>p.id===value));
  return <tr key={row.id} className="border-t border-slate-500/40">
   <td className="p-3 font-semibold">{row.name}</td>
   <td className="p-3"><strong>{row.referenceName}</strong><br/><a className="break-all underline text-xs" href={'mailto:'+row.referenceEmail}>{row.referenceEmail}</a><p className="text-xs">Referência de 20/02/2026</p></td>
   <td className="p-3 min-w-[230px]">
    {isAdmin?<select aria-label={'Responsável de '+row.name} className="w-full rounded border border-slate-400 bg-slate-900 p-2 text-white text-xs" value={value} disabled={!canEdit||saving!==null} onChange={e=>setDrafts(prev=>({...prev,[row.id]:e.target.value}))}>
     <option value="">Sem responsável vinculado</option>{unknown&&<option value={value}>Cadastro indisponível ou inativo</option>}
     {active.map(p=><option key={p.id} value={p.id}>{directoryPersonLabel(p)}</option>)}
    </select>:<span>{person?directoryPersonLabel(person):'Não confirmado'}</span>}
    {suggested&&!record&&isAdmin&&<p className="text-xs mt-1">Sugestão por nome; confirme antes de salvar.</p>}
    {record?.updatedAt&&<p className="text-xs mt-1">Atualizado: {new Date(record.updatedAt).toLocaleString('pt-BR')}</p>}
   </td>
   <td className="p-3"><span className={confirmed(row)?'text-emerald-400 font-semibold':'text-amber-400 font-semibold'}>{confirmed(row)?'Vinculado':record?.responsibleId?'Conferir cadastro':'Pendente'}</span>{isAdmin&&<button type="button" className="mt-2 flex items-center gap-1 rounded border px-3 py-1.5 text-xs font-semibold disabled:opacity-40" disabled={!canEdit||saving!==null||unknown} onClick={()=>void save(row)}><Save size={14}/>{saving===row.id?'Salvando...':'Salvar vínculo'}</button>}</td>
  </tr>;
 };
 return <section aria-label="Responsabilidade financeira" className="ft-theme-panel rounded-xl border p-4 space-y-4">
  <header className="flex items-center gap-3"><Wallet size={26}/><div><h1 className="text-xl font-bold">Responsabilidade financeira por empresa</h1><p className="text-xs">Contas a Pagar · diretório de empresas e responsáveis</p></div></header>
  <p className="text-sm">Relação inicial extraída do comunicado Solicitação de Verbas de 20/02/2026, página 2. A atribuição atual só é considerada confirmada após vínculo salvo com uma pessoa ativa cadastrada no sistema.</p>
  <div className="grid gap-2 sm:grid-cols-3">{[['Empresas',PAYMENT_RESPONSIBILITY_COMPANIES.length],['Vínculos confirmados',ready&&people?.ready?PAYMENT_RESPONSIBILITY_COMPANIES.filter(confirmed).length:'—'],['Pendentes de vínculo',ready&&people?.ready?PAYMENT_RESPONSIBILITY_COMPANIES.filter(r=>!confirmed(r)).length:'—']].map(([label,n])=><div key={label} className="rounded-lg border border-slate-500/40 p-3"><p className="text-xs">{label}</p><strong className="text-2xl">{n}</strong></div>)}</div>
  {(!ready||!people?.ready||people.error)&&<p role="status" className="text-sm text-amber-400">{error||people?.error||'Aguardando confirmação da base de vínculos e do diretório de pessoas.'} {people&&<button type="button" className="inline-flex items-center gap-1 underline" onClick={()=>void people.refresh()}><RefreshCw size={13}/> Atualizar diretório</button>}</p>}
  {feedback&&<p role="status" className="text-sm">{feedback}</p>}
  <div className="flex flex-wrap gap-2 items-center"><Search size={16}/><input className="min-w-0 flex-1 rounded border border-slate-400 bg-slate-900 p-2 text-white" aria-label="Pesquisar empresa ou responsável" placeholder="Pesquisar empresa ou responsável" value={query} onChange={e=>setQuery(e.target.value)}/><select className="rounded border border-slate-400 bg-slate-900 p-2 text-white" aria-label="Filtrar situação" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas</option><option value="confirmed">Vinculadas</option><option value="pending">Pendentes</option></select></div>
  <div className="overflow-auto max-h-[65vh] rounded-lg border border-slate-500/40"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-slate-900 text-white"><tr><th className="p-3">Empresa</th><th className="p-3">Referência documental</th><th className="p-3">Responsável cadastrado</th><th className="p-3">Situação</th></tr></thead><tbody>{visible.map(renderRow)}{!visible.length&&<tr><td colSpan={4} className="p-3">Nenhuma empresa encontrada.</td></tr>}</tbody></table></div>
  <h2 className="font-bold">Coordenação de Contas a Pagar</h2><p className="text-xs">O comunicado orienta enviar e-mails com cópia à coordenação. O endereço original é apenas referência documental, não é atualizado automaticamente ao alterar o vínculo.</p>
  <div className="overflow-auto"><table className="w-full text-left text-sm"><tbody>{renderRow(PAYMENT_COORDINATOR)}</tbody></table></div>
  <p className="text-xs">Consulta compartilhada entre usuários autorizados; somente administradores editam. Alterações não concedem permissões nem transferem processos ou executam pagamentos.</p>
 </section>;
}

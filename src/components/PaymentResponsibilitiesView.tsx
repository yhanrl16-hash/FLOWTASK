import React,{useEffect,useState} from 'react';
import {Wallet,Search,Save,RefreshCw,Pencil} from 'lucide-react';
import {directoryPersonLabel} from '../utils/processAssigneeRouting';
import {PAYMENT_RESPONSIBILITY_COMPANIES,PAYMENT_COORDINATOR,matchesFinanceSearch,groupPaymentResponsibilities,resolvePaymentResponsibilityPerson,type PaymentResponsibilityRow,type PaymentResponsibility,type ResponsibilityGroup} from '../content/paymentResponsibilities';
import {watchPaymentResponsibilities,watchPaymentResponsibilityDirectory,savePaymentResponsibilityGroup,type PaymentResponsibilityPerson} from '../services/paymentResponsibilities';
import {recordTechnicalFailure} from '../utils/technicalLogs';

export function PaymentResponsibilitiesView({uid,isAdmin}:{uid:string;isAdmin:boolean}){
 const [directory,setDirectory]=useState<PaymentResponsibilityPerson[]>([]);
 const [directoryReady,setDirectoryReady]=useState(false),[directoryError,setDirectoryError]=useState('');
 const [records,setRecords]=useState<Record<string,PaymentResponsibility>>({});
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('all');
 const [editing,setEditing]=useState<string|null>(null),[selected,setSelected]=useState<string[]>([]),[target,setTarget]=useState('');
 const [saving,setSaving]=useState(false),[feedback,setFeedback]=useState('');
 useEffect(()=>{setReady(false);setRecords({});setEditing(null);setSelected([]);return watchPaymentResponsibilities(rows=>{setRecords(rows);setReady(true);setError('');},err=>{setReady(false);setError('Não foi possível carregar os vínculos compartilhados.'+((err as Error&{code?:string}).code==='permission-denied'?' Confira a publicação das regras do Firestore.':''));recordTechnicalFailure(uid,'calendar/finance','responsibility-load',err);});},[uid,retry]);
 useEffect(()=>{setDirectory([]);setDirectoryReady(false);setDirectoryError('');return watchPaymentResponsibilityDirectory(users=>{setDirectory(users);setDirectoryReady(true);setDirectoryError('');},err=>{setDirectoryReady(false);setDirectoryError('Não foi possível carregar os usuários e participantes cadastrados. '+err.message);recordTechnicalFailure(uid,'calendar/finance','responsibility-accounts',err);});},[uid,retry]);
 const active=directory.filter(person=>person.active===true).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
 const canEdit=isAdmin&&ready&&directoryReady;
 const resolvePerson=(row:PaymentResponsibilityRow)=>resolvePaymentResponsibilityPerson(row,records[row.id],directory,ready,directoryReady);
 const confirmed=(row:PaymentResponsibilityRow)=>Boolean(resolvePerson(row));
 const visible=PAYMENT_RESPONSIBILITY_COMPANIES.filter(row=>{
  const person=resolvePerson(row);
  const searchable=[row.name,row.referenceName,person?.name||'',row.referenceEmail,person?.email||'',row.id];
  return searchable.some(value=>matchesFinanceSearch(value,query))&&(filter==='all'||(filter==='confirmed'?confirmed(row):!confirmed(row)));
 });
 const grouped=groupPaymentResponsibilities(visible,records,directory,ready,directoryReady);
 const coordinator=groupPaymentResponsibilities([PAYMENT_COORDINATOR],records,directory,ready,directoryReady)[0];
 const cancel=()=>{setEditing(null);setSelected([]);setTarget('');};
 const begin=(group:ResponsibilityGroup,key:string)=>{
  if(!canEdit||saving)return;
  setEditing(key);setSelected(group.rows.map(r=>r.id));
  const current=group.id.startsWith('person:')?group.id.slice(7):group.suggestedId||'';
  setTarget(active.some(p=>p.id===current)?current:'');
  setFeedback('');
 };
 const save=async(group:ResponsibilityGroup,key:string)=>{
  const ids=group.rows.filter(r=>selected.includes(r.id)).map(r=>r.id);
  if(!canEdit||saving||editing!==key||!ids.length||target&&!active.some(p=>p.id===target))return;
  const name=active.find(p=>p.id===target)?.name||'Sem responsável';
  if(!window.confirm('Alterar '+ids.length+' vínculo(s) para '+name+'?'))return;
  setSaving(true);setFeedback('');
  try{await savePaymentResponsibilityGroup(ids,target,uid,records);cancel();setFeedback(ids.length+' vínculo(s) salvo(s).');}
  catch(err){recordTechnicalFailure(uid,'calendar/finance','responsibility-save',err);setFeedback('Não foi possível salvar os vínculos. '+(err instanceof Error?err.message:'Confira a conexão e as permissões.'));}
  finally{setSaving(false);}
 };
 const renderGroup=(group:ResponsibilityGroup,isCoordinator=false)=>{
  const key=isCoordinator?'coordinator':group.id;
  const open=editing===key,selectedCount=group.rows.filter(r=>selected.includes(r.id)).length;
  return <section key={key} className="min-w-0 rounded-lg border border-slate-500/40 overflow-hidden" data-payment-responsible-group={group.id}>
   <header className="space-y-2 border-b border-slate-500/40 px-3 py-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
     <div><h2 className="font-bold text-base" title={group.fullName}>{group.name}</h2>{isCoordinator&&<p className="text-xs">Coordenação de Contas a Pagar</p>}{group.id.startsWith('person:participant:')&&<p className="text-xs">Participante cadastrado sem login obrigatório</p>}{group.referenceEmail&&<a className="text-xs underline break-all" href={'mailto:'+group.referenceEmail} title="E-mail do usuário cadastrado">{group.referenceEmail}</a>}{group.referenceOnly&&<p className="text-xs text-amber-400">{group.suggestedId?'Pessoa cadastrada encontrada pelo nome · confirme em Editar responsável':'Selecione uma pessoa cadastrada'}</p>}</div>
     {!group.referenceOnly&&group.rows.some(row=>!records[row.id]&&confirmed(row))&&<p className="text-xs">Identificado pelo e-mail cadastrado · salve para fixar o vínculo.</p>}
     {isAdmin&&<button type="button" disabled={!canEdit||saving} className="inline-flex items-center gap-1 whitespace-nowrap rounded border px-2 py-1 text-xs disabled:opacity-40" onClick={()=>open?cancel():begin(group,key)}><Pencil size={13}/>{open?'Cancelar':'Editar responsável'}</button>}
    </div>
    {!isCoordinator&&<p className="text-xs">{group.rows.length} empresa(s) · {ready&&directoryReady?group.rows.filter(confirmed).length+' vinculada(s)':'Vínculos não confirmados'}</p>}
    {open&&<div className="space-y-2"><label className="block text-xs">Novo responsável<select aria-label={'Novo responsável de '+group.name} className="mt-1 w-full rounded border border-slate-400 bg-slate-900 p-2 text-white text-xs" disabled={!canEdit||saving} value={target} onChange={e=>setTarget(e.target.value)}><option value="">Sem responsável vinculado</option>{active.map(p=><option key={p.id} value={p.id}>{directoryPersonLabel(p)}{p.id.startsWith('participant:')?' — sem login obrigatório':' — conta de acesso'}</option>)}</select></label>
     <div className="flex flex-wrap items-center gap-2"><button type="button" className="text-xs underline" disabled={saving} onClick={()=>setSelected(group.rows.map(r=>r.id))}>Selecionar todos</button><button type="button" className="text-xs underline" disabled={saving} onClick={()=>setSelected([])}>Limpar seleção</button><button type="button" disabled={!canEdit||saving||!selectedCount} className="inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-semibold disabled:opacity-40" onClick={()=>void save(group,key)}><Save size={14}/>{saving?'Salvando…':'Salvar ('+selectedCount+')'}</button></div>
     <p className="text-xs">Selecione as empresas que deseja transferir. A alteração só será aplicada ao salvar.</p>
    </div>}
   </header>
   {!isCoordinator&&<div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{open&&<th scope="col" className="p-2 w-8"><span className="sr-only">Selecionar</span></th>}<th scope="col" className="px-3 py-2">Empresa</th></tr></thead><tbody>{group.rows.map(row=><tr key={row.id} className="border-t border-slate-500/40">{open&&<td className="p-2"><input type="checkbox" aria-label={'Selecionar '+row.name} checked={selected.includes(row.id)} disabled={saving} onChange={e=>setSelected(prev=>e.target.checked?[...prev,row.id]:prev.filter(id=>id!==row.id))}/></td>}<td className="px-3 py-2 break-words" title={records[row.id]?.updatedAt?'Atualizado: '+new Date(records[row.id].updatedAt).toLocaleString('pt-BR'):'Referência documental: '+row.referenceName}>{row.name}</td></tr>)}</tbody></table></div>}
  </section>;
 };
 return <section aria-label="Responsabilidade financeira" className="ft-theme-panel rounded-xl border p-4 space-y-4">
  <header className="flex items-center gap-3"><Wallet size={26}/><div><h1 className="text-xl font-bold">Responsabilidade financeira por empresa</h1><p className="text-xs">Contas a Pagar · empresas agrupadas por responsável</p></div></header>
  <div className="grid gap-2 sm:grid-cols-3">{[['Empresas',PAYMENT_RESPONSIBILITY_COMPANIES.length],['Empresas vinculadas',ready&&directoryReady?PAYMENT_RESPONSIBILITY_COMPANIES.filter(confirmed).length:'—'],['Pendentes de vínculo',ready&&directoryReady?PAYMENT_RESPONSIBILITY_COMPANIES.filter(r=>!confirmed(r)).length:'—']].map(([label,n])=><div key={label} className="rounded-lg border border-slate-500/40 p-3"><p className="text-xs">{label}</p><strong className="text-2xl">{n}</strong></div>)}</div>
  {(!ready||!directoryReady)&&<p role="status" className="text-sm text-amber-400">{error||directoryError||'Aguardando confirmação dos vínculos e dos usuários cadastrados.'} <button type="button" disabled={saving} className="inline-flex items-center gap-1 underline" onClick={()=>{setRetry(v=>v+1);}}><RefreshCw size={13}/> Atualizar vínculos e usuários</button></p>}
  {feedback&&<p role="status" className="text-sm">{feedback}</p>}
  <div className="flex flex-wrap gap-2 items-center"><Search size={16}/><input className="min-w-0 flex-1 rounded border border-slate-400 bg-slate-900 p-2 text-white" aria-label="Pesquisar empresa ou responsável" placeholder="Pesquisar empresa ou responsável (ex.: condo*araguaína)" maxLength={200} disabled={saving||editing!==null} value={query} onChange={e=>setQuery(e.target.value)}/><select className="rounded border border-slate-400 bg-slate-900 p-2 text-white" aria-label="Filtrar situação" disabled={saving||editing!==null} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas</option><option value="confirmed">Vinculadas</option><option value="pending">Pendentes</option></select></div>
  <p className="text-xs">Curingas: * ou % para qualquer quantidade de caracteres; ? ou _ para um caractere. A pesquisa ignora acentos e maiúsculas.</p>
  <div className="overflow-x-auto"><div className="ft-finance-responsibility-columns" aria-label="Empresas agrupadas por responsável">{grouped.map(group=>renderGroup(group))}{!grouped.length&&<p className="text-sm">Nenhuma empresa encontrada.</p>}</div></div>
  <section aria-label="Coordenação de Contas a Pagar">{renderGroup(coordinator,true)}</section>
  <p className="text-xs">Responsáveis provenientes das contas ativas e dos participantes operacionais ativos do Identity Manager, inclusive sem login. O comunicado de 20/02/2026 é usado apenas para localizar a atribuição inicial; vínculos salvos têm prioridade. Somente administradores editam vínculos; a atribuição não concede permissões nem executa pagamentos.</p>
 </section>;
}

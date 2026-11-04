import React,{useEffect,useState} from 'react';
import type {AccountProfile} from '../services/accessPolicy';
import {saveProcessAssigneeRules,watchProcessAssigneeRules} from '../services/processAssigneeSettings';
import {
 PROCESS_ASSIGNEE_CATEGORIES,validateProcessAssigneeRules,
 type ProcessAssigneeRules,
} from '../utils/processAssigneeRouting';

/** Configuração permanente por categoria, em vez de pedir novo responsável em cada etapa. */
export function ProcessAssigneeSettings({actor,users}:{
 actor:AccountProfile;
 users:AccountProfile[];
}){
 const [rules,setRules]=useState<ProcessAssigneeRules>({});
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const active=users.filter(user=>user.active===true);
 useEffect(()=>watchProcessAssigneeRules(next=>{
  setRules(next);setLoading(false);setError('');
 },problem=>{setError(problem.message);setLoading(false);}),[]);
 const save=async()=>{
  const validation=validateProcessAssigneeRules(rules,active);
  if(validation){setError(validation);return;}
  setSaving(true);setError('');setNotice('');
  try {
   await saveProcessAssigneeRules(rules,actor,users);
   setNotice('Responsáveis por tipo de processo atualizados para todos os usuários.');
  }catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível salvar.');}
  finally{setSaving(false);}
 };
 return <section className="space-y-3 rounded-xl border border-indigo-200 bg-white p-4" aria-label="Responsáveis por tipo de processo">
  <h4 className="text-sm font-bold text-indigo-950">Responsáveis por tipo de processo</h4>
  <p className="text-xs text-slate-600">Defina o responsável padrão para cada categoria. Na criação ou mudança de etapa, o FLOWTASK aplica o responsável configurado automaticamente. Processos antigos não são reatribuídos retroativamente. Sem configuração, mantém o responsável atual.</p>
  <div className="grid gap-3 md:grid-cols-3">
   {PROCESS_ASSIGNEE_CATEGORIES.map(category=><label key={category} className="block text-xs font-semibold text-slate-700">
    {category}
    <select aria-label={'Responsável por '+category}
      value={rules[category]||''}
      disabled={loading||saving||actor.role!=='Administrador'}
      onChange={event=>{setRules(previous=>({...previous,[category]:event.target.value}));setError('');setNotice('');}}
      className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900">
      <option value="">Sem responsável padrão</option>
      {active.map(user=><option key={user.id} value={user.id}>{user.name} — {user.department}</option>)}
      {rules[category]&&!active.some(user=>user.id===rules[category])&&<option value={rules[category]} disabled>Responsável indisponível (reconfigure)</option>}
    </select>
   </label>)}
  </div>
  {actor.role==='Administrador'&&<button type="button" onClick={save} disabled={loading||saving||Boolean(error&&error.includes('Falha ao'))}
   className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
   {saving?'Salvando...':'Salvar responsáveis por tipo'}
  </button>}
  {actor.role!=='Administrador'&&<p className="text-xs text-amber-800">Somente administradores podem alterar os responsáveis definidos.</p>}
  {error&&<p role="alert" className="text-xs text-rose-700">{error}</p>}
  {notice&&<p role="status" className="text-xs text-emerald-800">{notice}</p>}
 </section>;
}

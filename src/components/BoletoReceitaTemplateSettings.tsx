import React,{useEffect,useState} from 'react';
import {
 BOLETO_RECEITA_SETTINGS_EVENT,BOLETO_RECEITA_TOKENS,
 defaultBoletoReceitaSettings,loadBoletoReceitaSettings,
 resetBoletoReceitaSettings,saveBoletoReceitaSettings,
 type BoletoReceitaSettings,
} from '../utils/boletoReceitaSettings';

export function BoletoReceitaTemplateSettings({isAdmin,onClose}:{
 isAdmin:boolean;
 onClose?:()=>void;
}){
 const [saved,setSaved]=useState(loadBoletoReceitaSettings);
 const [draft,setDraft]=useState<BoletoReceitaSettings>(saved);
 const [typesText,setTypesText]=useState(saved.revenueTypes.join('\n'));
 const [notice,setNotice]=useState('');
 useEffect(()=>{
  const refresh=()=>{
   const next=loadBoletoReceitaSettings();
   setSaved(next);setDraft(next);setTypesText(next.revenueTypes.join('\n'));
  };
  window.addEventListener(BOLETO_RECEITA_SETTINGS_EVENT,refresh);
  return ()=>window.removeEventListener(BOLETO_RECEITA_SETTINGS_EVENT,refresh);
 },[]);
 const save=()=>{
  if(!isAdmin){setNotice('Somente um administrador pode editar este padrão.');return;}
  const next={template:draft.template,revenueTypes:typesText.split(/\r?\n/).map(item=>item.trim()).filter(Boolean)};
  try{
   saveBoletoReceitaSettings(next);
   setNotice('Configurações do boleto salvas neste navegador.');
  }catch(error){
   setNotice(error instanceof Error?error.message:'Não foi possível salvar o modelo.');
  }
 };
 const restore=()=>{
  if(!isAdmin||!window.confirm('Restaurar o modelo de boleto e os tipos de receita originais?'))return;
  try{
   resetBoletoReceitaSettings();
   const next=defaultBoletoReceitaSettings();
   setSaved(next);setDraft(next);setTypesText(next.revenueTypes.join('\n'));
   setNotice('Modelo original restaurado neste navegador.');
  }catch(error){setNotice(error instanceof Error?error.message:'Não foi possível restaurar o modelo.');}
 };
 return <section aria-label="Configurações da renomeação de boleto"
  className="space-y-4 rounded-xl border border-slate-500 bg-slate-900/95 p-4 text-white">
  <header className="flex flex-wrap items-start justify-between gap-2">
   <div>
    <h2 className="text-base font-bold text-white">Configurações — Renomeação de Boleto Receita</h2>
    <p className="mt-1 text-xs leading-5 text-slate-200">
     Personalize o texto e a ordem dos campos. Use as variáveis exatamente como exibidas.
     Os dados já registrados nos processos não serão modificados.
    </p>
   </div>
   {onClose&&<button type="button" onClick={onClose}
    className="rounded border border-slate-400 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700">
    Fechar configurações
   </button>}
  </header>
  <label className="block space-y-1 text-xs font-bold text-white">Padrão do nome do boleto
   <textarea aria-label="Padrão editável do nome do boleto" disabled={!isAdmin}
    value={draft.template} maxLength={500} rows={3}
    onChange={event=>{setDraft(current=>({...current,template:event.target.value}));setNotice('');}}
    className="w-full resize-y rounded-lg border border-slate-500 bg-slate-800 p-3 font-mono text-sm text-white disabled:opacity-60"/>
  </label>
  <div className="flex flex-wrap gap-2" aria-label="Variáveis disponíveis para o padrão">
   {BOLETO_RECEITA_TOKENS.map(token=><button key={token} type="button"
     disabled={!isAdmin}
     onClick={()=>setDraft(current=>({...current,template:current.template+' ['+token+']'}))}
     className="rounded-full border border-blue-400/50 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-blue-200 hover:bg-slate-700 disabled:opacity-50">
     [{token}]
    </button>)}
  </div>
  <p className="text-xs text-slate-300">
   O modelo deve conter cada variável uma vez. [periodoReceita] exibe apenas um ano quando o inicial e o final forem iguais.
   [vencimento] usa DD-MM-AAAA, independentemente da posição no nome.
  </p>
  <label className="block space-y-1 text-xs font-bold text-white">Tipos de receita disponíveis (um por linha)
   <textarea aria-label="Editar tipos de receita do boleto" disabled={!isAdmin}
    value={typesText} maxLength={4000} rows={6}
    onChange={event=>{setTypesText(event.target.value);setNotice('');}}
    className="w-full resize-y rounded-lg border border-slate-500 bg-slate-800 p-3 text-sm text-white disabled:opacity-60"/>
  </label>
  <p className="text-xs text-slate-300">
   Adicione ou remova opções como IPTU, LIXO, CIP e outras receitas. O gerador também continuará aceitando texto manual
   e os tipos ativos já cadastrados no FLOWTASK.
  </p>
  <div className="flex flex-wrap items-center gap-2">
   <button type="button" disabled={!isAdmin} onClick={save}
    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-500 disabled:opacity-40">
    Salvar configurações do boleto
   </button>
   <button type="button" disabled={!isAdmin} onClick={restore}
    className="rounded-lg border border-slate-400 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-40">
    Restaurar modelo original
   </button>
  </div>
  {notice&&<p role="status" className="rounded-lg border border-slate-500 bg-slate-800 px-3 py-2 text-xs font-semibold text-white">{notice}</p>}
  <p className="text-xs text-slate-300">
   Modelo salvo: {saved.template}. Estas preferências ficam apenas neste navegador; não são sincronizadas
   automaticamente com outros dispositivos.
  </p>
 </section>;
}

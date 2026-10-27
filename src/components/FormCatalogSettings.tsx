import {SearchableSelect} from './SearchableSelect';
import React,{useState} from 'react';
import {CATEGORIES,FORM_OPTION_FIELDS,FormCatalog,loadFormCatalog,saveFormCatalog,ExtraField,DEFAULT_LOTEAMENTOS,getLoteamentoOptions,loteamentoKey} from '../services/formCatalog';
import {NewBadge} from './NewBadge';
const input='rounded border border-slate-300 bg-white p-2 text-sm';
const lines=(s:string)=>[...new Set(s.split('\n').map(x=>x.trim()).filter(Boolean))];
export function FormCatalogSettings({isAdmin}:{isAdmin:boolean}){
 const [catalog,setCatalog]=useState<FormCatalog>(loadFormCatalog),[selected,setSelected]=useState('enterprise'),[notice,setNotice]=useState('');
 const [loteamentoDraft,setLoteamentoDraft]=useState('');
 const customLoteamentos=(catalog.options.loteamento||[]).filter(name=>!DEFAULT_LOTEAMENTOS.some(defaultName=>loteamentoKey(defaultName)===loteamentoKey(name)));
 const addLoteamento=()=>{
   const value=loteamentoDraft.trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR');
   if(!value||value.length>100){setNotice('Informe um loteamento com até 100 caracteres.');return;}
   if(getLoteamentoOptions(catalog).some(existing=>loteamentoKey(existing)===loteamentoKey(value))){
     setNotice('Esse loteamento já existe no catálogo.');return;
   }
   setCatalog(prev=>({...prev,options:{...prev.options,loteamento:[...(prev.options.loteamento||[]),value]}}));
   setLoteamentoDraft('');
   setNotice('Loteamento incluído na edição. Clique em Salvar cadastro e opções para concluir.');
 };
 const removeLoteamento=(name:string)=>{
   setCatalog(prev=>({...prev,options:{...prev.options,loteamento:(prev.options.loteamento||[]).filter(x=>loteamentoKey(x)!==loteamentoKey(name))}}));
   setNotice('Loteamento removido da edição. Salve as opções para confirmar.');
 };
 const patchField=(id:string,patch:Partial<ExtraField>)=>setCatalog(v=>({...v,fields:v.fields.map(f=>f.id===id?{...f,...patch}:f)}));
 return <section className="space-y-4 rounded-xl border border-blue-200 bg-white p-4"><h2 className="text-lg font-bold text-blue-900">Cadastro e opções de novos processos<NewBadge feature="form-catalog-settings-v1" label="Configuração de custas, listas e campos"/></h2><p className="text-xs text-slate-600">Cadastre tipos de receitas, sugestões para os campos existentes e campos extras opcionais. As configurações ficam neste navegador. Alterar o catálogo não reescreve valores de processos salvos.</p>
 <fieldset disabled={!isAdmin} className="space-y-5 disabled:opacity-60">
 <div className="space-y-3"><h3 className="font-bold">Tipos de custas e receitas</h3><p className="text-xs text-slate-600">IPTU e custas de IPTU ficam no quadro de IPTU. As demais custas ficam no quadro de cartório. Taxa de vistoria não aparece em distratos bilaterais.</p>{catalog.costTypes.map(type=><div key={type.id} className="grid grid-cols-1 gap-2 rounded border p-3 sm:grid-cols-4"><label className="text-xs">Nome<input aria-label={'Nome da custa '+type.id} value={type.label} onChange={e=>setCatalog(v=>({...v,costTypes:v.costTypes.map(t=>t.id===type.id?{...t,label:e.target.value}:t)}))} className={input+' w-full'}/></label><label className="text-xs">Grupo<SearchableSelect value={type.group} onChange={e=>setCatalog(v=>({...v,costTypes:v.costTypes.map(t=>t.id===type.id?{...t,group:e.target.value as 'iptu'|'custas',calculationMode:'integral'}:t)}))} className={input+' w-full'}><option value="iptu">IPTU / custas de IPTU</option><option value="custas">Cartório / outras custas</option></SearchableSelect></label><label className="text-xs">Cálculo<SearchableSelect value={type.calculationMode} disabled={type.group==='custas'} onChange={e=>setCatalog(v=>({...v,costTypes:v.costTypes.map(t=>t.id===type.id?{...t,calculationMode:e.target.value as 'integral'|'annual_proportional'}:t)}))} className={input+' w-full'}><option value="integral">Valor integral</option><option value="annual_proportional">Anual, último ano proporcional</option></SearchableSelect></label><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={type.active} onChange={e=>setCatalog(v=>({...v,costTypes:v.costTypes.map(t=>t.id===type.id?{...t,active:e.target.checked}:t)}))}/>Disponível para seleção</label></div>)}<button type="button" onClick={()=>setCatalog(v=>({...v,costTypes:[...v.costTypes,{id:crypto.randomUUID(),label:'Nova custa',group:'custas',calculationMode:'integral',active:true}]}))} className="rounded border border-blue-400 px-3 py-2 text-sm text-blue-800">Adicionar tipo de custa</button></div>
 <div className="space-y-3 border-t pt-4" aria-label="Catálogo de loteamentos">
  <h3 className="font-bold text-blue-950">Loteamentos — lista de validação</h3>
  <p className="text-xs text-slate-600">Selecione estes nomes nos cadastros de processos e no gerador de comentários. Os 14 padrões permanecem disponíveis; acrescente outros para suas atividades. Os acréscimos são salvos neste navegador, seguindo a configuração existente do catálogo.</p>
  <div className="grid gap-1.5 sm:grid-cols-2 max-h-64 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
   {getLoteamentoOptions(catalog).map(name=>{
     const isDefault=DEFAULT_LOTEAMENTOS.some(item=>loteamentoKey(item)===loteamentoKey(name));
     return <div key={name} className="flex min-w-0 items-center justify-between gap-2 rounded bg-white px-2 py-1.5 text-xs">
      <span className="min-w-0 break-words text-slate-800">{name}</span>
      {isDefault
       ? <span className="shrink-0 text-[10px] font-semibold text-slate-500">Padrão</span>
       : <button type="button" onClick={()=>removeLoteamento(name)} className="shrink-0 text-rose-700 hover:underline" aria-label={`Remover loteamento ${name}`}>Remover</button>}
     </div>;
   })}
  </div>
  <div className="flex flex-col gap-2 sm:flex-row">
   <input aria-label="Novo loteamento" maxLength={100} placeholder="Ex.: NOVO LOTEAMENTO (SIGLA)" value={loteamentoDraft} onChange={e=>setLoteamentoDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addLoteamento();}}} className={input+' min-w-0 flex-1'}/>
   <button type="button" onClick={addLoteamento} disabled={!loteamentoDraft.trim()} className="rounded border border-blue-500 px-3 py-2 text-xs font-bold text-blue-800 disabled:opacity-50">+ Acrescentar loteamento</button>
  </div>
  <p className="text-xs text-amber-800">{customLoteamentos.length} loteamento(s) personalizado(s). Salve o cadastro para disponibilizar as alterações neste navegador. A remoção de uma opção não altera processos já cadastrados.</p>
 </div>
 <div className="space-y-2 border-t pt-4"><h3 className="font-bold">Opções dos campos existentes</h3><label className="block text-xs">Campo do cadastro<SearchableSelect aria-label="Campo para cadastrar opções" value={selected} onChange={e=>setSelected(e.target.value)} className={input+' ml-2'}>{Object.entries(FORM_OPTION_FIELDS).filter(([key])=>key!=='loteamento').map(([key,label])=><option key={key} value={key}>{label}</option>)}</SearchableSelect></label><label className="block text-xs">Uma opção por linha<textarea aria-label="Opções do campo selecionado" rows={4} value={(catalog.options[selected]||[]).join('\n')} onChange={e=>setCatalog(v=>({...v,options:{...v.options,[selected]:e.target.value.split('\n')}}))} className={input+' mt-1 w-full'}/></label><p className="text-xs text-slate-500">As sugestões aparecem na lista do campo. Também é possível digitar manualmente.</p></div>
 <div className="space-y-3 border-t pt-4"><h3 className="font-bold">Campos adicionais</h3>{catalog.fields.map(field=><div key={field.id} className="space-y-2 rounded border p-3"><div className="grid gap-2 sm:grid-cols-3"><label className="text-xs">Nome do campo<input value={field.label} onChange={e=>patchField(field.id,{label:e.target.value})} className={input+' w-full'}/></label><label className="text-xs">Tipo<SearchableSelect value={field.kind} onChange={e=>patchField(field.id,{kind:e.target.value as ExtraField['kind']})} className={input+' w-full'}><option value="text">Texto</option><option value="number">Número</option><option value="date">Data</option><option value="select">Menu suspenso</option></SearchableSelect></label><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={field.active} onChange={e=>patchField(field.id,{active:e.target.checked})}/>Ativo (sempre opcional)</label></div>{field.kind==='select'&&<label className="block text-xs">Opções (uma por linha)<textarea value={field.options.join('\n')} onChange={e=>patchField(field.id,{options:e.target.value.split('\n')})} className={input+' w-full'}/></label>}<div className="flex flex-wrap gap-3">{CATEGORIES.map(category=><label key={category} className="text-xs"><input type="checkbox" checked={field.categories.includes(category)} onChange={e=>patchField(field.id,{categories:e.target.checked?[...field.categories,category]:field.categories.filter(c=>c!==category)})}/> {category}</label>)}</div><p className="text-xs text-slate-500">Sem tipos selecionados: aparece em todos os processos. Desativar preserva os dados já salvos.</p></div>)}<button type="button" onClick={()=>setCatalog(v=>({...v,fields:[...v.fields,{id:crypto.randomUUID(),label:'Novo campo',kind:'text',options:[],active:true,categories:[]}]}))} className="rounded border border-blue-400 px-3 py-2 text-sm text-blue-800">Adicionar campo</button></div>
 <button type="button" onClick={()=>{try{const clean={...catalog,options:Object.fromEntries(Object.entries(catalog.options).map(([k,v])=>[k,lines(v.join('\n'))])),fields:catalog.fields.map(f=>({...f,options:lines(f.options.join('\n'))}))};saveFormCatalog(clean);setCatalog(clean);setNotice('Cadastro e opções salvos. Abra um novo processo para usar as listas.');}catch(e){setNotice(e instanceof Error?e.message:'Não foi possível salvar.');}}} className="rounded bg-blue-700 px-4 py-2 text-sm font-bold text-white">Salvar cadastro e opções</button>
 </fieldset>{notice&&<p role="status" className="text-sm text-blue-800">{notice}</p>}</section>;
}

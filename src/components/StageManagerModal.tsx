import {WindowGlobe} from './holograms/WindowGlobe';
import {STAGE_COMMENT_TOKENS,APPROVAL_STAGE_COMMENT_TEMPLATE,stageTransitionCommentText} from '../utils/stageTransitionComment';
import React, { useState,useEffect } from 'react';
import {
  X,
  Plus,
  Trash2,
  Edit2,
  ArrowUp,
  ArrowDown,
  Check,
  Sliders,
  AlertTriangle,
} from 'lucide-react';
import { Stage, User as UserType } from '../types';
import {loadStageCatalogVersions,type StageCatalogVersion} from '../services/sharedStages';

interface StageManagerModalProps {
  stages: Stage[];
  usedStageIds?: string[];
  currentUser: UserType;
  onClose: () => void;
  onUpdateStages: (newStages: Stage[], expectedStages: Stage[], justification: string) => Promise<void>;
}

export const StageManagerModal: React.FC<StageManagerModalProps> = ({
  stages,
  usedStageIds = [],
  currentUser,
  onClose,
  onUpdateStages,
}) => {
  const [baseline,setBaseline] = useState<Stage[]>(()=>stages.map(stage=>({...stage})));
  const [localStages, setLocalStages] = useState<Stage[]>(()=>stages.map(stage=>({...stage})));
  const [tab,setTab]=useState<'designer'|'simulation'|'governance'>('designer');
  const [busy,setBusy]=useState(false);
  const [dragged,setDragged]=useState<string|null>(null);
  const [justification,setJustification]=useState('');
  const [versions,setVersions]=useState<StageCatalogVersion[]>([]);
  const [versionStatus,setVersionStatus]=useState('');
  const [newStageName, setNewStageName] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingStageId, setEditingStageId] = useState<string | null>(null);
  const [editingStageName, setEditingStageName] = useState('');
  const [commentTemplateStageId,setCommentTemplateStageId]=useState<string|null>(null);
  const [commentTemplateDraft,setCommentTemplateDraft]=useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'Administrador' && currentUser.active;
  useEffect(()=>{
    if(tab!=='governance'||!isAdmin)return;
    let active=true;setVersionStatus('Carregando versões confirmadas...');
    loadStageCatalogVersions().then(rows=>{if(active){setVersions(rows);setVersionStatus(rows.length?'':'Nenhuma publicação registrada.');}}).catch(error=>{if(active){setVersions([]);setVersionStatus('Falha ao carregar histórico: '+String(error));}});
    return ()=>{active=false;};
  },[tab,isAdmin]);
  const dirty=JSON.stringify(localStages)!==JSON.stringify(baseline);
  const stale=JSON.stringify(stages)!==JSON.stringify(baseline);
  const changes=[
    ...localStages.filter(s=>!baseline.some(old=>old.id===s.id)).map(s=>'Criada: '+s.name),
    ...baseline.filter(s=>!localStages.some(next=>next.id===s.id)).map(s=>'Removida: '+s.name),
    ...localStages.flatMap(s=>{const old=baseline.find(item=>item.id===s.id);if(!old)return [];return Object.keys(s).concat(Object.keys(old)).filter((key,i,keys)=>keys.indexOf(key)===i&&JSON.stringify(s[key as keyof Stage])!==JSON.stringify(old[key as keyof Stage])).map(key=>s.name+': '+key+' — '+JSON.stringify(old[key as keyof Stage]??null)+' → '+JSON.stringify(s[key as keyof Stage]??null));})
  ];
  const problems=[
    ...(localStages.length<2||localStages.length>100?['O catálogo deve ter de 2 a 100 etapas.']:[]),
    ...(new Set(localStages.map(s=>s.id)).size!==localStages.length?['Identificadores duplicados.']:[]),
    ...(new Set(localStages.map(s=>s.name.trim().toLocaleLowerCase('pt-BR'))).size!==localStages.length?['Nomes de etapas duplicados.']:[]),
    ...localStages.filter(s=>!s.name.trim()).map(()=> 'Nome de etapa obrigatório.'),
    ...baseline.filter(s=>!localStages.some(next=>next.id===s.id)&&(usedStageIds.includes(s.id)||s.isInitial||s.isFinal||s.isCanceled||s.isApprovalStage||s.isPaymentStage||s.sidebarGroup==='archive'||s.sidebarGroups?.includes('archive'))).map(s=>'Etapa protegida ou em uso: '+s.name)
  ];
  const discard=()=>{if(busy)return;if(dirty&&!window.confirm('Descartar as alterações do rascunho?'))return;setBaseline(stages.map(s=>({...s})));setLocalStages(stages.map(s=>({...s})));setEditingStageId(null);setCommentTemplateStageId(null);setJustification('');setErrorMessage(null);};
  const close=()=>{if(!busy&&(!dirty||window.confirm('Fechar e descartar o rascunho?')))onClose();};
  const restoreDraft=(version:StageCatalogVersion)=>{if(!isAdmin||busy||stale||version.previous.length<2)return;if(dirty&&!window.confirm('Substituir o rascunho atual por esta versão?'))return;setLocalStages(version.previous.map(s=>({...s})));setJustification('Restauração do catálogo anterior à publicação '+version.id);setErrorMessage(null);setEditingStageId(null);setCommentTemplateStageId(null);};
  const publish=async()=>{if(!isAdmin||busy||!dirty||stale||problems.length||!justification.trim()||editingStageId!==null||commentTemplateStageId!==null)return;
    if(!window.confirm('Publicar a configuração compartilhada? A ordem pode afetar os fluxos existentes. Nenhum processo será migrado por este editor.'))return;
    setBusy(true);setErrorMessage(null);
    try{await onUpdateStages(localStages,baseline,justification.trim());onClose();}
    catch(error){setErrorMessage(error instanceof Error?error.message:String(error));}
    finally{setBusy(false);}
  };
  const dropStage=(target:string)=>{if(!isAdmin||busy||!dragged||dragged===target)return;setLocalStages(previous=>{const from=previous.findIndex(s=>s.id===dragged),to=previous.findIndex(s=>s.id===target);if(from<0||to<0)return previous;const next=[...previous];const [item]=next.splice(from,1);next.splice(to,0,item);return next.map((s,i)=>({...s,order:i+1}));});setDragged(null);};
  const setGroup = (id: string, sidebarGroup: string) => {
    if(!isAdmin||busy)return;
    const updated = localStages.map(stage => stage.id === id ? {...stage, sidebarGroup, sidebarGroups: Array.from(new Set([sidebarGroup,...(stage.sidebarGroups||[]).filter(group=>group!==stage.sidebarGroup)]))} : stage);
    setLocalStages(updated);
    
  };

  const setApprovalStage = (id:string,checked:boolean) => {
    if(!isAdmin)return;
    const updated=localStages.map(stage=>stage.id===id?{...stage,isApprovalStage:checked}:stage);
    setLocalStages(updated);
    
    setErrorMessage(null);
  };
  const setCountsSla=(id:string,enabled:boolean)=>{
    if(!isAdmin)return;
    const updated=localStages.map(stage=>stage.id===id?{...stage,countsSla:enabled}:stage);
    setLocalStages(updated);
    
    setErrorMessage(null);
  };
  const handleSaveCommentTemplate=()=>{
    if(!isAdmin||!commentTemplateStageId)return;
    if(commentTemplateDraft.length>4000){setErrorMessage('O modelo deve ter no máximo 4.000 caracteres.');return;}
    const updated=localStages.map(stage=>stage.id===commentTemplateStageId?{
      ...stage,commentSuggestionTemplate:commentTemplateDraft.trim()
    }:stage);
    setLocalStages(updated);
    
    setCommentTemplateStageId(null);
    setErrorMessage(null);
  };
  const categories = Array.from(new Set(localStages.flatMap(s=>[s.sidebarGroup,...(s.sidebarGroups||[])]).filter((x):x is string=>Boolean(x)))).filter(x=>!['processes','payments','approvals','completed','archive'].includes(x));
  const addCategory = () => {const label=newCategoryName.trim().replace(/\\s+/g,' ');if(!label)return; if(label.length>50){setErrorMessage('A categoria pode ter no máximo 50 caracteres.');return;}if(localStages.length===0)return;const updated=localStages.map((stage,i)=>i===0?{...stage,sidebarGroup:label}:stage);setLocalStages(updated);setNewCategoryName('');setErrorMessage(null);};
  const toggleGroup=(id:string,group:string,enabled:boolean)=>{const updated=localStages.map(stage=>{if(stage.id!==id)return stage;const existing=Array.from(new Set([stage.sidebarGroup||'processes',...(stage.sidebarGroups||[])]));const next=enabled?Array.from(new Set([...existing,group])):existing.filter(g=>g!==group);if(!next.length){return stage;}return {...stage,sidebarGroup:next.includes(stage.sidebarGroup||'')?stage.sidebarGroup:next[0],sidebarGroups:next};});setLocalStages(updated);setErrorMessage(null);};
  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const items = [...localStages];
    const temp = items[index - 1];
    items[index - 1] = items[index];
    items[index] = temp;
    const reordered = items.map((item, idx) => ({ ...item, order: idx + 1 }));
    setLocalStages(reordered);
    
  };

  const handleMoveDown = (index: number) => {
    if (index === localStages.length - 1) return;
    const items = [...localStages];
    const temp = items[index + 1];
    items[index + 1] = items[index];
    items[index] = temp;
    const reordered = items.map((item, idx) => ({ ...item, order: idx + 1 }));
    setLocalStages(reordered);
    
  };

  const handleDelete = (id: string) => {
    if(!isAdmin||busy)return;
    const stage=localStages.find(s=>s.id===id);
    if(stage&&(stage.isInitial||stage.isFinal||stage.isCanceled||stage.isApprovalStage||stage.isPaymentStage||stage.sidebarGroup==='archive'||stage.sidebarGroups?.includes('archive'))){setErrorMessage('Etapa estrutural protegida.');return;}
    if (usedStageIds.includes(id)) {setErrorMessage('Esta etapa contém processos e não pode ser excluída. Transfira os processos primeiro.');return;}
    if (localStages.length <= 2) {
      setErrorMessage('O sistema precisa de pelo menos 2 etapas no fluxo de trabalho.');
      return;
    }
    setErrorMessage(null);
    const filtered = localStages.filter((s) => s.id !== id);
    const reordered = filtered.map((item, idx) => ({ ...item, order: idx + 1 }));
    setLocalStages(reordered);
    
  };

  const handleAddStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin||busy||!newStageName.trim()) return;

    const newStage: Stage = {
      id: `stage-${Date.now()}`,
      name: newStageName.trim(),
      order: localStages.length + 1,
      color: '#6366f1',
      badgeBg: 'bg-indigo-50 border-indigo-200 text-indigo-700',
      badgeText: 'text-indigo-700',
      sidebarGroup: 'processes',
    };

    const updated = [...localStages, newStage];
    setLocalStages(updated);
    
    setNewStageName('');
  };

  const handleSaveEdit = (id: string) => {
    if (!editingStageName.trim()) return;
    const updated = localStages.map((s) => {
      if (s.id === id) {
        return { ...s, name: editingStageName.trim() };
      }
      return s;
    });
    setLocalStages(updated);
    
    setEditingStageId(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="ft-globe-shell bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden my-auto">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Sliders className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">
                Flow Designer · Gestão de Fluxos e Etapas
              </h3>
              <p className="text-xs text-slate-300">
                Organize o catálogo em rascunho, simule e publique com segurança.
              </p>
            </div>
          </div>
          <WindowGlobe/>
          <button
            onClick={close}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMessage(null)}
                className="text-xs text-rose-500 hover:text-rose-700 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {!isAdmin && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Apenas usuários ativos com perfil <strong>Administrador</strong> podem publicar alterações.
              </span>
            </div>
          )}

          <nav className="flex flex-wrap gap-2" aria-label="Ambientes do Flow Designer">{(['designer','simulation','governance'] as const).map((id,i)=><button key={id} type="button" disabled={busy} aria-pressed={tab===id} onClick={()=>{if(editingStageId!==null||commentTemplateStageId!==null){setErrorMessage('Finalize ou feche a edição da etapa antes de trocar de ambiente.');return;}setTab(id);}} className={'rounded-lg border px-3 py-2 text-xs font-bold '+(tab===id?'bg-indigo-700 text-white':'bg-white text-slate-700')}>{['Designer','Simulador','Governança'][i]}</button>)}</nav>
          <p role="status" className="text-xs text-slate-600">{stale?'O catálogo compartilhado mudou. Recarregue o rascunho antes de publicar.':dirty?'Rascunho não publicado · nenhuma mudança operacional aplicada.':'Catálogo publicado · sem alterações locais.'}</p>
          {tab==='simulation'&&<section className="space-y-3">
            <h4 className="font-bold">Prévia da ordem das etapas</h4>
            <p className="text-xs text-slate-600">Simulação estrutural do catálogo. Não executa transições, não altera SLA nem valida pagamentos.</p>
            <div className="flex flex-wrap items-center gap-2">{localStages.map((stage,i)=><React.Fragment key={stage.id}>{i>0&&<span aria-hidden="true">→</span>}<span className="rounded-lg border p-2 text-xs" style={{borderLeft:'4px solid '+stage.color}}>{stage.order}. {stage.name}<br/>{stage.countsSla===false?'Sem contagem de SLA':'SLA conforme regras vigentes'}</span></React.Fragment>)}</div>
            <h4 className="font-bold">Validação estrutural</h4>{problems.length?problems.map(p=><p key={p} className="text-xs text-rose-700">{p}</p>):<p className="text-xs text-emerald-700">Nenhum problema estrutural identificado.</p>}
            <p className="text-xs">Processos já vinculados a etapas permanecem com seus identificadores. As regras atuais de aprovação, pagamentos e arquivo continuam obrigatórias.</p>
          </section>}
          {tab==='governance'&&<section className="space-y-3">
            <h4 className="font-bold">Comparação com o catálogo publicado</h4>
            {changes.length?<ul className="max-h-64 overflow-auto space-y-1">{changes.map((change,i)=><li key={i} className="break-words rounded border p-2 text-xs">{change}</li>)}</ul>:<p className="text-xs">Nenhuma alteração no rascunho.</p>}
            <p className="text-xs text-slate-600">Somente administradores ativos podem publicar. As mudanças são compartilhadas pelo Firestore. O histórico dos processos não é editado aqui.</p>
            <label className="block text-xs font-bold">Justificativa para publicação<textarea disabled={!isAdmin||busy} maxLength={500} value={justification} onChange={e=>setJustification(e.target.value)} className="mt-1 block w-full rounded border p-2 font-normal" rows={3}/></label>
            <h4 className="font-bold">Histórico de publicações e restaurações</h4>
            <p className="text-xs text-slate-600">Restaurar apenas prepara um rascunho. A publicação exige nova confirmação e não modifica o histórico dos processos.</p>
            {versionStatus&&<p role="status" className="text-xs">{versionStatus}</p>}
            <div className="space-y-2">{versions.map(version=><article key={version.id} className="rounded border p-3 text-xs space-y-1"><p className="font-semibold">{new Date(version.updatedAt).toLocaleString('pt-BR')} · {version.updatedBy}</p><p>{version.justification}</p><button type="button" disabled={busy||stale||version.previous.length<2} onClick={()=>restoreDraft(version)} className="rounded border px-2 py-1 font-bold disabled:opacity-40">Restaurar versão anterior no rascunho</button></article>)}</div>
          </section>}
          {tab==='designer'&&<fieldset disabled={busy||!isAdmin} className="space-y-4 min-w-0">
          {isAdmin && (
            <form onSubmit={handleAddStage} className="flex gap-2">
              <input
                type="text"
                value={newStageName}
                onChange={(e) => setNewStageName(e.target.value)}
                placeholder="Nome da nova etapa..."
                className="flex-1 text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
              />
              <button
                type="submit"
                disabled={!newStageName.trim()}
                className="flex items-center gap-1 px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg shadow-2xs transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Criar Etapa
              </button>
            </form>
          )}

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
            <div className="flex flex-wrap items-end gap-2 rounded-lg border p-3"><label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold">Nova categoria de etapa<input className="rounded border border-slate-300 bg-white p-2 text-sm" maxLength={50} placeholder="Ex.: Conferência documental" value={newCategoryName} onChange={e=>setNewCategoryName(e.target.value)} disabled={!isAdmin}/></label><button type="button" disabled={!isAdmin||!newCategoryName.trim()} onClick={addCategory} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Criar categoria</button><p className="w-full text-xs text-slate-500">A categoria será atribuída à primeira etapa. Depois você poderá selecionar essa categoria em qualquer outra etapa.</p></div>
            {localStages.map((stage, idx) => (
              <div
                key={stage.id}
                draggable={isAdmin&&!busy&&editingStageId!==stage.id&&commentTemplateStageId!==stage.id} onDragStart={()=>setDragged(stage.id)} onDragEnd={()=>setDragged(null)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();dropStage(stage.id);}}
                className="p-3 flex flex-col gap-3 hover:bg-slate-50 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <span className="font-mono text-xs font-bold text-slate-400 w-6">
                    #{stage.order}
                  </span>

                  {editingStageId === stage.id ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editingStageName}
                        onChange={(e) => setEditingStageName(e.target.value)}
                        className="text-xs p-1.5 border border-indigo-400 rounded-md bg-white flex-1"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveEdit(stage.id)}
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <span className="text-xs font-bold text-slate-900">{stage.name}</span>
                    </div>
                  )}
                </div>

                <label className="flex min-w-0 flex-col gap-1 text-[10px] font-semibold text-slate-600">Aba lateral
                  <select aria-label={`Aba lateral da etapa ${stage.name}`} disabled={!isAdmin} value={stage.sidebarGroup ?? (stage.isPaymentStage ? 'payments' : stage.isApprovalStage ? 'approvals' : stage.isFinal ? 'completed' : 'processes')} onChange={e=>setGroup(stage.id,e.target.value as NonNullable<Stage['sidebarGroup']>)} className="max-w-40 rounded border border-slate-300 bg-white p-1.5 text-xs">
                    <option value="processes">Processos</option><option value="payments">Controle de Pagamento &amp; Liquidação</option><option value="approvals">Aguardando Aprovação</option><option value="completed">Finalizados</option><option value="archive">Arquivo</option>{categories.map(category=><option key={category} value={category}>{category}</option>)}
                  </select>
                </label>
                <label className="flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1.5 text-[10px] font-bold text-indigo-900" title="Somente processos nesta etapa terão a observação sobre cancelamento da venda de comissão">
                  <input
                    type="checkbox"
                    aria-label={`Etapa de aprovação: ${stage.name}`}
                    disabled={!isAdmin}
                    checked={stage.isApprovalStage===true}
                    onChange={event=>setApprovalStage(stage.id,event.target.checked)}
                  />
                  Etapa de aprovação
                </label>
                <label className="flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1.5 text-[10px] font-bold text-sky-950" title="Desmarcar remove vencimento e alertas de SLA desta etapa, mas mantém o registro do tempo. Após aprovação, o SLA permanece encerrado.">
                  <input type="checkbox" aria-label={`Contar SLA na etapa ${stage.name}`}
                    disabled={!isAdmin}
                    checked={stage.countsSla!==false}
                    onChange={event=>setCountsSla(stage.id,event.target.checked)}/>
                  Contar SLA nesta etapa
                </label>
                <fieldset className="flex flex-wrap gap-x-3 gap-y-1 text-[10px]"><legend className="mb-1 font-semibold">Exibir também nas abas</legend>{[['payments','Financeiro'],['archive','Arquivo'],...categories.map(category=>[category,category])].map(([id,label])=><label key={id} className="inline-flex items-center gap-1"><input type="checkbox" disabled={!isAdmin} checked={Array.from(new Set([stage.sidebarGroup,...(stage.sidebarGroups||[])])).includes(id)} onChange={e=>toggleGroup(stage.id,id,e.target.checked)}/>{label}</label>)}</fieldset>
                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleMoveUp(idx)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveDown(idx)}
                      disabled={idx === localStages.length - 1}
                      className="p-1 text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingStageId(stage.id);
                        setEditingStageName(stage.name);
                      }}
                      className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(stage.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                </div>
                <div className="ml-6 flex items-center gap-2"><label className="text-xs font-semibold">Cor <input type="color" aria-label={'Cor da etapa '+stage.name} value={/^#[0-9a-f]{6}$/i.test(stage.color)?stage.color:'#6366f1'} onChange={e=>setLocalStages(previous=>previous.map(s=>s.id===stage.id?{...s,color:e.target.value}:s))}/></label><span className="text-xs text-slate-500">{usedStageIds.filter(id=>id===stage.id).length} processos nesta etapa</span></div>
                <div className="ml-6">
                  <button type="button" disabled={!isAdmin} onClick={()=>{
                    setCommentTemplateStageId(commentTemplateStageId===stage.id?null:stage.id);
                    setCommentTemplateDraft(stage.commentSuggestionTemplate||'');
                    setErrorMessage(null);
                  }} className="rounded border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 disabled:opacity-50">
                    {commentTemplateStageId===stage.id?'Fechar modelo':'Configurar comentário sugestivo'}
                  </button>
                  <span className="ml-2 text-[11px] text-slate-500">{stage.commentSuggestionTemplate?.trim()?'Modelo personalizado':'Modelo automático padrão'}</span>
                  {commentTemplateStageId===stage.id&&<div className="mt-3 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/40 p-3">
                    <label className="block text-xs font-bold text-indigo-950" htmlFor={'stage-comment-'+stage.id}>Modelo de comentário ao encaminhar para {stage.name}</label>
                    <p className="text-xs text-slate-600">O texto será sugerido na própria caixa editável ao movimentar um processo. Dados ausentes não são inventados. Deixe vazio para manter o modelo automático atual.</p>
                    <textarea id={'stage-comment-'+stage.id} aria-label={'Modelo de comentário da etapa '+stage.name} rows={7} maxLength={4000} value={commentTemplateDraft}
                      onChange={event=>setCommentTemplateDraft(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900"
                      placeholder={stageTransitionCommentText(stage.name)}
                    />
                    <p className="text-[11px] text-slate-600">Marcadores disponíveis: {'{ENCAMINHAMENTO}'}, {STAGE_COMMENT_TOKENS.map(token=>'{'+token+'}').join(', ')}.</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={()=>setCommentTemplateDraft(APPROVAL_STAGE_COMMENT_TEMPLATE)} className="rounded border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800">Usar modelo de aprovação</button>
                      <button type="button" onClick={()=>setCommentTemplateDraft('')} className="rounded border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">Restaurar padrão</button>
                      <button type="button" onClick={handleSaveCommentTemplate} className="rounded bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white">Aplicar modelo ao rascunho</button>
                    </div>
                  </div>}
                </div>
              </div>
            ))}
          </div></fieldset>}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap gap-2 justify-end">
          <button type="button" disabled={busy||(!dirty&&!stale)} onClick={discard} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Descartar / recarregar</button>
          {isAdmin&&<button type="button" disabled={busy||!dirty||stale||problems.length>0||editingStageId!==null||commentTemplateStageId!==null||(tab==='governance'&&!justification.trim())} onClick={()=>tab!=='governance'?setTab('governance'):void publish()} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">{busy?'Publicando…':tab==='governance'?'Publicar rascunho':'Revisar publicação'}</button>}
          <button
            onClick={close}
            className="px-4 py-2 text-xs font-bold bg-slate-800 text-white rounded-lg hover:bg-slate-900 cursor-pointer"
          >
            Fechar Configuração
          </button>
        </div>
      </div>
    </div>
  );
};

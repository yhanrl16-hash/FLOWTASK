import {finalCommentText} from '../utils/finalCommentText';
import {SearchableSelect} from './SearchableSelect';
import { FINANCIAL_COMMENT_TEMPLATES, financialCommentValues, renderFinancialComment } from '../utils/financialCommentTemplates';
import React, { useState } from 'react';
import {
  Copy,
  Check,
  MessageSquareText,
  FileCheck2,
  DollarSign,
  Send,
  Edit3,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Building2,
  Coins,
} from 'lucide-react';
import { ProcessTask, User } from '../types';
import { configuredComment, configuredFinancialTemplate } from '../services/advancedSettings';
import {
  generatePaymentComment,
} from '../utils/processCommentGenerator';
import {generateOfficialProcessComment,resolveOfficialProcessComment} from '../utils/officialProcessComment';

interface ProcessStandardCommentCardProps {
  task: ProcessTask;
  currentUser?: User;
  onInsertCommentIntoTask?: (commentText: string) => void;
  onSaveCustomComment?: (updatedTask: ProcessTask) => boolean | void;
}

export const ProcessStandardCommentCard: React.FC<ProcessStandardCommentCardProps> = ({
  task,
  onInsertCommentIntoTask,
  onSaveCustomComment,
}) => {
  const [activeCommentType, setActiveCommentType] = useState<'process' | 'payment' | 'financial'>('process');
  const [selectedComment,setSelectedComment]=useState('process');
  const [templateId,setTemplateId]=useState('1');
  const [overrides,setOverrides]=useState<Record<string,string>>({});
  const [draftOverrides,setDraftOverrides]=useState<Record<string,string>>({});
  const [confirmedFields,setConfirmedFields]=useState<Record<string,boolean>>({});
  const [customFinancial,setCustomFinancial]=useState<string|null>(null);
  const template=FINANCIAL_COMMENT_TEMPLATES.find(t=>t.id===templateId)!;
  const activeFinancialTemplate=configuredFinancialTemplate(template.id,template.template);
  const rendered=renderFinancialComment(activeFinancialTemplate,{...financialCommentValues(task),...overrides});
  const pendingFields=rendered.missing;
  const isQuantity=(key:string)=>key==='QUANTIDADE';
  const isMoney=(key:string)=>/^(VALOR|TOTAL|MONTANTE)/.test(key)&&!key.includes('EXTENSO');
  const formatConfirmed=(key:string,value:string)=>{
    const trimmed=value.trim();
    if(isQuantity(key)){const n=Number(trimmed);return Number.isInteger(n)&&n>=0?String(n).padStart(2,'0'):trimmed;}
    if(isMoney(key)){const n=Number(trimmed.replace(/\\./g,'').replace(',','.').replace(/R\\$/gi,'').trim());return Number.isFinite(n)&&n>=0?'R$ '+n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):trimmed;}
    return trimmed;
  };
  const confirmField=(key:string)=>{const value=draftOverrides[key]?.trim();if(!value)return;setOverrides(prev=>({...prev,[key]:formatConfirmed(key,value)}));setConfirmedFields(prev=>({...prev,[key]:true}));setCustomFinancial(null);};
  const financialText=customFinancial??task.generatedFinancialComments?.[templateId]??rendered.text;
  const [copied, setCopied] = useState(false);
  const [insertedSuccess, setInsertedSuccess] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editBackup,setEditBackup]=useState('');
  const [saveMessage,setSaveMessage]=useState('');
  const canSave = Boolean(onSaveCustomComment);

  // Gera os comentários padronizados frescos com base nos dados do task
  const defaultProcessComment = configuredComment(task, 'process', generateOfficialProcessComment(task));
  const resolvedProcessComment = resolveOfficialProcessComment(task,defaultProcessComment);
  const hasSavedProcessComment = task.generatedProcessComment !== undefined;
  const hasSavedPaymentComment = task.generatedPaymentComment !== undefined;
  const hasSavedFinancialComment = task.generatedFinancialComments?.[templateId] !== undefined;

  const defaultPaymentComment = configuredComment(task, 'payment', generatePaymentComment(task));

  // Permite override se salvo no task
  const [customProcessComment, setCustomProcessComment] = useState(
    resolvedProcessComment
  );
  const [customPaymentComment, setCustomPaymentComment] = useState(
    task.generatedPaymentComment ?? defaultPaymentComment
  );

  React.useEffect(() => {
    if (!isEditing) {
      setCustomProcessComment(resolvedProcessComment);
      setCustomPaymentComment(task.generatedPaymentComment ?? defaultPaymentComment);
    }
  }, [task.id, task.generatedProcessComment, task.generatedPaymentComment, isEditing, defaultProcessComment, defaultPaymentComment]);

  const rawDisplayComment =
    activeCommentType === 'financial' ? financialText : activeCommentType === 'process'
      ? (isEditing || hasSavedProcessComment ? customProcessComment : resolvedProcessComment)
      : (customPaymentComment ?? defaultPaymentComment);

  // Textos editados pelo usuário devem ser exibidos, copiados e inseridos
  // exatamente como foram salvos; somente modelos automáticos são saneados.
  const isManualComment = isEditing ||
    (activeCommentType==='process' && hasSavedProcessComment) ||
    (activeCommentType==='payment' && hasSavedPaymentComment) ||
    (activeCommentType==='financial' && hasSavedFinancialComment);
  const currentDisplayComment=isManualComment?rawDisplayComment:finalCommentText(rawDisplayComment,true);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentDisplayComment);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = currentDisplayComment;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleInsertIntoComments = () => {
    if (onInsertCommentIntoTask && currentDisplayComment.trim() && !isEditing) {
      onInsertCommentIntoTask(currentDisplayComment);
      setInsertedSuccess(true);
      setTimeout(() => setInsertedSuccess(false), 3000);
    }
  };

  const handleCancelEdit = () => {
    if(activeCommentType==='financial')setCustomFinancial(null);
    else if(activeCommentType==='process')setCustomProcessComment(resolveOfficialProcessComment(task,defaultProcessComment));
    else setCustomPaymentComment(task.generatedPaymentComment ?? defaultPaymentComment);
    setIsEditing(false);
    setSaveMessage('');
  };

  const handleResetToDefault = () => {
    if (activeCommentType==='financial') {
      const remaining={...(task.generatedFinancialComments||{})};
      delete remaining[templateId];
      if(onSaveCustomComment && onSaveCustomComment({...task,generatedFinancialComments:remaining})===false){
        setSaveMessage('Não foi possível restaurar: verifique suas permissões.');
        return;
      }
      setCustomFinancial(null);
      setOverrides({});
      setDraftOverrides({});
      setConfirmedFields({});
    } else if (activeCommentType === 'process') {
      if(onSaveCustomComment && onSaveCustomComment({...task,generatedProcessComment:undefined})===false){
        setSaveMessage('Não foi possível restaurar: verifique suas permissões.');
        return;
      }
      setCustomProcessComment(resolveOfficialProcessComment({...task,generatedProcessComment:undefined},defaultProcessComment));
    } else {
      if(onSaveCustomComment && onSaveCustomComment({...task,generatedPaymentComment:undefined})===false){
        setSaveMessage('Não foi possível restaurar: verifique suas permissões.');
        return;
      }
      setCustomPaymentComment(defaultPaymentComment);
    }
    setIsEditing(false);
    setSaveMessage('Modelo automático restaurado.');
  };

  const handleSaveCustom = () => {
    if(!onSaveCustomComment){
      setSaveMessage('Não foi possível salvar: edição do processo indisponível.');
      return;
    }
    const updatedTask:ProcessTask=activeCommentType==='financial'
      ? {...task,generatedFinancialComments:{...(task.generatedFinancialComments||{}),[templateId]:financialText}}
      : activeCommentType==='process'
      ? {...task,generatedProcessComment:customProcessComment}
      : {...task,generatedPaymentComment:customPaymentComment};
    if(onSaveCustomComment(updatedTask)===false){
      setSaveMessage('Não foi possível salvar. Verifique suas permissões e tente novamente.');
      return;
    }
    setCustomFinancial(null);
    setIsEditing(false);
    setSaveMessage('Comentário personalizado salvo no processo. O texto editado será preservado até restaurar o modelo.');
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden transition">
      {/* Header com Abas de Seleção do Tipo de Comentário */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-5 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300">
              <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white flex items-center gap-2">
                {activeCommentType === 'process' && task.category === 'Distrato Unilateral' ? 'Comentário para Registro no CAPYS' : 'Comentário Padronizado do Processo'}
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 px-2 py-0.5 rounded-full">
                  {activeCommentType==='process'&&hasSavedProcessComment||activeCommentType==='payment'&&hasSavedPaymentComment||activeCommentType==='financial'&&hasSavedFinancialComment?'Personalizado e salvo':'Automático'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-300">
                {activeCommentType === 'process' && task.category === 'Distrato Unilateral' ? 'Categoria: REC-08.1.1 CANCELAMENTO ADMINISTRATIVO (PALMAS)' : 'Texto padronizado para conferência de distrato e pagamento'}
              </p>
            </div>
          </div>

          {/* Abas */}
          <div className="inline-flex rounded-lg bg-slate-800/80 p-0.5 border border-slate-700/60">
            <button
              type="button"
              onClick={() => {
                setActiveCommentType('process');
                setSelectedComment('process');
                setIsEditing(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
                activeCommentType === 'process'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/40'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              {task.category === 'Acordo Jurídico' ? 'Cancelamento Judicial' : task.category === 'Distrato Bilateral' ? 'Distrato Bilateral' : 'Cancelamento Administrativo'}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCommentType('payment');
                setSelectedComment('payment');
                setIsEditing(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
                activeCommentType === 'payment'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/40'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              Proc. Pagamento (Tesouraria)
            </button>
            <button type="button" onClick={()=>{setActiveCommentType('financial');setSelectedComment('financial:'+templateId);setIsEditing(false);}} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${activeCommentType==='financial'?'bg-indigo-600 text-white':'text-slate-300 hover:text-white'}`}>Financeiro / Contábil</button>
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200 bg-white px-5 py-3">
        <label htmlFor="comment-model-select" className="block text-xs font-bold text-slate-700">Selecionar comentário</label>
        <SearchableSelect id="comment-model-select" className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={selectedComment} onChange={e=>{
          const value=e.target.value;
          setSelectedComment(value);
          setIsEditing(false);
          setSaveMessage('');
          if(value==='process'||value==='payment'){setActiveCommentType(value);}
          else {setActiveCommentType('financial');setTemplateId(value.slice('financial:'.length));setCustomFinancial(null);setOverrides({});}
        }}>
          <option value="process">{task.category === 'Distrato Unilateral' ? 'CAPYS — REC-08.1.1 Cancelamento Administrativo (Palmas)' : 'Comentário oficial do processo'}</option>
          <option value="payment">Comentário de pagamento / tesouraria</option>
          {FINANCIAL_COMMENT_TEMPLATES.map(t=><option key={t.id} value={`financial:${t.id}`}>{t.title}</option>)}
        </SearchableSelect>
        <p className="mt-1 text-xs text-slate-500">Escolha o modelo para visualizar, editar, copiar ou inserir no histórico. Ao salvar alterações, o texto personalizado é mantido sem regeneração automática; use Restaurar Padrão para voltar ao modelo atualizado.</p>
      </div>
      {/* Barra de Status e Ações Rápidas */}
      <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 text-slate-600">
          <span className="flex items-center gap-1 font-medium text-[11px]">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            {task.clientId ? `ID: ${task.clientId}` : 'Cliente'} • Qd {task.quadra || '-'} Lt {task.lote || '-'}
            {task.sublote ? ` (${task.sublote})` : ''}
          </span>
          <span className="text-slate-300">|</span>
          <span className="flex items-center gap-1 font-medium text-[11px] text-slate-600">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            Pronto para conferência & aprovação
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isEditing ? (
            <button
              type="button"
              onClick={() => {
                setEditBackup(rawDisplayComment);
                if(activeCommentType==='process')setCustomProcessComment(rawDisplayComment);
                else if(activeCommentType==='payment')setCustomPaymentComment(rawDisplayComment);
                else setCustomFinancial(rawDisplayComment);
                setSaveMessage('');
                setIsEditing(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-700 bg-white border border-slate-300 rounded-lg text-xs font-medium hover:bg-slate-50 hover:border-slate-400 transition"
              title="Personalizar texto"
            >
              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
              Editar Texto
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSaveCustom}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700 transition"
              >
                <Check className="w-3.5 h-3.5" />
                Salvar Alterações
              </button>
              <button type="button" onClick={handleCancelEdit} className="inline-flex items-center gap-1 px-2.5 py-1 border rounded-lg text-xs font-medium">Cancelar edição</button>
              <button
                type="button"
                onClick={handleResetToDefault}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-slate-600 bg-white border border-slate-300 rounded-lg text-xs font-medium hover:bg-slate-50 transition"
                title="Restaurar padrão original"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar Padrão
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copiado!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                Copiar
              </>
            )}
          </button>

          {onInsertCommentIntoTask && (
            <button
              type="button"
              onClick={handleInsertIntoComments}
              disabled={isEditing || !currentDisplayComment.trim()}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
                insertedSuccess
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              }`}
            >
              {insertedSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Inserido no Histórico!
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  Inserir no Histórico
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {activeCommentType==='financial'&&<div className="space-y-3 border-b bg-indigo-50 p-4">
        <label className="block text-xs font-semibold">Tipo de comentário financeiro ou histórico contábil
          <SearchableSelect className="mt-1 w-full rounded border bg-white p-2 text-sm" value={templateId} onChange={e=>{setTemplateId(e.target.value);setSelectedComment('financial:'+e.target.value);setCustomFinancial(null);setOverrides({});setDraftOverrides({});setConfirmedFields({});setIsEditing(false);}}>
            {FINANCIAL_COMMENT_TEMPLATES.map(t=><option key={t.id} value={t.id}>{t.id}. {t.title}</option>)}
          </SearchableSelect>
        </label>
        <p className="text-xs text-slate-600">Digite e clique em Confirmar para aplicar cada informação ao comentário. Campos não confirmados não alteram o texto.</p><p className="text-xs text-slate-600">Os dados disponíveis no processo são preenchidos automaticamente. Confira as informações antes de utilizar o texto.</p>
        {rendered.missing.length>0&&<div className="rounded border border-amber-300 bg-amber-50 p-3"><p className="mb-2 text-xs font-semibold text-amber-900">Informações pendentes ({rendered.missing.length})</p><div className="grid gap-2 sm:grid-cols-2">{pendingFields.map(key=><div key={key} className="min-w-0"><label className="block text-xs font-semibold" htmlFor={'field-'+key}>{key}</label><div className="mt-1 flex gap-1"><input id={'field-'+key} className="min-w-0 flex-1 rounded border bg-white px-2 py-1.5 text-sm" inputMode={isQuantity(key)?'numeric':isMoney(key)?'decimal':undefined} placeholder={isQuantity(key)?'05':isMoney(key)?'R$ 00.000,00':'Preencher'} value={draftOverrides[key]||''} onChange={e=>{setDraftOverrides(prev=>({...prev,[key]:e.target.value}));setConfirmedFields(prev=>({...prev,[key]:false}));}}/><button type="button" disabled={!draftOverrides[key]?.trim()} onClick={()=>confirmField(key)} className="rounded bg-indigo-600 px-2 py-1 text-xs font-semibold text-white disabled:opacity-40">Confirmar</button></div></div>)}</div></div>}
      </div>}
      {saveMessage&&<p role="status" className="px-5 py-2 text-xs font-semibold text-emerald-700">{saveMessage}</p>}
      {/* Caixa de Texto do Comentário Padronizado */}
      <div className="p-4 sm:p-5">
        {isEditing ? (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Edição Manual do Comentário:
            </label>
            <textarea
              value={
                activeCommentType === 'financial' ? financialText : activeCommentType === 'process'
                  ? customProcessComment
                  : customPaymentComment
              }
              onChange={(e) => {
                if (activeCommentType === 'financial') {setCustomFinancial(e.target.value);} else if (activeCommentType === 'process') {
                  setCustomProcessComment(e.target.value);
                } else {
                  setCustomPaymentComment(e.target.value);
                }
              }}
              rows={12}
              className="w-full font-mono text-xs p-3.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 leading-relaxed select-all"
            />
          </div>
        ) : (
          <div className="relative group">
            <pre className="font-mono text-[12px] bg-slate-900 text-emerald-300 p-4 rounded-xl overflow-x-auto whitespace-pre-wrap leading-relaxed shadow-inner border border-slate-800">
              {currentDisplayComment}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

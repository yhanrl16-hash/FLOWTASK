import React from 'react';
import {createPortal} from 'react-dom';
import {AlertCircle,CheckCircle2,X} from 'lucide-react';

export type CommentSaveFeedback={
 type:'success'|'error';
 message:string;
};

/** Confirma ações de salvamento; não confunde a atualização local com o commit no Firestore. */
export function commentSaveFeedback(success:boolean,processNumber:string):CommentSaveFeedback{
 return success
  ?{type:'success',message:`Comentário adicionado com sucesso ao processo ${processNumber}. A sincronização com o Firestore acontece separadamente.`}
  :{type:'error',message:'Não foi possível salvar o comentário no processo. Verifique sua permissão e tente novamente.'};
}

export function CommentSaveNotice({feedback,onClose}:{
 feedback:CommentSaveFeedback|null;
 onClose:()=>void;
}){
 if(!feedback)return null;
 const success=feedback.type==='success';
 const notice=<div
  role={success?'status':'alert'}
  aria-live={success?'polite':'assertive'}
  aria-atomic="true"
  className={`fixed top-4 right-4 left-4 z-[9999] ml-auto flex w-auto max-w-lg items-start gap-3 rounded-xl border-2 p-4 shadow-2xl sm:left-auto ${success
   ?'border-emerald-400 bg-emerald-950 text-emerald-50'
   :'border-rose-400 bg-rose-950 text-rose-50'}`}>
  {success?<CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-300" aria-hidden="true"/>
   :<AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-300" aria-hidden="true"/>}
  <div className="min-w-0 flex-1">
   <strong className={`block text-sm font-bold ${success?'text-emerald-300':'text-rose-300'}`} style={{color:success?'#6ee7b7':'#fda4af'}}>{success?'Comentário registrado':'Falha ao salvar comentário'}</strong>
   <p className="mt-1 break-words text-sm leading-5">{feedback.message}</p>
  </div>
  <button type="button" aria-label="Fechar confirmação do comentário" onClick={onClose}
   className="rounded-lg p-1 text-white hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
   <X className="h-5 w-5"/>
  </button>
 </div>;
 // Portal: o aviso usa a janela do navegador como referência, não o modal rolável.
 // Mantém fallback SSR para testes de renderização estática.
 return typeof document==='undefined'?notice:createPortal(notice,document.body);
}

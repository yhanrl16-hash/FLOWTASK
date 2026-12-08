import React, {useEffect, useRef} from 'react';
import type {ManagedAccessTarget} from '../../services/accountAccess';

export type RemovalTarget=(ManagedAccessTarget & {name:string})|{kind:'participant';name:string;participantId:string;updatedAt:string};

interface Props {
 target:RemovalTarget;
 confirmation:string;
 busy:boolean;
 error:string;
 onConfirmationChange:(value:string)=>void;
 onRemove:()=>void;
 onCancel:()=>void;
}

/** Explicit destructive confirmation; Firebase Cloud Function validates permissions again. */
export function AccountRemovalDialog({target,confirmation,busy,error,onConfirmationChange,onRemove,onCancel}:Props){
 const input=useRef<HTMLInputElement>(null);
 useEffect(()=>{input.current?.focus();},[]);
 const description=target.kind==='participant'?'Esta ação retira o cadastro operacional do diretório e impede novas atribuições. Não exclui uma eventual conta de login vinculada.':target.kind==='account'
  ? 'Esta ação exclui o usuário e seus convites/solicitações vinculados, além de solicitar a exclusão da identidade no Firebase Authentication.'
  : target.kind==='request'
   ? 'Esta ação exclui a solicitação de acesso e a identidade Firebase correspondente.'
   : 'Esta ação exclui o convite pendente e eventuais links de convite vinculados.';
 return <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/70 p-3" role="presentation">
  <section role="dialog" aria-modal="true" aria-labelledby="access-delete-title" aria-describedby="access-delete-description" className="max-h-[90vh] w-full max-w-xl overflow-y-auto space-y-3 rounded-xl border border-rose-400/50 bg-slate-950/95 p-5 text-slate-100 shadow-2xl shadow-black/60 backdrop-blur-xl">
   <h2 id="access-delete-title" className="font-bold text-slate-100">Confirmar remoção de acesso</h2>
   <p id="access-delete-description" className="text-sm text-slate-200">Usuário: <strong>{target.name}{target.kind!=='participant'?' ('+target.email+')':' (cadastro operacional)'}</strong>. {description} Não remove processos, auditorias ou documentos.</p>
   <label className="block text-sm font-semibold text-rose-200">Digite EXCLUIR para confirmar a remoção individual
    <input ref={input} className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-800 p-2 text-sm text-white focus:border-indigo-400 focus:outline-none" autoComplete="off" value={confirmation} onChange={e=>onConfirmationChange(e.target.value)} placeholder="EXCLUIR"/>
   </label>
   <div className="flex flex-wrap gap-3">
    <button type="button" disabled={busy||Boolean(error)||confirmation.trim()!=='EXCLUIR'} className="rounded bg-rose-700 px-4 py-2 text-sm font-bold text-white hover:bg-rose-600 disabled:opacity-50" onClick={onRemove}>Confirmar remoção</button>
    <button type="button" disabled={busy} className="rounded border border-slate-600 bg-slate-800 px-4 py-2 text-sm text-slate-100 hover:bg-slate-700" onClick={onCancel}>Cancelar</button>
   </div>
   {error&&<p role="alert" className="text-sm text-rose-300">Falha ao remover: {error}</p>}
  </section>
 </div>;
}

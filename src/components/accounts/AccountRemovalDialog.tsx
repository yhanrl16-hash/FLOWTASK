import React, {useEffect, useRef} from 'react';
import type {ManagedAccessTarget} from '../../services/accountAccess';

export type RemovalTarget=ManagedAccessTarget & {name:string};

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
 const description=target.kind==='account'
  ? 'Esta ação exclui o usuário e seus convites/solicitações vinculados, além de solicitar a exclusão da identidade no Firebase Authentication.'
  : target.kind==='request'
   ? 'Esta ação exclui a solicitação de acesso e a identidade Firebase correspondente.'
   : 'Esta ação exclui o convite pendente e eventuais links de convite vinculados.';
 return <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/70 p-3" role="presentation">
  <section role="dialog" aria-modal="true" aria-labelledby="access-delete-title" aria-describedby="access-delete-description" className="max-h-[90vh] w-full max-w-xl overflow-y-auto space-y-3 rounded-xl border-2 border-rose-300 bg-rose-50 p-5 shadow-2xl">
   <h2 id="access-delete-title" className="font-bold text-rose-900">Confirmar remoção de acesso</h2>
   <p id="access-delete-description" className="text-sm text-rose-900">Usuário: <strong>{target.name} ({target.email})</strong>. {description} Não remove processos, auditorias ou documentos.</p>
   <label className="block text-sm font-semibold text-rose-900">Digite EXCLUIR para confirmar a remoção individual
    <input ref={input} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900" autoComplete="off" value={confirmation} onChange={e=>onConfirmationChange(e.target.value)} placeholder="EXCLUIR"/>
   </label>
   <div className="flex flex-wrap gap-3">
    <button type="button" disabled={busy||confirmation.trim()!=='EXCLUIR'} className="rounded bg-rose-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50" onClick={onRemove}>Confirmar remoção</button>
    <button type="button" disabled={busy} className="rounded border border-slate-300 bg-white px-4 py-2 text-sm" onClick={onCancel}>Cancelar</button>
   </div>
   {error&&<p role="alert" className="text-sm text-rose-800">Falha ao remover: {error}</p>}
  </section>
 </div>;
}

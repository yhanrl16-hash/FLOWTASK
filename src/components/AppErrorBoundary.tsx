import React from 'react';
import {signalRenderFailure} from './TechnicalLogsPanel';
import {isStorageQuotaError,recoveryReloadUrl} from '../utils/appRecovery';

declare const __FLOWTASK_BUILD_REVISION__:string;

/** Falhas de renderização não podem deixar a interface inteiramente em branco.
 * Não altera autenticação, Firestore, cache nem dados do usuário. */
export class AppErrorBoundary extends React.Component<
 React.PropsWithChildren,
 {error:Error|null}
> {
 state:{error:Error|null}={error:null};
 static getDerivedStateFromError(error:Error){return {error};}
 componentDidCatch(error:Error,info:React.ErrorInfo){
  signalRenderFailure(error);
  console.error('FLOWTASK: falha ao renderizar a interface',error,info.componentStack);
 }
 render(){
  if(!this.state.error)return this.props.children;
  const quota=isStorageQuotaError(this.state.error);
  const revision=typeof __FLOWTASK_BUILD_REVISION__!=='undefined'?__FLOWTASK_BUILD_REVISION__:'local';
  return <main role="alert" className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-white">
   <section className="w-full max-w-xl space-y-4 rounded-2xl border border-rose-400/60 bg-slate-900 p-6 shadow-xl">
    <h1 className="text-xl font-bold">Não foi possível abrir o FLOWTASK</h1>
    <p className="text-sm text-slate-200">O aplicativo encontrou um erro de interface. Nenhum processo foi apagado por esta mensagem.</p>
    <p className="text-xs text-rose-200">Detalhes técnicos: {this.state.error.message||'Erro de renderização não identificado.'}</p>
    <p className="text-xs text-slate-400">Revisão da versão: {revision}</p>
    {quota&&<p className="text-sm text-amber-200">O navegador atingiu o limite de armazenamento local. Recarregue a versão atual sem limpar os dados do site. Aguarde a confirmação do Firestore antes de sair se houver gravações pendentes.</p>}
    <button type="button" onClick={()=>window.location.replace(recoveryReloadUrl(window.location.href))}
     className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950">Recarregar o FLOWTASK</button>
    <p className="text-xs text-slate-400">Se continuar, informe os detalhes acima ao administrador para identificar a causa sem excluir dados locais.</p>
   </section>
  </main>;
 }
}

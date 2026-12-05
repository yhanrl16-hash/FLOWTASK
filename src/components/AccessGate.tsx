import {useWallpaperSource} from '../hooks/useWallpaperSource';
import {FlowtaskLoading} from './FlowtaskLoading';
import {useSeasonalAppearance} from './SeasonalAppearance';
import {activeSeason, seasonalWallpaperUrl} from '../utils/seasonalThemes';
import {loadLayoutColors} from './LayoutThemeSettings';
import { HoloGlobe } from './holograms/HoloGlobe';
import { HoloProcesses } from './holograms/HoloProcesses';
import { HoloReports } from './holograms/HoloReports';
import { HoloSecurity } from './holograms/HoloSecurity';
import { HoloSettings } from './holograms/HoloSettings';
import { HoloClients } from './holograms/HoloClients';
import { HoloDocuments } from './holograms/HoloDocuments';
import { HoloAnalytics } from './holograms/HoloAnalytics';
import { HoloDeadlines } from './holograms/HoloDeadlines';
import { HoloAgreements } from './holograms/HoloAgreements';
import { HoloFinancial } from './holograms/HoloFinancial';
import { HoloAudit } from './holograms/HoloAudit';
import { APP_VERSION } from '../services/releaseNotes';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';
import { PolicyAcceptanceGate } from './PolicyAcceptanceGate';
import { FLOWTASK_POLICIES } from '../content/flowtaskPolicies';
import { hasAcceptedCurrentPolicy, registerPolicyAcceptance } from '../services/policyAcceptance';
import React,{createContext,useContext,useEffect,useState} from 'react';
import {onAuthStateChanged,sendEmailVerification} from 'firebase/auth';
import {auth} from '../services/googleAuth';
import {UsernamePasswordChangeGate} from './UsernamePasswordChangeGate';
import {usernameFromAuthEmail} from '../utils/usernameCredentials';
import {claimAccount,watchProfile,watchDepartments,watchDirectory,loginGoogle,exitAccount,completeUsernamePasswordChange} from '../services/accountAccess';
import {canAccess} from '../services/accessPolicy';
import {isFirestoreQuotaError,verifyBootstrapIdentity} from '../services/accessBootstrap';
import {QuotaContingencyWorkspace} from './QuotaContingencyWorkspace';
import type {AccountProfile,Department} from '../services/accessPolicy';
const Context=createContext<{profile:AccountProfile;users:AccountProfile[];departments:Department[]}|null>(null);
export const useAccess=()=>{const context=useContext(Context);if(!context)throw Error('Sessão autenticada necessária.');return context;};
export function AccessGate({children}:{children:React.ReactNode}){
 const [visualTheme,setVisualTheme]=useState(loadLayoutColors);
 useEffect(()=>{const refresh=()=>setVisualTheme(loadLayoutColors());window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh);},[]);
 const [profile,setProfile]=useState<AccountProfile|null>(null);const [departments,setDepartments]=useState<Department[]>([]);const [users,setUsers]=useState<AccountProfile[]>([]);const [waiting,setWaiting]=useState(true);const [error,setError]=useState('');const [message,setMessage]=useState('');const [version,setVersion]=useState(0);const [busy,setBusy]=useState(false);
 const [policyCheck,setPolicyCheck]=useState<{uid:string;status:'loading'|'accepted'|'pending'|'error';error?:string}>({uid:'',status:'loading'});
 const uid = auth.currentUser?.uid;
 const seasonalAppearance = useSeasonalAppearance(uid, policyCheck.status !== 'accepted');
 const [wallpaperClock, setWallpaperClock] = useState(() => new Date());
 useEffect(() => {
  if (policyCheck.status === 'accepted') return;
  const interval = window.setInterval(() => setWallpaperClock(new Date()), 15000);
  return () => window.clearInterval(interval);
 }, [policyCheck.status]);
 const season = seasonalAppearance.hidden ? undefined : activeSeason(wallpaperClock, seasonalAppearance.settings);
 const wallpaper = useWallpaperSource(seasonalWallpaperUrl(season, import.meta.env.BASE_URL) ?? visualTheme.wallpaper);
 const themeStyle = {
  '--ft-wallpaper': wallpaper ? `url("${wallpaper}")` : undefined,
  '--ft-card-opacity': (visualTheme.cardOpacity ?? 55) / 100,
  '--ft-primary': visualTheme.primary,
  '--ft-accent': visualTheme.accent,
  '--ft-sidebar': visualTheme.sidebar,
 } as React.CSSProperties;
 const [policyBusy,setPolicyBusy]=useState(false);
 const [mustChangePassword,setMustChangePassword]=useState(false);
 const [showLoginPolicies,setShowLoginPolicies]=useState(false);
 const [loginTermsAccepted,setLoginTermsAccepted]=useState(false);
 const [policyActionError,setPolicyActionError]=useState('');
 const [policyRetry,setPolicyRetry]=useState(0);
 const [policyWaitExpired,setPolicyWaitExpired]=useState(false);
 const [bootstrap,setBootstrap]=useState<{uid:string;status:'loading'|'verified'|'unavailable'}>({uid:'',status:'unavailable'});
 const quotaError=isFirestoreQuotaError(error)||(policyCheck.status==='error'&&isFirestoreQuotaError(policyCheck.error));
 useEffect(()=>{
  const user=auth.currentUser;
  if(!quotaError||!user?.emailVerified||mustChangePassword){setBootstrap({uid:'',status:'unavailable'});return;}
  let cancelled=false;
  setBootstrap({uid:user.uid,status:'loading'});
  const timer=window.setTimeout(()=>{cancelled=true;setBootstrap({uid:user.uid,status:'unavailable'});},8000);
  verifyBootstrapIdentity(user).then(verified=>{if(!cancelled&&auth.currentUser?.uid===user.uid)setBootstrap({uid:user.uid,status:verified?'verified':'unavailable'});}).catch(()=>{if(!cancelled)setBootstrap({uid:user.uid,status:'unavailable'});}).finally(()=>window.clearTimeout(timer));
  return()=>{cancelled=true;window.clearTimeout(timer);};
 },[quotaError,uid,mustChangePassword,version,policyRetry]);
 useEffect(()=>{let unsubscribeProfile=()=>{};let unsubscribeDepartments=()=>{};let cancelled=false;let generation=0;
 const stop=onAuthStateChanged(auth,async user=>{const current=++generation;unsubscribeProfile();unsubscribeDepartments();setProfile(null);setDepartments([]);setUsers([]);setWaiting(true);setError('');setMustChangePassword(false);if(!user){setWaiting(false);return;}
 try{const token=await user.getIdTokenResult(true);if(token.claims.ft_password_change_required===true){if(!cancelled&&current===generation){setMustChangePassword(true);setWaiting(false);}return;}if(!user.emailVerified)throw Error('Confirme seu e-mail para continuar.');const claimStatus=await claimAccount();if(claimStatus==='pending')throw Error('Solicitação de acesso enviada ao administrador. Aguarde a aprovação e clique em “Já confirmei / verificar acesso novamente”.');if(cancelled||current!==generation)return;unsubscribeProfile=watchProfile(user.uid,p=>{setProfile(p);setWaiting(false);},e=>{setError(e.message);setWaiting(false);});unsubscribeDepartments=watchDepartments(setDepartments,e=>{setError(e.message);setProfile(null);setWaiting(false);});}catch(e){if(!cancelled&&current===generation){setError(e instanceof Error?e.message:'Falha ao validar acesso.');setWaiting(false);}}});
 return()=>{cancelled=true;++generation;stop();unsubscribeProfile();unsubscribeDepartments();};},[version]);
 useEffect(()=>{
  const uid=profile?.id;
  if(!uid){setPolicyCheck({uid:'',status:'loading'});return;}
  if(uid!==auth.currentUser?.uid){setPolicyCheck({uid,status:'error',error:'A identidade autenticada não corresponde ao perfil carregado. Saia da conta e entre novamente com o e-mail autorizado. Se persistir, revise o UID em flowtaskAccounts e no Firebase Authentication.'});return;}
  let cancelled=false;
  setPolicyCheck({uid,status:'loading'});
  // Firestore pode deixar uma leitura pendente offline. Nunca liberar acesso
  // por timeout: exibir erro e permitir nova tentativa sem ignorar o aceite.
  const timeout=window.setTimeout(()=>{
   if(!cancelled){
    cancelled=true;
    setPolicyCheck({uid,status:'error',error:'A verificação das políticas demorou além do esperado. Confira sua conexão e as regras de leitura do Firestore, depois selecione Tentar novamente. Nenhum acesso foi liberado.'});
   }
  },15000);
  hasAcceptedCurrentPolicy(uid).then(accepted=>{
   if(!cancelled)setPolicyCheck({uid,status:accepted?'accepted':'pending'});
  }).catch(e=>{
   if(!cancelled)setPolicyCheck({uid,status:'error',error:e instanceof Error?e.message:'Falha ao consultar o aceite das políticas.'});
  }).finally(()=>window.clearTimeout(timeout));
  return()=>{cancelled=true;window.clearTimeout(timeout);};
 },[profile?.id,policyRetry]);
 useEffect(()=>{
  if(!profile?.id || policyCheck.uid!==profile.id || policyCheck.status!=='loading'){
   setPolicyWaitExpired(false);
   return;
  }
  setPolicyWaitExpired(false);
  const timer=window.setTimeout(()=>setPolicyWaitExpired(true),15000);
  return()=>window.clearTimeout(timer);
 },[profile?.id,policyCheck.uid,policyCheck.status,policyRetry]);
 useEffect(()=>{
  if(quotaError||!profile?.active || policyCheck.uid!==profile.id || policyCheck.status!=='accepted')return;
  return watchDirectory(profile.role==='Administrador',profile.department,setUsers,e=>setError(e.message),true);
 },[profile?.id,profile?.active,profile?.role,profile?.department,profile?.processPermissions,policyCheck.uid,policyCheck.status,quotaError]);
 const handlePolicyAcceptance=async()=>{
  const uid=profile?.id;
  if(!uid || uid!==auth.currentUser?.uid){setPolicyActionError('O perfil carregado não corresponde à sessão atual do Firebase. Clique em Verificar novamente para recarregar sua identidade; se persistir, saia e entre com a conta autorizada.');return;}
  setPolicyBusy(true);
  setPolicyActionError('');
  try{
   await registerPolicyAcceptance(uid);
   if(auth.currentUser?.uid===uid)setPolicyCheck({uid,status:'accepted'});
  }catch(e){
   setPolicyActionError(e instanceof Error?e.message:'Não foi possível registrar o aceite no Firebase. Solicite a publicação das regras do Firestore ao administrador.');
  }finally{setPolicyBusy(false);}
 };
 const action=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError('');setMessage('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Não foi possível concluir.');}finally{setBusy(false);}};
 if(waiting)return <main role="status" aria-live="polite" aria-label="Validando acesso ao FLOWTASK" data-season={season} style={themeStyle} className="ft-auth-scene flex min-h-screen items-center justify-center overflow-hidden px-5 text-white">
  <section className="ft-auth-loading-card w-full max-w-sm rounded-3xl border border-white/15 bg-white/10 px-6 py-5 text-center shadow-2xl backdrop-blur-sm">
    <FlowtaskLoading />
    <p className="text-xs font-semibold text-indigo-200">v{APP_VERSION}</p>
    <p className="mt-3 text-sm font-semibold text-indigo-100">Validando seu acesso...</p>
    <p className="mt-1 text-xs text-slate-300">Verificando autenticação e permissões do usuário.</p><a className="block rounded-lg border border-amber-400 px-3 py-2 text-center text-sm font-semibold" href="https://flowtask-guardian.yhanrl16.workers.dev/" target="_blank" rel="noopener noreferrer">Acesso emergencial Guardian (autorização separada)</a>
  </section>
</main>;
 if(mustChangePassword)return <UsernamePasswordChangeGate onComplete={async next=>{
   await completeUsernamePasswordChange(next);
   await exitAccount();
   setMessage('Senha atualizada. Use sua conta Google para entrar.');
  }} onLogout={exitAccount}/>;
 // A bootstrap record confirms identity only: never mount the protected App or AccessContext.
 if(quotaError&&auth.currentUser?.emailVerified&&bootstrap.uid===auth.currentUser.uid&&bootstrap.status==='verified')
  return <QuotaContingencyWorkspace key={auth.currentUser.uid} busy={busy} onRetry={()=>setVersion(v=>v+1)} onLogout={()=>void action(exitAccount)}/>;
 if(quotaError&&auth.currentUser?.emailVerified)return <main role="status" data-season={season} style={themeStyle} className="ft-auth-scene flex min-h-screen items-center justify-center p-6 text-white">
  <section className="w-full max-w-lg space-y-4 rounded-2xl border border-amber-300/40 bg-slate-950/90 p-6 shadow-xl">
   <p className="text-xs font-semibold text-amber-200">FLOWTASK · CONTINGÊNCIA</p>
   <h1 className="text-xl font-bold">Limite de utilização do Firestore atingido</h1>
   <p className="text-sm">Autenticação Firebase realizada. A autorização operacional ainda não pôde ser confirmada.</p>
   <p className="text-sm text-slate-200">{bootstrap.uid===auth.currentUser.uid&&bootstrap.status==='verified'?'Referência de identidade confirmada no Realtime Database.':bootstrap.uid===auth.currentUser.uid&&bootstrap.status==='loading'?'Consultando referência de identidade no Realtime Database…':'Referência de identidade de contingência indisponível.'}</p>
   <p className="text-xs text-slate-300">A referência não substitui o perfil ativo, o departamento, as permissões ou o aceite das políticas. Nenhum processo ou dado administrativo é liberado sem as verificações oficiais.</p><a className="block rounded-lg border border-amber-400 px-3 py-2 text-center text-sm font-semibold" href="https://flowtask-guardian.yhanrl16.workers.dev/" target="_blank" rel="noopener noreferrer">Acesso emergencial Guardian (autorização separada)</a>
   <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={()=>setVersion(v=>v+1)} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold">Verificar acesso novamente</button><button type="button" disabled={busy} onClick={()=>void action(exitAccount)} className="rounded-lg border border-slate-500 px-4 py-2 text-sm">Sair da conta</button></div>
  </section>
 </main>;
 if(canAccess(profile,Boolean(auth.currentUser?.emailVerified&&auth.currentUser?.email?.toLowerCase()===profile?.email),departments)&&!error){
  const policyStatus=policyCheck.uid===profile!.id?policyCheck.status:'loading';
  if(policyStatus==='loading')return <main role="status" aria-live="polite" aria-label="Validando acesso ao FLOWTASK" data-season={season} style={themeStyle} className="ft-auth-scene flex min-h-screen items-center justify-center overflow-hidden px-5 text-white">
   <section className="ft-auth-loading-card w-full max-w-sm rounded-3xl border border-white/15 bg-white/10 px-6 py-5 text-center shadow-2xl backdrop-blur-sm">
    <FlowtaskLoading />
    <p className="text-xs font-semibold text-indigo-200">v{APP_VERSION}</p>
    <p className="mt-3 text-sm font-semibold text-indigo-100">Validando seu acesso...</p>
    <p className="mt-1 text-xs text-slate-300">Verificando autenticação, permissões e aceite das políticas.</p>
   </section>
  </main>;
  if(policyStatus==='error')return <main role="alert" data-season={season} style={themeStyle} className="ft-auth-scene flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center text-white">
   <h2 className="text-lg font-bold">Não foi possível concluir a validação do acesso</h2>
   <p className="max-w-md rounded-lg border border-red-400/40 bg-red-950/40 p-3 text-sm text-red-100">{policyCheck.error || 'Não foi possível verificar as políticas. Tente novamente.'}</p>
   <p className="max-w-md text-xs text-slate-300">O acesso permanece bloqueado até a verificação segura das políticas.</p>
   <div className="flex flex-wrap justify-center gap-3">
    <button type="button" onClick={()=>{setPolicyActionError('');setPolicyRetry(v=>v+1);}} className="rounded-lg border border-indigo-400 bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600">Verificar novamente</button>
    <button type="button" onClick={()=>void exitAccount().catch(e=>setError(e instanceof Error?e.message:'Não foi possível sair.'))} className="rounded-lg border border-slate-500 bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">Sair da conta</button>
   </div>
  </main>;
  return policyStatus==='accepted'
   ? <Context.Provider value={{profile:profile!,users,departments}}>{children}</Context.Provider>
   : <PolicyAcceptanceGate key={profile!.id} email={profile!.email} busy={policyBusy} onAccept={handlePolicyAcceptance}
       onDecline={()=>{setPolicyActionError('');exitAccount().catch(e=>setPolicyActionError(String(e)));}}
       onRetry={()=>{setPolicyActionError('');setVersion(v=>v+1);setPolicyRetry(v=>v+1);}}
       error={policyActionError} />;
 }
 return <main data-season={season} style={themeStyle} className="ft-auth-scene relative flex min-h-screen flex-col items-center justify-center gap-4 overflow-x-hidden px-5 py-5 lg:h-screen lg:min-h-0 lg:overflow-hidden lg:justify-center lg:items-end lg:pr-[2%]">
 <style>{`@keyframes ftOrbit { to { transform:rotate(360deg) } } @keyframes ftIconPop { 0%,100% { opacity:.5; transform:translateY(0) scale(.94) } 50% { opacity:1; transform:translateY(-6px) scale(1.08) } } @keyframes ftScan { from { transform:translateX(-110%) } to { transform:translateX(240%) } } @media (prefers-reduced-motion:reduce) { .ft-orbit,.ft-icon-pop,.ft-scan { animation:none!important } }`}</style>
 <div className="pointer-events-none absolute inset-0 block overflow-hidden" aria-hidden="true">
 <div className="absolute inset-0 bg-transparent" />
 <div className="absolute left-[3%] top-1/2 aspect-square w-[min(440px,30vw)] -translate-y-1/2 opacity-90"><HoloGlobe size={440}/></div>
 <div className="absolute left-[34%] top-1/2 hidden w-[27%] -translate-y-1/2 grid-cols-4 gap-3 lg:grid">
 <div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 0s infinite`}}><HoloProcesses/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 0.18s infinite`}}><HoloReports/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 0.36s infinite`}}><HoloSecurity/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 0.54s infinite`}}><HoloSettings/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 0.72s infinite`}}><HoloClients/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 0.8999999999999999s infinite`}}><HoloDocuments/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 1.08s infinite`}}><HoloAnalytics/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 1.26s infinite`}}><HoloDeadlines/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 1.44s infinite`}}><HoloAgreements/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 1.6199999999999999s infinite`}}><HoloFinancial/></div>
<div className="ft-icon-pop flex aspect-square items-center justify-center rounded-xl border border-sky-300/25 bg-sky-200/10 p-2 shadow-[0_0_18px_rgba(56,189,248,.15)] backdrop-blur-sm" style={{animation:`ftIconPop 3s ease-in-out 1.7999999999999998s infinite`}}><HoloAudit/></div>
 </div></div>
 <style>{`@keyframes ftLoginEntrance { from { opacity:0; transform:translateY(22px) scale(.97) } to { opacity:1; transform:translateY(0) scale(1) } } @keyframes ftLoginDot { 0%,100% { opacity:.4; transform:skewX(-12deg) scale(.85) } 45% { opacity:1; transform:skewX(-12deg) scale(1.12) } } @keyframes ftLoginLogoFloat { 0%,100% { transform:translateY(0) } 50% { transform:translateY(-4px) } } @media (prefers-reduced-motion: reduce) { .ft-login-panel,.ft-login-logo,.ft-login-dot { animation:none!important } }`}</style>
 <section className="ft-login-panel ft-auth-glass relative z-10 w-full max-w-md space-y-4 rounded-2xl p-7 shadow-xl lg:w-[min(440px,36vw)] lg:max-w-none" style={{animation:'ftLoginEntrance .65s ease-out both'}}>
 <div className="flex items-center gap-2.5">
 <FlowtaskBrandMark size="lg"/>
 <h1 className="text-2xl text-blue-950"><span className="sr-only">Flowtask</span><span className="ft-brand-wordmark" aria-hidden="true"/></h1>
 </div><p className="text-xs font-medium text-slate-500">Gestão inteligente de processos <span className="ml-1 text-indigo-500">v{APP_VERSION}</span></p><h2 className="text-lg font-bold text-slate-800">{auth.currentUser?'Validação de acesso':'Entrar no sistema'}</h2><p className="text-xs text-slate-500">Use sua conta Google para acessar o Flowtask.</p>

 {!auth.currentUser&&<label className="flex items-start gap-2 text-xs leading-5 text-slate-700">
  <input type="checkbox" checked={loginTermsAccepted} onChange={e=>setLoginTermsAccepted(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-blue-800" aria-label="Li e estou de acordo com os termos e a política de privacidade" />
  <span>Li e estou de acordo com o <button type="button" onClick={()=>setShowLoginPolicies(true)} className="font-semibold text-blue-700 underline hover:text-blue-900">Termo de Uso e Política de Privacidade</button>.</span>
 </label>}
 <p className="text-xs text-slate-600">Em caso de indisponibilidade técnica, o Guardian possui autorização separada e não substitui as permissões normais.</p><a className="block rounded-lg border border-amber-400 px-3 py-2 text-center text-sm font-semibold" href="https://flowtask-guardian.yhanrl16.workers.dev/" target="_blank" rel="noopener noreferrer">Acesso emergencial Guardian (autorização separada)</a>{!auth.currentUser&&<button disabled={busy||!loginTermsAccepted} onClick={()=>action(loginGoogle)} className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60">Entrar com Google</button>}
 {auth.currentUser&&<div className="space-y-2"><p className="break-all text-xs text-slate-600">{usernameFromAuthEmail(auth.currentUser.email)?'Usuário: '+usernameFromAuthEmail(auth.currentUser.email):auth.currentUser.email}</p><button className="w-full rounded-lg bg-blue-700 p-3 text-sm font-bold text-white" onClick={()=>action(async()=>{await auth.currentUser?.reload();setVersion(v=>v+1);})}>Já confirmei / verificar acesso novamente</button>{!auth.currentUser.emailVerified&&<button className="text-xs text-blue-700" onClick={()=>action(async()=>{await sendEmailVerification(auth.currentUser!);setMessage('Verificação reenviada.');})}>Reenviar verificação</button>}<button className="block text-sm text-slate-600" onClick={()=>action(exitAccount)}>Sair / trocar conta</button></div>}

 {auth.currentUser&&<button type="button" onClick={()=>setShowLoginPolicies(true)} className="w-full rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-50">Ler Termos de Uso, Privacidade e Segurança</button>}
 {showLoginPolicies&&<div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/85 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="login-policy-title">
  <section className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white text-slate-900 shadow-2xl">
   <header className="flex items-center justify-between gap-4 border-b p-4">
    <h2 id="login-policy-title" className="text-lg font-bold">Termos de Uso, Privacidade e Segurança</h2>
    <button type="button" onClick={()=>setShowLoginPolicies(false)} aria-label="Fechar políticas" className="rounded border px-3 py-2 text-sm hover:bg-slate-100">Fechar</button>
   </header>
   <div className="space-y-4 overflow-y-auto p-4 sm:p-6">
    <p className="text-sm text-slate-600">Leia as políticas antes de entrar. A leitura nesta tela não registra aceite; a confirmação obrigatória acontece após a autenticação.</p>
    {FLOWTASK_POLICIES.map(section=><details key={section.id} className="rounded-lg border p-3">
     <summary className="cursor-pointer font-semibold">{section.title}</summary>
     <p className="mt-2 text-sm text-slate-500">{section.description}</p>
     {section.topics.map(topic=><article key={topic.heading} className="mt-4 space-y-2">
      <h3 className="text-sm font-bold">{topic.heading}</h3>
      {topic.paragraphs.map((paragraph,i)=><p key={i} className="text-sm leading-6">{paragraph}</p>)}
      {topic.bullets&&<ul className="list-disc space-y-1 pl-5 text-sm">{topic.bullets.map(bullet=><li key={bullet}>{bullet}</li>)}</ul>}
     </article>)}
    </details>)}
   </div>
   <footer className="border-t p-4 text-right"><button type="button" onClick={()=>setShowLoginPolicies(false)} className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-bold text-white">Voltar ao login</button></footer>
  </section>
 </div>}
 {profile&&departments.some(d=>d.id===profile.departmentId&&!d.active)&&<p role="alert" className="text-sm text-rose-700">Seu departamento está desativado. Contate o administrador.</p>}{profile&&!profile.active&&<p role="alert" className="text-sm text-rose-700">Usuário desativado. Contate o administrador.</p>}{error&&<p role="alert" className="break-words rounded bg-rose-50 p-3 text-xs text-rose-800">{error.includes('permission')||error.includes('Missing')?'Acesso indisponível. O administrador deve ativar o Firestore e publicar as regras de acesso do FLOWTASK. Nenhum acesso foi liberado.':error}</p>}{message&&<p role="status" className="text-xs text-emerald-700">{message}</p>}
 </section>
 <footer className="relative z-10 w-full shrink-0 px-4 text-center text-[11px] leading-relaxed text-slate-200 lg:absolute lg:bottom-5 lg:left-[3%] lg:w-[44%] lg:px-0 lg:text-left" aria-label="Autoria do FLOWTASK">
  <p className="font-semibold">FLOWTASK — Inteligência, inovação e eficiência na gestão de processos.</p>
  <p>© 2026 Yhan Lopes. Todos os direitos reservados sobre os elementos de sua titularidade.</p>
 </footer>
 </main>;
}


import React,{useState} from 'react';
import {LogOut,KeyRound,UserRound} from 'lucide-react';
import type {User} from '../types';
import {auth} from '../services/googleAuth';
import {exitAccount} from '../services/accountAccess';
import {usernameFromAuthEmail} from '../utils/usernameCredentials';
import {UsernamePasswordModal} from './UsernamePasswordModal';
import {OnlineUsersPanel} from './OnlineUsersPanel';
import type {PresenceLocation} from '../utils/presenceLocation';
export function AccountSessionPanel({user,location,visible,sync,onTheme,onNavigation}:{user:User;location:PresenceLocation;visible:boolean;sync:{ready:boolean;error:boolean;pending:number};onTheme:()=>void;onNavigation:()=>void}){
 const [password,setPassword]=useState(false);
 return <section hidden={!visible} className="ft-account-session space-y-4 rounded-xl border border-slate-600 bg-slate-900 p-4 text-white" aria-label="Minha conta e sessão">
   <h2 className="text-lg font-bold">Minha conta</h2>
   <div className="flex items-center gap-3">{user.avatar?<img className="h-12 w-12 rounded-full object-cover" src={user.avatar} alt=""/>:<UserRound size={36}/>}<div><p className="font-semibold">{user.name}</p><p className="text-sm">{user.department}{user.jobTitle?' · '+user.jobTitle:''}</p><p className="text-xs">{user.role} · Sessão autenticada</p></div></div>
   <p className="text-xs">O perfil e as permissões são definidos pelo administrador.</p>
   <div className="flex flex-wrap gap-2"><button type="button" onClick={onTheme} className="rounded border px-3 py-2 text-xs">Preferências de aparência</button><button type="button" onClick={onNavigation} className="rounded border px-3 py-2 text-xs">Preferências de navegação</button>{usernameFromAuthEmail(auth.currentUser?.email)&&<button type="button" onClick={()=>setPassword(true)} className="flex items-center gap-2 rounded border px-3 py-2 text-xs"><KeyRound size={15}/>Alterar minha senha</button>}<button type="button" onClick={()=>void exitAccount()} className="flex items-center gap-2 rounded border border-rose-400 px-3 py-2 text-xs text-rose-200"><LogOut size={15}/>Sair da conta</button></div>
   <div className="flex flex-wrap items-center gap-3"><OnlineUsersPanel currentUser={user} location={location}/><div className="text-xs"><strong>Base compartilhada · Firestore</strong><p>{sync.error?'Falha de sincronização':sync.ready?'Processos e etapas confirmados':'Aguardando confirmação'} · Gravações pendentes: {sync.pending}</p></div></div>
   {visible&&password&&<UsernamePasswordModal onClose={()=>setPassword(false)}/>}
 </section>;
}

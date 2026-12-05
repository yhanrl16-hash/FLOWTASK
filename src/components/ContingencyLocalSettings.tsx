import React,{useState} from 'react';
import {getAuth} from 'firebase/auth';
import {LayoutThemeSettings,loadLayoutColors,LAYOUT_COLORS_KEY,DEFAULT_LAYOUT_COLORS,validWallpaper,type LayoutColors} from './LayoutThemeSettings';
import {AppearanceLivePreview} from './AppearanceLivePreview';
import {NavigationStudio} from './NavigationStudio';
import {normalizeDesignTheme} from '../utils/designStudioThemes';
import {persistThemePreview,type ThemePreview} from '../utils/designStudioPreview';
import {readNavigation,saveNavigation,normalizeNavigation,primaryNavigationOrder,type NavigationPrefs} from '../utils/navigationStudio';
import {readSidebarOrder} from '../utils/sidebarOrder';
import {auditThemeContrast} from '../utils/themeContrastAudit';
import {getPrimaryNavigationItems} from './Sidebar';

/** Reuse only the existing browser-local visual editors. Never mount the
 * operational App, access context, remote settings or cached process data. */
export function ContingencyLocalSettings(){
 // The existing AccessGate remains the only entry into this workspace.
 // Read the already authenticated identity solely to scope local preferences.
 const user=getAuth().currentUser;
 if(!user?.emailVerified)return <p role="alert">Sessão não confirmada. Entre novamente.</p>;
 return <LocalSettingsEditor key={user.uid} uid={user.uid}/>;
}
function LocalSettingsEditor({uid}:{uid:string}){
 const [tab,setTab]=useState<'appearance'|'navigation'>('appearance');
 const [saved,setSaved]=useState(loadLayoutColors);
 const [preview,setPreview]=useState<ThemePreview|null>(null);
 const [compare,setCompare]=useState(false);
 const [navSaved,setNavSaved]=useState(()=>readNavigation(uid,readSidebarOrder(uid)));
 const [navPreview,setNavPreview]=useState<NavigationPrefs|null>(null);
 const [protocol,setProtocol]=useState<0|1>(0);
 const [notice,setNotice]=useState('');
 const theme=preview&&!compare?preview.value:saved;
 const navigation=navPreview??navSaved;
 function previewTheme(value:LayoutColors,version:0|1=0){
  const safe=normalizeDesignTheme({...value,wallpaper:validWallpaper(value.wallpaper)?value.wallpaper:undefined},DEFAULT_LAYOUT_COLORS);
  setPreview(JSON.stringify(safe)===JSON.stringify(saved)?null:{value:safe,protocol:version});setCompare(false);setNotice('');
 }
 function applyTheme(){
  if(!preview||auditThemeContrast(preview.value).length)return;
  try{
   const result=persistThemePreview(localStorage,LAYOUT_COLORS_KEY,saved,preview);
   setSaved(preview.value);setPreview(null);setCompare(false);
   setNotice(result.historySaved?'Aparência salva neste navegador. Será carregada também no FLOWTASK normal.':'Aparência salva; histórico local indisponível.');
  }catch{setNotice('Não foi possível salvar a aparência. A prévia continua ativa.');}
 }
 function applyNav(){
  if(!navPreview)return;
  try{
   const history=saveNavigation(uid,navSaved,navPreview,protocol);
   setNavSaved(navPreview);setNavPreview(null);setProtocol(0);
   setNotice(history?'Navegação salva para sua conta neste navegador.':'Navegação salva; histórico local indisponível.');
  }catch{setNotice('Não foi possível salvar a navegação. A prévia continua ativa.');}
 }
 const items=getPrimaryNavigationItems();
 return <section className="space-y-4" aria-label="Configurações locais sem Firestore">
  <header className="rounded-xl border border-slate-600 p-4">
   <h2 className="text-lg font-bold">Configurações locais</h2>
   <p className="mt-1 text-sm">Os editores abaixo usam somente preferências visuais do navegador. Ao aplicar, o sistema normal lerá as mesmas configurações. Nenhum dado de processo, usuário, permissão ou configuração compartilhada é carregado ou alterado.</p>
   <p className="mt-1 text-xs">A prévia usa exemplos de interface sem dados reais. A aparência é local ao navegador; a navegação é local por UID. Não há sincronização entre dispositivos.</p>
  </header>
  <nav className="flex flex-wrap gap-2" aria-label="Seções de configurações locais">
   <button type="button" className="rounded-lg border border-slate-500 px-4 py-2 text-sm" aria-pressed={tab==='appearance'} onClick={()=>setTab('appearance')}>Design Studio</button>
   <button type="button" className="rounded-lg border border-slate-500 px-4 py-2 text-sm" aria-pressed={tab==='navigation'} onClick={()=>setTab('navigation')}>Navigation Studio</button>
  </nav>
  <div role="status" className="text-sm">{notice}</div>
  <div hidden={tab!=='appearance'}>
   <LayoutThemeSettings value={saved} preview={preview} onPreview={previewTheme} onApply={applyTheme} onDiscard={()=>{setPreview(null);setCompare(false);setNotice('Prévia descartada.');}} compareSaved={compare} onCompare={()=>setCompare(v=>!v)} seasonal={<p className="text-sm">O calendário sazonal compartilhado depende do Firestore e não está disponível em contingência.</p>}/>
   <AppearanceLivePreview value={theme}/>
  </div>
  <div hidden={tab!=='navigation'}>
   <NavigationStudio value={navigation} uid={uid} stages={[]} isAdmin={false} dirty={navPreview!==null} onPreview={(value,next=0)=>{setNavPreview(normalizeNavigation(value));setProtocol(next);setNotice('');}} onApply={applyNav} onDiscard={()=>{setNavPreview(null);setProtocol(0);setNotice('Prévia descartada.');}}/>
   <section className="mt-4 rounded-xl border border-slate-500 p-4" aria-label="Prévia da ordem de navegação">
    <h3 className="font-semibold">Prévia da navegação · sem dados reais</h3>
    <p className="text-xs">Modo: {navigation.sidebar} · Contadores: {navigation.showCounts?'visíveis quando confirmados':'ocultos'}</p>
    <div className="mt-3 flex flex-wrap gap-2">{primaryNavigationOrder(navigation.order.main).map(id=><span key={id} className="rounded border border-slate-500 px-3 py-2 text-xs">{items.find(item=>item.id===id)?.label||id}</span>)}</div>
   </section>
  </div>
 </section>;
}

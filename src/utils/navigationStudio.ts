import type {SidebarOrder} from './sidebarOrder';
export const NAV_GROUPS=[['work','Workspace'],['process','Gestão de processos'],['flow','Fluxo operacional'],['control','Gestão e controle'],['admin','Administração'],['integrations','Integrações']] as const;
export const TOP_TOOLS=[['create','Criar novo'],['online','Usuários online'],['sync','Sincronização'],['events','Eventos do dia'],['theme','Temas'],['clock','Data e hora'],['favorites','Favoritos']] as const;
export type DockPrefs={expand:boolean;zoom:boolean;indicator:boolean;autoHide:boolean;speed:number};
export const DEFAULT_DOCK:DockPrefs={expand:true,zoom:true,indicator:true,autoHide:false,speed:300};
export type NavigationPrefs={dockLayoutV2?:boolean;sidebar:'expanded'|'compact'|'minimal'|'floating'|'dock';dock?:DockPrefs;topbar:'full'|'compact'|'minimal'|'focus';order:SidebarOrder;groups:string[];groupNames:Record<string,string>;hidden:string[];favorites:string[];topHidden:string[];topOrder:string[];expanded:string[];autoCollapse:boolean;autoExpand:boolean;rememberGroups:boolean;showCounts:boolean;hideZero:boolean;showFavorites:boolean;shortcuts:boolean;breadcrumb:boolean};
export const DEFAULT_NAV:NavigationPrefs={dockLayoutV2:true,sidebar:'dock',dock:DEFAULT_DOCK,topbar:'full',order:{},groups:NAV_GROUPS.map(g=>g[0]),groupNames:{},hidden:[],favorites:[],topHidden:['clock','favorites'],topOrder:TOP_TOOLS.map(t=>t[0]),expanded:['work','process','flow'],autoCollapse:false,autoExpand:true,rememberGroups:true,showCounts:true,hideZero:true,showFavorites:true,shortcuts:true,breadcrumb:true};
const strings=(v:unknown)=>Array.isArray(v)?[...new Set(v.filter((x):x is string=>typeof x==='string'&&x.length<200))].slice(0,200):[];
export const PROTECTED_NAV=['dashboard','advanced_settings'];
// Edits remain in the settings hub; stale sidebar favorites cannot recreate duplicates.
const SETTINGS_SHORTCUTS=new Set(['appearance','navigation','stages','accounts','imports']);
export function normalizeNavigation(v:unknown,legacy:SidebarOrder={}):NavigationPrefs{
 const a=(v&&typeof v==='object'?v:{}) as Partial<NavigationPrefs>;
 const p={...DEFAULT_NAV,...a};
 const names:Record<string,string>={};
 for(const [id] of NAV_GROUPS){const n=a.groupNames?.[id];if(typeof n==='string'&&n.trim())names[id]=n.trim().slice(0,45);}
 return {...p,dockLayoutV2:true,dock:normalizeDock(a.dock),sidebar:['expanded','compact','minimal','floating','dock'].includes(p.sidebar)?p.sidebar:'expanded',topbar:['full','compact','minimal','focus'].includes(p.topbar)?p.topbar:'full',order:{main:strings(a.order?.main??legacy.main),workspace:strings(a.order?.workspace??legacy.workspace)},groups:[...new Set([...strings(p.groups).filter(id=>NAV_GROUPS.some(g=>g[0]===id)),...DEFAULT_NAV.groups])],groupNames:names,hidden:strings(p.hidden).filter(id=>!PROTECTED_NAV.includes(id)),favorites:strings(p.favorites).filter(id=>!SETTINGS_SHORTCUTS.has(id)),topHidden:strings(p.topHidden).filter(id=>TOP_TOOLS.some(t=>t[0]===id)),topOrder:[...new Set([...strings(p.topOrder).filter(id=>TOP_TOOLS.some(t=>t[0]===id)),...DEFAULT_NAV.topOrder])],expanded:strings(p.expanded).filter(id=>NAV_GROUPS.some(g=>g[0]===id)),autoCollapse:p.autoCollapse===true,autoExpand:p.autoExpand!==false,rememberGroups:p.rememberGroups!==false,showCounts:p.showCounts!==false,hideZero:p.hideZero!==false,showFavorites:p.showFavorites!==false,shortcuts:p.shortcuts!==false,breadcrumb:p.breadcrumb!==false};
}
export const navigationKey=(uid:string)=>'flowtask:navigation-studio:v1:'+encodeURIComponent(uid);
export function readNavigation(uid:string,legacy:SidebarOrder={}):NavigationPrefs{try{const old=JSON.parse(localStorage.getItem(navigationKey(uid))||'null');const safe=normalizeNavigation(old,legacy);return old&&!old.dockLayoutV2?{...safe,sidebar:'dock'}:safe;}catch{return normalizeNavigation(null,legacy);}}
export function readNavigationHistory(uid:string):{at:string;protocol:0|1;before:NavigationPrefs;after:NavigationPrefs}[]{try{const rows=JSON.parse(localStorage.getItem(navigationKey(uid)+':history')||'[]');return Array.isArray(rows)?rows.filter(r=>r&&r.before&&r.after&&typeof r.at==='string').slice(0,20):[];}catch{return [];}}
export function saveNavigation(uid:string,before:NavigationPrefs,after:NavigationPrefs,protocol:0|1=0){
 const safe=normalizeNavigation(after);localStorage.setItem(navigationKey(uid),JSON.stringify(safe));
 try{localStorage.setItem(navigationKey(uid)+':history',JSON.stringify([{at:new Date().toISOString(),protocol,before,after:safe},...readNavigationHistory(uid)].slice(0,20)));return true;}catch{return false;}
}
export function navigationGroup(id:string){if(['calendar','notes','workspace'].includes(id))return 'work';if(['all_tasks','my_tasks','correction','overdue','completed'].includes(id)||id.startsWith('category:'))return 'process';if(['conference','approvals','payments','archive'].includes(id))return 'flow';if(['reports','audit','simulation','comment_generator','installment_maintenance'].includes(id))return 'control';if(id==='sheets'||id==='imports')return 'integrations';return 'admin';}
export const normalizeNavSearch=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export function normalizeDock(value:unknown):DockPrefs{
 const v=(value&&typeof value==='object'?value:{}) as Partial<DockPrefs>;
 return {expand:v.expand!==false,zoom:v.zoom!==false,indicator:v.indicator!==false,autoHide:v.autoHide===true,speed:typeof v.speed==='number'&&Number.isFinite(v.speed)?Math.min(700,Math.max(100,v.speed)):300};
}

/** Primary navigation is intentionally flat. Internal route IDs stay compatible
 * with deep links, presence, search, process actions and saved session drafts. */
export const PRIMARY_NAV_IDS=['dashboard','calendar','all_tasks','conference','correction','approvals','payments','archive','simulation','advanced_settings'] as const;
export type PrimaryNavId=typeof PRIMARY_NAV_IDS[number];
export function primaryNavigationId(id:string):PrimaryNavId{
 if(id==='dashboard'||id==='reports')return 'dashboard';
 if(['calendar','notes','workspace','flowcharts'].includes(id))return 'calendar';
 if(['all_tasks','my_tasks','overdue'].includes(id)||id.startsWith('category:'))return 'all_tasks';
 if(['simulation','comment_generator','installment_maintenance'].includes(id))return 'simulation';
 if(id==='payments'||id==='archive')return id;
 if(id==='conference'||id==='correction'||id==='approvals')return id;
 if(id==='completed')return 'all_tasks';
 return 'advanced_settings';
}
export function primaryNavigationOrder(order:readonly string[]=[]):PrimaryNavId[]{
 if(!order.includes('calendar'))return [...PRIMARY_NAV_IDS]; // legacy groups did not contain the Workspace route
 const ids=order.filter(id=>(PRIMARY_NAV_IDS as readonly string[]).includes(id));
 if(!ids.includes('correction')&&ids.includes('conference'))ids.splice(ids.indexOf('conference')+1,0,'correction');
 return [...new Set(['dashboard' as PrimaryNavId,...ids as PrimaryNavId[],...PRIMARY_NAV_IDS])];
}

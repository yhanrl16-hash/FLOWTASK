export type DashboardGroupId='categories'|'status';
export const DEFAULT_DASHBOARD_GROUP_ORDER:DashboardGroupId[]=['categories','status'];
const storageKey=(userId:string)=>'flowtask:dashboard-group-order:'+encodeURIComponent(userId);
function validOrder(value:unknown):value is DashboardGroupId[]{
 return Array.isArray(value)&&value.length===2&&value.includes('categories')&&value.includes('status');
}
export function normalizeDashboardGroupOrder(value:unknown):DashboardGroupId[]{
 return validOrder(value)?[...value]:[...DEFAULT_DASHBOARD_GROUP_ORDER];
}
export function loadDashboardGroupOrder(userId:string):DashboardGroupId[]{
 if(!userId||typeof window==='undefined')return [...DEFAULT_DASHBOARD_GROUP_ORDER];
 try{return normalizeDashboardGroupOrder(JSON.parse(window.localStorage.getItem(storageKey(userId))||'null'));}
 catch{return [...DEFAULT_DASHBOARD_GROUP_ORDER];}
}
export function saveDashboardGroupOrder(userId:string,order:DashboardGroupId[]):void{
 if(!userId||typeof window==='undefined')return;
 try{window.localStorage.setItem(storageKey(userId),JSON.stringify(normalizeDashboardGroupOrder(order)));}catch{/* Preferência local indisponível: manter a ordem em memória. */}
}
export function moveDashboardGroup(order:DashboardGroupId[],group:DashboardGroupId,direction:-1|1):DashboardGroupId[]{
 const current=normalizeDashboardGroupOrder(order),from=current.indexOf(group),to=from+direction;
 if(from<0||to<0||to>=current.length)return current;
 const next=[...current];[next[from],next[to]]=[next[to],next[from]];
 return next;
}

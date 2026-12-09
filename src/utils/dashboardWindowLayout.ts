/**
 * Grade compartilhada: ordem global, largura, altura e bloqueio por janela.
 * Coordenadas livres legadas são ignoradas para impedir sobreposição.
 */
export type DashboardWindowPosition={order?:number;locked:boolean;columns?:number;rows?:number;groupOrder?:number};
export type DashboardWindowLayout=Record<string,DashboardWindowPosition>;
const validId=/^[a-z][a-z0-9-]{0,63}$/;

export function normalizeDashboardWindowLayout(value:unknown):DashboardWindowLayout{
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 const result:DashboardWindowLayout={};
 for(const [id,position] of Object.entries(value)){
  if(!validId.test(id)||Object.keys(result).length>=100)continue;
  if(!position||typeof position!=='object'||Array.isArray(position))continue;
  const item=position as Record<string,unknown>;
  if(typeof item.locked!=='boolean')continue;
  const order=typeof item.order==='number'&&Number.isInteger(item.order)&&item.order>=0&&item.order<100?item.order:undefined;
  const columns=typeof item.columns==='number'&&Number.isInteger(item.columns)&&item.columns>=1&&item.columns<=12?item.columns:undefined;
  const rows=typeof item.rows==='number'&&Number.isInteger(item.rows)&&item.rows>=3&&item.rows<=60?item.rows:undefined;
  const groupOrder=typeof item.groupOrder==='number'&&Number.isInteger(item.groupOrder)&&item.groupOrder>=0&&item.groupOrder<100?item.groupOrder:undefined;
  result[id]={locked:item.locked,...(groupOrder===undefined?{}:{groupOrder}),...(order===undefined?{}:{order}),...(columns===undefined?{}:{columns}),...(rows===undefined?{}:{rows})};
 }
 return result;
}
export function setDashboardWindowPosition(layout:DashboardWindowLayout,id:string,patch:Partial<DashboardWindowPosition>):DashboardWindowLayout{
 if(!validId.test(id))return layout;
 const current=layout[id]||{locked:false};
 return normalizeDashboardWindowLayout({...layout,[id]:{...current,...patch}});
}

/** Ordena as janelas da grade ou grupo fornecido. */
export function sortedDashboardSiblings(ids:string[],layout:DashboardWindowLayout):string[]{
 return ids.map((id,i)=>({id,i,order:layout[id]?.order??i}))
  .sort((a,b)=>a.order-b.order||a.i-b.i)
  .map(item=>item.id);
}
export function moveDashboardWindowInGrid(layout:DashboardWindowLayout,ids:string[],id:string,direction:-1|1):DashboardWindowLayout{
 if(layout[id]?.locked)return layout;
 const ordered=sortedDashboardSiblings(ids,layout);
 const from=ordered.indexOf(id),to=from+direction;
 if(from<0||to<0||to>=ordered.length||layout[ordered[to]]?.locked)return layout;
 [ordered[from],ordered[to]]=[ordered[to],ordered[from]];
 const updated={...layout};
 for(const [order,key] of ordered.entries())updated[key]={...layout[key],locked:layout[key]?.locked||false,order};
 return normalizeDashboardWindowLayout(updated);
}

/** Move across all visible windows without changing the locked order slots. */
export function placeDashboardWindow(layout:DashboardWindowLayout,ids:string[],id:string,target:string):DashboardWindowLayout{
 if(id===target||layout[id]?.locked||layout[target]?.locked)return layout;
 const ordered=sortedDashboardSiblings(ids,layout),from=ordered.indexOf(id),to=ordered.indexOf(target);
 if(from<0||to<0)return layout;
 const movable=ordered.filter(key=>!layout[key]?.locked);
 const source=movable.indexOf(id),destination=movable.indexOf(target);
 movable.splice(destination,0,movable.splice(source,1)[0]);
 let index=0;const next={...layout};
 ordered.map(key=>layout[key]?.locked?key:movable[index++]).forEach((key,order)=>{next[key]={...layout[key],locked:layout[key]?.locked||false,order};});
 return normalizeDashboardWindowLayout(next);
}
export function resizeDashboardWindow(layout:DashboardWindowLayout,id:string,columns:number,rows:number):DashboardWindowLayout{
 if(layout[id]?.locked||!Number.isFinite(columns)||!Number.isFinite(rows))return layout;
 return setDashboardWindowPosition(layout,id,{columns:Math.max(1,Math.min(12,Math.round(columns))),rows:Math.max(3,Math.min(60,Math.round(rows)))});
}

/** Global grid preferences from PRs 635/637 must not override restored native groups. Keep locks; use only explicitly saved group orders. */
export function groupedDashboardLayout(layout:DashboardWindowLayout):DashboardWindowLayout{
 return Object.fromEntries(Object.entries(normalizeDashboardWindowLayout(layout)).map(([id,v])=>[id,{locked:v.locked,...(v.groupOrder===undefined?{}:{order:v.groupOrder,groupOrder:v.groupOrder})}]));
}

export const DASHBOARD_ROTATION_MS=30000;
export function rotateIndicators<T>(items:readonly T[],offset:number):T[]{
 if(!items.length)return [];
 const start=((Math.trunc(offset)%items.length)+items.length)%items.length;
 return [...items.slice(start),...items.slice(0,start)];
}
/** Temporary visual order only; locked and fixed slots remain where the shared layout placed them. */
export function rotatedDashboardSiblings(ids:string[],layout:DashboardWindowLayout,offset:number,fixed:ReadonlySet<string>=new Set()){
 const ordered=sortedDashboardSiblings(ids,layout);
 const isFixed=(id:string)=>fixed.has(id)||Boolean(layout[id]?.locked);
 const movable=rotateIndicators(ordered.filter(id=>!isFixed(id)),offset);
 let index=0;return ordered.map(id=>isFixed(id)?id:movable[index++]);
}

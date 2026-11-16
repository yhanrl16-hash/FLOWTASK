/**
 * Grid de janelas do Dashboard: apenas ordem em posições predefinidas e bloqueio.
 * Layout legado com coordenadas x/y é intencionalmente ignorado: não há posição livre.
 */
export type DashboardWindowPosition={order?:number;locked:boolean};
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
  result[id]=order===undefined?{locked:item.locked}:{order,locked:item.locked};
 }
 return result;
}
export function setDashboardWindowPosition(layout:DashboardWindowLayout,id:string,patch:Partial<DashboardWindowPosition>):DashboardWindowLayout{
 if(!validId.test(id))return layout;
 const current=layout[id]||{locked:false};
 return normalizeDashboardWindowLayout({...layout,[id]:{...current,...patch}});
}

/** A ordem é relativa apenas às janelas irmãs da mesma linha/grade de layout. */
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
 for(const [order,key] of ordered.entries())updated[key]={locked:layout[key]?.locked||false,order};
 return normalizeDashboardWindowLayout(updated);
}

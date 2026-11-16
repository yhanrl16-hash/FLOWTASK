/**
 * Layout compartilhado do Dashboard: apenas posição e bloqueio visual.
 * Não modifica tarefas, etapas, permissões, SLA ou cartões financeiros.
 */
export type DashboardWindowPosition={x:number;y:number;locked:boolean};
export type DashboardWindowLayout=Record<string,DashboardWindowPosition>;

const validId=/^[a-z][a-z0-9-]{0,63}$/;
const MAX_OFFSET=6000;
const clamp=(value:number)=>Math.max(-MAX_OFFSET,Math.min(MAX_OFFSET,Math.round(value)));

export function normalizeDashboardWindowLayout(value:unknown):DashboardWindowLayout{
  if(!value||typeof value!=='object'||Array.isArray(value))return {};
  const result:DashboardWindowLayout={};
  for(const [id,position] of Object.entries(value)){
    if(!validId.test(id)||Object.keys(result).length>=100)continue;
    if(!position||typeof position!=='object'||Array.isArray(position))continue;
    const item=position as Record<string,unknown>;
    if(typeof item.x!=='number'||!Number.isFinite(item.x)||
       typeof item.y!=='number'||!Number.isFinite(item.y)||
       typeof item.locked!=='boolean')continue;
    result[id]={x:clamp(item.x),y:clamp(item.y),locked:item.locked};
  }
  return result;
}

export function setDashboardWindowPosition(
  layout:DashboardWindowLayout,id:string,patch:Partial<DashboardWindowPosition>
):DashboardWindowLayout{
  if(!validId.test(id))return layout;
  const current=layout[id]||{x:0,y:0,locked:false};
  return normalizeDashboardWindowLayout({...layout,[id]:{...current,...patch}});
}

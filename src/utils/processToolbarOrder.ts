/** Display-only preferences: no process data or permission changes. */
export const PROCESS_TOOL_LABELS = {
 identity:'Editar nome e número', export:'Exportar relatório completo', archive:'Gerenciar arquivamento',
 info:'Informações do processo', actions:'Funções auxiliares', appearance:'Aparência e transparência',
 layout:'Organizar botões e abas', immersion:'Modo de imersão', minimize:'Minimizar processo', close:'Fechar processo',
} as const;
export const PROCESS_TAB_LABELS = {
 resumo:'Resumo e dados do cliente', distrato:'Distrato', admin:'Cancelamento administrativo',
 revisao:'Revisão do processo', documentos:'Documentos', etapas:'Etapas, timers e histórico',
 maintenance:'Manutenção de parcelas', acordo:'Acordo judicial', comentarios:'Comentários',
 pendencias:'Pendências', aprovacao:'Aprovação do processo', pagamento:'Controle de pagamento',
} as const;
export const DEFAULT_TOOL_ORDER=Object.keys(PROCESS_TOOL_LABELS);
export const DEFAULT_TAB_ORDER=Object.keys(PROCESS_TAB_LABELS);
export type ToolbarOrder={tools:string[];tabs:string[]};
export function normalizeToolbarOrder(saved:unknown,defaults:readonly string[]):string[]{
 const valid=Array.isArray(saved)?saved.filter((id):id is string=>typeof id==='string'&&defaults.includes(id)):[];
 return [...new Set([...valid,...defaults])];
}
export function normalizeProcessToolbar(value:unknown):ToolbarOrder{
 const v=value&&typeof value==='object'?value as Partial<ToolbarOrder>:{};
 return {tools:normalizeToolbarOrder(v.tools,DEFAULT_TOOL_ORDER),tabs:normalizeToolbarOrder(v.tabs,DEFAULT_TAB_ORDER)};
}
export function moveToolbarItem(order:readonly string[],id:string,direction:-1|1):string[]{
 const result=[...order],index=result.indexOf(id),next=index+direction;
 if(index>=0&&next>=0&&next<result.length)[result[index],result[next]]=[result[next],result[index]];
 return result;
}
export function splitToolbar<T>(items:readonly T[]):[T[],T[]]{
 const half=Math.ceil(items.length/2);
 return [items.slice(0,half),items.slice(half)];
}
const key=(uid:string)=>'flowtask:process-toolbar:v1:'+encodeURIComponent(uid);
export function readProcessToolbar(uid:string):ToolbarOrder{
 try{return normalizeProcessToolbar(uid&&typeof window!=='undefined'?JSON.parse(window.localStorage.getItem(key(uid))||'null'):null);}
 catch{return normalizeProcessToolbar(null);}
}
export function saveProcessToolbar(uid:string,value:ToolbarOrder):boolean{
 try{if(!uid||typeof window==='undefined')return false;window.localStorage.setItem(key(uid),JSON.stringify(normalizeProcessToolbar(value)));return true;}
 catch{return false;}
}

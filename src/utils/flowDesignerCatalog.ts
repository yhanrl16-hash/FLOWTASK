import type {Stage} from '../types';
export const STANDARD_STAGE_GROUPS=[
 {id:'processes',label:'Processos'},{id:'approvals',label:'Aprovação'},{id:'payments',label:'Controle de Pagamento & Liquidação'},{id:'archive',label:'Arquivo'},{id:'completed',label:'Finalizados'}
] as const;
export const STAGE_FIELD_LABELS:Partial<Record<keyof Stage,string>>={name:'Nome',order:'Posição',color:'Cor',sidebarGroup:'Categoria principal',sidebarGroups:'Categorias adicionais',dockDestination:'Destino do contador do Dock',isInitial:'Etapa inicial',isApprovalStage:'Aprovação',isPaymentStage:'Pagamento',isFinal:'Finalização',isCanceled:'Cancelamento',countsSla:'Contagem de SLA',commentSuggestionTemplate:'Comentário sugerido',badgeBg:'Aparência do indicador',badgeText:'Texto do indicador'};
export const stageGroup=(s:Stage)=>s.sidebarGroup??(s.isPaymentStage?'payments':s.isApprovalStage?'approvals':s.isFinal?'completed':'processes');
export const stageGroups=(s:Stage)=>Array.from(new Set([stageGroup(s),...(s.sidebarGroups||[])]));
export const groupLabel=(id:string)=>STANDARD_STAGE_GROUPS.find(g=>g.id===id)?.label??id;
export const orderedStages=(stages:readonly Stage[])=>[...stages].sort((a,b)=>a.order-b.order);
export function reorderStage(stages:readonly Stage[],id:string,target:string){
 const ordered=orderedStages(stages);const from=ordered.findIndex(s=>s.id===id),to=ordered.findIndex(s=>s.id===target);
 if(from<0||to<0||from===to)return [...stages];const [item]=ordered.splice(from,1);ordered.splice(to,0,item);
 return ordered.map((s,i)=>({...s,order:i+1}));
}
export function stageKind(s:Stage){
 if(s.isCanceled)return 'Cancelamento';
 if(s.isInitial)return 'Inicial';
 if(s.isApprovalStage)return 'Aprovação';
 if(s.isPaymentStage)return 'Pagamento';
 if(stageGroups(s).includes('archive'))return 'Arquivo';
 if(s.isFinal)return 'Finalização';
 return 'Operacional';
}
export const structuralStage=(s:Stage)=>Boolean(s.isInitial||s.isApprovalStage||s.isPaymentStage||s.isFinal||s.isCanceled||stageGroups(s).includes('archive'));
export function canonicalStageValue(value:unknown):string{
 if(Array.isArray(value))return '['+value.map(canonicalStageValue).join(',')+']';
 if(value&&typeof value==='object'){const object=value as Record<string,unknown>;return '{'+Object.keys(object).sort().filter(k=>object[k]!==undefined).map(k=>JSON.stringify(k)+':'+canonicalStageValue(object[k])).join(',')+'}';}
 return JSON.stringify(value)??'null';
}
export const sameStageCatalog=(a:readonly Stage[],b:readonly Stage[])=>canonicalStageValue(a)===canonicalStageValue(b);
export type StageChange={id:string;name:string;field:string;before:string;after:string};
const display=(key:keyof Stage,value:unknown)=>value===undefined||value===null?'Padrão':typeof value==='boolean'?(value?'Sim':'Não'):key==='sidebarGroup'?groupLabel(String(value)):Array.isArray(value)?value.map(v=>groupLabel(String(v))).join(', '):String(value);
export function stageCatalogChanges(before:readonly Stage[],after:readonly Stage[]):StageChange[]{
 const changes:StageChange[]=[];
 for(const s of before)if(!after.some(n=>n.id===s.id))changes.push({id:s.id,name:s.name,field:'Etapa removida',before:s.name,after:'—'});
 for(const s of after){const previous=before.find(p=>p.id===s.id);if(!previous){changes.push({id:s.id,name:s.name,field:'Etapa criada',before:'—',after:s.name});continue;}
  for(const key of new Set([...Object.keys(previous),...Object.keys(s)] as (keyof Stage)[])){if(canonicalStageValue(previous[key])!==canonicalStageValue(s[key]))changes.push({id:s.id,name:s.name,field:STAGE_FIELD_LABELS[key]??key,before:display(key,previous[key]),after:display(key,s[key])});}
 }
 return changes;
}
export function validateStageCatalogDraft(before:readonly Stage[],after:readonly Stage[],usedIds:readonly string[]){
 const issues:string[]=[];
 if(after.length<2||after.length>100)issues.push('O catálogo deve conter entre 2 e 100 etapas.');
 if(new Set(after.map(s=>s.id)).size!==after.length)issues.push('Identificadores duplicados.');
 if(new Set(after.map(s=>s.name.trim().toLocaleLowerCase('pt-BR'))).size!==after.length)issues.push('Nomes de etapas duplicados.');
 if(after.some(s=>!s.name.trim()||s.name.length>120))issues.push('Informe nomes de etapa entre 1 e 120 caracteres.');
 if(after.some(s=>!Number.isInteger(s.order)||s.order<1)||new Set(after.map(s=>s.order)).size!==after.length)issues.push('A sequência tem posições inválidas ou duplicadas.');
 if(after.some(s=>(s.commentSuggestionTemplate?.length??0)>4000))issues.push('Comentários de até 4.000 caracteres.');
 for(const s of before){if(!after.some(n=>n.id===s.id)&&(structuralStage(s)||usedIds.includes(s.id)))issues.push('Não é possível excluir etapa estrutural ou em uso: '+s.name);}
 return issues;
}
export function stageCatalogWarnings(before:readonly Stage[],after:readonly Stage[]){
 const warnings:string[]=[];
 if(before.some(s=>{const n=after.find(x=>x.id===s.id);return n&&(n.name!==s.name||n.isApprovalStage!==s.isApprovalStage||n.isPaymentStage!==s.isPaymentStage||n.isFinal!==s.isFinal||n.isInitial!==s.isInitial||n.isCanceled!==s.isCanceled);}))warnings.push('Nomes e classificações podem alterar as validações existentes de conferência, aprovação, pagamento e arquivo. Revise antes de publicar.');
 if(before.some(s=>{const n=after.find(x=>x.id===s.id);return n&&n.order!==s.order;}))warnings.push('A sequência global pode alterar a interpretação de etapas anteriores e posteriores à aprovação.');
 if(before.some(s=>{const n=after.find(x=>x.id===s.id);return n&&canonicalStageValue(stageGroups(s))!==canonicalStageValue(stageGroups(n));}))warnings.push('Alterar categorias pode reclassificar a exibição dos processos em abas operacionais.');
 if(before.some(s=>{const n=after.find(x=>x.id===s.id);return n&&(n.countsSla!==false)!==(s.countsSla!==false);}))warnings.push('Alterações na contagem de SLA afetam a política vigente; não recalculam explicitamente os registros históricos.');
 return warnings;
}

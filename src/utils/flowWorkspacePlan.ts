import type {ProcessCategory,Stage} from '../types';
import {orderedStages} from './flowDesignerCatalog';
import {recommendedStageComponents} from './flowMatrixRecommendations';

export const FLOW_PROCESS_TYPES=[
 {id:'Distrato Unilateral',label:'Cancelamento Administrativo Unilateral'},
 {id:'Distrato Bilateral',label:'Cancelamento Administrativo Bilateral'},
 {id:'Acordo Jurídico',label:'Acordo Judicial'}
] as const;
export type FlowComponent={id:string;name:string;kind:'checklist'|'validator'|'condition'|'comment'|'action'|'deadline';description:string};
export const COMPONENT_KINDS={checklist:'Checklist',validator:'Validador',condition:'Condição',comment:'Comentário',action:'Ação',deadline:'Prazo'} as const;
export const BUILTIN_COMPONENTS:FlowComponent[]=[
 {id:'builtin-review',name:'Conferência documental',kind:'checklist',description:'Requisitos de conferência correspondentes ao tipo e à etapa.'},
 {id:'builtin-approval',name:'Aprovação efetiva',kind:'validator',description:'Registrar a data e hora efetivas da aprovação, conforme a autorização vigente.'},
 {id:'builtin-payment',name:'Dados de pagamento',kind:'validator',description:'Conferir data e número dos processos de pagamento a partir das informações financeiras registradas.'},
 {id:'builtin-archive',name:'Requisitos de arquivo',kind:'validator',description:'Consultar os bloqueios existentes para arquivo, incluindo CAPYS, dados financeiros e caminho quando exigidos.'},
 {id:'builtin-financial',name:'Possui obrigações financeiras',kind:'condition',description:'Avaliar IPTU, custas e restituição quando aplicáveis. Referência documental, sem novo motor de condições.'},
 {id:'builtin-comment',name:'Comentário de encaminhamento',kind:'comment',description:'Modelo de comentário sugerido pelo catálogo operacional.'},
 {id:'builtin-sla',name:'SLA vigente',kind:'deadline',description:'Consultar a política de contagem e as exceções já aplicadas pelo sistema.'},
 {id:'builtin-history',name:'Registrar movimentação',kind:'action',description:'Referência à trilha de movimentações existente.'}
];
export type FlowStagePlan={stageId:string;componentIds:string[];notes:string};
export type FlowProcessPlan={description:string;stages:FlowStagePlan[]|null};
export type FlowWorkspacePlan={processes:Record<ProcessCategory,FlowProcessPlan>;components:FlowComponent[]};
export const emptyFlowPlan=():FlowWorkspacePlan=>({processes:{'Distrato Unilateral':{description:'',stages:null},'Distrato Bilateral':{description:'',stages:null},'Acordo Jurídico':{description:'',stages:null}},components:[]});
export const flowStageRows=(plan:FlowProcessPlan,stages:readonly Stage[],category?:ProcessCategory):FlowStagePlan[]=>plan.stages??orderedStages(stages).map(s=>({stageId:s.id,componentIds:category?recommendedStageComponents(category,s):[],notes:''}));
 /** Explicit additive action: retain existing choices and custom components. */
 export function withRecommendedComponents(plan:FlowWorkspacePlan,stages:readonly Stage[]):FlowWorkspacePlan{
  const processes={...plan.processes};
  for(const {id} of FLOW_PROCESS_TYPES){
   const current=processes[id];
   if(current.stages===null)continue;
   processes[id]={...current,stages:current.stages.map(row=>{
    const stage=stages.find(s=>s.id===row.stageId);
    return stage?{...row,componentIds:[...new Set([...row.componentIds,...recommendedStageComponents(id,stage)])]}:row;
   })};
  }
  return {...plan,processes};
 }
export function validateFlowWorkspace(plan:FlowWorkspacePlan,stages:readonly Stage[]){
 const errors:string[]=[];
 if(!plan||typeof plan!=='object'||!plan.processes||typeof plan.processes!=='object'||!Array.isArray(plan.components))return ['Formato do planejamento inválido.'];
 if(Object.keys(plan.processes).length!==3||FLOW_PROCESS_TYPES.some(p=>!plan.processes[p.id]))return ['O planejamento deve conter exatamente os três tipos autorizados.'];
 if(plan.components.length>100)errors.push('Limite de 100 componentes personalizados.');
 const components=[...BUILTIN_COMPONENTS,...plan.components];
 if(components.some(c=>!c||typeof c!=='object'))return ['Componente inválido.'];
 if(new Set(components.map(c=>c.id)).size!==components.length)errors.push('Identificadores de componentes duplicados.');
 for(const c of plan.components)if(typeof c.id!=='string'||!c.id||typeof c.name!=='string'||!c.name.trim()||c.name.length>120||!Object.prototype.hasOwnProperty.call(COMPONENT_KINDS,c.kind)||typeof c.description!=='string'||!c.description.trim()||c.description.length>1000)errors.push('Componente inválido: '+c.name);
 for(const type of FLOW_PROCESS_TYPES){
 const p=plan.processes[type.id];
 if(!p||typeof p!=='object'||typeof p.description!=='string'||p.description.length>1000){errors.push(type.label+': descrição inválida.');continue;}
 if(p.stages===null)continue;
 if(!Array.isArray(p.stages)||p.stages.length<1||p.stages.length>100){errors.push(type.label+': defina entre 1 e 100 etapas.');continue;}
 if(p.stages.some(s=>!s||typeof s!=='object'||typeof s.stageId!=='string')){errors.push(type.label+': etapa inválida.');continue;}
 if(new Set(p.stages.map(s=>s.stageId)).size!==p.stages.length)errors.push(type.label+': etapas duplicadas.');
 for(const row of p.stages){
 if(!stages.some(s=>s.id===row.stageId))errors.push(type.label+': etapa não encontrada '+row.stageId);
 if(!Array.isArray(row.componentIds)||new Set(row.componentIds).size!==row.componentIds.length||row.componentIds.some(id=>!components.some(c=>c.id===id)))errors.push(type.label+': componente inválido em '+row.stageId);
 if(typeof row.notes!=='string'||row.notes.length>1000)errors.push(type.label+': observações inválidas.');
 }
 }
 return errors;
}

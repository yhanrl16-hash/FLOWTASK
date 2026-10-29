import type {FlowCategory,FlowNode,FlowNodeType} from '../services/flowDiagrams';

export const FLOW_CATEGORY_COLORS:Record<FlowCategory,string>={
 process:'#BFD7FA',document:'#FFDF55',financial:'#F6CFAE',decision:'#FFFFFF',rule:'#FDBA74'
};
export const FLOW_CATEGORY_LABELS:Record<FlowCategory,string>={
 process:'Processo principal',document:'Documento e comprovante',financial:'Análise e resultado financeiro',decision:'Pergunta ou decisão',rule:'Regra ou orientação condicional'
};
export const FLOW_CATEGORY_KEYS:FlowCategory[]=['process','document','financial','decision','rule'];
export const FLOW_PALETTE_KEY='flowtask_flowchart_palette_v1';
export function defaultFlowCategory(type:FlowNodeType):FlowCategory {
 if(type==='document'||type==='end'||type==='start')return 'document';
 if(type==='decision')return 'decision';
 if(type==='wait')return 'financial';
 return 'process';
}
export const flowNodeCategory=(node:FlowNode):FlowCategory=>node.category??defaultFlowCategory(node.type);
export function loadFlowPalette():Record<FlowCategory,string>{
 try{
  const parsed=JSON.parse(localStorage.getItem(FLOW_PALETTE_KEY)||'{}') as Record<string,unknown>;
  return Object.fromEntries(FLOW_CATEGORY_KEYS.map(key=>[key,typeof parsed[key]==='string'&&/^#[0-9a-fA-F]{6}$/.test(parsed[key])?parsed[key]:FLOW_CATEGORY_COLORS[key]])) as Record<FlowCategory,string>;
 }catch{return {...FLOW_CATEGORY_COLORS};}
}
export function saveFlowPalette(palette:Record<FlowCategory,string>){
 localStorage.setItem(FLOW_PALETTE_KEY,JSON.stringify(palette));
 window.dispatchEvent(new CustomEvent('flowtask-flow-palette-changed'));
}

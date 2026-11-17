import type {Stage} from '../types';
import {csvHeaderKey,repairCsvText} from './administrativeCsv';

/** A etapa é informada pelo CSV e nunca presumida pela etapa inicial do sistema.
 * Valores sem correspondência exata exigem associação explícita do operador. */
const candidateHeaders:Readonly<Record<string,number>>={
 ETAPADOPROCESSO:110,ETAPAATUAL:110,ETAPA:108,
 ETAPAFLOWTASK:108,ETAPADETRAMITACAO:105,FASEDOPROCESSO:100,
 SITUACAODOPROCESSO:95,STATUSDOPROCESSO:90,
 STATUSDOPROCESSODEDISTRATO:82,STATUSDAETAPA:90,
};
const normalizedStage=(value:unknown)=>csvHeaderKey(repairCsvText(String(value??'')))
 .replace(/^NAOINFORMADO$/,'').replace(/^NAOCADASTRADO$/,'')
 .replace(/^(NULO|NULL|PENDENTE|INDEFINIDO)$/,'');
export const csvStageLabel=(raw:string[]|undefined,column:number|null):string=>
 column!==null&&column>=0?repairCsvText(raw?.[column]||'').trim():'';
export const csvStageLabelKey=(value:string):string=>normalizedStage(value)||'__ETAPA_VAZIA__';

/** Só identifica títulos confiáveis. Prioriza a coluna com preenchimento real:
 * STATUS DO PROCESSO pode existir, mas estar vazio enquanto outro status contém
 * a etapa de cada linha. Na mesma pontuação, solicita associação manual. */
export function detectCsvStageColumn(headers:readonly string[],rows:readonly (readonly string[])[]=[]):number|null{
 const candidates=headers.flatMap((header,index)=>{
  const title=csvHeaderKey(header);
  const base=candidateHeaders[title];
  if(base===undefined)return [];
  const filled=rows.filter(row=>Boolean(csvStageLabel([...row],index))).length;
  const share=rows.length?Math.round(filled/rows.length*50):0;
  return [{index,score:base+share}];
 }).sort((a,b)=>b.score-a.score||a.index-b.index);
 return candidates.length>0&&(!candidates[1]||candidates[0].score>candidates[1].score)
  ?candidates[0].index:null;
}

/** A comparação é por nome integral ou ID cadastrado. Não converter "pronto
 * para conferência" em "em conferência" por semelhança de palavras. */
export function resolveCsvStageLabel(raw:string,stages:readonly Stage[]):Stage|null{
 const wanted=normalizedStage(raw);
 if(!wanted)return null;
 const found=stages.filter(stage=>normalizedStage(stage.name)===wanted||
  normalizedStage(stage.id)===wanted);
 return found.length===1?found[0]:null;
}

/** Uma única origem para a etapa efetivamente atribuída à linha importada. */
export function resolveCsvRowStage(
 raw:readonly string[],column:number|null,stages:readonly Stage[],
 selections:Readonly<Record<string,string>>={},
):Stage|null{
 if(column===null)return null;
 const value=csvStageLabel([...raw],column);
 const selected=selections[csvStageLabelKey(value)];
 return selected!==undefined?stages.find(stage=>stage.id===selected)||null:
  resolveCsvStageLabel(value,stages);
}

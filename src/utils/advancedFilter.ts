import {numericFilterValues} from './processNumberRanges';
export type AdvancedFilterPattern={id:string;name:string;field:string;clause:string;joiner:'OR'|'AND';valueType:'number'|'text'};
export const DEFAULT_FILTER_PATTERNS:AdvancedFilterPattern[]=[{id:'process-numbers',name:'Números de processo',field:'Dados_Proc.Num_Proc',clause:'( [CAMPO] = [VALOR] )',joiner:'OR',valueType:'number'}];
export function validateFilterPattern(pattern:AdvancedFilterPattern){
 if(!pattern.id||!pattern.name.trim())throw Error('Informe o nome do padrão.');
 if(!/^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(pattern.field))throw Error('Campo do filtro inválido. Exemplo: Dados_Proc.Num_Proc.');
 if(!pattern.clause.includes('[CAMPO]')||!pattern.clause.includes('[VALOR]')||pattern.clause.length>1000)throw Error('O modelo deve conter [CAMPO] e [VALOR], com até 1000 caracteres.');
 if(!['OR','AND'].includes(pattern.joiner)||!['number','text'].includes(pattern.valueType))throw Error('Ligação ou tipo de valor inválido.');
}
export function buildAdvancedFilter(input:string,pattern:AdvancedFilterPattern):{text:string;count:number}{
 validateFilterPattern(pattern);
 const values=pattern.valueType==='number'?numericFilterValues(input):[...new Set(input.split(/[\r\n,;]+/).map(value=>value.trim()).filter(Boolean))];
 if(values.length>1000)throw Error('Use até 1000 valores por filtro.');
 if(pattern.valueType==='number'&&values.some(value=>!/^\d+$/.test(value)))throw Error('Informe somente os números consultados, separados por espaço, vírgula, ponto e vírgula ou linha.');
 return {count:values.length,text:values.map(value=>pattern.clause.replaceAll('[CAMPO]',pattern.field).replaceAll('[VALOR]',pattern.valueType==='number'?value:"'"+value.replaceAll("'","''")+"'")).join(' '+pattern.joiner+' ')};
}

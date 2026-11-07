/** Histórico contábil padronizado de distratos, sem efetivar ou registrar pagamentos. */
export type AccountingHistoryInput={
 quadra?:string;
 lote?:string;
 loteamento?:string;
};
export type AccountingHistoryOutput={
 id:'aPagar'|'pago';
 label:string;
 text:string;
};

/** Normaliza códigos já prefixados, sem duplicar "LOTEAMENTO LOTEAMENTO". */
const clean=(value:string|undefined,prefix:RegExp)=>String(value||'')
 .trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR')
 .replace(prefix,'').trim();

/** Os tokens PGTO são literais e devem continuar disponíveis para o sistema contábil. */
export const DISTRATO_HISTORY_BASE='VALOR DOC. [pgto_NumNF] - [pgto_NomeFornecedor] REF. DISTRATO DE VENDA CANCELADA';

export function buildDistratoAccountingHistories(input:AccountingHistoryInput):AccountingHistoryOutput[]{
 const quadra=clean(input.quadra,/^(?:(?:QUADRA|QD)\.?\s*)+/);
 const lote=clean(input.lote,/^(?:(?:LOTE|LT)\.?\s*)+/);
 const loteamento=clean(input.loteamento,/^(?:(?:LOTEAMENTO|LOT)\.?\s*)+/);
 const address=[
  quadra?'QUADRA '+quadra:'',
  lote?'LOTE '+lote:'',
  loteamento?'LOTEAMENTO '+loteamento:'',
 ].filter(Boolean).join(', ');
 // Sem dados do imóvel, não criar um histórico aparentemente completo.
 const text=address?DISTRATO_HISTORY_BASE+', '+address:'';
 return [
  {id:'aPagar',label:'Histórico contábil — A pagar (36)',text},
  {id:'pago',label:'Histórico contábil — Pago (24)',text},
 ];
}

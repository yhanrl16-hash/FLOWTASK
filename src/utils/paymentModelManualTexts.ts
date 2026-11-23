/**
 * Textos complementares de modelos de pagamento. Não altera os cálculos
 * nem os padrões oficiais: as edições manuais são adicionadas na saída.
 */
export function appendPaymentModelNotes(base:string,notes:string):string {
 const extra=notes.trim();
 if(!extra)return base.trim();
 return [base.trim(), 'OBS: '+extra].filter(Boolean).join('\n');
}
/** Nome de controle interno: sem extensão e sem caracteres inválidos no Windows. */
export function buildTaxControlRename(loteamento:string,natureza:string,complemento=''):string {
 const normalize=(value:string)=>value.normalize('NFC').toLocaleUpperCase('pt-BR')
  .replace(/[<>:"/\\|?*\x00-\x1F]/g,' ').replace(/\s+/g,' ').replace(/[. ]+$/,'').trim();
 const prefix=normalize(loteamento);
 const subject=normalize(natureza);
 const detail=normalize(complemento);
 return [prefix,subject,detail].filter(Boolean).join(' - ').slice(0,220).trim();
}

/**
 * A mesma OBS dos dados compartilhados aparece logo após o período de
 * referência dos comentários, entre parênteses, sem mudar valores ou nomes
 * de arquivos. A entrada é texto livre: não confundir o período com datas ou
 * sequências maiores (ex.: 2023 não corresponde a 20230).
 */
export function insertSharedPaymentObservation(text:string,period:string,observation:string):string {
 const periodText=period.trim().replace(/\s+/g,' ');
 const note=observation.trim().replace(/\s+/g,' ');
 if(!text||!periodText||!note)return text;
 const escaped=periodText.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');
 const pattern=new RegExp('(^|[^\\p{L}\\p{N}])('+escaped+')(?=$|[^\\p{L}\\p{N}])','iu');
 return text.replace(pattern,(_match:string,prefix:string,matchedPeriod:string)=>
  prefix+matchedPeriod+' ('+note+')');
}

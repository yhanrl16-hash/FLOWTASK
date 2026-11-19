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

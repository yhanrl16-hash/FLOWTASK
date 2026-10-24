/**
 * Brazilian taxpayer document masks while typing.
 * CPF: 000.000.000-00
 * Numeric or alphanumeric CNPJ (12 alphanumeric positions + 2 numeric check digits):
 * XX.XXX.XXX/XXXX-00
 *
 * Formatting is intentionally separate from verification of check digits and
 * must not be used as an identity/authorization decision.
 */
export type TaxpayerDocumentKind='auto'|'cpf'|'cnpj';

export function normalizeCpfCnpj(value:string,kind:TaxpayerDocumentKind='auto'):string{
 const text=String(value||'').toUpperCase().replace(/[^0-9A-Z]/g,'');
 const cnpj=kind==='cnpj'||(kind==='auto'&&(text.length>11||/[A-Z]/.test(text)));
 if(!cnpj)return text.replace(/\D/g,'').slice(0,11);
 const first12=text.slice(0,12);
 const last2=text.slice(12).replace(/\D/g,'').slice(0,2);
 return first12+last2;
}

export function formatCpfCnpj(value:string,kind:TaxpayerDocumentKind='auto'):string{
 const text=normalizeCpfCnpj(value,kind);
 if(!text)return '';
 const cnpj=kind==='cnpj'||(kind==='auto'&&(text.length>11||/[A-Z]/.test(text)));
 if(!cnpj){
  return [
   text.slice(0,3),
   text.length>3?'.'+text.slice(3,6):'',
   text.length>6?'.'+text.slice(6,9):'',
   text.length>9?'-'+text.slice(9,11):'',
  ].join('');
 }
 return [
  text.slice(0,2),
  text.length>2?'.'+text.slice(2,5):'',
  text.length>5?'.'+text.slice(5,8):'',
  text.length>8?'/'+text.slice(8,12):'',
  text.length>12?'-'+text.slice(12,14):'',
 ].join('');
}

/** Count input characters rather than punctuation so caret does not jump on edit. */
export function documentCaretPosition(formatted:string,numberOfCharacters:number):number{
 if(numberOfCharacters<=0)return 0;
 let chars=0;
 for(let position=0;position<formatted.length;position++){
  if(/[A-Z0-9]/i.test(formatted[position]))chars++;
  if(chars>=numberOfCharacters)return position+1;
 }
 return formatted.length;
}

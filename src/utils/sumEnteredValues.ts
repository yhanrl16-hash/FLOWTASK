/** Parses a list of positive monetary entries, in either BRL or decimal notation. */
export function sumEnteredValues(expression:string):number {
 const raw=expression.trim();
 if(!raw||raw.length>500||/[^\d.,;+\s]/.test(raw))throw Error('Informe valores positivos separados por +, ; ou uma linha.');
 const tokens=raw.split(/[;+\n]+/).map(s=>s.trim()).filter(Boolean);
 if(!tokens.length||tokens.length>50)throw Error('Informe entre 1 e 50 valores.');
 let total=0;
 for(const token of tokens){
  if(!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$|^\d+(?:\.\d{1,2})?$/.test(token))
   throw Error('Use valores como 120,50 + 35,75 (ou 120.50 + 35.75).');
  const normalized=token.includes(',')?token.replace(/\./g,'').replace(',','.'):token;
  const value=Math.round(Number(normalized)*100);
  if(!Number.isSafeInteger(value)||value<0)throw Error('Valor fora do limite permitido.');
  total+=value;
 }
 if(!Number.isSafeInteger(total))throw Error('Soma fora do limite permitido.');
 return total/100;
}

/** Expansão inclusiva e limitada; IDs individuais não são convertidos em Number. */
export const MAX_FILTER_NUMBERS=1000;
export function expandNumberRange(token:string,limit=MAX_FILTER_NUMBERS):string[]|null{
 const match=/^(\d+)\s*[aA]\s*(\d+)$/.exec(token.trim());
 if(!match)return null;
 const first=BigInt(match[1]),last=BigInt(match[2]);
 if(last<first)throw Error('Intervalo inválido: '+token);
 if(last-first>=BigInt(limit))throw Error('Use até '+limit+' valores por filtro.');
 const width=match[1].length===match[2].length&&match[1].startsWith('0')?match[1].length:0;
 const result:string[]=[];
 for(let i=first;i<=last;i+=BigInt(1))result.push(String(i).padStart(width,'0'));
 return result;
}
export function numericFilterValues(input:string):string[]{
 // Proteger somente intervalos completos; espaços continuam separando números individuais.
 const tokens=input.replace(/(\d+)\s*[aA]\s*(\d+)/g,'$1A$2').split(/[\s,;]+/).filter(Boolean);
 const values=new Set<string>();
 const hasRange=tokens.some(token=>/\d[aA]\d/.test(token));
 for(const token of tokens){
  const expanded=expandNumberRange(token);
  if(!expanded&&!/^\d+$/.test(token))throw Error('Informe somente os números consultados ou intervalos como 16780 A 16784.');
  for(const value of expanded||[token]){
   values.add(value);
   if(values.size>MAX_FILTER_NUMBERS)throw Error('Use até 1000 valores por filtro.');
  }
 }
 const result=[...values];
 return hasRange?result.sort((a,b)=>BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0):result;
}

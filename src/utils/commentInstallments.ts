const units=['','um','dois','três','quatro','cinco','seis','sete','oito','nove'];
const teens=['dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
const tens=['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
const hundreds=['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
export function integerExtenso(n:number):string{
 if(!Number.isSafeInteger(n)||n<0||n>999999999)return '';
 if(n===0)return 'zero';
 const under1000=(v:number):string=>{
  if(v===100)return 'cem';
  const parts:string[]=[];
  if(v>=100){parts.push(hundreds[Math.floor(v/100)]);v%=100;}
  if(v>=20){parts.push(tens[Math.floor(v/10)]);v%=10;}
  if(v>=10){parts.push(teens[v-10]);v=0;}
  if(v>0)parts.push(units[v]);
  return parts.join(' e ');
 };
 const millions=Math.floor(n/1000000),thousands=Math.floor(n%1000000/1000),rest=n%1000;
 const chunks:string[]=[];
 if(millions)chunks.push(millions===1?'um milhão':under1000(millions)+' milhões');
 if(thousands)chunks.push(thousands===1?'mil':under1000(thousands)+' mil');
 if(rest)chunks.push(under1000(rest));
 return chunks.join(rest>0&&(rest<100||rest%100===0)?' e ':', ');
}
export function moneyExtenso(value:number):string{
 if(!Number.isFinite(value)||value<0||value>999999999)return '';
 const centsTotal=Math.round(value*100);
 const reais=Math.floor(centsTotal/100),cents=centsTotal%100;
 const a=reais?integerExtenso(reais)+(reais===1?' real':' reais'):'';
 const b=cents?integerExtenso(cents)+(cents===1?' centavo':' centavos'):'';
 return [a,b].filter(Boolean).join(' e ')||'zero real';
}
export function parseBRL(raw:string):number|null{
 const v=raw.trim().replace(/R\$\s*/gi,'').replace(/\s/g,'');
 if(!v)return null;
 const normalized=v.includes(',')?v.replace(/\./g,'').replace(',','.'):v;
 const n=Number(normalized);
 return Number.isFinite(n)&&n>=0?n:null;
}
export function describeInstallments(rows:{amount:string;due:string}[]):string{
 return rows.map((r,i)=>{
  const amount=parseBRL(r.amount);
  const value=amount===null?'[VALOR DA PARCELA '+(i+1)+']':amount.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const date=r.due?(()=>{const [y,m,d]=r.due.split('-');return d+'/'+m+'/'+y;})():'[VENCIMENTO DA PARCELA '+(i+1)+']';
  return 'PARC. '+(i+1)+' DE '+value+' – VENC. '+date;
 }).join('; ');
}

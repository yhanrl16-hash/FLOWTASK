import {parseBRL} from './commentInstallments';

/** Três últimas quantias distintas informadas, mais recente primeiro. */
export function addRecentMoneyValue(history:readonly string[],raw:string):string[]{
 const amount=parseBRL(raw);
 if(amount===null||!Number.isSafeInteger(Math.round(amount*100)))return [...history].slice(0,3);
 const entry=(Math.round(amount*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
 return [entry,...history.filter(value=>value!==entry)].slice(0,3);
}

/** Calcula uma expressão monetária sem executar código e arredonda o resultado em centavos. */
export function evaluateMoneyExpression(raw:string):number {
 if(raw.length>500)throw Error('Operação muito longa.');
 const tokens=raw.trim()
  .replace(/[×xX]/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\*\*/g,'^')
  .replace(/(?<=[\d)%])[ \t]*\r?\n\s*(?=[\d(√])/g,'+').replace(/;/g,'+')
  .match(/\d+(?:[.,]\d+)*|[.,]\d+|sqrt|\S/gi)||[];
 if(!tokens.length)throw Error('Digite uma operação.');
 if(tokens.length>160)throw Error('Operação muito longa.');
 let pos=0;
 const atom=():number=>{
  const token=tokens[pos++];
  if(token==='('){
   const result=sum();
   if(tokens[pos++]!==')')throw Error('Feche os parênteses.');
   return result;
  }
  if(token==='√'||token?.toLowerCase()==='sqrt'){
   const value=atom();
   if(value<0)throw Error('Raiz quadrada de número negativo.');
   return Math.sqrt(value);
  }
  if(!token||! /^(?:(?:\d{1,3}(?:\.\d{3})+|\d*),\d+|\d*\.\d+|\d+|\d{1,3}(?:\.\d{3}){2,})$/.test(token)){
   throw Error('Expressão inválida. Use números, operadores e parênteses.');
  }
  const grouped=/^\d{1,3}(?:\.\d{3}){2,}$/.test(token);
  const parsed=parseBRL(grouped?token.replace(/\./g,''):token);
  if(parsed===null)throw Error('Número inválido.');
  return parsed;
 };
 const power=():number=>{
  let value=atom();
  if(tokens[pos]==='%'){
   pos++;
   value/=100;
  }
  if(tokens[pos]==='^'){
   pos++;
   value=value**signed();
   if(!Number.isFinite(value))throw Error('Potência fora do domínio ou do limite permitido.');
  }
  return value;
 };
 const signed=():number=>{
  const token=tokens[pos];
  if(token==='-'||token==='+'){
   pos++;
   return (token==='-'?-1:1)*signed();
  }
  return power();
 };
 const product=():number=>{
  let value=signed();
  while(tokens[pos]==='*'||tokens[pos]==='/'){
   const op=tokens[pos++],right=signed();
   if(op==='/'&&right===0)throw Error('Não é possível dividir por zero.');
   value=op==='*'?value*right:value/right;
  }
  return value;
 };
 const sum=():number=>{
  let value=product();
  while(tokens[pos]==='+'||tokens[pos]==='-'){
   const op=tokens[pos++],right=product();
   value=op==='+'?value+right:value-right;
  }
  return value;
 };
 const result=sum();
 if(pos!==tokens.length)throw Error('Expressão incompleta ou inválida.');
 const cents=Math.round((result+Number.EPSILON)*100);
 if(result<0||!Number.isSafeInteger(cents))
  throw Error('O resultado deve ser maior ou igual a zero e estar dentro do limite permitido.');
 return cents/100;
}

export function calculateMoneyExpression(raw:string):string {
 return evaluateMoneyExpression(raw).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
}

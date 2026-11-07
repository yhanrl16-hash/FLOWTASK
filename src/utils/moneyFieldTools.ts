import {parseBRL} from './commentInstallments';

/** Três últimas quantias distintas informadas, mais recente primeiro. */
export function addRecentMoneyValue(history:readonly string[],raw:string):string[]{
 const amount=parseBRL(raw);
 if(amount===null||!Number.isSafeInteger(Math.round(amount*100)))return [...history].slice(0,3);
 const entry=(Math.round(amount*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
 return [entry,...history.filter(value=>value!==entry)].slice(0,3);
}

/** Avalia +, -, *, / e parênteses, sem eval ou acesso a código JavaScript. */
export function calculateMoneyExpression(raw:string):string{
 const tokens=raw.replace(/[×xX]/g,'*').replace(/÷/g,'/').replace(/−/g,'-')
  .match(/\d+(?:[.,]\d+)*|[()+*/-]|\S/g)||[];
 if(!tokens.length)throw Error('Digite uma operação.');
 if(tokens.length>80)throw Error('Operação muito longa.');
 let pos=0;
 const atom=():number=>{
  const token=tokens[pos++];
  if(token==='-'||token==='+')return (token==='-'?-1:1)*atom();
  if(token==='('){const result=sum();if(tokens[pos++]!==')')throw Error('Feche os parênteses.');return result;}
  if(!token||! /^\d+(?:[.,]\d+)*$/.test(token))throw Error('Expressão inválida.');
  const parsed=parseBRL(token);
  if(parsed===null)throw Error('Número inválido.');
  return parsed;
 };
 const product=():number=>{
  let n=atom();
  while(tokens[pos]==='*'||tokens[pos]==='/'){
   const op=tokens[pos++],right=atom();
   if(op==='/'&&right===0)throw Error('Não é possível dividir por zero.');
   n=op==='*'?n*right:n/right;
  }
  return n;
 };
 const sum=():number=>{
  let n=product();
  while(tokens[pos]==='+'||tokens[pos]==='-'){
   const op=tokens[pos++],right=product();
   n=op==='+'?n+right:n-right;
  }
  return n;
 };
 const result=sum();
 if(pos!==tokens.length)throw Error('Expressão incompleta ou inválida.');
 if(!Number.isFinite(result)||result<0||!Number.isSafeInteger(Math.round(result*100)))
  throw Error('O resultado deve ser maior ou igual a zero e estar dentro do limite permitido.');
 return (Math.round(result*100)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
}

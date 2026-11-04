import {moneyExtenso,parseBRL} from './commentInstallments';

export const formatCommentBRL=(amount:number)=>amount.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});

export function reconcileCommentAmount(visibleAmount:string,installmentAmounts:(string|number)[]){
 const amount=parseBRL(visibleAmount);
 const cents=amount===null?null:Math.round(amount*100);
 const values=installmentAmounts.map(value=>typeof value==='number'?value:parseBRL(value));
 const allValid=values.length>0&&values.every(value=>value!==null&&Number.isFinite(value));
 const sumCents=allValid?values.reduce<number>((sum,value)=>sum+Math.round((value||0)*100),0):null;
 return {
  amountCents:cents,
  amountWords:cents===null?'':moneyExtenso(cents/100).toUpperCase(),
  sumCents,
  mismatch:cents!==null&&sumCents!==null&&cents!==sumCents,
 };
}

export type UnilateralCommentValues={
 titular?:string;quadra?:string;lote?:string;loteamento?:string;
 valor?:string;valorExtenso?:string;quantidade?:string;quantidadeExtenso?:string;
 parcelas?:string;anoPeriodo?:string;parcelasIptu?:string;parcelasTitular?:string;
};
/**
 * O texto padrão só contém informações confirmadas; modelos personalizados
 * continuam usando a interpolação configurada pelo usuário.
 */
export function buildUnilateralIptuComment(data:UnilateralCommentValues):string{
 const parts:string[]=[];
 if(data.titular?.trim())parts.push('PGTO DE '+data.titular.trim());
 parts.push('REF. DISTRATO DE VENDA CANCELADA');
 if(data.quadra?.trim())parts.push('QUADRA '+data.quadra.trim());
 if(data.lote?.trim())parts.push('LOTE '+data.lote.trim());
 if(data.loteamento?.trim())parts.push('LOTEAMENTO '+data.loteamento.trim());
 if(data.valor?.trim()){
  parts.push('NO VALOR DE R$ '+data.valor.trim()+(data.valorExtenso?.trim()?' ('+data.valorExtenso.trim()+')':''));
 }
 if(data.quantidade?.trim()){
  const quantidade=Number(data.quantidade);
  parts.push('EM '+data.quantidade.trim()+(data.quantidadeExtenso?.trim()?' ('+data.quantidadeExtenso.trim()+')':'')+
   (quantidade===1?' PARCELA':' PARCELAS'));
 }
 let result=parts.join(', ');
 if(data.parcelas?.trim()){
  const parcelList=data.parcelas.split(';').map(part=>part.trim()).filter(Boolean);
  const dated=parcelList.filter(part=>/VENC\.\s*\d{2}\/\d{2}\/\d{4}/i.test(part)).length;
  const heading=!dated?'PARCELAS':dated===parcelList.length?'COM OS VENCIMENTOS':'PARCELAS E VENCIMENTOS INFORMADOS';
  result+=', '+heading+': '+data.parcelas.trim();
 }
 result=result.replace(/[\s,;.]+$/,'')+'.';
 const extra:string[]=[];
 if(data.anoPeriodo?.trim())extra.push('REF. IPTU/TAXAS ANO '+data.anoPeriodo.trim()+'.');
 if(data.parcelasIptu?.trim())extra.push('PARCELAS DESTINADAS AO IPTU/TAXAS: '+data.parcelasIptu.trim()+'.');
 if(data.parcelasTitular?.trim())extra.push('DEMAIS PARCELAS DESTINADAS AO TITULAR: '+data.parcelasTitular.trim()+', RESTITUÍDAS APÓS SOLICITAÇÃO DO CLIENTE.');
 return [result,...extra].join(' ');
}

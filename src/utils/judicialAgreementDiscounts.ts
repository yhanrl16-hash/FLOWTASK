/** Additional contractual discounts, distinct from IPTU and lawyer fees. */
export type JudicialAgreementDiscount={id:string;description:string;mode:'fixed'|'percentage';value:number};
export function calculateJudicialAgreementDiscounts(gross:number,rows:readonly JudicialAgreementDiscount[]=[]){
 const grossCents=Math.round(gross*100);
 if(!Number.isFinite(gross)||gross<0||!Number.isSafeInteger(grossCents))throw Error('Informe um valor do acordo válido.');
 const ids=new Set<string>();
 const items=rows.map(row=>{
  if(!row.id||ids.has(row.id))throw Error('Identificador de desconto inválido.');
  ids.add(row.id);
  if(!row.description.trim())throw Error('Informe a descrição de cada desconto.');
  if(!Number.isFinite(row.value)||row.value<0||!Number.isSafeInteger(Math.round(row.value*100)))throw Error('Informe um desconto válido.');
  if(row.mode!=='fixed'&&row.mode!=='percentage')throw Error('Modalidade de desconto inválida.');
  if(row.mode==='percentage'&&(row.value>100||Math.abs(row.value*100-Math.round(row.value*100))>1e-7))throw Error('Informe um percentual de 0 a 100 com até duas casas decimais.');
  const product=grossCents*Math.round(row.value*100);
  if(row.mode==='percentage'&&!Number.isSafeInteger(product+5000))throw Error('Valor fora do limite do cálculo percentual.');
  const amountCents=row.mode==='fixed'?Math.round(row.value*100):Math.floor((product+5000)/10000);
  return {...row,amountCents};
 });
 const totalCents=items.reduce((sum,row)=>sum+row.amountCents,0);
 if(!Number.isSafeInteger(totalCents)||totalCents>grossCents)throw Error('Os descontos superam o valor total do acordo.');
 return {grossCents,items,totalCents,subtotalCents:grossCents-totalCents};
}

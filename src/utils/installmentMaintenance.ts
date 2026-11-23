export const INSTALLMENT_MAINTENANCE_RULE = {
 title: 'Simulação de manutenção de parcelas',
 formula: 'Saldo = montante − parcelas fixadas. Parcela automática = saldo ÷ quantidade de parcelas livres, em centavos.',
 detail: 'Todas as parcelas usam duas casas decimais. Ao editar e confirmar uma parcela, seu valor fica fixado; o saldo é redistribuído igualmente entre as parcelas livres. O resíduo vai para a última parcela livre. Liberar uma parcela a inclui novamente no rateio; Recalcular todas remove as fixações. Alterar montante ou quantidade reinicia a simulação. Valores negativos, fixações acima do montante e fechamento sem parcelas livres são rejeitados. A simulação pode ser salva e reaberta no processo selecionado, preservando montante, quantidade, fixações e parcelas. Selecionar um processo carrega automaticamente os valores salvos; a lista Manutenções salvas e o botão Carregar valores salvos permitem reabrir a simulação. Os dados também são atualizados quando chegam após a seleção; trocar para avulsa limpa o formulário. Quando vinculado a um distrato, um plano com pelo menos três parcelas e duas rubricas iniciais FIXADAS espelha no Cancelamento ADM: primeira IPTU previsto, segunda custas previstas e demais saldo a restituir. O espelho não comprova débito fiscal nem altera lançamentos originais de custas ou CSV; em caso de edição posterior das bases financeiras exige nova conferência. Não aplica juros ou correção.',
};
export function simulateInstallmentMaintenance(total: number, count: number, fixed: Record<number,number> = {}) {
 const totalCents = Math.round(total * 100);
 if (!Number.isFinite(total) || total <= 0 || !Number.isSafeInteger(totalCents) || totalCents<=0) throw new Error('Informe um montante positivo válido de pelo menos R$ 0,01.');
 if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error('Informe uma quantidade inteira de 1 a 1.000 parcelas.');
 let fixedSum=0;
 for(const [key,value] of Object.entries(fixed)){
  const index=Number(key);
  if(!Number.isInteger(index)||index<1||index>count||!Number.isSafeInteger(value)||value<0)throw new Error('Valor fixado inválido.');
  fixedSum+=value;
 }
 if(!Number.isSafeInteger(fixedSum)||fixedSum>totalCents)throw new Error('As parcelas fixadas não podem ultrapassar o montante.');
 const free=Array.from({length:count},(_,i)=>i+1).filter(i=>fixed[i]===undefined);
 const remaining=totalCents-fixedSum;
 if(!free.length&&remaining!==0)throw new Error('Libere outra parcela para distribuir a diferença.');
 const baseCents=free.length?Math.floor(remaining/free.length):0;
 const rows=Array.from({length:count},(_,i)=>{const number=i+1;return {number,isFixed:fixed[number]!==undefined,amountCents:fixed[number]??(number===free[free.length-1]?remaining-baseCents*(free.length-1):baseCents)};});
 return {totalCents,baseCents,rows,sumCents:rows.reduce((sum,row)=>sum+row.amountCents,0)};
}

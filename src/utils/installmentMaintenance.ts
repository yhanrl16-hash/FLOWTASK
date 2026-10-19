export type InstallmentPrecision = 'reais' | 'centavos';
export const INSTALLMENT_MAINTENANCE_RULE = {
 title: 'Simulação de manutenção de parcelas',
 formula: 'Parcela base = divisão arredondada para baixo. Última parcela = montante − soma das anteriores.',
 detail: 'No modo Reais inteiros, as parcelas anteriores não têm centavos; a última recebe o saldo. No modo Até os centavos, as anteriores usam duas casas decimais e a última absorve o resíduo. Valores são calculados em centavos inteiros; esta simulação não altera processos nem aplica juros ou correção.',
};
export function simulateInstallmentMaintenance(total: number, count: number, precision: InstallmentPrecision = 'reais') {
 const totalCents = Math.round(total * 100);
 if (!Number.isFinite(total) || total <= 0 || !Number.isSafeInteger(totalCents)) throw new Error('Informe um montante positivo válido.');
 if (!Number.isInteger(count) || count < 1 || count > 1000) throw new Error('Informe uma quantidade inteira de 1 a 1.000 parcelas.');
 const step = precision === 'reais' ? 100 : 1;
 const baseCents = Math.floor(totalCents / count / step) * step;
 const rows = Array.from({length:count}, (_,i) => ({number:i+1, amountCents:i===count-1 ? totalCents-baseCents*(count-1) : baseCents}));
 return {totalCents,baseCents,rows,sumCents:rows.reduce((sum,row)=>sum+row.amountCents,0)};
}

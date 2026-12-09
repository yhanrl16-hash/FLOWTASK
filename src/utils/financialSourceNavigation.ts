import type {ProcessCategory} from '../types';

/** A soma é apenas visualização; cada valor possui um único formulário de origem. */
export type FinancialSourceTab='distrato'|'acordo'|'admin';
export type AdminFinancialSection='vistoria_cartorio'|'iptu_calculos'|'comentario'|'todos'|'custas'|'receitas'|'restituicao';

export function paymentSourceTab(category:ProcessCategory):FinancialSourceTab{
 return category==='Acordo Jurídico'?'acordo':'distrato';
}
export function revenueSourceSection(key:string):AdminFinancialSection{
 if(key==='inspection')return 'vistoria_cartorio';
 if(key.startsWith('cost:included:'))return 'receitas';
 if(key.startsWith('cost:'))return 'custas';
 if(key.startsWith('other:'))return 'receitas';
 if(key.startsWith('iptu:')||key==='waste')return 'iptu_calculos';
 return 'todos';
}

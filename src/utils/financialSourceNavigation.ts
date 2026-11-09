import type {ProcessCategory} from '../types';

/** A soma é apenas visualização; cada valor possui um único formulário de origem. */
export type FinancialSourceTab='distrato'|'acordo'|'admin';
export type AdminFinancialSection='vistoria_cartorio'|'iptu_calculos'|'comentario'|'todos';

export function paymentSourceTab(category:ProcessCategory):FinancialSourceTab{
 return category==='Acordo Jurídico'?'acordo':'distrato';
}
export function revenueSourceSection(key:string):AdminFinancialSection{
 if(key==='inspection'||key==='cost:base')return 'vistoria_cartorio';
 if(key.startsWith('other:'))return 'comentario';
 if(key.startsWith('iptu:')||key.startsWith('cost:')||key==='waste')return 'iptu_calculos';
 return 'todos';
}

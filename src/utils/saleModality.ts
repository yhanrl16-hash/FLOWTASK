import type {ProcessTask} from '../types';

export type SaleModality=NonNullable<ProcessTask['saleModality']>;
export const DEFAULT_SALE_MODALITY:SaleModality='spe';

/** A ausência de classificação utiliza o padrão, sem modificar o processo lido. */
export function effectiveSaleModality(task:Pick<ProcessTask,'saleModality'>):SaleModality{
 return task.saleModality==='intermediacao'?'intermediacao':DEFAULT_SALE_MODALITY;
}

/** Usar exclusivamente ao criar um registro novo, nunca ao atualizar um existente. */
export function withDefaultSaleModality(task:ProcessTask):ProcessTask{
 return task.saleModality==='intermediacao'||task.saleModality==='spe'
  ?task:{...task,saleModality:DEFAULT_SALE_MODALITY};
}

export function saleModalityLabel(value:ProcessTask['saleModality']):string{
 return value==='intermediacao'?'Intermediação (Comissão)':value==='spe'?'Venda SPE':'Venda SPE (padrão, sem modalidade registrada)';
}

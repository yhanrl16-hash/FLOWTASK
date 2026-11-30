import type {ProcessTask} from '../types';
import {taskSaleNumber} from './processIdentity';
import {normalizeSaleDate} from './revenueResponsibility';

/** Referências exclusivamente do cadastro recebido: sem rascunhos, datas presumidas ou novas gravações. */
export function reviewSpeReferences(task:Pick<ProcessTask,'customFields'|'adminCancellationData'>){
 const raw=task.adminCancellationData?.defaultingSinceDate?.trim()||'';
 const iso=normalizeSaleDate(raw);
 return {
  saleNumber:taskSaleNumber(task)||'Não informado',
  defaultingSinceDate:iso?iso.split('-').reverse().join('/'):raw?'Data inválida — conferir cadastro':'Não informada',
 };
}

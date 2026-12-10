import type {ProcessTask} from '../types';
import {findCompanyWork,isCommissionWork} from '../services/companyWorks';

type Modality=NonNullable<ProcessTask['saleModality']>;
export function oppositeSaleModality(task:ProcessTask):Modality|undefined{
  const explicit=task.saleModality;
  if(explicit==='spe')return 'intermediacao';
  if(explicit==='intermediacao')return 'spe';
  const classification=(task.customFields?.['Tipo de venda']||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
  if(classification==='SPE'||classification==='VENDA SPE')return 'intermediacao';
  if(['COMISSAO','VENDA DE COMISSAO','INTERMEDIACAO'].includes(classification))return 'spe';
  const work=findCompanyWork(task.enterprise||task.customFields?.Obra||'','workCode');
  return work?(isCommissionWork(work)?'spe':'intermediacao'):undefined;
}
export function saleModalityLabel(value:Modality|undefined){
  return value==='spe'?'VENDA SPE':value==='intermediacao'?'COMISSÃO':'Não informada';
}

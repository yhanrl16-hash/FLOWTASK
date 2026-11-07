import type {ProcessTask} from '../types';
import {formatBoletoReceitaName,type BoletoReceitaNameFields} from './attachmentFilename';
import {BOLETO_RECEITA_TEMPLATE} from './boletoReceitaSettings';
import type {MunicipalFeeValues} from './municipalTransferFee';
import {canonicalCompanyLoteamento,companyKey,getCompanyWorks} from '../services/companyWorks';

/** Only fields specific to the boleto; shared payment values stay authoritative. */
export type PaymentBoletoFields={vencimento:string;complemento:string};
export const emptyPaymentBoletoFields=():PaymentBoletoFields=>({vencimento:'',complemento:''});

/** Seleção de loteamento é a fonte da obra, sem duplicar o formulário. */
export function workCodeFromPaymentLoteamento(loteamento:string,task?:ProcessTask):string{
 const selected=loteamento.trim();
 if(selected){
  const canonical=canonicalCompanyLoteamento(selected,task?.enterprise);
  const found=getCompanyWorks().find(row=>row.loteamento&&companyKey(row.loteamento)===companyKey(canonical));
  if(found)return found.workCode;
  // Não usar uma obra antiga quando o operador selecionar outro loteamento.
  if(task?.loteamento&&companyKey(canonicalCompanyLoteamento(task.loteamento,task.enterprise))!==companyKey(canonical))return '';
  return task?.enterprise?.trim()||'';
 }
 return task?.enterprise?.trim()||'';
}

/** Free-form payment periods (e.g. 2024 A 2026) are not always years. */
export function boletoYearsFromPeriod(period:string):{start:string;end:string}{
 const value=period.trim();
 const matched=/^(\d{4})(?:\s*(?:A|AT[EÉ]|-|\/)\s*(\d{4}))?$/.exec(value);
 return matched?{start:matched[1],end:matched[2]||matched[1]}:{start:'',end:''};
}

export function paymentBoletoValues(
 payment:MunicipalFeeValues,extras:PaymentBoletoFields,task?:ProcessTask
):BoletoReceitaNameFields{
 const years=boletoYearsFromPeriod(payment.ano);
 return {
  quadra:payment.quadra,
  lote:payment.lote,
  obra:workCodeFromPaymentLoteamento(payment.loteamento,task),
  receitaTipo:payment.descricaoTaxa.trim(),
  receitaAnoInicial:years.start,
  receitaAnoFinal:years.end,
  // Payment execution and boleto due date must never be confused.
  vencimento:extras.vencimento.trim(),
 };
}
export function paymentBoletoAttempted(extras:PaymentBoletoFields):boolean{
 return Boolean(extras.vencimento?.trim()||extras.complemento?.trim());
}

/** Filename base only. This function never renames/uploads an attachment. */
export function buildPaymentBoletoName(
 payment:MunicipalFeeValues,extras:PaymentBoletoFields,task?:ProcessTask,template=BOLETO_RECEITA_TEMPLATE
):string{
 const base=formatBoletoReceitaName(paymentBoletoValues(payment,extras,task),template);
 const note=extras.complemento.normalize('NFKC').trim()
  .replace(/[<>:"/\\|?*\u0000-\u001f]/g,' ')
  .replace(/\s+/g,' ').replace(/[. ]+$/g,'').trim().toLocaleUpperCase('pt-BR');
 if(extras.complemento.trim()&&!note)throw Error('O complemento do boleto não contém texto válido.');
 if(note.length>80)throw Error('O complemento do boleto deve ter no máximo 80 caracteres.');
 const filename=note?base+' - '+note:base;
 if(filename.length>220)throw Error('O nome do boleto deve ter no máximo 220 caracteres.');
 return filename;
}

import type {ProcessTask} from '../types';
import {formatBoletoReceitaName,type BoletoReceitaNameFields} from './attachmentFilename';
import {BOLETO_RECEITA_TEMPLATE} from './boletoReceitaSettings';
import type {MunicipalFeeValues} from './municipalTransferFee';

/** Only fields specific to the boleto; shared payment values stay authoritative. */
export type PaymentBoletoFields={
 obra:string;
 receitaTipo:string;
 anoInicial:string;
 anoFinal:string;
 vencimento:string;
 complemento:string;
};
export const emptyPaymentBoletoFields=():PaymentBoletoFields=>({
 obra:'',receitaTipo:'',anoInicial:'',anoFinal:'',vencimento:'',complemento:'',
});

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
  obra:extras.obra.trim()||task?.enterprise?.trim()||task?.customFields?.Obra?.trim()||'',
  receitaTipo:extras.receitaTipo.trim()||payment.descricaoTaxa.trim(),
  receitaAnoInicial:extras.anoInicial.trim()||years.start,
  receitaAnoFinal:extras.anoFinal.trim()||years.end,
  // Payment execution and boleto due date must never be confused.
  vencimento:extras.vencimento.trim(),
 };
}
export function paymentBoletoAttempted(extras:PaymentBoletoFields):boolean{
 return Object.values(extras).some(value=>value.trim().length>0);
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

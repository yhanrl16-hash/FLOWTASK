import type {ProcessTask} from '../types';
import {normalizeProcessFieldLabel} from './processCustomFieldDeduplication';

const registrationLabel=/^(?:USR ?CADASTRO|USUARIO ?(?:DE |DO )?CADASTRO|CADASTRADO POR)(?: ORIGINAL)?$/;
const clean=(v:unknown)=>typeof v==='string'?v.replace(/[\r\n\t]+/g,' ').trim():'';
const unique=(values:unknown[])=>[...new Map(values.map(clean).filter(Boolean).map(value=>[value.toLocaleLowerCase('pt-BR'),value])).values()];
const result=(values:string[])=>values.length>1?'Divergência: '+values.join(' | '):values[0]||'';

/** Dados do cadastro original; não substituir pelo responsável atual, pelo
 * importador de CSV nem pelo autor de uma aprovação/alteração posterior. */
export function processRegistrationUser(task:Pick<ProcessTask,'customFields'|'customFieldLabels'|'csvImport'|'auditLogs'|'history'>):string{
 const mapped=task.csvImport?.columnMapping?.USRCADASTRO;
 const match=(key:string)=>registrationLabel.test(normalizeProcessFieldLabel(key))||Boolean(mapped&&normalizeProcessFieldLabel(mapped)===normalizeProcessFieldLabel(key));
 const current=unique(Object.entries(task.customFields||{}).filter(([key])=>match(key)||match(task.customFieldLabels?.[key]||'')).map(([,value])=>value));
 if(current.length)return result(current);
 if(task.csvImport){
  const {headers,row}=task.csvImport;
  return result(unique((headers||[]).map((header,index)=>match(header)?row?.[index]:'')));
 }
 // Somente criação explícita do registro nativo, compatível com o cadastro
 // manual do Flowtask; nunca deduzir o nome a partir da atribuição atual.
 const audit=unique((task.auditLogs||[]).filter(entry=>['CRIACAO DE PROCESSO','DUPLICACAO DE PROCESSO'].includes(normalizeProcessFieldLabel(entry.action||''))).map(entry=>entry.user));
 if(audit.length)return result(audit);
 return result(unique((task.history||[]).filter(entry=>normalizeProcessFieldLabel(entry.previousStageName||'')==='CRIACAO'&&/^Abertura de processo:|^Duplicação de /i.test(entry.reason||'')).map(entry=>entry.user)));
}

export const registrationUserNoteLine=(task:Parameters<typeof processRegistrationUser>[0])=>
 'USUÁRIO DE CADASTRO: '+(processRegistrationUser(task)||'Não informado');

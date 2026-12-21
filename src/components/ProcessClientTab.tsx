import {clientBlockApplies} from '../services/clientBlocks';
import React, {useState} from 'react';
import {Pencil} from 'lucide-react';
import type {ProcessTask} from '../types';
import {ProcessCustomFields} from './ProcessCustomFields';
import {getProcessSummaryFallback,normalizeProcessFieldLabel} from '../utils/processCustomFieldDeduplication';
import {processExportKey} from '../utils/processExportKey';
import {spcReviewStatusLabel} from '../utils/spcReviewStatus';
import {processTerminationReason} from '../utils/terminationReason';
import {auditProcessCompanyWork} from '../utils/companyWorkAudit';

type Props={task:ProcessTask;onOpenEdit?:(task:ProcessTask)=>void;onSaveCustomField?:(key:string,oldValue:string,newValue:string)=>boolean;showCustomFields?:boolean;onSaveSaleModality?:(task:ProcessTask,value:NonNullable<ProcessTask['saleModality']>)=>Promise<boolean>};
type Cell={title:string;value:string;readOnly?:boolean};
export function ProcessClientTab({task,onOpenEdit,onSaveCustomField,showCustomFields=true,onSaveSaleModality}:Props){
 const imported=getProcessSummaryFallback(task.customFields,task.customFieldLabels);
 const companyAudit=auditProcessCompanyWork(task);
 const quadra=task.quadra?.trim()||imported.quadra||'';
 const lote=task.lote?.trim()||imported.lote||'';
 const importedIdentifier=imported.property||'';
 const parsedIdentifier=importedIdentifier.match(/(?:QD|QUADRA)\s*([A-Z0-9-]+).*?(?:LT|LOTE)\s*([A-Z0-9-]+)/i);
 const importedPropertyValue=parsedIdentifier?`QUADRA ${parsedIdentifier[1]} E LOTE ${parsedIdentifier[2]}`:importedIdentifier;
 const canonicalProperty=quadra||lote?['QUADRA '+(quadra||'—'),'LOTE '+(lote||'—')].join(' E '):'';
 const mergeValue=(canonical:string|undefined,source:string|undefined)=>{
  const current=canonical?.trim()||'';
  const importedValue=source?.trim()||'';
  if(!current)return importedValue||'Não informado';
  if(!importedValue)return current;
  const prefix='Divergência nos dados importados: ';
  const sourceValues=importedValue.startsWith(prefix)?importedValue.slice(prefix.length).split(' | '):[importedValue];
  const values=[current,...sourceValues].filter((value,index,array)=>value&&array.findIndex(item=>normalizeProcessFieldLabel(item)===normalizeProcessFieldLabel(value))===index);
  return values.length>1?'Divergência no cadastro: '+values.join(' | '):values[0];
 };
 const propertyValue=mergeValue(canonicalProperty,importedPropertyValue);
 const currentBlocks=(task.clientBlocks||[]).filter(block=>clientBlockApplies(task,block));
 const historicalBlocks=(task.clientBlocks||[]).filter(block=>!clientBlockApplies(task,block));
 const cells:Cell[]=[
  {title:'Nome do titular',value:mergeValue(task.clientName,imported.clientName)},
  {title:'ID do cliente',value:mergeValue(task.clientId,imported.clientId)},
  {title:'Identificação do imóvel',value:propertyValue},
  {title:'CHAVE',value:processExportKey(task)||'Aguardando obra e venda',readOnly:true},
  {title:'CCI',value:String(Object.entries(task.customFields||{}).find(([key])=>key.trim().toUpperCase()==='CCI')?.[1]??'').trim()||'Não informado'},
  {title:'Loteamento',value:mergeValue(task.loteamento,imported.loteamento)},
  {title:'Empreendimento / Obra',value:mergeValue(task.enterprise,imported.enterprise)},
  {title:'SPE / Incorporadora',value:task.companySpe?.trim()||(imported.company||'Não confirmada no cadastro')},
  {title:'CPF / CNPJ',value:task.clientDoc?task.clientDoc.replace(/\d(?=(?:\D*\d){2})/g,'*'):'Não informado',readOnly:true},
  {title:'Motivo do distrato',value:processTerminationReason(task)||'Não informado',readOnly:true},
  {title:'Bloqueios no Sistema S',value:currentBlocks.length?currentBlocks.join(' · '):'Nenhum bloqueio registrado para esta obra',readOnly:true},
  ...(historicalBlocks.length?[{title:'Histórico de outros códigos de bloqueio',value:historicalBlocks.join(' · '),readOnly:true}]:[]),
  {title:'Comissão em aberto',value:task.customFields?.['Comissão em aberto']||'Não informado',readOnly:true},
  ...(task.customFields?.['Comissão em aberto']==='Sim'?[{title:'Inscrição no SPC — comissão em aberto',value:task.customFields?.['Inscrição no SPC — comissão em aberto']||'Consulta pendente',readOnly:true}]:[]),
  {title:'Cliente incluído no SPC (Revisão)',value:spcReviewStatusLabel(task),readOnly:true}
 ];
 return <section className="space-y-6" aria-label="Resumo e dados completos do cliente e do imóvel">
  <div><h3 className="text-base font-bold text-slate-900">Resumo do cadastro</h3>
   <p className="mt-1 text-xs text-slate-500">Todos os dados do cliente, imóvel e cadastro complementar em uma única visão.</p>
  </div>
  <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
   {cells.map(item=><div key={item.title} className="min-w-0">
    <div className="flex items-center justify-between gap-2">
     <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{item.title}</span>
     {onOpenEdit&&!item.readOnly&&<button type="button" onClick={()=>onOpenEdit(task)} aria-label={'Editar '+item.title} title={'Editar '+item.title}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-500 transition hover:bg-slate-100 hover:text-indigo-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"><Pencil className="h-3.5 w-3.5"/></button>}
    </div>
    <strong className="mt-1 block break-words text-sm font-semibold text-slate-900">{item.value}</strong>
   </div>)}
  </div>
  <SaleModalityField key={task.id} task={task} onSave={onSaveSaleModality}/>
  {companyAudit.status!=='conforme'&&<div role="status" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">
    <strong>Auditoria do vínculo Obra/SPE: {companyAudit.status==='divergente'?'DIVERGÊNCIA':'CONFERÊNCIA NECESSÁRIA'}</strong>
    <p className="mt-1">Há {companyAudit.issues.length} item(ns) a verificar. Confira as fontes e os valores esperados em Todos os Processos → Auditoria de empresas e obras. Nenhuma atribuição automática será realizada.</p>
    {imported.company&&!task.companySpe?.trim()&&<p className="mt-1">Valor importado não confirmado. A empresa exibida no resumo é informativa e não substitui o cadastro validado.</p>}
  </div>}
  {showCustomFields&&task.customFields&&Object.keys(task.customFields).length>0&&
   <ProcessCustomFields fields={task.customFields} labels={task.customFieldLabels} processType={task.processType} hideSummaryFields onSaveField={onSaveCustomField} onOpenEdit={onOpenEdit?()=>onOpenEdit(task):undefined}/>
  }
 </section>;
}


function SaleModalityField({task,onSave}:{task:ProcessTask;onSave?:Props['onSaveSaleModality']}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const saved=task.saleModality==='intermediacao'||task.saleModality==='spe'?task.saleModality:'';
 const change=async(value:string)=>{
  if(!onSave||busy||(value!=='intermediacao'&&value!=='spe')||value===saved)return;
  setBusy(true);setError('');
  try{if(!await onSave(task,value))throw Error('A classificação não foi confirmada. Confira a conexão e tente novamente.');}
  catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
 };
 return <section className="rounded-lg border border-slate-200 p-3 space-y-2" aria-label="Modalidade da venda">
  <label htmlFor={'sale-modality-'+task.id} className="block text-xs font-bold">A venda é referente a qual modalidade?</label>
  <select id={'sale-modality-'+task.id} className="w-full max-w-md rounded-lg border p-2 text-sm" value={saved} disabled={!onSave||busy} onChange={e=>void change(e.target.value)}>
   <option value="" disabled>Não informado — selecione a modalidade</option>
   <option value="intermediacao">Intermediação (Comissão)</option>
   <option value="spe">Venda SPE</option>
  </select>
  <p className="text-xs text-slate-500">Classificação individual da venda, sem alterar a empresa, os valores ou os cálculos do processo.</p>
  {busy&&<p role="status" className="text-xs">Confirmando na base compartilhada…</p>}
  {error&&<p role="alert" className="text-xs text-red-600">{error}</p>}
 </section>;
}

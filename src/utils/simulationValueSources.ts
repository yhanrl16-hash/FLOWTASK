import {canonicalDistratoAllocation,synchronizeDistratoToAdministrative} from './canonicalDistratoAllocation';
import type {AdministrativeCancellationData,DistratoScreenData,ProcessTask} from '../types';
import {calculateDistratoTotals} from './processCalculations';

type SourceSection='Distrato'|'Cancelamento ADM'|'IPTU por exercício'|'Custas lançadas'|'Outras receitas'|'Abatimentos';
export type SimulationValueSource={id:string;label:string;section:SourceSection;amount:number;origin:string;unit?:'R$'|'%';};
const FINITE_MAX=1_000_000_000;
const money=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?value:0;
const fieldsD=[
 ['paidPrincipalAmount','Valor principal pago'],
 ['contractInterestAmount','Juros contratuais'],
 ['monetaryCorrectionAmount','Correção monetária'],
 ['additionAmount','Acréscimos'],
 ['discountAmount','Descontos concedidos'],
 ['assignmentOfRightsAmount','Cessão de direitos'],
 ['retentionPercentage','Retenção contratual (%)'],
 ['outstandingIptuAmount','IPTU já descontado no distrato'],
 ['outstandingSaleCostsAmount','Custas já descontadas no distrato']
] as const;
const fieldsA=[
 ['refundBaseAmount','Base manual do cancelamento'],
 ['iptuCostsAmount','Custas de IPTU'],
 ['cartorioCostsAmount','Custas de cartório'],
 ['inspectionCost','Taxa de vistoria'],
 ['wasteFeeProportionalAmount','Taxa de lixo'],
 ['iptuAdminRate','Taxa administrativa de IPTU (%)']
] as const;
const safe=(s:string)=>s;
/** Cada id aponta para um campo financeiro EXISTENTE do ProcessTask. Valores
 * calculados não estão nesta lista, porque não podem ser editados diretamente.
 */
export function simulationValueSources(task:ProcessTask):SimulationValueSource[]{
 const d=task.distratoData;
 const a=task.adminCancellationData;
 const entries:SimulationValueSource[]=[];
 if(d)for(const [key,label] of fieldsD){
  const value=d[key];
  entries.push({id:'distrato.'+key,label,section:'Distrato',amount:money(value),origin:'distratoData.'+key,
    unit:key==='retentionPercentage'?'%':'R$'});
 }
 if(a){
  const hasDetailedIptu=!!a.iptuRevenueItems?.length;
  const usesPeriod=Boolean(a.calculationDate||hasDetailedIptu);
  const taxField=usesPeriod?'iptuBaseValue':'iptuPendingAmount';
  entries.push({id:'admin.'+taxField,label:usesPeriod?'Base anual do IPTU':a.legacyIptuConfirmed===true?'IPTU legado confirmado':'IPTU histórico sem discriminação (aguardando conferência)',
   section:'Cancelamento ADM',amount:money(a[taxField]),origin:'adminCancellationData.'+taxField});
  for(const [key,label] of fieldsA){
   if(key==='refundBaseAmount'&&(a.refundBaseAmount===undefined||canonicalDistratoAllocation(task)))continue;
   if(task.category==='Distrato Bilateral'&&key==='inspectionCost')continue;
   entries.push({id:'admin.'+key,label,section:'Cancelamento ADM',amount:money(a[key]),origin:'adminCancellationData.'+key,
    unit:key==='iptuAdminRate'?'%':'R$'});
  }
  for(const [type,list,section] of [
   ['iptu',a.iptuRevenueItems||[],'IPTU por exercício'],
   ['cost',a.costRevenueItems||[],'Custas lançadas'],
   ['additional',a.additionalRevenues||[],'Outras receitas'],
   ['deduction',a.refundDeductions||[],'Abatimentos']
  ] as const){
   for(const entry of list){
    entries.push({id:type+':'+safe(entry.id),
     label:type==='deduction'?('installment' in entry?(entry.installment||'Abatimento'):'Abatimento'):
       ('description' in entry?(entry.description||'Lançamento sem descrição'):'Lançamento sem descrição'),
     section,amount:money(entry.amount),origin:'adminCancellationData.'+
      ({iptu:'iptuRevenueItems',cost:'costRevenueItems',additional:'additionalRevenues',deduction:'refundDeductions'} as const)[type]+'.'+entry.id+'.amount'});
   }
  }
 }
 return entries;
}

/** Atualização segura da fonte CANÔNICA, nunca de totais calculados ou
 * paymentAllocations.amount, que são previsões independentes da restituição.
 * Preserva colunas e lançamentos não editados.
 */
export function applySimulationSourceValue(task:ProcessTask,id:string,value:number):ProcessTask{
 if(!Number.isFinite(value)||value<0||value>FINITE_MAX||Math.abs(value*100-Math.round(value*100))>0.000001)
  throw new Error('Informe um valor positivo ou zero, com no máximo duas casas decimais.');
 const source=simulationValueSources(task).find(row=>row.id===id);
 if(!source)throw new Error('O campo não existe mais no processo. Recarregue antes de salvar.');
 const amount=Math.round(value*100)/100;
 if(source.unit==='%'&&amount>100)throw new Error('A porcentagem deve ficar entre 0% e 100%.');
 if(id.startsWith('distrato.')){
  const key=id.slice(9) as keyof DistratoScreenData;
  if(!task.distratoData)throw new Error('Os dados do distrato não estão cadastrados.');
  const previous=task.distratoData;
  const updated={...previous,[key]:amount,...(key==='outstandingSaleCostsAmount'?{outstandingSaleCostsSource:'manual' as const}:{})};
  const calculated=calculateDistratoTotals(updated);
  const synced=synchronizeDistratoToAdministrative(task,{...updated,...calculated});
  if(canonicalDistratoAllocation(synced))return synced;
  const previousTotals=calculateDistratoTotals(previous);
  const originalAdmin=task.adminCancellationData;
  // Quando a base administrativa era explicitamente vinculada à restituição
  // antiga, mantê-la vinculada ao novo valor; bases editadas manualmente não
  // podem ser sobrescritas por esta operação.
  const shouldFollow=originalAdmin?.refundBaseAmount!==undefined&&
   Math.round(originalAdmin.refundBaseAmount*100)===Math.round(previousTotals.totalToReceive*100);
  return {...task,distratoData:synced.distratoData,...shouldFollow&&originalAdmin?{
   adminCancellationData:{...originalAdmin,refundBaseAmount:calculated.totalToReceive}
  }:{}};
 }
 if(!task.adminCancellationData)throw new Error('É necessário cadastrar a aba Cancelamento ADM antes de lançar encargos.');
 const admin=task.adminCancellationData;
 if(id.startsWith('admin.')){
  const key=id.slice(6) as keyof AdministrativeCancellationData;
  if(!simulationValueSources(task).some(row=>row.id===id))throw new Error('Campo financeiro não encontrado.');
  return {...task,adminCancellationData:{...admin,[key]:amount}};
 }
 const colon=id.indexOf(':');
 if(colon<0)throw new Error('Tipo de lançamento financeiro inválido.');
 const type=id.slice(0,colon),entryId=id.slice(colon+1);
 const key=({iptu:'iptuRevenueItems',cost:'costRevenueItems',additional:'additionalRevenues',deduction:'refundDeductions'} as const)[type as 'iptu'|'cost'|'additional'|'deduction'];
 if(!key)throw new Error('Tipo de lançamento financeiro desconhecido.');
 const sourceList=admin[key]||[];
 if(sourceList.filter(item=>item.id===entryId).length!==1)throw new Error('Lançamento ausente ou duplicado; nenhuma alteração efetuada.');
 const next=sourceList.map(item=>item.id===entryId?{...item,amount}:item);
 return {...task,adminCancellationData:{...admin,[key]:next}};
}

export type SimulationNewItem={kind:'iptu'|'cost'|'additional';description:string;period:string;amount:number;discountFromRefund?:boolean;year?:number};
/** A inserção também é feita diretamente no campo do processo; nunca em lista
 * local exclusiva da Simulação. */
export function addSimulationSourceItem(task:ProcessTask,item:SimulationNewItem):ProcessTask{
 if(!task.adminCancellationData)throw new Error('Cadastre o Cancelamento ADM antes de adicionar uma receita/custa.');
 if(!item.description.trim()||item.description.length>140)throw new Error('Informe uma descrição de até 140 caracteres.');
 if(!Number.isFinite(item.amount)||item.amount<=0||item.amount>FINITE_MAX||Math.abs(item.amount*100-Math.round(item.amount*100))>0.000001)
  throw new Error('Informe um valor maior que zero com até duas casas decimais.');
 if(item.year!==undefined&&(!Number.isInteger(item.year)||item.year<1900||item.year>2200))throw new Error('Ano de competência inválido.');
 const admin=task.adminCancellationData;
 const id='sim-'+Date.now()+'-'+Math.random().toString(36).slice(2,9);
 const common={id,description:item.description.trim(),period:item.period.trim(),amount:Math.round(item.amount*100)/100,
  ...(item.year?{year:item.year}:{})};
 if(item.kind==='iptu')return {...task,adminCancellationData:{...admin,iptuRevenueItems:[...(admin.iptuRevenueItems||[]),{...common,useCalculationDate:false,calculationMode:'integral'}]}};
 if(item.kind==='cost')return {...task,adminCancellationData:{...admin,costRevenueItems:[...(admin.costRevenueItems||[]),{...common,discountFromRefund:true}]}};
 return {...task,adminCancellationData:{...admin,additionalRevenues:[...(admin.additionalRevenues||[]),{...common,discountFromRefund:item.discountFromRefund===true}]}};
}

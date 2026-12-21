import type {ProcessTask,Stage} from '../types';
import {getCompanyWorks,lookupWorkCode,type CompanyWork} from '../services/companyWorks';
import {parseQuadraLote} from '../services/sheetProcessMapping';

/**
 * A pontuação é um índice de coincidências, NÃO uma probabilidade estatística.
 * Apenas identidades fortes bloqueiam cadastro; semelhanças parciais são alertas
 * para conferência humana e nunca modificam/mesclam processos.
 */
export type ProcessIdentityFields=Pick<ProcessTask,'clientId'|'clientName'|'enterprise'|'loteamento'|'quadra'|'lote'> & {
 id?:string;
 processNumber?:string;
 currentStageId?:string;
 clientDoc?:string;
 companySpe?:string;
 category?:ProcessTask['category'];
 sublote?:string;
 customFields?:Record<string,string>;
};
export type DuplicateConfidence='muito alta'|'alta'|'moderada';
export type ProcessDuplicateMatch={
 task:ProcessTask;
 stageName:string;
 reasons:string[];
 differences:string[];
 score:number;
 matchedFields:number;
 confidence:DuplicateConfidence;
 requiresBlock:boolean;
};
type Identity=ReturnType<typeof processRegistrationIdentity>;
const normalized=(value:unknown)=>String(value??'').normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
const identifier=(value:unknown)=>normalized(value).replace(/[^A-Z0-9]/g,'');
const empty=new Set(['','0','NA','NAA','NAOINFORMADO','NAOCADASTRADO',
 'NAOSEAPLICA','PENDENTE','SEMREGISTRO','SEMIDENTIFICACAO','INDEFINIDO',
 'DESCONHECIDO','NULO','NULL','UNDEFINED','-']);
const key=(value:unknown)=>{const v=identifier(value);return empty.has(v)?'':v;};
const lotCode=(value:unknown)=>key(value).replace(/^0+(?=\d)/,'');
const field=(values:Record<string,string>|undefined,...names:string[])=>{
 if(!values)return '';
 const namesSet=new Set(names.map(identifier));
 return Object.entries(values).find(([name,value])=>namesSet.has(identifier(name))&&key(value))?.[1]||'';
};
const validDocument=(value:unknown)=>{
 const digits=String(value??'').replace(/\D/g,'');
 return (digits.length===11||digits.length===14)&&!/^(\d)\1+$/.test(digits)?digits:'';
};

function normalizeProcessRegistrationIdentity(candidate:ProcessIdentityFields,resolveWork:(value:unknown)=>string){
 const rawWork=candidate.enterprise||candidate.loteamento||
  field(candidate.customFields,'Obra','Código obra','Codigo da obra','Empreendimento');
 // SPE sozinha não identifica obra: uma incorporadora pode possuir vários lotes.
 // Empresas podem vir como "A5 EMPREENDIMENTOS IMOBILIARIOS", enquanto
 // outros registros trazem apenas "A5". Normalizar o prefixo cadastrado.
 const companyPrefix=/^([A-Z0-9]{1,12})\s+EMPREENDIMENTOS?\b/.exec(normalized(rawWork))?.[1]||'';
 const work=resolveWork(rawWork)||
  (companyPrefix?resolveWork(companyPrefix):'')||key(rawWork);
 const rawAddress=field(candidate.customFields,'Identificador','Identificação do imóvel',
  'Identificacao do imovel','Quadra e Lote');
 const address=parseQuadraLote(rawAddress);
 return {
  work,
  quadra:lotCode(candidate.quadra||address.quadra),
  lote:lotCode(candidate.lote||address.lote),
  sublote:lotCode(candidate.sublote||field(candidate.customFields,'Sublote','Sub lote')),
  clientId:key(candidate.clientId||field(candidate.customFields,'ID do cliente','ID Cliente')),
  clientName:key(candidate.clientName||field(candidate.customFields,'Nome do cliente','Titular')),
  clientDoc:validDocument(candidate.clientDoc||field(candidate.customFields,'CPF','CPF do cliente',
   'CPF/CNPJ','CPF/CNPJ do cliente','CNPJ do cliente')),
  sale:key(field(candidate.customFields,'Venda','Número da venda','Numero da venda','Chave')),
  number:key(candidate.processNumber),
  contract:key(field(candidate.customFields,'Número do contrato','Numero do contrato',
   'Contrato','CCI','Código do contrato','Codigo contrato')),
  registry:key(field(candidate.customFields,'Matrícula','Matricula','Matrícula do imóvel',
   'Matricula do imovel')),
  loteamento:key(candidate.loteamento),
  companySpe:key(candidate.companySpe),
  category:key(candidate.category),
  phone:key(field(candidate.customFields,'Telefone do cliente','Celular','Telefone')),
  email:key(field(candidate.customFields,'E-mail','Email','Email do cliente')),
 };
}
export function processRegistrationIdentity(candidate:ProcessIdentityFields){
 return normalizeProcessRegistrationIdentity(candidate,lookupWorkCode);
}
const equal=(left:string,right:string)=>Boolean(left&&right&&left===right);
const different=(left:string,right:string)=>Boolean(left&&right&&left!==right);
function compare(left:Identity,right:Identity){
 const sameNumber=equal(left.number,right.number);
 const sameWork=equal(left.work,right.work);
 const saleConflict=different(left.sale,right.sale);
 const sublotConflict=different(left.sublote,right.sublote);
 const sameParcel=equal(left.quadra,right.quadra)&&equal(left.lote,right.lote)&&!sublotConflict;
 const sameSaleIdentifier=equal(left.sale,right.sale);
 const sameSale=sameWork&&sameSaleIdentifier;
 const sameContract=sameWork&&equal(left.contract,right.contract);
 const sameRegistry=sameWork&&equal(left.registry,right.registry);
 const sameId=equal(left.clientId,right.clientId);
 const sameDoc=equal(left.clientDoc,right.clientDoc);
 const sameName=equal(left.clientName,right.clientName);
 // A obra pode ter sido importada incorretamente (ex.: PG2 em lugar de A5).
 // Apenas cliente + unidade com evidência adicional autorizam um alerta
 // entre obras diferentes. NUNCA autoriza bloqueio automático.
 const crossWorkReview=!sameWork&&sameParcel&&(
  (sameId&&(sameName||sameDoc||sameSaleIdentifier))||
  (sameDoc&&sameName)
 );
 // Vendas diferentes na mesma obra continuam sendo contratações distintas.
 // Divergência de obra sem evidência forte também não gera falso positivo.
 if(!sameNumber&&(saleConflict||(!sameWork&&!crossWorkReview)))return null;
 // Lotes diferentes de uma mesma pessoa não geram alerta somente pelo titular.
 if(sameWork&&!sameParcel&&!sameSale&&!sameContract&&!sameRegistry&&!sameNumber)return null;
 if(sublotConflict&&!sameNumber&&!sameSale&&!sameContract&&!sameRegistry)return null;
 const differences:string[]=[];
 if(saleConflict)differences.push('Números de venda diferentes');
 if(different(left.work,right.work))differences.push('Obras diferentes');
 if(different(left.quadra,right.quadra)||different(left.lote,right.lote))differences.push('Quadra ou lote diferentes');
 if(sublotConflict)differences.push('Sublotes diferentes');
 if(different(left.clientId,right.clientId))differences.push('IDs de cliente diferentes');
 if(different(left.clientDoc,right.clientDoc))differences.push('CPF/CNPJ diferentes');
 const reasons:string[]=[];
 let points=0,matchedFields=0;
 const add=(condition:boolean,weight:number,reason:string)=>{
  if(condition){points+=weight;matchedFields++;reasons.push(reason);}
 };
 add(sameNumber,70,'Mesmo número de processo');
 add(sameWork,12,'Mesma Obra');
 add(sameSale,44,'Mesma Venda e Obra');
 add(!sameWork&&sameSaleIdentifier,22,'Mesmo número da venda, mas obras divergentes');
 add(sameParcel,25,'Mesma Quadra e Lote');
 add(sameId,19,'Mesmo ID do cliente');
 add(sameDoc,22,'Mesmo CPF/CNPJ do cliente');
 add(sameName,8,'Mesmo nome do titular');
 add(sameContract,15,'Mesmo número de contrato/CCI');
 add(sameRegistry,15,'Mesma matrícula do imóvel');
 add(sameParcel&&equal(left.sublote,right.sublote),5,'Mesmo sublote');
 add(sameWork&&equal(left.loteamento,right.loteamento),5,'Mesmo loteamento');
 add(equal(left.companySpe,right.companySpe),3,'Mesma SPE');
 add(equal(left.category,right.category),3,'Mesmo tipo de processo');
 add(equal(left.phone,right.phone),2,'Mesmo telefone');
 add(equal(left.email,right.email),2,'Mesmo e-mail');
 if(sameWork&&sameParcel&&sameId)
  reasons.push('Mesmo ID do titular, Quadra, Lote e Empreendimento');
 if(sameWork&&sameParcel&&sameName)
  reasons.push('Mesmo titular, Quadra, Lote e Empreendimento');
 if(crossWorkReview)
  reasons.push('Identidade do cliente e unidade coincidentes: conferir código da obra');
 const requiresBlock=Boolean(sameWork&&!saleConflict&&(
   sameSale||sameParcel&&(sameId||sameName||sameDoc)
 ));
 const anchor=sameNumber||sameSale||sameParcel||sameContract||sameRegistry;
 // Indicadores fracos não bastam: uma simples SPE, categoria ou telefone
 // compartilhado não é evidência de duplicidade.
 if(!anchor)return null;
 // Colisão do número continua visível mesmo se outros campos forem divergentes.
 const adjusted=sameNumber?points:points;
 const score=Math.min(100,adjusted);
 if(!requiresBlock&&!sameNumber&&score<35)return null;
 const confidence:DuplicateConfidence=score>=80?'muito alta':score>=55?'alta':'moderada';
 return {reasons,differences,score,matchedFields,confidence,requiresBlock};
}

export function duplicateIdentityKeys(candidate:ProcessIdentityFields):string[]{
 const x=processRegistrationIdentity(candidate);
 if(!x.work)return [];
 const keys:string[]=[];
 if(x.sale)keys.push(['sale',x.work,x.sale].join(':'));
 if(x.contract)keys.push(['contract',x.work,x.contract].join(':'));
 if(x.registry)keys.push(['registry',x.work,x.registry].join(':'));
 if(x.quadra&&x.lote)keys.push(['parcel',x.work,x.quadra,x.lote,x.sublote||''].join(':'));
 if(x.quadra&&x.lote&&x.clientId)keys.push(['client-id',x.work,x.quadra,x.lote,x.clientId].join(':'));
 if(x.quadra&&x.lote&&x.clientName)keys.push(['client-name',x.work,x.quadra,x.lote,x.clientName].join(':'));
 return [...new Set(keys)];
}
/** Chaves amplas, inclusive entre obras divergentes, indexam revisão;
 * NÃO autorizam bloqueio sem a avaliação completa da identidade. */
export function duplicateReviewKeys(candidate:ProcessIdentityFields):string[]{
 const x=processRegistrationIdentity(candidate);
 const keys=duplicateIdentityKeys(candidate);
 if(x.number)keys.push('process-number:'+x.number);
 // Indexação adicional INDEPENDENTE da obra, restrita a cliente + unidade.
 // A comparação posterior exige mais dados antes de recomendar revisão.
 if(x.quadra&&x.lote){
  if(x.clientId)keys.push(['review-client-parcel',x.clientId,x.quadra,x.lote].join(':'));
  if(x.clientDoc)keys.push(['review-doc-parcel',x.clientDoc,x.quadra,x.lote].join(':'));
  if(x.clientName)keys.push(['review-name-parcel',x.clientName,x.quadra,x.lote].join(':'));
 }
 if(!x.work)return [...new Set(keys)];
 if(x.quadra&&x.lote)
  keys.push(['review-parcel',x.work,x.quadra,x.lote].join(':'));
 if(x.contract)keys.push(['review-contract',x.work,x.contract].join(':'));
 if(x.registry)keys.push(['review-registry',x.work,x.registry].join(':'));
 return [...new Set(keys)];
}

// Um único catálogo por consulta. Obras repetidas reutilizam a resolução de
// apelidos, sem reler/validar o localStorage para cada par de processos.
function createWorkResolver(rows:readonly CompanyWork[]){
 const codes=new Map<string,string>();
 return (value:unknown):string=>{
  const key=String(value??'');
  const cached=codes.get(key);
  if(cached!==undefined)return cached;
  const code=lookupWorkCode(value,rows);
  codes.set(key,code);
  return code;
 };
}

export function assessProcessDuplicate(
 candidate:ProcessIdentityFields,existing:ProcessIdentityFields
):Omit<ProcessDuplicateMatch,'task'|'stageName'>|null{
 const resolveWork=createWorkResolver(getCompanyWorks());
 return compare(normalizeProcessRegistrationIdentity(candidate,resolveWork),normalizeProcessRegistrationIdentity(existing,resolveWork));
}

/** Cache de leitura: reconstruir quando a lista, etapas ou catálogo mudarem.
 * A validação de escrita continua consultando o conjunto atual de processos. */
export function prepareSimilarProcessSearch(
 existing:readonly ProcessTask[],stages:readonly Pick<Stage,'id'|'name'>[]=[],
 workRows:readonly CompanyWork[]=getCompanyWorks()
):(candidate:ProcessIdentityFields)=>ProcessDuplicateMatch[]{
 const resolveWork=createWorkResolver(workRows);
 const rows=existing.map(task=>({task,identity:normalizeProcessRegistrationIdentity(task,resolveWork)}));
 return candidate=>{
  const identity=normalizeProcessRegistrationIdentity(candidate,resolveWork);
  const result:ProcessDuplicateMatch[]=[];
  for(const {task,identity:registered} of rows){
   if(candidate.id&&candidate.id===task.id)continue;
   const assessment=compare(identity,registered);
   if(!assessment)continue;
   const stageName=stages.find(stage=>stage.id===task.currentStageId)?.name||
    [...(task.history||[])].reverse().find(item=>item.newStageName)?.newStageName||
    task.currentStageId||'Etapa não identificada';
   result.push({task,stageName,...assessment});
  }
  return result.sort((a,b)=>b.score-a.score||
    b.matchedFields-a.matchedFields||
    (a.task.processNumber||'').localeCompare(b.task.processNumber||''));
 };
}

export function findSimilarProcesses(
 candidate:ProcessIdentityFields,existing:readonly ProcessTask[],
 stages:readonly Pick<Stage,'id'|'name'>[]=[]
):ProcessDuplicateMatch[]{
 return prepareSimilarProcessSearch(existing,stages)(candidate);
}
/** Apenas coincidências de identidade inequívoca impedem o cadastro/importação. */
export function findDuplicateProcesses(
 candidate:ProcessIdentityFields,existing:readonly ProcessTask[],
 stages:readonly Pick<Stage,'id'|'name'>[]=[]
):ProcessDuplicateMatch[]{
 return findSimilarProcesses(candidate,existing,stages).filter(item=>item.requiresBlock);
}
export function formatDuplicateProcessMessage(match:ProcessDuplicateMatch):string{
 const task=match.task;
 return 'Cadastro impedido: já existe o processo '+task.processNumber+
  ' na etapa '+match.stageName+'. '+match.reasons.join('; ')+
  '. Índice de semelhança: '+match.score+'/100 ('+match.matchedFields+
  ' coincidências). Titular: '+(task.clientName||'não informado')+
  '; Empreendimento: '+(task.loteamento||task.enterprise||'não informado')+
  '; Quadra '+(task.quadra||'—')+', Lote '+(task.lote||'—')+'.';
}

import {companyKey,findCompanyWork,findCompanyWorkByLoteamento} from '../services/companyWorks';
import {INSPECTION_PHOTO_DOCUMENT_ID} from './reviewInspectionEvidence';
import type {ProcessTask,AdminConferenceRuleItem,AdminConferenceDocumentItem} from '../types';

export const ARAGUAINA_NOTICE_RULE_ID='conf-4';

export function isAraguainaReviewProcess(task:Partial<Pick<ProcessTask,'enterprise'|'loteamento'>>):boolean{
 const work=findCompanyWorkByLoteamento(task.loteamento||'')||findCompanyWork(task.enterprise||'','workCode');
 if(work)return companyKey(work.city)==='ARAGUAINA';
 return [task.enterprise,task.loteamento].some(value=>/\bARAGUAINA\b/.test(companyKey(value||'')));
}

export const RETIRED_OPEN_INSTALLMENTS_RULE_ID='conf-10';
export const RECENT_SALE_RECEIPTS_RULE:AdminConferenceRuleItem={
 id:'conf-recebimentos-recentes',
 title:'Verificar se houve recebimentos recentes no extrato da venda/SPE.',
 description:'Conferir os recebimentos mais recentes registrados no extrato da venda.',
 checked:false,
 ruleCategory:'vendas_extratos',
};

export const EXTRAJUDICIAL_PROPERTY_RULE:AdminConferenceRuleItem={
 id:'conf-notificacao-imovel',
 title:'Conferir se a quadra, o lote e a obra da notificação extrajudicial correspondem aos dados do processo.',
 description:'Comparar a identificação do imóvel na notificação extrajudicial com a quadra, o lote e a obra cadastrados no processo. Marcar somente após confirmar os três dados.',
 checked:false,
 ruleCategory:'inadimplencia',
};

export const IPTU_PROPERTY_RULE:AdminConferenceRuleItem={
 id:'conf-iptu-imovel',
 title:'Conferir se o extrato de IPTU ou a Certidão Negativa corresponde ao imóvel do processo.',
 description:'Comparar a identificação do imóvel no extrato ou certidão com a quadra, o lote e a obra/loteamento cadastrados no processo. Marcar somente após confirmar a correspondência.',
 checked:false,
 ruleCategory:'iptu',
};

export function activeReviewRules(rules:readonly AdminConferenceRuleItem[]):AdminConferenceRuleItem[]{
 const active=rules.filter(rule=>rule.id!==RETIRED_OPEN_INSTALLMENTS_RULE_ID);
 if(!active.some(rule=>rule.id===RECENT_SALE_RECEIPTS_RULE.id))active.push({...RECENT_SALE_RECEIPTS_RULE});
 if(!active.some(rule=>rule.id===EXTRAJUDICIAL_PROPERTY_RULE.id))active.push({...EXTRAJUDICIAL_PROPERTY_RULE});
 if(!active.some(rule=>rule.id===IPTU_PROPERTY_RULE.id))active.push({...IPTU_PROPERTY_RULE});
 return active;
}

/**
 * Liga os critérios da revisão
 * ao documento onde sua checagem fica mais contextualizada.
 *
 * A ligação altera apenas a apresentação. Não duplica dados e utiliza o
 * mesmo rule.id, checked e notApplicable da conferência oficial.
 * Todos os documentos continuam tendo sua confirmação documental própria.
 */
export const REVIEW_RULE_IDS_BY_DOCUMENT:Readonly<Record<string,readonly string[]>>={
  'judicial-payment-extract':['conf-1','conf-2',RECENT_SALE_RECEIPTS_RULE.id],
  'judicial-debt-extract':[IPTU_PROPERTY_RULE.id],
  'doc-2':['conf-7','conf-8'], // Tela de distrato: gravação e rubricas
  'doc-3':['conf-1','conf-9'], // Extrato da comissão: cruzamento de venda e SPC
  'doc-4':['conf-2',RECENT_SALE_RECEIPTS_RULE.id],        // Extrato SPE: lançamentos, cliente e contrato
  [INSPECTION_PHOTO_DOCUMENT_ID]:['conf-3'], // Item de foto da vistoria
  'doc-7':['conf-4'],        // Notificação administrativa: regra Araguaína
  'doc-10':['conf-5',EXTRAJUDICIAL_PROPERTY_RULE.id], // Notificação extrajudicial: inadimplência e imóvel
  'doc-11':['conf-6',IPTU_PROPERTY_RULE.id],       // Extrato de IPTU: valor e taxa administrativa
};

/** Filtra critérios inaplicáveis conforme a categoria usada na Revisão. */
export function reviewRulesForDocument(
  docId:string,rules:readonly AdminConferenceRuleItem[],
):AdminConferenceRuleItem[]{
  const allowed=new Set(REVIEW_RULE_IDS_BY_DOCUMENT[docId]||[]);
  return rules.filter(rule=>allowed.has(rule.id));
}

/** Cada dispensa é independente. Não propagar N/A do documento aos seus
 * critérios, nem uma regra a documentos ou regras vizinhos. */
export function toggleReviewDocumentWaiver(
  documents:readonly AdminConferenceDocumentItem[],id:string,
):AdminConferenceDocumentItem[]{
  return documents.map(doc=>doc.id!==id?doc:{
    ...doc,notApplicable:!doc.notApplicable,
    checked:doc.notApplicable?doc.checked:false,
  });
}
export function toggleReviewRuleWaiver(
  rules:readonly AdminConferenceRuleItem[],id:string,
):AdminConferenceRuleItem[]{
  return rules.map(rule=>rule.id!==id?rule:{
    ...rule,notApplicable:!rule.notApplicable,checked:false,
  });
}

/** Cessão informada exige consultar a comissão da venda anterior no UAU.
 * Apenas orientação contextual: não altera a conferência nem seus estados.
 */
export function reviewAssignmentOfRightsAlert(ruleId:string,amount:unknown):string|null{
  if(ruleId!=='conf-1'||typeof amount!=='number'||!Number.isFinite(amount)||amount<=0)return null;
  return 'Cessão de direito identificada. Neste caso, não haverá comissão vinculada à venda do titular atual no UAU. Consulte a venda anterior, localize o respectivo extrato da comissão e confira se a venda identificada corresponde à origem registrada no extrato da SPE, considerando a cessão de direito.';
}

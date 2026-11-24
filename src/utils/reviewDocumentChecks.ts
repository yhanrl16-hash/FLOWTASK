import type {AdminConferenceRuleItem,AdminConferenceDocumentItem} from '../types';

/**
 * Liga os dez critérios históricos da revisão
 * ao documento onde sua checagem fica mais contextualizada.
 *
 * A ligação altera apenas a apresentação. Não duplica dados e utiliza o
 * mesmo rule.id, checked e notApplicable da conferência oficial.
 * Todos os documentos continuam tendo sua confirmação documental própria.
 */
export const REVIEW_RULE_IDS_BY_DOCUMENT:Readonly<Record<string,readonly string[]>>={
  'doc-2':['conf-7','conf-8','conf-10'], // Tela de distrato: gravação, rubricas e parcelas do sistema
  'doc-3':['conf-1','conf-9'], // Extrato da comissão: cruzamento de venda e SPC
  'doc-4':['conf-2'],        // Extrato SPE: lançamentos, cliente e contrato
  'doc-5':['conf-3'],        // Laudo de avaliação: prazo da foto de vistoria
  'doc-7':['conf-4'],        // Notificação administrativa: regra Araguaína
  'doc-10':['conf-5'],       // Notificação extrajudicial: inadimplência
  'doc-11':['conf-6'],       // Extrato de IPTU: valor e taxa administrativa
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

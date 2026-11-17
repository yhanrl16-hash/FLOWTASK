import type {AdminConferenceRuleItem} from '../types';

/**
 * Liga os dez critérios já existentes em "2. Conferências do Processo"
 * ao documento onde sua checagem fica mais contextualizada.
 *
 * A ligação altera apenas a apresentação. Não duplica dados e utiliza o
 * mesmo rule.id, checked e notApplicable da conferência oficial.
 * Todos os documentos continuam tendo sua confirmação documental própria.
 */
export const REVIEW_RULE_IDS_BY_DOCUMENT:Readonly<Record<string,readonly string[]>>={
  'doc-1':['conf-10'],       // Checklist: parcelas em aberto e espelho financeiro
  'doc-2':['conf-7','conf-8'], // Tela de distrato: gravação e discriminação
  'doc-3':['conf-1','conf-9'], // Extrato da comissão: cruzamento de venda e SPC
  'doc-4':['conf-2'],        // Extrato SPE: lançamentos, cliente e contrato
  'doc-5':['conf-3'],        // Laudo de avaliação: prazo da foto de vistoria
  'doc-7':['conf-5'],        // Notificação administrativa: inadimplência
  'doc-10':['conf-4'],       // Notificação extrajudicial: regra Araguaína
  'doc-11':['conf-6'],       // Extrato de IPTU: valor e taxa administrativa
};

/** Filtra critérios inaplicáveis conforme a categoria usada na Revisão. */
export function reviewRulesForDocument(
  docId:string,rules:readonly AdminConferenceRuleItem[],
):AdminConferenceRuleItem[]{
  const allowed=new Set(REVIEW_RULE_IDS_BY_DOCUMENT[docId]||[]);
  return rules.filter(rule=>allowed.has(rule.id));
}

import type {AdminConferenceDocumentItem,AdminConferenceRuleItem,ProcessTask} from '../types';
export const JUDICIAL_REVIEW_DOCUMENTS:readonly AdminConferenceDocumentItem[]=[
 {id:'judicial-term',name:'Termo de Acordo Judicial',checked:false},
 {id:'doc-2',name:'Tela de Distrato',checked:false},
 {id:'judicial-addendum',name:'Tela de Aditivo',checked:false},
 {id:'judicial-payment-extract',name:'Extrato de Pagamento (SPE e Comissão)',checked:false},
 {id:'judicial-withheld-iptu',name:'Extrato de Débitos (IPTU Retido)',checked:false},
 {id:'judicial-debt-extract',name:'Extrato de Débitos ou CND',checked:false},
 {id:'doc-13',name:'Comentário de cancelamento registrado na venda, na categoria Cancelamento (igual ao Comentário Oficial do Processo).',checked:false},
];
/** Destino do comentário oficial, sem alterar o ID persistido da conferência. */
export const officialCommentDestination=(category:ProcessTask['category'])=>category==='Acordo Jurídico'?'venda — categoria Cancelamento':'CAPYS';
const ids=new Set(JUDICIAL_REVIEW_DOCUMENTS.map(d=>d.id));
export function judicialDocumentApplies(id:string){return ids.has(id);}
export function judicialVisibleDocuments(docs:readonly AdminConferenceDocumentItem[]):AdminConferenceDocumentItem[]{
 const saved=new Map(docs.map(d=>[d.id,d]));
 return JUDICIAL_REVIEW_DOCUMENTS.map(def=>({...def,...saved.get(def.id),name:def.name}));
}
export function mergeJudicialDocuments(docs:readonly AdminConferenceDocumentItem[]):AdminConferenceDocumentItem[]{
 return [...judicialVisibleDocuments(docs),...docs.filter(d=>!ids.has(d.id))];
}
const judicialRuleIds=new Set(['conf-7','conf-8','conf-1','conf-2','conf-recebimentos-recentes','conf-iptu-imovel']);
export function judicialReviewRuleApplies(rule:AdminConferenceRuleItem,category:ProcessTask['category']){
 return category!=='Acordo Jurídico'||judicialRuleIds.has(rule.id);
}
/** A revisão jurídica não exige consulta nem conferência de bloqueios. */
export const reviewClientBlocksApply=(category:ProcessTask['category'])=>category!=='Acordo Jurídico';
export function isObsoleteJudicialReviewPending(id:string,category:ProcessTask['category']){
 if(reviewClientBlocksApply(category))return false;
 if(id.startsWith('review-pending:block:')||id==='review-pending:consultation:client-blocks')return true;
 if(id.startsWith('review-pending:doc:'))return !ids.has(id.slice('review-pending:doc:'.length));
 if(id.startsWith('review-pending:rule:'))return !judicialRuleIds.has(id.slice('review-pending:rule:'.length));
 return false;
}

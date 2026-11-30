import type {AdminConferenceDocumentItem} from '../types';

const item=(id:string,name:string,applicableCondition?:string):AdminConferenceDocumentItem=>({id,name,checked:false,...(applicableCondition?{applicableCondition}:{})});

export const BILATERAL_DOCUMENTS:AdminConferenceDocumentItem[]=[
 item('bilateral-id','1. Documentação pessoal — RG e CPF'),
 item('bilateral-address','1. Comprovante de endereço atualizado'),
 item('bilateral-civil','1. Certidão de nascimento ou casamento conforme estado civil declarado na compra, inclusive união civil'),
 item('bilateral-request','1. Requerimento de rescisão contratual'),
 item('bilateral-utilities','1. Declaração de inexistência de hidrômetro e padrão de energia elétrica'),
 item('bilateral-bank','1. Dados bancários do titular'),
 item('bilateral-contract','1. Contrato de compra e venda (via do cliente, exceto contrato digital) ou Termo de Extravio'),
 item('bilateral-broker','1. Contrato de intermediação imobiliária','Somente se houver cancelamento da comissão'),
 item('bilateral-penalty','2. Tela de distrato conforme penalidades previstas em contrato'),
 item('bilateral-refund','2. Tela de distrato conforme restituição, incluindo IPTU e custas'),
 item('bilateral-commission','2. Extrato de pagamentos sem antecipação — Comissão'),
 item('bilateral-spe','2. Extrato de pagamentos sem antecipação — SPE'),
 item('bilateral-simulation','2. Planilha de atendimento — versão vigente, amortização ou restituição (Z:\\CAMPANHA LUZIMANGUES)'),
 item('bilateral-costs','2. Formulário de Custas','Quando houver valor pago para descontar custas em aberto'),
 item('bilateral-tax','3. Certidão Negativa de Débitos ou extrato atualizado — conferir obra, quadra e lote'),
 item('bilateral-folder','4. Pasta com nome completo do cliente'),
 item('bilateral-names','4. Renomear documentação no padrão'),
 item('bilateral-pdf','4. Unificar documentos em PDF na ordem estabelecida'),
 item('doc-13','Comentário do CAPYS (igual ao Comentário Oficial do Processo).'),
];

export function bilateralReviewDocuments(saved:readonly AdminConferenceDocumentItem[]=[]):AdminConferenceDocumentItem[]{
 return BILATERAL_DOCUMENTS.map(doc=>{
  const previous=saved.find(row=>row.id===doc.id);
  return previous?{...previous,...doc,checked:previous.checked,notApplicable:previous.notApplicable??false}:{...doc};
 });
}

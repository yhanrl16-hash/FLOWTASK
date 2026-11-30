import type {AdminConferenceDocumentItem,AdminConferenceRuleItem,ProcessTask} from '../types';
type Group='1. Requerimento e documentação pessoal'|'2. Documentação UAU e planilhas'|'3. Documentação Prefeitura'|'4. Informação complementar';
const personal='1. Requerimento e documentação pessoal',uau='2. Documentação UAU e planilhas',city='3. Documentação Prefeitura',extra='4. Informação complementar';
const row=(id:string,name:string,group:Group,applicableCondition?:string)=>({id,name,group,checked:false,...(applicableCondition?{applicableCondition}:{})});
export const BILATERAL_DOCUMENTS=[
 row('bilateral-rg-cpf','Documento de identificação (RG e CPF).',personal),
 row('bilateral-address','Comprovante de endereço atualizado.',personal),
 row('bilateral-civil','Certidão de nascimento ou casamento conforme o estado civil; conferir união civil declarada na compra.',personal),
 row('bilateral-request','Requerimento de rescisão contratual.',personal),
 row('bilateral-utilities','Declaração de inexistência de hidrômetro e padrão de energia elétrica.',personal),
 row('bilateral-bank','Dados bancários do titular para realização do pagamento.',personal),
 row('bilateral-contract','Contrato de compra e venda ou Termo de Extravio.',personal,'Encaminhar a guia do cliente, nunca a cópia anexada ao sistema, exceto contrato digital. Na ausência, Termo de Extravio.'),
 row('bilateral-brokerage','Contrato de intermediação imobiliária.',personal,'Somente se houver cancelamento da comissão.'),
 row('doc-12','Termo de rescisão contratual.',uau),
 row('bilateral-penalty','Tela de distrato conforme penalidades previstas em contrato.',uau),
 row('doc-2','Tela de distrato conforme restituição: valor a devolver, débitos da prefeitura e custas.',uau),
 row('doc-3','Extrato de pagamentos da Comissão, sem antecipação.',uau),
 row('doc-4','Extrato de pagamentos da SPE, sem antecipação.',uau),
 row('bilateral-simulation','Planilha de simulação (Planilha de atendimento - Versão XX): amortização ou restituição conforme modalidade.',uau,'Caminho: Z:\\CAMPANHA LUZIMANGUES'),
 row('bilateral-costs','Formulário de Custas.',uau,'Quando houver valor pago para descontar custas em aberto.'),
 row('doc-11','Certidão Negativa de Débitos ou extrato atualizado de pagamentos do imóvel.',city),
 row('bilateral-names','Renomear documentação e pasta conforme padrão.',extra),
 row('bilateral-pdf','Juntar os documentos na ordem indicada em um único PDF e conferir o nome final.',extra),
 row('doc-13','Comentário do CAPYS (igual ao Comentário Oficial do Processo).',extra),
];
const byId=new Map(BILATERAL_DOCUMENTS.map(d=>[d.id,d]));
export const bilateralDocumentGroup=(id:string)=>byId.get(id)?.group;
export const hasBilateralChecklist=(docs:readonly AdminConferenceDocumentItem[])=>docs.some(d=>d.id.startsWith('bilateral-'));
export function mergeBilateralDocuments(docs:readonly AdminConferenceDocumentItem[]):AdminConferenceDocumentItem[]{
 const saved=new Map(docs.map(d=>[d.id,d]));
 const active=BILATERAL_DOCUMENTS.map(({group,...definition})=>{
  const old=saved.get(definition.id);
  // Shared documents retain their recorded states; new requirements start unchecked.
  return {...old,...definition,checked:old?.checked??false};
 });
 return [...active,...docs.filter(d=>!byId.has(d.id))];
}
export function bilateralVisibleDocuments(docs:readonly AdminConferenceDocumentItem[],category:ProcessTask['category']){
 if(category==='Distrato Bilateral'&&hasBilateralChecklist(docs)){
  const saved=new Map(docs.map(d=>[d.id,d]));
  return BILATERAL_DOCUMENTS.flatMap(d=>{const item=saved.get(d.id);return item?[item]:[];});
 }
 return docs.filter(d=>!d.id.startsWith('bilateral-'));
}
const commonRules=new Set(['conf-7','conf-8','conf-1','conf-2','conf-9','conf-6','conf-iptu-imovel','conf-recebimentos-recentes']);
export function bilateralReviewRuleApplies(rule:AdminConferenceRuleItem,category:ProcessTask['category'],docs:readonly AdminConferenceDocumentItem[]){
 return category!=='Distrato Bilateral'||!hasBilateralChecklist(docs)||commonRules.has(rule.id);
}
export const BILATERAL_FILE_ORDER=[
 'TERMO DE RESCISÃO - VENDA 5182 - P4 (WORD)',
 'TELA DE DISTRATO NEGATIVA - VENDA 5182 P4 (PDF)',
 'TELA DE DISTRATO ZERADA - VENDA 5182 P4 (PDF)',
 'EXT. SINAL DE NEGOCIO - VENDA 1869 – FINPO (PDF)',
 'EXT. SPE VENDA - VENDA 5182 - P4 (PDF)',
 'DOCUMENTAÇÃO CLIENTE - VENDA 5182 - P4 (PDF)',
 'PLANILHA DE ATENDIMENTO (PDF)',
 'REQUERIMENTO - VENDA 5182 - P4 (WORD)',
 'DECLARAÇÃO - VENDA 5182 - P4 (WORD)',
 'TERMO DE EXTRAVIO - VENDA 5182 - P4 (WORD)',
 'EXTRATO DE IPTU - VENDA 5182 - P4 (PDF)',
] as const;

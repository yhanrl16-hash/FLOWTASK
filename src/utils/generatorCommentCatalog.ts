import {FINANCIAL_COMMENT_TEMPLATES} from './financialCommentTemplates';

/** Catálogo dos modelos do gerador; IDs persistem entre versões. */
export const GENERATOR_COMMENT_MODELS=[
 ['taxes','IPTU/TAXAS – EMPRESA'],
 ['taxes_history','HISTÓRICO CONTÁBIL – IPTU/TAXAS – EMPRESA'],
 ['all_history','HISTÓRICO CONTÁBIL – TODOS OS DISTRATOS'],
 ['unilateral_with','RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS'],
 ['unilateral_without','RESTITUIÇÃO UNILATERAL SEM IPTU/TAXAS'],
 ['refund_without','RESTITUIÇÃO SEM IPTU'],
 ['refund_with','RESTITUIÇÃO COM IPTU'],
 ['amort_without','AMORTIZAÇÃO SEM IPTU'],
 ['amort_with','AMORTIZAÇÃO COM IPTU'],
 ['sentence_payment','SENTENÇA – PAGAMENTO JUDICIAL'],
 ['sentence_history','SENTENÇA – HISTÓRICO CONTÁBIL'],
 ['iptu_lixo_nao_recuperavel','IPTU/LIXO NÃO RECUPERÁVEL — SEM VALORES A RECEBER'],
] as const;
export const GENERATOR_COMMENT_DEFAULTS:Record<string,string>={taxes:'IPTU/TAXAS – EMPRESA\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nLOTEAMENTO: [loteamento]\\nQUADRA: [quadra] LOTE: [lote]\\nIPTU ANUAL: [adminCancellationData.iptuBaseValue]\\nIPTU PROPORCIONAL: [adminCancellationData.iptuPendingAmount]',taxes_history:'HISTÓRICO CONTÁBIL – IPTU/TAXAS – EMPRESA\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nIPTU PROPORCIONAL: [adminCancellationData.iptuPendingAmount]',all_history:'HISTÓRICO CONTÁBIL – TODOS OS DISTRATOS\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nTIPO: [category]',unilateral_with:'RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nPRINCIPAL PAGO: [distratoData.paidPrincipalAmount]\\nIPTU: [adminCancellationData.iptuPendingAmount]',unilateral_without:'RESTITUIÇÃO UNILATERAL SEM IPTU/TAXAS\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nPRINCIPAL PAGO: [distratoData.paidPrincipalAmount]',refund_without:'RESTITUIÇÃO SEM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nPRINCIPAL PAGO: [distratoData.paidPrincipalAmount]',refund_with:'RESTITUIÇÃO COM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nIPTU: [adminCancellationData.iptuPendingAmount]',amort_without:'AMORTIZAÇÃO SEM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]',amort_with:'AMORTIZAÇÃO COM IPTU\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nIPTU: [adminCancellationData.iptuPendingAmount]',sentence_payment:'SENTENÇA – PAGAMENTO JUDICIAL\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]\\nVALOR DO ACORDO: [agreementData.agreementAmount]',sentence_history:'SENTENÇA – HISTÓRICO CONTÁBIL\\nPROCESSO: [processNumber]\\nCLIENTE: [clientName]',iptu_lixo_nao_recuperavel:"TITULAR SEM VALORES A RECEBER\n\nPAGAMENTO DE IPTU E LIXO 2026 NÃO RECUPERÁVEL\n\nPROC. DE PGTO [paymentProcessNumber]\n\nDATA DE PAGAMENTO [paymentDate]\n\nPROCESSO ENCAMINHADO PARA ARQUIVO"};
export const GENERATOR_FINANCIAL_MODEL_IDS:Record<string,string>={
 taxes:'1',
 taxes_history:'2',
 all_history:'3',
 unilateral_with:'4',
 unilateral_without:'5',
 refund_without:'6',
 refund_with:'7',
 amort_without:'8',
 amort_with:'9',
 sentence_payment:'10',
 sentence_history:'11',
};
/** Um único texto original por modelo, compartilhado entre Financeiro e Simulação. */
export function generatorModelDefault(id:string):string {
 const code=GENERATOR_FINANCIAL_MODEL_IDS[id];
 return FINANCIAL_COMMENT_TEMPLATES.find(item=>item.id===code)?.template||GENERATOR_COMMENT_DEFAULTS[id]||'';
}

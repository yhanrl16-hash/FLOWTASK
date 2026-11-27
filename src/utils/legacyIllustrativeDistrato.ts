import type {DistratoScreenData} from '../types';
/** Sinaliza coincidência com o antigo default de edição; não prova falsidade nem autoriza excluir dados. */
export function matchesLegacyIllustrativeDistrato(data:Partial<DistratoScreenData>|undefined):boolean{
 return data?.paidPrincipalAmount===80000&&data?.contractInterestAmount===5000&&data?.monetaryCorrectionAmount===3000;
}

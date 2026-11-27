import type {DistratoScreenData} from '../types';
/** Sinaliza coincidência com o antigo default de edição; não prova falsidade nem autoriza excluir dados. */
export function matchesLegacyIllustrativeDistrato(data:Partial<DistratoScreenData>|undefined):boolean{
 return data?.paidPrincipalAmount===80000&&data?.contractInterestAmount===5000&&data?.monetaryCorrectionAmount===3000;
}

/** Examinar somente chaves originais; não depender da chave calculada após a detecção. */
export function hasLegacyIllustrativeDraft(saved:Partial<DistratoScreenData>|undefined,read:(field:string)=>number):boolean{
 if(saved)return false;
 return matchesLegacyIllustrativeDistrato({paidPrincipalAmount:read('principal'),contractInterestAmount:read('interest'),monetaryCorrectionAmount:read('correction')});
}
export function legacyDistratoDraftKey(field:string,suspect:boolean):string{
 return suspect&&['principal','interest','correction','retentionPct'].includes(field)?field+'-without-example-v2':field;
}

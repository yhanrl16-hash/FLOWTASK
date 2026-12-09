/** Referência documental: Solicitação de Verbas, 20/02/2026, p. 2.
 * Não é confirmação de que as atribuições continuam vigentes. */
const groups=[
 {name:'Julya',email:'contasapagar2@fixurbanismo.com.br',companies:[
 ['a3','A3 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['a4','A4 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['a5','A5 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['laguna','LAGUNA EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['itagyba','ITAGYBA EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['spe-g6','SPE G6 EMPREENDIMENTO IMOBILIARIO LTDA'],
 ['cond-araguaina-i','CONDOMÍNIO ARAGUAÍNA I - GRUPO A´S'],
 ['cond-araguaina-ii','CONDOMÍNIO ARAGUAÍNA II - GRUPO A´S'],
 ['cond-araguaina-iii','CONDOMÍNIO ARAGUAÍNA III - GRUPO A´S'],
 ['cond-araguaina-iv','CONDOMÍNIO ARAGUAÍNA IV - GRUPO A´S']]},
 {name:'Mharyellen',email:'contasapagar1@fixurbanismo.com.br',companies:[
 ['iparatyh','IPARATYH EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['stancorp','STANCORP PARTICIPACOES BRASIL LTDA']]},
 {name:'Geovana',email:'contasapagar3@fixurbanismo.com.br',companies:[
 ['l6','L6 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['b1','B1 EMPREENDIMENTOS IMOBILIÁRIOS LTDA'],
 ['rcji','RCJI EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['icone','ICONE EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['p2','P2 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['ffr','FFR EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['pg2','PG2 EMPREENDIMENTOS IMOBILIÁRIOS LTDA'],
 ['mg2','MG2 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['ae','A&E PARTICIPACOES E INVESTIMENTOS LTDA'],
 ['l3','L3 EMPREENDIMENTOS IMOBILIÁRIOS LTDA'],
 ['u2','U2 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['p4','P4 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['g4','G4 EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['chaim','CHAIM EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['em','EM EMPREENDIMENTOS IMOBILIARIOS LTDA'],
 ['alexandria','ALEXANDRIA EMPREENDIMENTOS SORRISO SPE LTDA'],
 ['vir','VIR PARTICIPAÇÃO E INVEST LTDA']]}
] as const;
export const PAYMENT_RESPONSIBILITY_COMPANIES=groups.flatMap(g=>g.companies.map(([id,name])=>({id:String(id),name:String(name),referenceName:String(g.name),referenceEmail:String(g.email)})));
export const PAYMENT_COORDINATOR={id:'coordenacao',name:'Coordenação de Contas a Pagar',referenceName:'Juliana',referenceEmail:'financeiro@fixurbanismo.com.br'};
export const PAYMENT_RESPONSIBILITY_ROWS=[...PAYMENT_RESPONSIBILITY_COMPANIES,PAYMENT_COORDINATOR];
export type PaymentResponsibilityRow=typeof PAYMENT_RESPONSIBILITY_ROWS[number];
export type PaymentResponsibility={responsibleId:string;updatedBy:string;updatedAt:string};
export const normalizeFinanceSearch=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();

type ResponsibilityPerson={id:string;name:string;active:boolean;email?:string};
export type ResponsibilityGroup={id:string;name:string;fullName:string;referenceOnly:boolean;referenceEmail:string;suggestedId?:string;rows:PaymentResponsibilityRow[]};
const registeredActive=(directory:readonly ResponsibilityPerson[])=>directory.filter(p=>p.active===true);
const emailKey=(value:string|undefined)=>(value||'').trim().toLowerCase();
/** Stored IDs always take precedence, even when the account becomes inactive.
 * Accounts and operational participants can both be saved by stable ID.
 * Only a unique registered account e-mail resolves an initial reference automatically.
 * A name-only match is a suggestion, never a confirmed assignment. */
export function resolvePaymentResponsibilityPerson(row:PaymentResponsibilityRow,record:PaymentResponsibility|undefined,directory:readonly ResponsibilityPerson[],ready:boolean,directoryReady:boolean){
 if(!ready||!directoryReady)return undefined;
 const active=registeredActive(directory);
 if(record)return active.find(p=>p.id===record.responsibleId);
 const email=emailKey(row.referenceEmail);
 const matches=email?active.filter(p=>!p.id.startsWith('participant:')&&emailKey(p.email)===email):[];
 return matches.length===1?matches[0]:undefined;
}
export function groupPaymentResponsibilities(rows:readonly PaymentResponsibilityRow[],records:Record<string,PaymentResponsibility>,directory:readonly ResponsibilityPerson[],ready:boolean,directoryReady:boolean):ResponsibilityGroup[]{
 const groups=new Map<string,ResponsibilityGroup>();
 const active=registeredActive(directory);
 for(const row of rows){
  const record=ready?records[row.id]:undefined;
  const ref=normalizeFinanceSearch(row.referenceName);
  const person=resolvePaymentResponsibilityPerson(row,record,directory,ready,directoryReady);
  const candidates=ready&&directoryReady&&!record?active.filter(p=>normalizeFinanceSearch(p.name)===ref||normalizeFinanceSearch(p.name).startsWith(ref+' ')):[];
  let id:string,name:string,fullName:string,referenceOnly:boolean,suggestedId:string|undefined;
  if(person){id='person:'+person.id;name=person.name;fullName=person.name;referenceOnly=false;}
  else if(record){id=record.responsibleId?'unknown:'+record.responsibleId:'unassigned';name=record.responsibleId?'Cadastro indisponível ou inativo':'Sem responsável';fullName=name;referenceOnly=false;}
  else{id='reference:'+ref;name='Sem vínculo — '+row.referenceName;fullName=name;referenceOnly=true;if(candidates.length===1)suggestedId=candidates[0].id;}
  const email=person?.email||'';
  const group=groups.get(id);
  if(group){group.rows.push(row);if(group.referenceEmail!==email)group.referenceEmail='';if(group.suggestedId!==suggestedId)group.suggestedId=undefined;}
  else groups.set(id,{id,name,fullName,referenceOnly,referenceEmail:email,suggestedId,rows:[row]});
 }
 return [...groups.values()];
}

/** Case/accent-insensitive substring search. * and % match any number of
 * characters; ? and _ match exactly one. DP avoids interpreting user input
 * as a regular expression or suffering regex backtracking on repeated stars. */
export function matchesFinanceSearch(value:string,query:string):boolean{
 const normalized=normalizeFinanceSearch(query);
 const text=normalizeFinanceSearch(value);
 if(!normalized)return true;
 if(!/[*%?_]/.test(normalized))return text.includes(normalized);
 const pattern=Array.from(('*'+normalized+'*').replace(/[*%]+/g,'*').replace(/_/g,'?'));
 let previous=new Uint8Array(pattern.length+1);
 previous[0]=1;
 for(let j=1;j<=pattern.length;j++)previous[j]=pattern[j-1]==='*'?previous[j-1]:0;
 for(const character of text){
  const next=new Uint8Array(pattern.length+1);
  for(let j=1;j<=pattern.length;j++){
   const token=pattern[j-1];
   next[j]=token==='*'?(next[j-1]||previous[j]):(token==='?'||token===character)?previous[j-1]:0;
  }
  previous=next;
 }
 return previous[pattern.length]===1;
}

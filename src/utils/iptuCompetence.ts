/** Comparação informativa; não cria outra receita nem desconto. */
export function calculateIptuCompetence(original:number|undefined,clientWithFee:number){
 if(original===undefined||!Number.isFinite(original)||original<0||!Number.isFinite(clientWithFee)||clientWithFee<0)return null;
 const originalCents=Math.round((original+Number.EPSILON)*100);
 const clientCents=Math.round((clientWithFee+Number.EPSILON)*100);
 if(!Number.isSafeInteger(originalCents)||!Number.isSafeInteger(clientCents))return null;
 return {original:originalCents/100,clientWithFee:clientCents/100,competence:(originalCents-clientCents)/100};
}
export function iptuReferenceToday(now=new Date()):string{
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=(name:string)=>parts.find(item=>item.type===name)?.value;
 return `${part('year')}-${part('month')}-${part('day')}`;
}

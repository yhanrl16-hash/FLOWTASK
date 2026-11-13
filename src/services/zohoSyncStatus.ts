/** Estado de confirmação Zoho desta sessão. Não confundir gravação Firestore com Zoho.
 * Após nova sessão, o histórico de confirmação exige verificação da planilha. */
export type ZohoSyncStatus={
 state:'syncing'|'confirmed'|'error'|'not-configured'|'blocked';
 key?:string;
 stage?:string;
 confirmedAt?:string;
 message:string;
};
export const zohoStatusLabel=(status?:ZohoSyncStatus):string=>{
 if(!status)return 'Zoho: sem confirmação nesta sessão';
 switch(status.state){
  case 'syncing':return 'Zoho: sincronizando';
  case 'confirmed':return 'Zoho: sincronização confirmada';
  case 'error':return 'Zoho: falha na sincronização';
  case 'blocked':return 'Zoho: aguardando confirmação do Firestore';
  case 'not-configured':return 'Zoho: planilha não configurada';
 }
};

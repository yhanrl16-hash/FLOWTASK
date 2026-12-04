import {getDatabase,ref,get} from 'firebase/database';
import type {User} from 'firebase/auth';

export function isFirestoreQuotaError(error:unknown):boolean{
 const value=error as {code?:unknown;message?:unknown}|null;
 const code=String(value?.code||'');
 const message=typeof error==='string'?error:String(value?.message||'');
 return /^(?:firestore\/)?resource-exhausted$/i.test(code)||/quota exceeded|resource.exhausted|cota (?:excedida|esgotada)/i.test(message);
}

/** Identidade de contingência apenas. Não representa perfil, cargo, política aceita ou autorização operacional. */
export async function verifyBootstrapIdentity(user:User):Promise<boolean>{
 if(!user.emailVerified||!user.email)return false;
 const snapshot=await get(ref(getDatabase(),'accessBootstrap/'+user.uid));
 const entry=snapshot.val();
 return Boolean(entry&&entry.uid===user.uid&&entry.email===user.email&&entry.purpose==='identity-bootstrap');
}

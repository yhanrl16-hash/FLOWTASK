import {reauthenticateWithPopup,GoogleAuthProvider} from 'firebase/auth';
import {doc,getDoc,getFirestore} from 'firebase/firestore';
import {auth} from './googleAuth';
import {INITIAL_ADMIN_EMAIL,normalizeEmail} from './accessPolicy';

function base64UrlUtf8(value:string):string {
 const bytes=new TextEncoder().encode(value);
 let binary='';
 for(const byte of bytes)binary+=String.fromCharCode(byte);
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export async function sendGmailInvitation(to:string,subject:string,body:string):Promise<void>{
 const user=auth.currentUser;
 if(!user?.email||!user.emailVerified)throw Error('Entre com uma conta Google verificada para enviar convites.');
 const db=getFirestore(auth.app);
 // Fresh server read: do not trust stale UI permissions.
 const account=await getDoc(doc(db,'flowtaskAccounts',user.uid));
 const data=account.data();
 if(!account.exists()||data?.active!==true||data?.role!=='Administrador'||normalizeEmail(data.email)!==normalizeEmail(user.email))throw Error('Somente administradores ativos podem enviar convites.');
 const dept=await getDoc(doc(db,'flowtaskDepartments',data.departmentId));
 if(!dept.exists()||dept.data().active!==true)throw Error('Departamento desativado.');
 const invite=await getDoc(doc(db,'flowtaskInvitations',normalizeEmail(to)));
 if(!invite.exists()||invite.data().active!==true||invite.data().claimedUid)throw Error('Convite inexistente, revogado ou já utilizado.');
 if(normalizeEmail(to)===INITIAL_ADMIN_EMAIL)throw Error('Não é permitido enviar convite para o administrador inicial.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)||/[\r\n]/.test(to))throw Error('E-mail inválido.');
 if(subject.includes('\r')||subject.includes('\n'))throw Error('Assunto inválido.');
 const provider=new GoogleAuthProvider();
 provider.addScope('https://www.googleapis.com/auth/gmail.send');
 provider.setCustomParameters({login_hint:user.email,prompt:'consent'});
 let result;
 try {result=await reauthenticateWithPopup(user,provider);}
 catch(e:any){if(e?.code==='auth/user-mismatch')throw Error('Autorize o Gmail com a mesma conta do administrador FLOWTASK.');throw e;}
 if(auth.currentUser?.uid!==user.uid)throw Error('A sessão mudou durante a autorização.');
 const token=GoogleAuthProvider.credentialFromResult(result)?.accessToken;
 if(!token)throw Error('O Google não forneceu autorização para envio. Tente novamente.');
 // No refresh token is stored; consent is requested on demand.
 const raw=base64UrlUtf8('To: '+to.trim()+'\r\nSubject: =?UTF-8?B?'+btoa(String.fromCharCode(...new TextEncoder().encode(subject)))+'?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+btoa(String.fromCharCode(...new TextEncoder().encode(body))));
 const response=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({raw})});
 if(!response.ok){throw Error(response.status===403?'O Gmail não autorizou o envio. Ative a Gmail API e conceda a permissão gmail.send.':'Falha ao enviar pelo Gmail (HTTP '+response.status+').');}
}

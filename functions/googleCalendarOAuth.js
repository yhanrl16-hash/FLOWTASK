/**
 * Google Calendar OAuth persistent per Firebase user.
 * Refresh tokens are encrypted at rest and never sent to the browser.
 */
const {onCall,onRequest,HttpsError}=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const admin=require('firebase-admin');
const {randomBytes,createHash,createCipheriv,createDecipheriv}=require('node:crypto');
const CID=defineSecret('GOOGLE_CALENDAR_CLIENT_ID');
const SECRET=defineSecret('GOOGLE_CALENDAR_CLIENT_SECRET');
const KEY=defineSecret('GOOGLE_CALENDAR_TOKEN_KEY');
const REDIRECT=defineSecret('GOOGLE_CALENDAR_REDIRECT_URI');
const HOME=defineSecret('GOOGLE_CALENDAR_RETURN_URL');
const secrets=[CID,SECRET,KEY,REDIRECT,HOME];
const db=admin.firestore();
const states=db.collection('flowtaskCalendarOAuthStates');
const connections=db.collection('flowtaskCalendarConnections');
const hash=s=>createHash('sha256').update(s).digest('hex');
const fail=(code,message)=>{throw new HttpsError(code,message);};
function config(){
 const redirect=REDIRECT.value(),home=HOME.value();
 try{
  if(new URL(redirect).protocol!=='https:'||new URL(home).protocol!=='https:'||
     !CID.value()||!SECRET.value())throw Error('missing');
 }catch{fail('failed-precondition','Configure as credenciais e URLs HTTPS do Google Calendar.');}
 return {redirect,home};
}
function key(){const k=Buffer.from(KEY.value(),'base64');if(k.length!==32)fail('failed-precondition','GOOGLE_CALENDAR_TOKEN_KEY deve conter 32 bytes em base64.');return k;}
function seal(value,uid){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);
 cipher.setAAD(Buffer.from(uid));
 const ciphertext=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),ciphertext]).toString('base64');
}
function unseal(value,uid){
 const data=Buffer.from(value,'base64');
 if(data.length<29)fail('failed-precondition','Credencial inválida.');
 const dec=createDecipheriv('aes-256-gcm',key(),data.subarray(0,12));
 dec.setAAD(Buffer.from(uid));dec.setAuthTag(data.subarray(12,28));
 return Buffer.concat([dec.update(data.subarray(28)),dec.final()]).toString('utf8');
}
async function authorized(uid){
 if(!uid)fail('unauthenticated','Entre no FLOWTASK.');
 const user=await admin.auth().getUser(uid);
 const account=await db.collection('flowtaskAccounts').doc(uid).get();
 if(user.disabled||!account.exists||account.data()?.active!==true)fail('permission-denied','Usuário sem acesso ativo ao FLOWTASK.');
 return user;
}
async function exchange(fields){
 let response;
 try{response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(fields),signal:AbortSignal.timeout(15000)});}
 catch{fail('unavailable','Google OAuth indisponível.');}
 const result=await response.json();
 if(!response.ok||!result.access_token)fail('failed-precondition','O Google não conseguiu renovar a autorização.');
 return result;
}
const options={secrets,timeoutSeconds:45};
// A consulta de status não precisa acessar secrets; evita falhas desnecessárias de configuração.
const statusOptions={timeoutSeconds:30};
exports.calendarOAuthStart=onCall(options,async request=>{
 const user=await authorized(request.auth?.uid);
 const {redirect}=config(),state=randomBytes(32).toString('base64url');
 await states.doc(hash(state)).create({uid:request.auth.uid,expiresAtMs:Date.now()+600000});
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 for(const [k,v] of Object.entries({
  client_id:CID.value(),redirect_uri:redirect,response_type:'code',
  scope:'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events',
  access_type:'offline',prompt:'consent',state,login_hint:user.email||''
 }))url.searchParams.set(k,v);
 return {url:url.toString()};
});
exports.calendarOAuthCallback=onRequest({secrets,timeoutSeconds:60,cors:false},async(req,res)=>{
 res.set('Cache-Control','no-store');res.set('Referrer-Policy','no-referrer');
 let home;
 try{
  const configured=config();home=new URL(configured.home);
  if(req.method!=='GET')return res.status(405).send('Method not allowed');
  const {state,code,error}=req.query;
  if(typeof state!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(state))return res.status(400).send('Estado inválido.');
  let uid;
  await db.runTransaction(async tx=>{
   const ref=states.doc(hash(state)),snap=await tx.get(ref);
   if(!snap.exists||snap.data().expiresAtMs<Date.now())fail('permission-denied','Autorização expirada.');
   uid=snap.data().uid;tx.delete(ref);
  });
  if(error||typeof code!=='string'||!code.trim()||code.length>2048)throw Error('authorization_failed');
  await authorized(uid);
  const result=await exchange({client_id:CID.value(),client_secret:SECRET.value(),
   redirect_uri:configured.redirect,grant_type:'authorization_code',code});
  if(!result.refresh_token)throw Error('missing_refresh_token');
  await connections.doc(uid).set({refreshCipher:seal(result.refresh_token,uid),
   accessCipher:seal(result.access_token,uid),
   expiresAtMs:Date.now()+Math.max(60,Number(result.expires_in)||3500)*1000,
   updatedAt:admin.firestore.FieldValue.serverTimestamp()});
  home.searchParams.set('calendar','connected');
 }catch(e){
  if(!home)return res.status(400).send('Configuração de autorização inválida.');
  home.searchParams.set('calendar','error');
 }
 return res.redirect(303,home.toString());
});
exports.calendarOAuthStatus=onCall(statusOptions,async request=>{
 await authorized(request.auth?.uid);
 const snap=await connections.doc(request.auth.uid).get();
 return {connected:snap.exists};
});
exports.calendarOAuthToken=onCall(options,async request=>{
 await authorized(request.auth?.uid);
 const uid=request.auth.uid,ref=connections.doc(uid),snap=await ref.get();
 if(!snap.exists)fail('failed-precondition','Conecte o Google Calendar.');
 const item=snap.data();
 if(item.accessCipher&&item.expiresAtMs>Date.now()+120000)
  return {accessToken:unseal(item.accessCipher,uid)};
 let result;
 try{result=await exchange({client_id:CID.value(),client_secret:SECRET.value(),
   refresh_token:unseal(item.refreshCipher,uid),grant_type:'refresh_token'});}
 catch(e){fail('failed-precondition','Autorização expirada ou revogada. Conecte novamente o Google Calendar.');}
 await ref.update({accessCipher:seal(result.access_token,uid),
  expiresAtMs:Date.now()+Math.max(60,Number(result.expires_in)||3500)*1000,
  updatedAt:admin.firestore.FieldValue.serverTimestamp()});
 return {accessToken:result.access_token};
});
exports.calendarOAuthDisconnect=onCall(options,async request=>{
 await authorized(request.auth?.uid);
 const uid=request.auth.uid,ref=connections.doc(uid),snap=await ref.get();
 if(snap.exists){
  await ref.delete();
  try{
   await fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(unseal(snap.data().refreshCipher,uid)),
    {method:'POST',signal:AbortSignal.timeout(8000)});
  }catch{/* Credencial local já foi descartada. */}
 }
 return {connected:false};
});

/**
 * Google Calendar OAuth persistent per Firebase user.
 * Refresh tokens are encrypted at rest and never sent to the browser.
 */
const {onCall,onRequest,HttpsError}=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const logger=require('firebase-functions/logger');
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
// Never log error messages, stack traces, query parameters, UID, tokens or secrets.
// Only allowlisted operation and SDK codes are useful for production diagnosis.
const safeCode=e=>{
 const code=String(e?.code??'').toLowerCase();
 return /^(?:[0-9]{1,2}|[a-z][a-z-]{0,48}|auth\/[a-z-]{1,48})$/.test(code)?code:'unknown';
};
function diagnostic(operation,step,error){
 logger.error('Google Calendar OAuth failure',{operation,step,code:safeCode(error)});
}
function guarded(operation,handler){
 return async request=>{
  let step='authorization';
  try{return await handler(request,value=>{step=value;});}
  catch(e){
   diagnostic(operation,step,e);
   if(e instanceof HttpsError)throw e;
   const code=safeCode(e);
   if(['auth/user-not-found','auth/id-token-revoked'].includes(code))fail('unauthenticated','Sua sessão não está mais autorizada. Entre novamente.');
   if(['4','14','unavailable','deadline-exceeded'].includes(code))fail('unavailable','Serviço do Firebase temporariamente indisponível. Tente novamente.');
   if(['7','permission-denied','auth/insufficient-permission'].includes(code))fail('failed-precondition','A função Firebase não possui acesso ao serviço necessário. O administrador deve verificar as permissões IAM.');
   if(step==='configuration')fail('failed-precondition','Verifique os secrets e a configuração OAuth do Google Calendar no Firebase.');
   fail('internal','Falha interna no Google Calendar ('+operation+' / '+step+'). Verifique os logs da função no Firebase.');
  }
 };
}
function config(){
 let redirect,home;
 try{
  redirect=REDIRECT.value();home=HOME.value();
  if(new URL(redirect).protocol!=='https:'||new URL(home).protocol!=='https:'||
     !CID.value()||!SECRET.value())throw Error('missing');
 }catch{fail('failed-precondition','Configure as credenciais e URLs HTTPS do Google Calendar.');}
 key(); // Validar antes de enviar o usuário ao consentimento.
 return {redirect,home};
}
function key(){let k;try{k=Buffer.from(KEY.value(),'base64');}catch{fail('failed-precondition','Configure GOOGLE_CALENDAR_TOKEN_KEY no servidor.');}if(k.length!==32)fail('failed-precondition','GOOGLE_CALENDAR_TOKEN_KEY deve conter 32 bytes em base64.');return k;}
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
 let result;
 try{result=await response.json();}catch{fail('unavailable','Resposta inválida do serviço OAuth do Google.');}
 if(!response.ok||!result?.access_token){
  if(result?.error==='invalid_grant')fail('failed-precondition','Autorização expirada ou revogada. Conecte novamente o Google Calendar.');
  if(result?.error==='invalid_client')fail('failed-precondition','Credenciais OAuth do Google Calendar inválidas. Verifique o cliente OAuth no servidor.');
  fail('failed-precondition','O Google não concluiu a autorização. Verifique a configuração e o consentimento OAuth.');
 }
 return result;
}
const options={secrets,timeoutSeconds:45};
// A consulta de status não precisa acessar secrets; evita falhas desnecessárias de configuração.
const statusOptions={timeoutSeconds:30};
exports.calendarOAuthStart=onCall(options,guarded('calendarOAuthStart',async(request,step)=>{
 const user=await authorized(request.auth?.uid);
 step('configuration');
 const {redirect}=config(),state=randomBytes(32).toString('base64url');
 step('oauth-state');
 await states.doc(hash(state)).create({uid:request.auth.uid,expiresAtMs:Date.now()+600000});
 const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 for(const [k,v] of Object.entries({
  client_id:CID.value(),redirect_uri:redirect,response_type:'code',
  scope:'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events',
  access_type:'offline',prompt:'consent',state,login_hint:user.email||''
 }))url.searchParams.set(k,v);
 return {url:url.toString()};
}));
exports.calendarOAuthCallback=onRequest({secrets,timeoutSeconds:60,cors:false},async(req,res)=>{
 res.set('Cache-Control','no-store');res.set('Referrer-Policy','no-referrer');
 let home,step='configuration';
 try{
  // Read the return URL independently so invalid OAuth secrets do not hide the callback error.
  const returnUrl=new URL(HOME.value());
  if(returnUrl.protocol==='https:')home=returnUrl;
  const configured=config();home=new URL(configured.home);
  if(req.method!=='GET')return res.status(405).send('Method not allowed');
  const {state,code,error}=req.query;
  if(typeof state!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(state))return res.status(400).send('Estado inválido.');
  let uid;step='oauth-state';
  await db.runTransaction(async tx=>{
   const ref=states.doc(hash(state)),snap=await tx.get(ref);
   if(!snap.exists||snap.data().expiresAtMs<Date.now())fail('permission-denied','Autorização expirada.');
   uid=snap.data().uid;tx.delete(ref);
  });
  step='consent';
  if(error||typeof code!=='string'||!code.trim()||code.length>2048)throw Error('authorization_failed');
  step='authorization';await authorized(uid);
  step='token-exchange';const result=await exchange({client_id:CID.value(),client_secret:SECRET.value(),
   redirect_uri:configured.redirect,grant_type:'authorization_code',code});
  if(!result.refresh_token)throw Error('missing_refresh_token');
  step='credential-storage';
  await connections.doc(uid).set({refreshCipher:seal(result.refresh_token,uid),
   accessCipher:seal(result.access_token,uid),
   expiresAtMs:Date.now()+Math.max(60,Number(result.expires_in)||3500)*1000,
   updatedAt:admin.firestore.FieldValue.serverTimestamp()});
  home.searchParams.set('calendar','connected');
 }catch(e){
  diagnostic('calendarOAuthCallback',step,e);
  if(!home)return res.status(400).send('Configuração de autorização inválida.');
  home.searchParams.set('calendar','error');
  home.searchParams.set('calendar_reason',step);
 }
 return res.redirect(303,home.toString());
});
exports.calendarOAuthStatus=onCall(statusOptions,guarded('calendarOAuthStatus',async(request,step)=>{
 await authorized(request.auth?.uid);
 step('connection-status');const snap=await connections.doc(request.auth.uid).get();
 return {connected:snap.exists};
}));
exports.calendarOAuthToken=onCall(options,guarded('calendarOAuthToken',async(request,step)=>{
 await authorized(request.auth?.uid);
 step('connection-status');const uid=request.auth.uid,ref=connections.doc(uid),snap=await ref.get();
 if(!snap.exists)fail('failed-precondition','Conecte o Google Calendar.');
 const item=snap.data();
 step('configuration');config();
 step('credential-decryption');
 if(item.accessCipher&&item.expiresAtMs>Date.now()+120000)
  return {accessToken:unseal(item.accessCipher,uid)};
 const refreshToken=unseal(item.refreshCipher,uid);
 step('token-exchange');const result=await exchange({client_id:CID.value(),client_secret:SECRET.value(),
   refresh_token:refreshToken,grant_type:'refresh_token'});
 step('credential-storage');await ref.update({accessCipher:seal(result.access_token,uid),
  expiresAtMs:Date.now()+Math.max(60,Number(result.expires_in)||3500)*1000,
  updatedAt:admin.firestore.FieldValue.serverTimestamp()});
 return {accessToken:result.access_token};
}));
exports.calendarOAuthDisconnect=onCall(options,guarded('calendarOAuthDisconnect',async(request,step)=>{
 await authorized(request.auth?.uid);
 step('connection-status');const uid=request.auth.uid,ref=connections.doc(uid),snap=await ref.get();
 if(snap.exists){
  await ref.delete();
  try{
   await fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(unseal(snap.data().refreshCipher,uid)),
    {method:'POST',signal:AbortSignal.timeout(8000)});
  }catch{/* Credencial local já foi descartada. */}
 }
 return {connected:false};
}));

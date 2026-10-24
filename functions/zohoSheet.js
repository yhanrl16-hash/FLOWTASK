/**
 * Zoho Sheet OAuth 2.0 (server-based application).
 * Read-only, admin-managed, per-Firebase-user credentials. No token reaches React.
 * Public callback is protected by an expiring, one-use cryptographic state.
 */
const {onCall, onRequest, HttpsError} = require("firebase-functions/v2/https");
const {defineSecret} = require("firebase-functions/params");
const admin = require("firebase-admin");
const {randomBytes, createHash, createCipheriv, createDecipheriv} = require("node:crypto");

const CLIENT_ID = defineSecret("ZOHO_CLIENT_ID");
const CLIENT_SECRET = defineSecret("ZOHO_CLIENT_SECRET");
const TOKEN_KEY = defineSecret("ZOHO_TOKEN_ENCRYPTION_KEY");
const REDIRECT_URI = defineSecret("ZOHO_REDIRECT_URI");
const APP_RETURN_URL = defineSecret("ZOHO_APP_RETURN_URL");
const secrets=[CLIENT_ID,CLIENT_SECRET,TOKEN_KEY,REDIRECT_URI,APP_RETURN_URL];
const db=admin.firestore();
const fail=(code,message)=>{throw new HttpsError(code,message);};
const states=db.collection("flowtaskZohoOAuthStates");
const connections=db.collection("flowtaskZohoConnections");
const SHA=value=>createHash("sha256").update(value).digest("hex");
const ALLOWED_DC={
 "accounts.zoho.com":"sheet.zoho.com",
 "accounts.zoho.eu":"sheet.zoho.eu",
 "accounts.zoho.in":"sheet.zoho.in",
 "accounts.zoho.com.au":"sheet.zoho.com.au",
 "accounts.zoho.ca":"sheet.zoho.ca",
 "accounts.zoho.com.cn":"sheet.zoho.com.cn",
 "accounts.zoho.jp":"sheet.zoho.jp",
 "accounts.zoho.sa":"sheet.zoho.sa"
};
const accountHost=()=>process.env.ZOHO_ACCOUNTS_HOST||"accounts.zoho.com";
function configured(){
 const host=accountHost();
 if(!ALLOWED_DC[host])fail("failed-precondition","Domínio regional Zoho inválido.");
 const redirect=REDIRECT_URI.value();
 const home=APP_RETURN_URL.value();
 try{
  if(new URL(redirect).protocol!=="https:"||new URL(home).protocol!=="https:")throw Error("HTTPS required");
  if(!redirect||!home||!CLIENT_ID.value()||!CLIENT_SECRET.value())throw Error("Missing config");
 }catch{fail("failed-precondition","Credenciais ou URLs Zoho ainda não foram configuradas no Firebase.");}
 return {host,redirect,home};
}
function getKey(){
 const key=Buffer.from(TOKEN_KEY.value(),"base64");
 if(key.length!==32)fail("failed-precondition","A chave de criptografia deve conter 32 bytes codificados em base64.");
 return key;
}
function seal(value,uid){
 const iv=randomBytes(12);
 const cipher=createCipheriv("aes-256-gcm",getKey(),iv);
 cipher.setAAD(Buffer.from(uid));
 const ciphertext=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),ciphertext]).toString("base64");
}
function unseal(value,uid){
 const raw=Buffer.from(value,"base64");
 if(raw.length<29)fail("failed-precondition","Credencial inválida.");
 const decipher=createDecipheriv("aes-256-gcm",getKey(),raw.subarray(0,12));
 decipher.setAAD(Buffer.from(uid));decipher.setAuthTag(raw.subarray(12,28));
 return Buffer.concat([decipher.update(raw.subarray(28)),decipher.final()]).toString("utf8");
}
async function activeAdmin(uid){
 if(!uid||typeof uid!=="string")fail("unauthenticated","Faça login no FLOWTASK.");
 const [auth,account]=await Promise.all([admin.auth().getUser(uid),db.collection("flowtaskAccounts").doc(uid).get()]);
 const profile=account.data();
 if(auth.disabled||!auth.emailVerified||!profile?.active||profile.role!=="Administrador"||
     String(profile.email||"").toLowerCase()!==String(auth.email||"").toLowerCase()||
     auth.customClaims?.ft_password_change_required===true)
  fail("permission-denied","Somente administradores ativos e verificados podem acessar o Zoho Sheet.");
 const department=await db.collection("flowtaskDepartments").doc(profile.departmentId).get();
 if(!department.data()?.active)fail("permission-denied","Departamento inativo.");
 return profile;
}
const options={secrets, timeoutSeconds:45};
async function tokenRequest(host,fields){
 const res=await fetch(`https://${host}/oauth/v2/token`,{
  method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
  body:new URLSearchParams(fields),signal:AbortSignal.timeout(12000)
 });
 if(!res.ok)fail("unavailable","Falha de autenticação com Zoho. Tente novamente.");
 const body=await res.json();
 if(!body.access_token)fail("failed-precondition","A Zoho não forneceu um token de acesso válido.");
 return body;
}
async function tokenForUser(uid,doc){
 const c=doc.data();
 if(!c||!ALLOWED_DC[c.accountsHost])fail("failed-precondition","Conecte sua conta Zoho Sheet.");
 if(c.accessCipher&&c.expiresAtMs>Date.now()+60000)return unseal(c.accessCipher,uid);
 const refreshed=await tokenRequest(c.accountsHost,{
  refresh_token:unseal(c.refreshCipher,uid),client_id:CLIENT_ID.value(),
  client_secret:CLIENT_SECRET.value(),grant_type:"refresh_token"
 });
 await doc.ref.update({
  accessCipher:seal(refreshed.access_token,uid),
  expiresAtMs:Date.now()+Math.max(60,Number(refreshed.expires_in)||3000)*1000,
  updatedAt:admin.firestore.FieldValue.serverTimestamp()
 });
 return refreshed.access_token;
}
exports.zohoSheetStart = onCall(options,async request=>{
 await activeAdmin(request.auth?.uid);
 const {host,redirect}=configured();
 const state=randomBytes(32).toString("base64url");
 await states.doc(SHA(state)).create({
  uid:request.auth.uid,createdAtMs:Date.now(),expiresAtMs:Date.now()+600000
 });
 const url=new URL(`https://${host}/oauth/v2/auth`);
 for(const [key,value] of Object.entries({
  response_type:"code",client_id:CLIENT_ID.value(),redirect_uri:redirect,
  scope:"ZohoSheet.dataAPI.READ",access_type:"offline",prompt:"consent",state
 }))url.searchParams.set(key,value);
 return {url:url.toString()};
});
exports.zohoSheetOAuthCallback = onRequest({secrets,timeoutSeconds:60,cors:false},async(req,res)=>{
 res.set("Cache-Control","no-store, max-age=0");res.set("Referrer-Policy","no-referrer");
 let returnUrl;
 try{
  const {host,redirect,home}=configured();
  returnUrl=new URL(home);
  if(req.method!=="GET") {res.status(405).send("Method not allowed");return;}
  const {state,code,error}=req.query;
  if(typeof state!=="string"||!/^[-_A-Za-z0-9]{43}$/.test(state)){res.status(400).send("Estado OAuth inválido.");return;}
  let uid;
  // The state is consumed ATOMICALLY before any code exchange; callbacks cannot be replayed.
  await db.runTransaction(async tx=>{
   const ref=states.doc(SHA(state)),snap=await tx.get(ref);
   if(!snap.exists||snap.data().expiresAtMs<Date.now())fail("permission-denied","Autorização expirada.");
   uid=snap.data().uid;tx.delete(ref);
  });
  if(error||typeof code!=="string"||code.length>2048||!code.trim())
   throw Error("zoho_auth_not_completed");
  await activeAdmin(uid);
  const token=await tokenRequest(host,{
   code,client_id:CLIENT_ID.value(),client_secret:CLIENT_SECRET.value(),
   redirect_uri:redirect,grant_type:"authorization_code"
  });
  if(!token.refresh_token)throw Error("zoho_missing_refresh");
  await connections.doc(uid).set({
   accountsHost:host,refreshCipher:seal(token.refresh_token,uid),
   accessCipher:seal(token.access_token,uid),
   expiresAtMs:Date.now()+Math.max(60,Number(token.expires_in)||3000)*1000,
   connectedAt:admin.firestore.FieldValue.serverTimestamp(),
   updatedAt:admin.firestore.FieldValue.serverTimestamp()
  });
  returnUrl.searchParams.set("zoho","connected");
 }catch(e){
  if(!returnUrl){res.status(400).send("Configuração OAuth inválida.");return;}
  // No token, state or authorization code is reflected back to the browser.
  returnUrl.searchParams.set("zoho","error");
 }
 res.redirect(303,returnUrl.toString());
});
exports.zohoSheetStatus = onCall(options,async request=>{
 await activeAdmin(request.auth?.uid);
 const snap=await connections.doc(request.auth.uid).get();
 return {connected:snap.exists,connectedAt:snap.data()?.connectedAt?.toDate?.()?.toISOString?.()||null};
});
exports.zohoSheetDisconnect = onCall(options,async request=>{
 await activeAdmin(request.auth?.uid);
 const ref=connections.doc(request.auth.uid),snap=await ref.get();
 if(snap.exists){
  // Removing the local credential is authoritative. A best-effort remote revoke follows.
  await ref.delete();
  try {
   const body=new URLSearchParams({token:unseal(snap.data().refreshCipher,request.auth.uid)});
   await fetch(`https://${snap.data().accountsHost}/oauth/v2/token/revoke`,{
    method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body,signal:AbortSignal.timeout(6000)
   });
  }catch{/* Authorization was removed from FLOWTASK even if remote revocation fails. */}
 }
 return {connected:false};
});
exports.zohoSheetReadRecords = onCall(options,async request=>{
 await activeAdmin(request.auth?.uid);
 const resourceId=String(request.data?.resourceId||"").trim();
 const worksheet=String(request.data?.worksheet||"").trim();
 if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId))
  fail("invalid-argument","Informe o ID de uma planilha Zoho válida.");
 if(!worksheet||worksheet.length>100||/[\x00-\x1f]/.test(worksheet))
  fail("invalid-argument","Informe o nome da aba (worksheet).");
 const snap=await connections.doc(request.auth.uid).get();
 if(!snap.exists)fail("failed-precondition","Conecte sua conta Zoho antes de consultar a planilha.");
 const token=await tokenForUser(request.auth.uid,snap);
 const host=ALLOWED_DC[snap.data().accountsHost];
 const url=new URL(`https://${host}/api/v2/${encodeURIComponent(resourceId)}`);
 url.searchParams.set("method","worksheet.records.fetch");
 url.searchParams.set("worksheet_name",worksheet);
 let response;
 try{
  response=await fetch(url,{
   method:"GET",headers:{Authorization:`Zoho-oauthtoken ${token}`,Accept:"application/json"},
   redirect:"error",signal:AbortSignal.timeout(15000)
  });
 }catch{fail("unavailable","A Zoho Sheet não respondeu. Tente novamente.");}
 if(!response.ok)fail("unavailable","A consulta à Zoho Sheet falhou.");
 const content=await response.text();
 if(content.length>1250000)fail("resource-exhausted","Planilha grande demais para esta prévia.");
 let data;
 try{data=JSON.parse(content);}catch{fail("unavailable","Resposta inválida da Zoho Sheet.");}
 if(data.status!=="success"||!Array.isArray(data.records))
  fail("failed-precondition",`A Zoho não permitiu ler esta aba (código ${Number(data.error_code)||"desconhecido"}).`);
 // Bounded read-only preview. No write or automatic import into Firestore.
 const records=data.records.slice(0,100).map(record=>Object.fromEntries(
  Object.entries(record).slice(0,35).map(([key,value])=>[
   key.slice(0,100),typeof value==="string"?value.slice(0,500):
     typeof value==="number"||typeof value==="boolean"?value:
     value===null?"":JSON.stringify(value).slice(0,500)
  ])
 ));
 return {records,truncated:data.records.length>100,resourceId,worksheet};
});

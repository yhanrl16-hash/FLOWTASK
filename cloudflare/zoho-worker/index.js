/**
 * FLOWTASK — Zoho Sheet OAuth 2.0 Worker (Free plan).
 * Uses Firebase ID tokens (verified with Google's public signing keys) only as identity;
 * the existing Firestore security rules also authorize all profile reads.
 * No Firebase Cloud Functions, Firebase Admin SDK, or Blaze plan required.
 */
const PROJECT_ID = 'flowtask-81d5f';
const ISSUER = 'https://securetoken.google.com/' + PROJECT_ID;
const EXPECTED_ORIGIN = 'https://flowtask.yhanrl16.workers.dev';
const DEFAULT_REDIRECT = 'https://flowtask-zoho-api.yhanrl16.workers.dev/callback';
const DATA_CENTERS = Object.freeze({
  'accounts.zoho.com': 'sheet.zoho.com',
  'accounts.zoho.eu': 'sheet.zoho.eu',
  'accounts.zoho.in': 'sheet.zoho.in',
  'accounts.zoho.com.au': 'sheet.zoho.com.au',
  'accounts.zoho.ca': 'sheet.zoho.ca',
  'accounts.zoho.com.cn': 'sheet.zoho.com.cn',
  'accounts.zoho.jp': 'sheet.zoho.jp',
  'accounts.zoho.sa': 'sheet.zoho.sa',
});
const FIELDS = 'fields';
const encoder = new TextEncoder();
const responseHeaders = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer'};
const error = (status, code, message) => Object.assign(new Error(message), {status, code});
const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), {status, headers: {...responseHeaders, 'Content-Type':'application/json;charset=utf-8', ...headers}});
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const from64 = text => Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
const random = size => {const x=new Uint8Array(size);crypto.getRandomValues(x);return b64url(x)};
const sha256 = async value => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
let cachedSigningKeys;
let cachedUntil = 0;
function config(env) {
  const origin = new URL(env.ZOHO_APP_RETURN_URL || EXPECTED_ORIGIN);
  const redirect = new URL(env.ZOHO_REDIRECT_URI || DEFAULT_REDIRECT);
  const dc = env.ZOHO_ACCOUNTS_HOST || 'accounts.zoho.com';
  if(origin.protocol!=='https:' || redirect.protocol!=='https:' ||
    origin.origin!==EXPECTED_ORIGIN || redirect.toString()!==DEFAULT_REDIRECT ||
    !DATA_CENTERS[dc] || !env.ZOHO_CLIENT_ID || !env.ZOHO_CLIENT_SECRET ||
    !env.ZOHO_DB || !env.ZOHO_TOKEN_ENCRYPTION_KEY)
    throw error(503,'not_configured','Integração Zoho não configurada. Confira as variáveis e segredos do Worker.');
  return {origin:origin.origin,home:origin.toString(),redirect:redirect.toString(),accounts:dc,sheet:DATA_CENTERS[dc]};
}
async function key(env) {
  const raw=from64(env.ZOHO_TOKEN_ENCRYPTION_KEY.trim());
  if(raw.length!==32)throw error(503,'invalid_key','A chave Zoho deve ter 32 bytes codificados em base64.');
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
async function encrypt(token,uid,env) {
  const iv=new Uint8Array(12);crypto.getRandomValues(iv);
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(uid)},
    await key(env),encoder.encode(token));
  return b64url(iv)+'.'+b64url(new Uint8Array(ciphertext));
}
async function decrypt(value,uid,env) {
  try {
    const [iv,payload]=value.split('.');
    const result=await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(iv),additionalData:encoder.encode(uid)},
      await key(env),from64(payload));
    return new TextDecoder().decode(result);
  }catch{throw error(503,'invalid_credential','Credencial Zoho inválida. Reconecte a conta.')}
}
async function signingKeys(){
 if(cachedSigningKeys && Date.now()<cachedUntil)return cachedSigningKeys;
 const res=await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
 if(!res.ok)throw error(503,'firebase_keys','Não foi possível validar a sessão Firebase.');
 const certs=await res.json();
 cachedSigningKeys=certs;
 const maxAge=Number(/max-age=(\d+)/.exec(res.headers.get('Cache-Control')||'')?.[1]||300);
 cachedUntil=Date.now()+Math.min(3600000,Math.max(60000,maxAge*1000));
 return certs;
}
async function verifyFirebaseToken(raw){
 if(typeof raw!=='string' || raw.length>6000)throw error(401,'unauthenticated','Faça login no FLOWTASK.');
 const parts=raw.split('.');
 if(parts.length!==3)throw error(401,'unauthenticated','Sessão Firebase inválida.');
 let header,payload;
 try{header=JSON.parse(new TextDecoder().decode(from64(parts[0])));payload=JSON.parse(new TextDecoder().decode(from64(parts[1])));}
 catch{throw error(401,'unauthenticated','Sessão Firebase inválida.')}
 if(header.alg!=='RS256'||!header.kid||payload.aud!==PROJECT_ID||payload.iss!==ISSUER||
   typeof payload.sub!=='string'||!payload.sub||payload.sub.length>128||
   payload.exp<=Date.now()/1000||payload.iat>Date.now()/1000+60||
   payload.email_verified!==true||payload.ft_password_change_required===true)
   throw error(401,'unauthenticated','Sua sessão não está autorizada.');
 const cert=(await signingKeys())[header.kid];
 if(!cert)throw error(401,'unauthenticated','Assinatura Firebase desconhecida.');
 const key=await crypto.subtle.importKey('spki',pemToBytes(cert),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,from64(parts[2]),encoder.encode(parts[0]+'.'+parts[1])))
   throw error(401,'unauthenticated','Token Firebase não autenticado.');
 return {uid:payload.sub,email:String(payload.email||'').toLowerCase(),raw};
}
function pemToBytes(pem) {
 // Google's public signing endpoint provides X.509 certificates (not raw SPKI).
 // Extract SubjectPublicKeyInfo with Web Crypto-compatible ASN.1 offsets.
 const der=from64(pem.replace(/-----[^-]+-----/g,'').replace(/\s/g,''));
 let pos=0;
 const read=()=>{
  const start=pos,tag=der[pos++];let length=der[pos++];
  if(length&128){const n=length&127;length=0;for(let i=0;i<n;i++)length=length*256+der[pos++];}
  const dataStart=pos;pos+=length;return {tag,start,dataStart,end:pos};
 };
 const outer=read();pos=outer.dataStart;
 const tbs=read();pos=tbs.dataStart;
 // version [0], serialNumber, signature, issuer, validity, subject, SubjectPublicKeyInfo
 if(der[pos]===0xa0)read();
 for(let i=0;i<5;i++)read();
 const spki=read();
 return der.slice(spki.start,spki.end);
}
async function readDocument(id,token){
 const response=await fetch('https://firestore.googleapis.com/v1/projects/'+PROJECT_ID+'/databases/(default)/documents/'+id,{
   headers:{Authorization:'Bearer '+token},redirect:'error'
 });
 if(response.status===404)return null;
 if(!response.ok)throw error(response.status===403?403:503,'firebase_access','Sem autorização de acesso aos dados de conta do FLOWTASK.');
 return (await response.json()).fields||{};
}
const field=(data,name)=>data[name]?.stringValue ?? data[name]?.booleanValue ?? null;
async function authorized(request){
 const auth=request.headers.get('Authorization')||'';
 if(!auth.startsWith('Bearer '))throw error(401,'unauthenticated','Faça login no FLOWTASK.');
 const identity=await verifyFirebaseToken(auth.slice(7));
 const {uid,email,raw}=identity;
 const doc=await readDocument('flowtaskAccounts/'+encodeURIComponent(uid),raw);
 if(!doc||field(doc,'active')!==true||field(doc,'role')!=='Administrador'||field(doc,'email')?.toLowerCase()!==email)
   throw error(403,'permission_denied','Somente administradores ativos podem conectar o Zoho.');
 const dep=field(doc,'departmentId');
 if(typeof dep!=='string'||!dep)throw error(403,'permission_denied','Departamento inválido.');
 const department=await readDocument('flowtaskDepartments/'+encodeURIComponent(dep),raw);
 if(!department||field(department,'active')!==true)throw error(403,'permission_denied','Departamento desativado.');
 const consent=await readDocument('flowtaskPolicyAcceptances/'+encodeURIComponent(uid+'_2026-10-22-01'),raw);
 if(!consent)throw error(403,'permission_denied','Aceite a política de privacidade para continuar.');
 return identity;
}
const sameOrigin = request => request.headers.get('Origin')===EXPECTED_ORIGIN;
const cors = { 'Access-Control-Allow-Origin':EXPECTED_ORIGIN,
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'Authorization, Content-Type',
  'Access-Control-Max-Age':'600', 'Vary':'Origin'};
async function tokenExchange(env,host,fields){
 const res=await fetch('https://'+host+'/oauth/v2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
   body:new URLSearchParams(fields),redirect:'error'});
 if(!res.ok)throw error(502,'zoho_auth','Não foi possível obter o token Zoho.');
 const data=await res.json();
 if(!data.access_token)throw error(502,'zoho_auth','Resposta de autorização Zoho inválida.');
 return data;
}
async function callback(request,env,cfg){
 const url=new URL(request.url);
 const state=url.searchParams.get('state');
 if(!state||!/^[A-Za-z0-9_-]{43}$/.test(state))throw error(400,'oauth_state','Estado OAuth inválido.');
 const hash=await sha256(state);
 // One-time state consumption is atomic: concurrent callback replays cannot both succeed.
 const entry=await env.ZOHO_DB.prepare(
   'DELETE FROM zoho_states WHERE state_hash = ? AND expires_at > ? RETURNING uid')
   .bind(hash,Date.now()).first();
 if(!entry)throw error(403,'oauth_state','Autorização expirada ou já utilizada.');
 const redirect=new URL(cfg.home);
 try {
   const code=url.searchParams.get('code');
   if(url.searchParams.has('error')||!code||code.length>2048)throw Error('authorization_failed');
   const data=await tokenExchange(env,cfg.accounts,{
     code,client_id:env.ZOHO_CLIENT_ID,client_secret:env.ZOHO_CLIENT_SECRET,
     redirect_uri:cfg.redirect,grant_type:'authorization_code'});
   if(!data.refresh_token)throw Error('refresh_not_returned');
   await env.ZOHO_DB.prepare(
     'INSERT INTO zoho_connections(uid,account_host,refresh_cipher,access_cipher,expires_at,updated_at) VALUES(?,?,?,?,?,?) '+
     'ON CONFLICT(uid) DO UPDATE SET account_host=excluded.account_host,refresh_cipher=excluded.refresh_cipher,'+
     'access_cipher=excluded.access_cipher,expires_at=excluded.expires_at,updated_at=excluded.updated_at')
     .bind(entry.uid,cfg.accounts,await encrypt(data.refresh_token,entry.uid,env),
       await encrypt(data.access_token,entry.uid,env),Date.now()+Math.max(60,Number(data.expires_in)||3000)*1000,Date.now()).run();
   redirect.searchParams.set('zoho','connected');
 }catch{
   redirect.searchParams.set('zoho','error');
 }
 return Response.redirect(redirect.toString(),303);
}
async function tokenFor(uid,entry,env){
 if(entry.access_cipher&&entry.expires_at>Date.now()+60000)return decrypt(entry.access_cipher,uid,env);
 const refreshed=await tokenExchange(env,entry.account_host,{
   refresh_token:await decrypt(entry.refresh_cipher,uid,env),
   client_id:env.ZOHO_CLIENT_ID,client_secret:env.ZOHO_CLIENT_SECRET,grant_type:'refresh_token'});
 await env.ZOHO_DB.prepare('UPDATE zoho_connections SET access_cipher=?,expires_at=?,updated_at=? WHERE uid=?')
   .bind(await encrypt(refreshed.access_token,uid,env),
     Date.now()+Math.max(60,Number(refreshed.expires_in)||3000)*1000,Date.now(),uid).run();
 return refreshed.access_token;
}
async function dispatch(request,env,cfg,uid,path){
 const db=env.ZOHO_DB;
 if(path==='/api/status'){
   const row=await db.prepare('SELECT updated_at FROM zoho_connections WHERE uid=?').bind(uid).first();
   return {connected:!!row,connectedAt:row?new Date(row.updated_at).toISOString():null};
 }
 if(path==='/api/connect'){
   const state=random(32);
   await db.prepare('INSERT INTO zoho_states(state_hash,uid,expires_at) VALUES(?,?,?)')
     .bind(await sha256(state),uid,Date.now()+600000).run();
   const url=new URL('https://'+cfg.accounts+'/oauth/v2/auth');
   for(const [key,value] of Object.entries({
     response_type:'code',client_id:env.ZOHO_CLIENT_ID,redirect_uri:cfg.redirect,
     scope:'ZohoSheet.dataAPI.READ',access_type:'offline',prompt:'consent',state
   }))url.searchParams.set(key,value);
   return {url:url.toString()};
 }
 if(path==='/api/disconnect'){
   const row=await db.prepare('SELECT account_host,refresh_cipher FROM zoho_connections WHERE uid=?').bind(uid).first();
   await db.prepare('DELETE FROM zoho_connections WHERE uid=?').bind(uid).run();
   if(row){
     try{
       const refresh=await decrypt(row.refresh_cipher,uid,env);
       await fetch('https://'+row.account_host+'/oauth/v2/token/revoke',{method:'POST',
        headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:refresh})});
     }catch{/* Local disconnection always succeeds; remote revoke is best-effort. */}
   }
   return {connected:false};
 }
 if(path==='/api/records'){
   const text=await request.text();
   if(text.length>2500)throw error(400,'bad_input','Solicitação muito grande.');
   let payload;
   try{payload=JSON.parse(text)}catch{throw error(400,'bad_input','Dados da consulta inválidos.')}
   const resourceId=String(payload.resourceId||'').trim();
   const worksheet=String(payload.worksheet||'').trim();
   if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId)||!worksheet||worksheet.length>100||/[\x00-\x1f]/.test(worksheet))
     throw error(400,'bad_input','Informe o ID e o nome da aba.');
   const row=await db.prepare('SELECT * FROM zoho_connections WHERE uid=?').bind(uid).first();
   if(!row||!DATA_CENTERS[row.account_host])throw error(409,'not_connected','Conecte a conta Zoho primeiro.');
   const access=await tokenFor(uid,row,env);
   const target='https://'+DATA_CENTERS[row.account_host]+'/api/v2/'+encodeURIComponent(resourceId);
   const api=await fetch(target,{method:'POST',headers:{
     Authorization:'Zoho-oauthtoken '+access,'Content-Type':'application/x-www-form-urlencoded'
   },body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet}),redirect:'error'});
   if(!api.ok)throw error(502,'zoho_api','A Zoho recusou a consulta.');
   const raw=await api.text();
   if(raw.length>1250000)throw error(413,'too_large','Planilha grande demais para a prévia.');
   let parsed;
   try{parsed=JSON.parse(raw)}catch{throw error(502,'zoho_api','Resposta Zoho inválida.')}
   if(parsed.status!=='success'||!Array.isArray(parsed.records))
     throw error(422,'zoho_api','A Zoho não retornou registros. Verifique o nome da aba e as permissões.');
   const records=parsed.records.slice(0,100).map(record=>Object.fromEntries(
     Object.entries(record).slice(0,20).map(([k,v])=>[
       k.slice(0,100),typeof v==='string'?v.slice(0,500):
       typeof v==='number'||typeof v==='boolean'?v:
       v===null?'':JSON.stringify(v).slice(0,500)
     ])
   ));
   return {records,truncated:parsed.records.length>100,resourceId,worksheet};
 }
 throw error(404,'not_found','Rota não encontrada.');
}
export default {
 async fetch(request,env){
   try{
     const cfg=config(env);
     const url=new URL(request.url);
     if(url.origin!==new URL(cfg.redirect).origin)throw error(404,'not_found','Host inesperado.');
     if(url.pathname==='/callback'&&request.method==='GET')return await callback(request,env,cfg);
     if(url.pathname==='/health'&&request.method==='GET')return json({ok:true,service:'flowtask-zoho-api'});
     if(request.method==='OPTIONS'){
       return sameOrigin(request)?new Response(null,{status:204,headers:{...responseHeaders,...cors}}):
         json({error:'origin_denied'},403);
     }
     if(request.method!=='POST'||!url.pathname.startsWith('/api/'))throw error(404,'not_found','Rota não encontrada.');
     if(!sameOrigin(request))throw error(403,'origin_denied','Origem não autorizada.');
     const {uid}=await authorized(request);
     const result=await dispatch(request,env,cfg,uid,url.pathname);
     return json(result,200,cors);
   }catch(e){
     // No token, secret, OAuth code, state, stack trace, or internal DB error leaks to browser.
     return json({error:e.code||'internal_error',message:e.status?e.message:'Serviço Zoho temporariamente indisponível.'},
       e.status||503,sameOrigin(request)?cors:{});
   }
 }
};

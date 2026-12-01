// Google Calendar OAuth on Workers Free; Firebase Spark identity, D1 encrypted storage.
const PROJECT='flowtask-81d5f';
const BASE='https://flowtask-calendar-api.yhanrl16.workers.dev';
const ORIGIN='https://flowtask.yhanrl16.workers.dev';
const encoder = new TextEncoder();
const decode = value => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
const hex = data => [...new Uint8Array(data)].map(x=>x.toString(16).padStart(2,'0')).join('');
const digest = async value => hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const random = (size=32) => {
 const bytes=crypto.getRandomValues(new Uint8Array(size));
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
};
const error = (status,message) => Object.assign(new Error(message),{status});
async function encryptionKey(env) {
 let bin;
 try{bin=Uint8Array.from(atob(env.GOOGLE_CALENDAR_TOKEN_KEY),c=>c.charCodeAt(0));}catch{throw error(503,'Chave de criptografia inválida.');}
 if(bin.length!==32)throw error(503,'A chave deve conter exatamente 32 bytes em base64.');
 return crypto.subtle.importKey('raw',bin,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
async function seal(env,uid,text) {
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const out=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(uid)},await encryptionKey(env),encoder.encode(text)));
 return btoa(String.fromCharCode(...iv,...out));
}
async function unseal(env,uid,text) {
 const raw=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
 if(raw.length<29)throw error(401,'Credencial armazenada inválida.');
 let output;
 try{output=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12),additionalData:encoder.encode(uid)},await encryptionKey(env),raw.slice(12));}
 catch{throw error(409,'Não foi possível abrir as credenciais Google Calendar armazenadas. Desconecte e conecte novamente a conta (verifique se a chave de criptografia não foi alterada).');}
 return new TextDecoder().decode(output);
}

async function verifiedToken(token) {
 if(!token||token.length>10000||token.split('.').length!==3)throw error(401,'Entre novamente no FLOWTASK.');
 const [header,payload,signature]=token.split('.');
 let h,p;
 try{h=decode(header);p=decode(payload);}catch{throw error(401,'Sessão inválida.');}
 const now=Math.floor(Date.now()/1000);
 if(h.alg!=='RS256'||typeof h.kid!=='string'||h.kid.length>200||
    p.aud!==PROJECT||p.iss!==`https://securetoken.google.com/${PROJECT}`||
    typeof p.sub!=='string'||p.sub.length<1||p.sub.length>128||
    !Number.isFinite(p.exp)||p.exp<=now||!Number.isFinite(p.iat)||p.iat>now||
    !Number.isFinite(p.auth_time)||p.auth_time>now||p.email_verified!==true||
    p.ft_password_change_required===true)throw error(401,'Sessão Firebase inválida ou não verificada.');
 const keysRes=await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
 if(!keysRes.ok)throw error(503,'Não foi possível verificar a assinatura Firebase.');
 const keys=await keysRes.json();const jwk=keys.keys?.find(x=>x.kid===h.kid&&x.kty==='RSA');
 if(!jwk)throw error(401,'Assinatura Firebase desconhecida.');
 const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 const sig=Uint8Array.from(atob(signature.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,sig,encoder.encode(header+'.'+payload)))throw error(401,'Assinatura Firebase inválida.');
 return p;
}
async function getFirestore(path,token) {
 const r=await fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${path}`,{headers:{Authorization:'Bearer '+token}});
 if(!r.ok)throw error(403,'O perfil ou as permissões de acesso não foram confirmados no Firebase.');
 return r.json();
}
const field=(doc,key)=>doc.fields?.[key]?.stringValue||'';
const bool=(doc,key)=>doc.fields?.[key]?.booleanValue===true;
async function authorize(request) {
 const match=/^Bearer (\S+)$/i.exec(request.headers.get('authorization')||'');
 if(!match)throw error(401,'Autenticação do FLOWTASK necessária.');
 const claims=await verifiedToken(match[1]);
 const uid=claims.sub;
 const profile=await getFirestore('flowtaskAccounts/'+encodeURIComponent(uid),match[1]);
 if(!bool(profile,'active')||
    field(profile,'email').toLowerCase()!==String(claims.email||'').toLowerCase())throw error(403,'Usuário sem acesso ativo ao FLOWTASK.');
 const departmentId=field(profile,'departmentId');
 if(!departmentId||departmentId.includes('/'))throw error(403,'Departamento não autorizado.');
 const [dept]=await Promise.all([
   getFirestore('flowtaskDepartments/'+encodeURIComponent(departmentId),match[1]),
   getFirestore('flowtaskPolicyAcceptances/'+encodeURIComponent(uid+'_2026-10-22-01'),match[1])
 ]);
 if(!bool(dept,'active'))throw error(403,'Departamento inativo.');
 return uid;
}

const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
const cors=r=>{const h=new Headers(r.headers);h.set('Access-Control-Allow-Origin',ORIGIN);h.set('Access-Control-Allow-Headers','Authorization, Content-Type');h.set('Access-Control-Allow-Methods','POST, OPTIONS');h.set('Vary','Origin');return new Response(r.body,{status:r.status,headers:h});};
function config(env){
 if(!env.CALENDAR_DB||!env.GOOGLE_CALENDAR_CLIENT_ID||!env.GOOGLE_CALENDAR_CLIENT_SECRET||!env.GOOGLE_CALENDAR_TOKEN_KEY)throw error(503,'Configure os secrets e o binding CALENDAR_DB no Cloudflare.');
 if(env.GOOGLE_CALENDAR_REDIRECT_URI!==BASE+'/callback'||env.GOOGLE_CALENDAR_RETURN_URL!==ORIGIN+'/')throw error(503,'URLs OAuth do Cloudflare não conferem.');
}
async function exchange(env,fields){
 let r;try{r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...fields,client_id:env.GOOGLE_CALENDAR_CLIENT_ID,client_secret:env.GOOGLE_CALENDAR_CLIENT_SECRET}).toString()});}catch{throw Object.assign(error(502,'Falha de comunicação com o serviço OAuth do Google.'),{oauthReason:'token-network'});}
 if(r.status>=300&&r.status<400)throw Object.assign(error(502,'Redirecionamento inesperado do servidor OAuth do Google.'),{oauthReason:'token-rejected'});
 let d;try{d=await r.json();}catch{throw Object.assign(error(502,'Resposta inválida do Google OAuth.'),{oauthReason:'token-response-invalid'});}
 if(!r.ok||!d?.access_token){
  const reasons={invalid_client:'token-invalid-client',unauthorized_client:'token-unauthorized-client',invalid_grant:'token-invalid-grant',invalid_request:'token-invalid-request',redirect_uri_mismatch:'token-redirect-mismatch',invalid_scope:'token-invalid-scope',access_denied:'token-access-denied',server_error:'token-google-unavailable',temporarily_unavailable:'token-google-unavailable'};
  const reason=typeof d?.error==='string'&&Object.hasOwn(reasons,d.error)?reasons[d.error]:'token-rejected';
  throw Object.assign(error(409,reason==='token-invalid-grant'?'Autorização expirada ou revogada. Reconecte o Google Calendar.':'O Google recusou a autorização. Confira o cliente OAuth.'),{oauthReason:reason});
 }
 return d;
}
async function api(req,env,path){
 if(req.method!=='POST')throw error(405,'Método não permitido.');
 if(req.headers.get('origin')!==ORIGIN)throw error(403,'Origem não autorizada.');
 const uid=await authorize(req);
 if(!env.CALENDAR_DB)throw error(503,'Binding CALENDAR_DB ausente.');
 const db=env.CALENDAR_DB;
 if(path==='/api/status')return json({connected:!!await db.prepare('SELECT uid FROM calendar_connections WHERE uid=?').bind(uid).first()});
 config(env);
 if(path==='/api/connect'){
  await encryptionKey(env);
  const state=random(),verifier=random(),challenge=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(verifier))))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  await db.prepare('DELETE FROM calendar_states WHERE expires_at < ?').bind(Date.now()).run();
  await db.prepare('INSERT INTO calendar_states(state_hash,uid,verifier,expires_at) VALUES(?,?,?,?)').bind(await digest(state),uid,await seal(env,uid,verifier),Date.now()+600000).run();
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  for(const [k,v] of Object.entries({client_id:env.GOOGLE_CALENDAR_CLIENT_ID,redirect_uri:env.GOOGLE_CALENDAR_REDIRECT_URI,response_type:'code',scope:'https://www.googleapis.com/auth/calendar.readonly https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/drive.file',access_type:'offline',prompt:'consent',state,code_challenge:challenge,code_challenge_method:'S256'}))url.searchParams.set(k,v);
  return json({url:url.toString()});
 }
 const conn=await db.prepare('SELECT * FROM calendar_connections WHERE uid=?').bind(uid).first();
 if(path==='/api/disconnect'){
  await db.batch([db.prepare('DELETE FROM calendar_connections WHERE uid=?').bind(uid),db.prepare('DELETE FROM calendar_states WHERE uid=?').bind(uid)]);
  if(conn)try{await fetch('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:await unseal(env,uid,conn.refresh_cipher)})});}catch{}
  return json({connected:false});
 }
 if(path==='/api/token'){
  if(!conn)throw error(409,'Conecte o Google Calendar.');
  if(conn.expires_at>Date.now()+120000)return json({accessToken:await unseal(env,uid,conn.access_cipher)});
  const next=await exchange(env,{grant_type:'refresh_token',refresh_token:await unseal(env,uid,conn.refresh_cipher)});
  const updated=await db.prepare('UPDATE calendar_connections SET access_cipher=?,expires_at=? WHERE uid=? AND refresh_cipher=?').bind(await seal(env,uid,next.access_token),Date.now()+Math.max(60,Number(next.expires_in)||3500)*1000,uid,conn.refresh_cipher).run();
  if(updated.meta.changes!==1)throw error(409,'Conexão alterada. Tente novamente.');
  return json({accessToken:next.access_token});
 }
 throw error(404,'Rota não encontrada.');
}
async function callback(req,env){
 const home=new URL(ORIGIN+'/');let step='configuration';
 try{
  config(env);const u=new URL(req.url),state=u.searchParams.get('state'),code=u.searchParams.get('code');
  step='oauth-state';
  if(!state||!/^[-_A-Za-z0-9]{43}$/.test(state))throw error(400,'Estado inválido.');
  const row=await env.CALENDAR_DB.prepare('DELETE FROM calendar_states WHERE state_hash=? AND expires_at>? RETURNING uid,verifier').bind(await digest(state),Date.now()).first();
  if(!row)throw error(400,'Estado expirado.');
  step='consent';if(u.searchParams.has('error')||!code||code.length>2048)throw error(400,'Consentimento não concluído.');
  step='pkce-decrypt';
  const verifier=await unseal(env,row.uid,row.verifier);
  step='token-exchange';
  const next=await exchange(env,{grant_type:'authorization_code',code,redirect_uri:env.GOOGLE_CALENDAR_REDIRECT_URI,code_verifier:verifier});
  if(!next.refresh_token)throw Object.assign(error(409,'Refresh token ausente.'),{oauthReason:'token-refresh-missing'});
  step='credential-storage';
  await env.CALENDAR_DB.prepare('INSERT INTO calendar_connections(uid,refresh_cipher,access_cipher,expires_at) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET refresh_cipher=excluded.refresh_cipher,access_cipher=excluded.access_cipher,expires_at=excluded.expires_at').bind(row.uid,await seal(env,row.uid,next.refresh_token),await seal(env,row.uid,next.access_token),Date.now()+Math.max(60,Number(next.expires_in)||3500)*1000).run();
  home.searchParams.set('calendar','connected');
 }catch(e){const reason=step==='token-exchange'&&e?.oauthReason?e.oauthReason:step;console.warn('calendar_oauth_callback_failed',{reason});home.searchParams.set('calendar','error');home.searchParams.set('calendar_reason',reason);}
 return new Response(null,{status:303,headers:{Location:home.toString(),'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path==='/health'&&req.method==='GET'){try{config(env);await encryptionKey(env);await env.CALENDAR_DB.prepare('SELECT uid FROM calendar_connections LIMIT 0').all();await env.CALENDAR_DB.prepare('SELECT state_hash FROM calendar_states LIMIT 0').all();return json({ok:true,service:'flowtask-calendar-api'});}catch{return json({ok:false,service:'flowtask-calendar-api'},503);}}
 if(path==='/callback'&&req.method==='GET')return callback(req,env);
 if(req.headers.get('origin')!==ORIGIN)return json({message:'Origem não autorizada.'},403);
 if(req.method==='OPTIONS')return cors(new Response(null,{status:204}));
 try{return cors(await api(req,env,path));}catch(e){return cors(json({message:e.status?e.message:'Falha interna no Worker Google Calendar. Consulte os logs.'},e.status||500));}
}};

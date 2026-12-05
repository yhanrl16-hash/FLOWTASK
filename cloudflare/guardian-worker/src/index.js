// Standalone restricted workspace. No Firebase SDK, cached process data or operational writes.
const ISSUER='https://flowtask-guardian.cloudflareaccess.com';
const PRIMARY='https://flowtask.yhanrl16.workers.dev/';
const DRIVE='https://drive.google.com/drive/folders/1FwK2CkqV_JNmJAA_xW3oK3BUQ0J8B73y';
const HOST='flowtask-guardian.yhanrl16.workers.dev';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"};
function reply(body,status=200,type='text/plain; charset=utf-8'){return new Response(body,{status,headers:{...headers,'Content-Type':type}});}
function decode(part){return Uint8Array.from(atob(part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length/4)*4,'=')),c=>c.charCodeAt(0));}
function parse(part){return JSON.parse(new TextDecoder().decode(decode(part)));}
export async function verifyAccess(request,env,ctx){
 // No configured application audience => deny every request. Never trust email headers alone.
 if(!env.ACCESS_AUD||!env.GUARDIAN_ALLOWED_EMAILS)return false;
 const allowed=env.GUARDIAN_ALLOWED_EMAILS.split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
 // The runtime supplies this context only after Cloudflare Access authenticates
 // the direct request. Never accept a client-supplied identity header.
 if(ctx?.access){
  if(ctx.access.aud!==env.ACCESS_AUD)return false;
  try{
   const identity=await ctx.access.getIdentity();
   if(typeof identity?.email==='string')return allowed.includes(identity.email.trim().toLowerCase());
  }catch{/* Fall back to independent cryptographic JWT verification. */}
 }
 const token=request.headers.get('Cf-Access-Jwt-Assertion')||'';
 if(token.length>16000||token.split('.').length!==3)return false;
 try{
  const [h,p,s]=token.split('.'),header=parse(h),claims=parse(p),now=Math.floor(Date.now()/1000);
  if(header.alg!=='RS256'||typeof header.kid!=='string'||claims.iss!==ISSUER||!Array.isArray(claims.aud)||!claims.aud.includes(env.ACCESS_AUD)||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+30||claims.exp-claims.iat>7200||claims.nbf>now)return false;
  if(typeof claims.email!=='string'||!allowed.includes(claims.email.toLowerCase()))return false;
  const keys=await fetch(ISSUER+'/cdn-cgi/access/certs',{redirect:'error'});
  if(!keys.ok)return false;
  const jwk=(await keys.json()).keys?.find(k=>k.kid===header.kid&&k.kty==='RSA');
  if(!jwk)return false;
  const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(s),new TextEncoder().encode(h+'.'+p));
 }catch{return false;}
}
const html='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>FLOWTASK Guardian</title><link rel="stylesheet" href="/style.css"><main><header><p>FLOWTASK / GUARDIAN</p><h1>Central de contingência</h1><a href="/cdn-cgi/access/logout">Encerrar sessão</a></header><section><strong>Acesso emergencial — somente leitura</strong><p>Não há conexão com o Firestore. Nenhuma operação, aprovação ou permissão é alterada neste ambiente.</p><a href="'+PRIMARY+'">Voltar ao FLOWTASK e validar acesso normal</a></section><section><h2>Consultar backup privado</h2><p>Abra a pasta do Drive com sua própria conta autorizada, baixe o último snapshot confirmado e selecione o JSON abaixo. O arquivo fica apenas na memória do navegador. O manifesto inicial não é um backup.</p><a href="'+DRIVE+'" target="_blank" rel="noopener noreferrer">Abrir pasta de contingência no Drive</a><label>Arquivo JSON de processos <input type="file" accept=".json,application/json" id="file"></label><p id="status" role="status">Nenhum backup carregado.</p><label>Pesquisar processo, cliente, imóvel ou categoria <input type="search" id="query" disabled></label><div id="results"></div><pre id="detail" hidden></pre></section></main><script src="/app.js" defer></script></html>';
const css='*{box-sizing:border-box}body{margin:0;background:#0b1525;color:#e5edf8;font:16px system-ui}main{max-width:1000px;margin:auto;padding:24px}header,section{border:1px solid #334155;border-radius:12px;padding:20px;margin-bottom:16px;background:#142235}header p,strong{color:#86efac}h1{margin:8px 0}a{display:inline-block;color:#93c5fd;margin:8px 0}label{display:block;margin-top:16px}input{display:block;width:100%;padding:12px;background:#0b1525;border:1px solid #64748b;color:white;border-radius:8px}button{display:block;text-align:left;width:100%;padding:12px;background:#1e293b;border:1px solid #475569;color:white;margin:5px 0;border-radius:8px}pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:45vh;overflow:auto;font-size:13px}';
const js='const file=document.getElementById("file"),status=document.getElementById("status"),query=document.getElementById("query"),results=document.getElementById("results"),detail=document.getElementById("detail");let tasks=[],generation=0;function clear(){tasks=[];query.value="";query.disabled=true;results.replaceChildren();detail.textContent="";detail.hidden=true;}function render(){results.replaceChildren();detail.textContent="";detail.hidden=true;const search=query.value.trim().toLowerCase();const matches=tasks.filter(t=>[t.id,t.processNumber,t.clientId,t.clientName,t.category,t.loteamento,t.quadra,t.lote].some(v=>String(v??"").toLowerCase().includes(search)));const summary=document.createElement("p");summary.textContent=matches.length+" resultado(s), exibindo até 100.";results.append(summary);for(const t of matches.slice(0,100)){const b=document.createElement("button");b.type="button";b.textContent=[t.processNumber,t.clientName,t.category,t.loteamento].filter(Boolean).join(" — ")||t.id;b.onclick=()=>{detail.textContent=JSON.stringify(t,null,2);detail.hidden=false;};results.append(b);}}query.addEventListener("input",render);file.addEventListener("change",async()=>{const attempt=++generation;clear();status.textContent="Validando snapshot…";try{const selected=file.files[0];if(!selected||selected.size>20*1024*1024)throw Error("Selecione um JSON de até 20 MB.");const data=JSON.parse(await selected.text());if(data.format!=="FLOWTASK_PROCESS_SNAPSHOT_V1"||!Array.isArray(data.processes)||data.count!==data.processes.length||!Number.isFinite(Date.parse(data.capturedAt))||!data.processes.every(t=>t&&typeof t.id==="string"&&t.id)||new Set(data.processes.map(t=>t.id)).size!==data.count)throw Error("Arquivo não é um snapshot confirmado no formato esperado.");const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(data.processes)))),b=>b.toString(16).padStart(2,"0")).join("");if(hash!==data.sha256)throw Error("A integridade do arquivo não confere.");if(attempt!==generation)return;tasks=data.processes;query.disabled=false;status.textContent="Backup de "+new Date(data.capturedAt).toLocaleString("pt-BR")+" · "+data.count+" processo(s). Dados históricos; verifique a data e a origem no Drive. A assinatura de origem não é validada pelo checksum.";render();}catch(e){if(attempt===generation)status.textContent=e.message||"Falha ao abrir arquivo.";} });window.addEventListener("pagehide",()=>{generation++;clear();file.value="";});';
export default {async fetch(request,env,ctx){
 const url=new URL(request.url);
 if(url.hostname!==HOST)return reply('Endereço não autorizado.',403);
 if(!env.ACCESS_AUD||!env.GUARDIAN_ALLOWED_EMAILS)return reply('FLOWTASK Guardian: configuração de autenticação pendente. Acesso fechado.',503);
 if(!await verifyAccess(request,env,ctx))return reply('Acesso emergencial não autorizado.',403);
 if(request.method!=='GET')return reply('Somente leitura.',405);
 if(url.pathname==='/')return reply(html,200,'text/html; charset=utf-8');
 if(url.pathname==='/style.css')return reply(css,200,'text/css; charset=utf-8');
 if(url.pathname==='/app.js')return reply(js,200,'application/javascript; charset=utf-8');
 return reply('Não encontrado.',404);
}};

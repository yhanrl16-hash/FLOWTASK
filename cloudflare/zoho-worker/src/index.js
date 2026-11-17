// Cloudflare Worker: Zoho Sheet OAuth (read-only) + Firebase Spark authentication.
// Secrets: ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_TOKEN_ENCRYPTION_KEY,
// ZOHO_REDIRECT_URI, ZOHO_APP_RETURN_URL. D1 binding: ZOHO_DB.
const PROJECT = 'flowtask-81d5f';
const WORKER_RELEASE = 'zoho-link-audit-2026-11-17-v1';
const ORIGIN = 'https://flowtask241.yhanrl16.workers.dev';
const BASE = 'https://flowtask-zoho-api.yhanrl16.workers.dev';
const REGIONS = {
  'accounts.zoho.com':'sheet.zoho.com','accounts.zoho.eu':'sheet.zoho.eu',
  'accounts.zoho.in':'sheet.zoho.in','accounts.zoho.com.au':'sheet.zoho.com.au',
  'accounts.zohocloud.ca':'sheet.zohocloud.ca','accounts.zoho.com.cn':'sheet.zoho.com.cn',
  'accounts.zoho.jp':'sheet.zoho.jp','accounts.zoho.sa':'sheet.zoho.sa',
  'accounts.zoho.uk':'sheet.zoho.uk','accounts.zoho.ae':'sheet.zoho.ae',
  'accounts.zoho.sg':'sheet.zoho.sg'
};
const encoder = new TextEncoder();
const decode = value => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
const hex = data => [...new Uint8Array(data)].map(x=>x.toString(16).padStart(2,'0')).join('');
const digest = async value => hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const random = (size=32) => {
 const bytes=crypto.getRandomValues(new Uint8Array(size));
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
};
const error = (status,message) => Object.assign(new Error(message),{status});
/** Valida resultado da busca alternativa por índice: não aceita lista parcial nem outra aba. */
export function exactZohoFindRows(result,key,worksheet,headerRow){
 if(!result||result.status!=='success'||!Array.isArray(result.cells)||
    !Number.isInteger(result.matches_found)||result.matches_found<0||
    result.matches_found!==result.cells.length)
  throw error(409,'A busca alternativa da Zoho não confirmou todos os resultados. Cadastro bloqueado.');
 const normalize=value=>String(value??'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
 const rows=new Set();
 for(const cell of result.cells){
  if(!cell||typeof cell!=='object')throw error(409,'Resultado incompleto na busca por Chave.');
  if(cell.worksheet_name!==undefined&&String(cell.worksheet_name)!==worksheet)
   throw error(409,'A busca Zoho retornou uma aba diferente. Cadastro bloqueado.');
  if(normalize(cell.content)!==key)continue; // Find pode devolver correspondências parciais.
  const row=Number(cell.row_index);
  if(!Number.isInteger(row)||row<=headerRow||row>65536)
   throw error(409,'Índice inválido na busca alternativa Zoho.');
  rows.add(row);
 }
 return [...rows];
}

/** Busca a Chave no cabeçalho físico correto. Nenhum match parcial ou
 * em outra coluna pode liberar a gravação do cadastro.
 */
export function exactZohoKeyRows(result,key,worksheet,headerRow,keyColumn){
 if(!result||result.status!=='success'||!Array.isArray(result.cells)||
  !Number.isInteger(result.matches_found)||result.matches_found!==result.cells.length||
  !Number.isInteger(keyColumn)||keyColumn<1||keyColumn>256)
  throw error(409,'A busca por Chave não trouxe um resultado completo e verificável.');
 const normal=value=>String(value??'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
 const rows=new Set();
 for(const cell of result.cells){
  if(!cell||typeof cell!=='object')throw error(409,'Resultado inválido da busca Zoho.');
  const row=Number(cell.row_index),column=Number(cell.column_index);
  if(!Number.isInteger(row)||row<=headerRow||row>65536||!Number.isInteger(column)||column<1||column>256)
   throw error(409,'A Zoho retornou um índice de célula inválido.');
  if(cell.worksheet_name!==undefined&&String(cell.worksheet_name)!==worksheet)
   throw error(409,'A Zoho misturou resultados de abas distintas.');
  if(column===keyColumn&&normal(cell.content)===key)rows.add(row);
 }
 return [...rows].sort((a,b)=>a-b);
}
/** Seleciona a primeira lacuna física após o cabeçalho, nunca um registro
 * que apenas tenha a coluna Chave vazia. Rejeita índices sem confirmação.
 */
export function firstEmptyZohoRow(indices,headerRow){
 if(!Number.isInteger(headerRow)||headerRow<1||headerRow>=65536||!Array.isArray(indices))
  throw error(409,'Intervalo de linhas Zoho inválido.');
 const seen=new Set();
 for(const value of indices){
  if(!Number.isInteger(value)||value<=headerRow||value>65536||seen.has(value))
   throw error(409,'A Zoho retornou linhas ambíguas; não será feita inclusão.');
  seen.add(value);
 }
 for(let row=headerRow+1;row<=65536;row++)if(!seen.has(row))return row;
 throw error(409,'A aba Zoho não possui espaço disponível.');
}
/** Conteúdo por posição física: qualquer célula com conteúdo torna a linha ocupada. */
export function readZohoRangeRows(result){
 if(!result||result.status!=='success'||!Array.isArray(result.range_details))
  throw error(409,'A Zoho não confirmou leitura completa das células.');
 const rows=new Map();
 for(const group of result.range_details){
  if(!group||!Array.isArray(group.row_details))
   throw error(409,'A Zoho não informou os índices das células consultadas.');
  for(const cell of group.row_details){
   const rowIndex=Number(cell.row_index??cell.rowIndex);
   const columnIndex=Number(cell.column_index??cell.columnIndex);
   if(!Number.isInteger(rowIndex)||rowIndex<1||rowIndex>65536||
      !Number.isInteger(columnIndex)||columnIndex<1||columnIndex>256)
    throw error(409,'Posição física de célula não confirmada.');
   const row=rows.get(rowIndex)||[];
   row.push({index:columnIndex,content:String(cell.content??''),formula:String(cell.formula??'')});
   rows.set(rowIndex,row);
  }
 }
 return [...rows].map(([index,cells])=>({index,cells}));
}

const json = (body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}});
const ALLOWED_CORS={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
const withCors = response => {const h=new Headers(response.headers);for(const [k,v] of Object.entries(ALLOWED_CORS))h.set(k,v);return new Response(response.body,{status:response.status,headers:h});};
function config(env) {
 if(!env.ZOHO_CLIENT_ID||!env.ZOHO_CLIENT_SECRET||!env.ZOHO_TOKEN_ENCRYPTION_KEY||!env.ZOHO_DB)throw error(503,'Configure as credenciais e o banco Zoho no Cloudflare.');
 if(env.ZOHO_REDIRECT_URI!==BASE+'/callback'||env.ZOHO_APP_RETURN_URL!==ORIGIN+'/')throw error(503,'URLs OAuth do Cloudflare não conferem com a configuração esperada.');
 const account=env.ZOHO_ACCOUNTS_HOST||'accounts.zoho.com';
 if(!REGIONS[account])throw error(503,'Datacenter Zoho não permitido.');
 return {account,sheet:REGIONS[account]};
}
async function encryptionKey(env) {
 let bin;
 try{bin=Uint8Array.from(atob(env.ZOHO_TOKEN_ENCRYPTION_KEY),c=>c.charCodeAt(0));}catch{throw error(503,'Chave de criptografia inválida.');}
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
 catch{throw error(409,'Não foi possível abrir as credenciais Zoho armazenadas. Desconecte e conecte novamente a conta (verifique se a chave de criptografia não foi alterada).');}
 return new TextDecoder().decode(output);
}
async function tables(db) {
 await db.prepare('CREATE TABLE IF NOT EXISTS zoho_oauth_states (state_hash TEXT PRIMARY KEY, uid TEXT NOT NULL, expires_at INTEGER NOT NULL)').run();
 await db.prepare('CREATE TABLE IF NOT EXISTS zoho_connections (uid TEXT PRIMARY KEY, accounts_host TEXT NOT NULL, refresh_cipher TEXT NOT NULL, access_cipher TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL)').run();
 await db.prepare('CREATE TABLE IF NOT EXISTS zoho_process_insertions (id TEXT PRIMARY KEY, uid TEXT NOT NULL, created_at TEXT NOT NULL)').run();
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
 if(field(profile,'role')!=='Administrador'||!bool(profile,'active')||
    field(profile,'email').toLowerCase()!==String(claims.email||'').toLowerCase())throw error(403,'Somente administradores ativos podem consultar o Zoho Sheet.');
 const departmentId=field(profile,'departmentId');
 if(!departmentId||departmentId.includes('/'))throw error(403,'Departamento não autorizado.');
 const [dept]=await Promise.all([
   getFirestore('flowtaskDepartments/'+encodeURIComponent(departmentId),match[1]),
   getFirestore('flowtaskPolicyAcceptances/'+encodeURIComponent(uid+'_2026-10-22-01'),match[1])
 ]);
 if(!bool(dept,'active'))throw error(403,'Departamento inativo.');
 return uid;
}
async function tokenRequest(env,host,data) {
 const r=await fetch('https://'+host+'/oauth/v2/token',{
   method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...data,client_id:env.ZOHO_CLIENT_ID,client_secret:env.ZOHO_CLIENT_SECRET})
 });
 if(!r.ok)throw error(502,'A Zoho recusou a autorização ou renovação do token.');
 const result=await r.json();
 if(!result.access_token||result.error)throw error(502,'Zoho não retornou um token válido.');
 return result;
}
async function accessToken(env,uid,conn) {
 if(conn.expires_at>Date.now()+60000)return unseal(env,uid,conn.access_cipher);
 const refresh=await unseal(env,uid,conn.refresh_cipher);
 const next=await tokenRequest(env,conn.accounts_host,{grant_type:'refresh_token',refresh_token:refresh});
 await env.ZOHO_DB.prepare('UPDATE zoho_connections SET access_cipher=?, expires_at=? WHERE uid=?')
   .bind(await seal(env,uid,next.access_token),Date.now()+(Number(next.expires_in)||3600)*1000,uid).run();
 return next.access_token;
}
async function api(request,env,path) {
 if(request.method!=='POST')throw error(405,'Método não permitido.');
 if(request.headers.get('origin')!==ORIGIN)throw error(403,'Origem não autorizada.');
 config(env);const uid=await authorize(request);await tables(env.ZOHO_DB);
 if(path==='/api/connect') {
   const {account}=config(env),state=random(),hash=await digest(state);
   await env.ZOHO_DB.prepare('INSERT INTO zoho_oauth_states (state_hash,uid,expires_at) VALUES (?,?,?)')
    .bind(hash,uid,Date.now()+600000).run();
   const url=new URL('https://'+account+'/oauth/v2/auth');
   for(const [k,v] of Object.entries({response_type:'code',client_id:env.ZOHO_CLIENT_ID,redirect_uri:env.ZOHO_REDIRECT_URI,
     scope:'ZohoSheet.dataAPI.READ,ZohoSheet.dataAPI.UPDATE',access_type:'offline',prompt:'consent',state}))url.searchParams.set(k,v);
   return json({url:url.toString()});
 }
 if(path==='/api/status') {
   const conn=await env.ZOHO_DB.prepare('SELECT created_at FROM zoho_connections WHERE uid=?').bind(uid).first();
   return json({connected:!!conn,connectedAt:conn?.created_at||null,workerRelease:WORKER_RELEASE});
 }
 if(path==='/api/disconnect') {
   const conn=await env.ZOHO_DB.prepare('SELECT refresh_cipher,accounts_host FROM zoho_connections WHERE uid=?').bind(uid).first();
   await env.ZOHO_DB.prepare('DELETE FROM zoho_connections WHERE uid=?').bind(uid).run();
   if(conn)try {
    const refresh=await unseal(env,uid,conn.refresh_cipher);
    await fetch('https://'+conn.accounts_host+'/oauth/v2/revoke/token',{method:'POST',body:new URLSearchParams({token:refresh})});
   }catch{/* Local credential removal remains authoritative. */}
   return json({connected:false});
 }
 // Descoberta SOMENTE LEITURA para vincular pelo link, sem escolher uma aba arbitrária.
 if(path==='/api/worksheets') {
   let input;
   try{input=await request.json();}catch{throw error(400,'Informe o link da planilha.');}
   const resourceId=String(input?.resourceId||'').trim();
   if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId))throw error(400,'Identificador da planilha inválido.');
   const conn=await env.ZOHO_DB.prepare('SELECT * FROM zoho_connections WHERE uid=?').bind(uid).first();
   if(!conn||!REGIONS[conn.accounts_host])throw error(401,'Autorize sua conta Zoho antes de vincular a planilha.');
   const token=await accessToken(env,uid,conn);
   const response=await fetch('https://'+REGIONS[conn.accounts_host]+'/api/v2/'+encodeURIComponent(resourceId),{
     method:'POST',
     headers:{Authorization:'Zoho-oauthtoken '+token,'Content-Type':'application/x-www-form-urlencoded'},
     body:new URLSearchParams({method:'worksheet.list'}),redirect:'manual'
   });
   if(!response.ok)throw error(502,'Falha HTTP '+response.status+' ao listar as abas da Zoho.');
   const raw=await response.text();
   if(raw.length>200000)throw error(413,'Resposta de abas muito grande.');
   let payload;try{payload=JSON.parse(raw);}catch{throw error(502,'Lista de abas inválida.');}
   if(payload.status!=='success'||!Array.isArray(payload.worksheet_names))
     throw error(502,'A Zoho não confirmou a lista de abas. Confira se o link e a autorização estão corretos.');
   const names=payload.worksheet_names.map(item=>typeof item==='string'?item:
     item&&typeof item==='object'?item.worksheet_name||item.name:'')
     .filter(name=>typeof name==='string'&&name.trim().length>0&&name.length<=100);
   if(!names.length||names.length!==payload.worksheet_names.length||new Set(names).size!==names.length)
     throw error(409,'Não foi possível identificar as abas de forma única. Confira o arquivo no Zoho.');
   return json({resourceId,worksheets:names});
 }
 // Busca pontual e read-only: a mesma Chave Obra+Venda usada para gravar a etapa.
 // Não percorre os 5.000 primeiros registros, não cria linhas e não traz dados de outra venda.
 if(path==='/api/lookup-key') {
   let input;
   try{input=await request.json();}catch{throw error(400,'Informe a Chave da Venda + Obra.');}
   const resourceId=String(input?.resourceId||'').trim(),worksheet=String(input?.worksheet||'').trim();
   const headerRow=Number(input?.headerRow??2);
   const key=String(input?.key||'').trim().toUpperCase();
   if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId)||!worksheet||worksheet.length>100||/[\x00-\x1f]/.test(worksheet)||
      !Number.isInteger(headerRow)||headerRow<1||headerRow>1000||!/^[A-Z0-9]{2,60}$/.test(key))
     throw error(400,'Planilha ou Chave Obra+Venda inválida.');
   const conn=await env.ZOHO_DB.prepare('SELECT * FROM zoho_connections WHERE uid=?').bind(uid).first();
   if(!conn||!REGIONS[conn.accounts_host])throw error(400,'Conecte sua conta Zoho para consultar o cadastro.');
   const token=await accessToken(env,uid,conn);
   const url='https://'+REGIONS[conn.accounts_host]+'/api/v2/'+encodeURIComponent(resourceId);
   const headers={Authorization:'Zoho-oauthtoken '+token,'Content-Type':'application/x-www-form-urlencoded'};
   const first=await fetch(url,{method:'POST',redirect:'manual',headers,
    body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,
      header_row:String(headerRow),records_start_index:'1',count:'1'})});
   if(!first.ok)throw error(502,'Não foi possível identificar o cabeçalho Chave da aba (HTTP '+first.status+').');
   const firstRaw=await first.text();if(firstRaw.length>250000)throw error(413,'Resposta de cabeçalho muito grande.');
   let firstData;try{firstData=JSON.parse(firstRaw);}catch{throw error(502,'Resposta de cabeçalho Zoho inválida.');}
   if(firstData.status!=='success'||!Array.isArray(firstData.records)||firstData.records.length===0)
    throw error(409,'A aba Zoho não tem linhas disponíveis para identificar o cabeçalho Chave.');
   const normalizeHeader=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
   const keyHeaders=Object.keys(firstData.records[0]).filter(name=>normalizeHeader(name)==='CHAVE');
   if(keyHeaders.length!==1||/["\\\x00-\x1f]/.test(keyHeaders[0]))
    throw error(409,'A aba vinculada não possui exatamente um cabeçalho Chave válido.');
   const response=await fetch(url,{method:'POST',redirect:'manual',headers,
    body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(headerRow),
      records_start_index:'1',count:'3',criteria:'"'+keyHeaders[0]+'"="'+key+'"'})});
   const raw=await response.text();
   if(raw.length>250000)throw error(413,'Retorno da consulta por Chave excede o limite seguro.');
   let result;try{result=JSON.parse(raw);}catch{throw error(502,'Resposta inválida da consulta por Chave (HTTP '+response.status+').');}
   if(!response.ok||result.status!=='success'||!Array.isArray(result.records)){
    // Não devolver detalhes brutos: a Zoho pode incluir dados internos.
    const code=String(result?.error_code??result?.code??'');
    const safeCode=/^[0-9]{3,6}$/.test(code)?code:'não informado';
    if(code==='2895'){
     // A Zoho rejeitou SOMENTE a sintaxe do filtro. A API "find" é read-only
     // e trabalha na mesma aba. Nenhum cadastro é preenchido com match parcial.
     const findResponse=await fetch(url,{method:'POST',redirect:'manual',headers,
      body:new URLSearchParams({method:'find',scope:'worksheet',worksheet_name:worksheet,search:key})});
     if(!findResponse.ok)throw error(502,'Zoho 2895: consulta alternativa também foi recusada (HTTP '+findResponse.status+'). Verifique OAuth READ e a aba. Cadastro bloqueado.');
     const findRaw=await findResponse.text();
     if(findRaw.length>500000)throw error(413,'Consulta alternativa muito grande; cadastro bloqueado.');
     let found;try{found=JSON.parse(findRaw);}catch{throw error(502,'Zoho 2895: resposta de busca alternativa inválida.');}
     const matchingRows=exactZohoFindRows(found,key,worksheet,headerRow);
     if(matchingRows.length!==1)
      throw error(409,matchingRows.length?'Zoho 2895: Chave duplicada no resultado alternativo. Cadastro bloqueado.':'Zoho 2895: a Chave não foi confirmada na aba vinculada. Cadastro bloqueado.');
     // O Find localiza a linha física, mas o valor precisa ser reconfirmado
     // pelo registro completo e no MESMO índice (header_row + offset).
     const expectedRow=matchingRows[0];
     const exact=await fetch(url,{method:'POST',redirect:'manual',headers,
      body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(headerRow),
       records_start_index:String(expectedRow-headerRow),count:'1'})});
     if(!exact.ok)throw error(502,'Zoho 2895: não foi possível conferir a linha encontrada. Cadastro bloqueado.');
     const exactRaw=await exact.text();if(exactRaw.length>250000)throw error(413,'Linha Zoho excede limite seguro.');
     let check;try{check=JSON.parse(exactRaw);}catch{throw error(502,'Zoho 2895: retorno da linha inválido.');}
     if(check.status!=='success'||!Array.isArray(check.records)||check.records.length!==1)
      throw error(409,'Zoho 2895: a linha encontrada não foi confirmada. Cadastro bloqueado.');
     const checked=check.records[0];
     if(checked.row_index!==undefined&&Number(checked.row_index)!==expectedRow)
      throw error(409,'Zoho 2895: linha retornada diferente da busca. Cadastro bloqueado.');
     result={status:'success',records:[checked]};
    }else if(['2401','2402','2403','2404'].includes(code))
     throw error(403,'Zoho recusou a consulta por autorização (HTTP '+response.status+', código '+safeCode+'). Verifique conexão OAuth e acesso à planilha. Cadastro bloqueado.');
    else if(['2862','2863','2894','2884','2990'].includes(code))
     throw error(409,'Zoho não confirmou planilha, aba ou cabeçalho (HTTP '+response.status+', código '+safeCode+'). Confira o vínculo e a linha de cabeçalho. Cadastro bloqueado.');
    else
     throw error(502,'Zoho recusou consulta pela Chave (HTTP '+response.status+', código Zoho '+safeCode+'). Não é possível confirmar a venda. Cadastro bloqueado.');
   }
   if(result.records.length!==1)throw error(409,result.records.length?
     'Chave duplicada: mais de uma linha encontrada para '+key+'. Nenhum dado foi preenchido.':
     'Chave '+key+' não encontrada na aba vinculada. Nenhum dado foi preenchido.');
   const record=Object.fromEntries(Object.entries(result.records[0]).filter(([name])=>
     !/CPF|CNPJ|TELEFONE|CELULAR|E-?MAIL|DOCUMENTO PESSOAL/i.test(name)).map(([name,value])=>
      [name.slice(0,150),typeof value==='string'?value.slice(0,2000):String(value??'').slice(0,2000)]));
   const get=(name)=>Object.entries(record).find(([header])=>
     header.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase()===name)?.[1];
   const actual=String(get('CHAVE')||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
   if(actual!==key)throw error(409,'A linha retornada não tem a Chave esperada. Consulta bloqueada.');
   return json({key,resourceId,worksheet,record});
 }
 // Nova venda: nunca atualizar uma linha preexistente.
 if(path==='/api/insert-process') {
  let input;try{input=await request.json();}catch{throw error(400,'Cadastro inválido.');}
  const resourceId=String(input?.resourceId||''),worksheet=String(input?.worksheet||'').trim();
  const headerRow=Number(input?.headerRow??2),key=String(input?.key||'').trim().toUpperCase();
  if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId)||!worksheet||worksheet.length>100||
   /[\x00-\x1f]/.test(worksheet)||!Number.isInteger(headerRow)||headerRow<1||headerRow>1000||
   !/^[A-Z0-9]{2,60}$/.test(key))throw error(400,'Chave ou planilha inválida.');
  const fields=input?.fields;
  if(!fields||typeof fields!=='object'||Array.isArray(fields)||
    Object.keys(fields).length<4||Object.keys(fields).length>24)throw error(400,'Campos inválidos.');
  const normalize=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
  const names=new Set(),values={};
  const forbidden=/CPF|CNPJ|TELEFONE|CELULAR|E-?MAIL|SENHA|TOKEN|DOCUMENTO|^VALOR\b|CUSTAS|SALDO|IPTU|^ID$/i;
  for(const [column,value] of Object.entries(fields)){
   const name=normalize(column);
   if(!column.trim()||column.length>110||/[\x00-\x1f"\\]/.test(column)||
      forbidden.test(name)||names.has(name)||typeof value!=='string'||value.length>4000)
     throw error(400,'Coluna protegida ou inválida: '+column.slice(0,60));
   names.add(name);values[name]=value;
  }
  const plain=x=>normalize(x).replace(/[^A-Z0-9]/g,'');
  if(plain(values.CHAVE)!==key||!values['COD. OBRA']||!values.VENDA||
    plain(values['COD. OBRA']+values.VENDA)!==key||
    !('STATUS DO PROCESSO'in values)&&!('STATUS DO PROCESSO DE DISTRATO'in values))
    throw error(400,'Chave, Obra, Venda ou Status divergentes.');
  const conn=await env.ZOHO_DB.prepare('SELECT * FROM zoho_connections WHERE uid=?').bind(uid).first();
  if(!conn||!REGIONS[conn.accounts_host])throw error(400,'Conecte a conta Zoho.');
  const token=await accessToken(env,uid,conn);
  const url='https://'+REGIONS[conn.accounts_host]+'/api/v2/'+encodeURIComponent(resourceId);
  const headers={Authorization:'Zoho-oauthtoken '+token,'Content-Type':'application/x-www-form-urlencoded'};
  const send=async (params,limit=250000)=>{
   const response=await fetch(url,{method:'POST',redirect:'manual',headers,body:new URLSearchParams(params)});
   if(!response.ok)throw error(502,'Zoho recusou operação.');
   const raw=await response.text();if(raw.length>limit)throw error(413,'Resposta Zoho muito grande.');
   let data;try{data=JSON.parse(raw);}catch{throw error(502,'Resposta Zoho inválida.');}
   if(data.status!=='success')throw error(502,'Zoho não confirmou operação.');
   return data;
  };
  const sample=await send({method:'worksheet.records.fetch',worksheet_name:worksheet,
   header_row:String(headerRow),records_start_index:'1',count:'1'});
  if(!Array.isArray(sample.records)||!sample.records.length)throw error(409,'A aba precisa de uma linha-modelo para validar colunas.');
  const headersInSheet=Object.keys(sample.records[0]),data={};
  const keyHeaders=headersInSheet.filter(column=>normalize(column)==='CHAVE');
  if(keyHeaders.length!==1||/["\\\x00-\x1f]/.test(keyHeaders[0]))
   throw error(409,'A aba não possui uma única coluna Chave válida para inclusão.');
  const actualKeyHeader=keyHeaders[0];
  for(const [column,value] of Object.entries(fields)){
   const found=headersInSheet.filter(x=>normalize(x)===normalize(column));
   if(found.length!==1)throw error(409,'Coluna '+column+' não encontrada de forma única.');
   data[found[0]]=value;
  }
  // Uma inclusão é consumida por Chave; serializar concorrência entre outras
  // Chaves nesta aba via D1 impede duas sessões FLOWTASK de ocupar a mesma lacuna.
  const reservation=await digest(resourceId+'|'+worksheet+'|'+key);
  const sheetLockId='sheet-'+await digest(resourceId+'|'+worksheet);
  const lockTimestamp=new Date().toISOString();
  const lock=await env.ZOHO_DB.prepare('INSERT OR IGNORE INTO zoho_process_insertions (id,uid,created_at) VALUES (?,?,?)')
   .bind(sheetLockId,uid,lockTimestamp).run();
  if(lock.meta?.changes!==1)
   throw error(409,'Outra inclusão Zoho está em andamento ou ficou pendente. Confira a planilha e resolva o bloqueio antes de tentar novamente.');
  try{
   // O bloqueio por Chave é definitivo até conferência manual se a escrita
   // falhar, pois não existe transação atômica entre Zoho e Firestore.
   const prior=await env.ZOHO_DB.prepare('SELECT id FROM zoho_process_insertions WHERE id=?').bind(reservation).first();
   if(prior)throw error(409,'Inclusão já tentada para esta Chave. Confira a planilha antes de reenviar.');
   const rangeRead=async(startRow,endRow,endColumn)=>{
    const result=await send({method:'range.content.get',worksheet_name:worksheet,
      start_row:String(startRow),end_row:String(endRow),start_column:'1',end_column:String(endColumn)});
    return readZohoRangeRows(result);
   };
   const used=await send({method:'worksheet.usedarea',worksheet_name:worksheet});
   const lastRow=Number(used.used_row_index),lastCol=Number(used.used_column_index);
   if(!Number.isInteger(lastRow)||lastRow<headerRow||lastRow>65536||
      !Number.isInteger(lastCol)||lastCol<1||lastCol>256)
    throw error(409,'Área utilizada da Zoho não confirmada. Nenhuma linha alterada.');
   // A linha de cabeçalho fornece o índice de coluna verdadeiro, não a
   // ordem de propriedades no objeto JSON retornado pela API tabular.
   const headerCells=(await rangeRead(headerRow,headerRow,lastCol))
     .find(row=>row.index===headerRow)?.cells||[];
   if(!headerCells.length)throw error(409,'Cabeçalhos físicos não confirmados.');
   const columnNames=new Map();
   for(const cell of headerCells){
    const name=normalize(cell.content);
    if(!name)continue;
    if(columnNames.has(name))throw error(409,'Cabeçalhos duplicados na planilha; inclusão bloqueada.');
    columnNames.set(name,cell.index);
   }
   if(columnNames.get('CHAVE')===undefined)
    throw error(409,'Coluna física Chave não encontrada.');
   const indexedValues=new Map();
   for(const [column,value] of Object.entries(data)){
    const index=columnNames.get(normalize(column));
    if(!index)throw error(409,'Coluna de destino inválida; nenhuma linha alterada.');
    indexedValues.set(index,value);
   }
   const lookupKeyRows=async()=>{
    const matches=await send({method:'find',scope:'worksheet',worksheet_name:worksheet,search:key},500000);
    return exactZohoKeyRows(matches,key,worksheet,headerRow,columnNames.get('CHAVE'));
   };
   const existingKeys=await lookupKeyRows();
   if(existingKeys.length)throw error(409,'Chave já cadastrada na planilha. Nenhuma linha criada.');
   // Consulta sem critério para localizar lacunas físicas. A coluna Chave
   // vazia NÃO indica linha livre, e a ausência de row_index não é aceitável.
   const occupied=[];
   const PAGE=1000,MAX_PAGES=66,BATCH=8;
   let complete=false;
   // Oito leituras paralelas por lote, mantendo menos de 120 chamadas/minuto
   // em planilhas grandes; nada é gravado antes da varredura terminar.
   for(let pageStart=0;pageStart<MAX_PAGES&&!complete;pageStart+=BATCH){
    const offsets=Array.from({length:Math.min(BATCH,MAX_PAGES-pageStart)},
     (_,i)=>1+(pageStart+i)*PAGE);
    const pages=await Promise.all(offsets.map(start=>send({
     method:'worksheet.records.fetch',worksheet_name:worksheet,
     header_row:String(headerRow),records_start_index:String(start),count:String(PAGE)
    },1800000)));
    for(const page of pages){
     if(!Array.isArray(page.records)||page.records.length>PAGE)
      throw error(409,'Paginação Zoho incompleta ou inválida.');
     for(const record of page.records){
      const index=Number(record.row_index);
      if(!Number.isInteger(index)||index<=headerRow||index>65536)
       throw error(409,'Zoho não confirmou o índice físico das linhas; nenhuma alteração.');
      occupied.push(index);
     }
     if(page.records.length<PAGE){complete=true;break;}
    }
   }
   if(!complete)throw error(409,'A leitura da planilha excedeu o limite seguro; nenhuma linha alterada.');
   const occupiedSet=new Set(occupied);
   let first=0;
   for(let candidate=firstEmptyZohoRow(occupied,headerRow),attempts=0;candidate<=65536&&attempts<80;candidate++){
    if(occupiedSet.has(candidate))continue;
    attempts++;
    const rows=await rangeRead(candidate,candidate,lastCol);
    const hasValue=rows.some(row=>row.index===candidate&&row.cells.some(cell=>cell.content.trim()!==''||cell.formula.trim()!==''));
    if(!hasValue){first=candidate;break;}
   }
   if(!first)throw error(409,'Não foi possível confirmar a primeira linha realmente vazia. Nenhum dado gravado.');
   // Verificar novamente imediatamente antes da tentativa de gravação.
   const verifyEmpty=async()=>{
    const rows=await rangeRead(first,first,lastCol);
    if(rows.some(row=>row.index===first&&row.cells.some(cell=>cell.content.trim()!==''||cell.formula.trim()!=='')))
     throw error(409,'Linha preenchida por outra sessão. Nenhuma alteração feita.');
   };
   await verifyEmpty();
   // Bloqueio definitivo por Chave é criado antes da tentativa externa.
   const reserved=await env.ZOHO_DB.prepare('INSERT OR IGNORE INTO zoho_process_insertions (id,uid,created_at) VALUES (?,?,?)')
    .bind(reservation,uid,lockTimestamp).run();
   if(reserved.meta?.changes!==1)throw error(409,'Chave já reservada. Nenhuma inclusão repetida.');
   await verifyEmpty();
   const rightmost=Math.max(...indexedValues.keys());
   const csv=Array.from({length:rightmost},(_,index)=>{
    const value=indexedValues.get(index+1)||'';
    if(/[\r\n]/.test(value))throw error(409,'Valor com quebra de linha requer conferência antes de incluir na Zoho.');
    const safe=/^[=+@-]/.test(value.trimStart())?"'"+value:value;
    return '"'+String(safe).replace(/"/g,'""')+'"';
   }).join(',');
   await send({method:'worksheet.csvdata.set',worksheet_name:worksheet,
    row:String(first),column:'1',ignore_empty:'true',data:csv});
   // Conferência independente da mesma Chave e da célula de destino.
   const check=await rangeRead(first,first,lastCol);
   const keyCell=check.find(row=>row.index===first)?.cells.find(cell=>cell.index===columnNames.get('CHAVE'));
   if(plain(keyCell?.content)!==key)
    throw error(409,'A gravação foi enviada, mas a Chave não foi confirmada na linha. Não reenvie automaticamente.');
   const after=await lookupKeyRows();
   if(after.length!==1||after[0]!==first)
    throw error(409,'Inclusão enviada, mas a Zoho não confirmou a Chave única na linha escolhida. Não reenvie.');
   return json({inserted:true,key,columns:Object.keys(data),rowIndex:first});
  }finally{
   // Libera apenas o bloqueio de aba desta execução; nunca remove a reserva
   // permanente da Chave, inclusive em retorno ambíguo ou falha do provedor.
   await env.ZOHO_DB.prepare('DELETE FROM zoho_process_insertions WHERE id=? AND uid=? AND created_at=?')
    .bind(sheetLockId,uid,lockTimestamp).run();
  }
 }
 // Sincronização opt-in: atualiza somente colunas explicitamente mapeadas.
 // A linha é localizada EXCLUSIVAMENTE pela Chave Obra + Venda.
 if(path==='/api/update-fields') {
   let input;
   try{input=await request.json();}catch{throw error(400,'Alterações inválidas.');}
   const resourceId=String(input?.resourceId||'').trim(),worksheet=String(input?.worksheet||'').trim();
   const headerRow=Number(input?.headerRow??2),key=String(input?.key||'').trim().toUpperCase();
   if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId)||!worksheet||worksheet.length>100||/[\x00-\x1f]/.test(worksheet)||
      !Number.isInteger(headerRow)||headerRow<1||headerRow>1000||!/^[A-Z0-9]{2,60}$/.test(key))
     throw error(400,'Planilha, aba ou Chave Obra + Venda inválida.');
   const changes=input?.fields;
   if(!changes||typeof changes!=='object'||Array.isArray(changes))
     throw error(400,'Informe as colunas mapeadas para atualizar.');
   const entries=Object.entries(changes);
   if(!entries.length||entries.length>16)throw error(400,'É permitido atualizar de 1 a 16 colunas por solicitação.');
   const forbidden=/CPF|CNPJ|TELEFONE|CELULAR|EMAIL|SENHA|TOKEN|DOCUMENTO|CHAVE|VENDA|COD(?:IGO)?\s*(?:DA\s*)?OBRA|^OBRA$|^ROW_INDEX$|^VALOR\b|CUSTAS|SALDO|IPTU|^ID$/i;
   const normalize=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
   const names=new Set();
   for(const [name,value] of entries){
     const normalized=normalize(name);
     if(!name.trim()||name.length>110||/[\x00-\x1f"\\]/.test(name)||
        forbidden.test(normalized)||typeof value!=='string'||value.length>4000||
        /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value)||names.has(normalized))
       throw error(400,'O mapeamento contém coluna protegida, repetida ou valor inválido: '+name.slice(0,80));
     names.add(normalized);
   }
   const conn=await env.ZOHO_DB.prepare('SELECT * FROM zoho_connections WHERE uid=?').bind(uid).first();
   if(!conn||!REGIONS[conn.accounts_host])throw error(400,'Conecte a Zoho com permissão de leitura e edição.');
   const token=await accessToken(env,uid,conn);
   const url='https://'+REGIONS[conn.accounts_host]+'/api/v2/'+encodeURIComponent(resourceId);
   const headers={Authorization:'Zoho-oauthtoken '+token,'Content-Type':'application/x-www-form-urlencoded'};
   // Conferir o cabeçalho real sem critério antes de construir a busca exata.
   const probe=await fetch(url,{method:'POST',redirect:'manual',headers,
    body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,
      header_row:String(headerRow),records_start_index:'1',count:'1'})});
   if(!probe.ok)throw error(502,'Não foi possível conferir os cabeçalhos da Zoho antes de atualizar campos.');
   const probeRaw=await probe.text();if(probeRaw.length>250000)throw error(413,'Resposta dos cabeçalhos Zoho muito grande.');
   let probeData;try{probeData=JSON.parse(probeRaw);}catch{throw error(502,'Cabeçalhos Zoho inválidos.');}
   if(probeData.status!=='success'||!Array.isArray(probeData.records)||probeData.records.length===0)
    throw error(409,'A aba não tem registros suficientes para identificar a Chave.');
   const keyHeaders=Object.keys(probeData.records[0]).filter(name=>normalize(name)==='CHAVE');
   if(keyHeaders.length!==1||/["\\\x00-\x1f]/.test(keyHeaders[0]))
    throw error(409,'Coluna Chave ausente, duplicada ou inválida; nenhuma alteração foi feita.');
   const criteria='"'+keyHeaders[0]+'"="'+key+'"';
   const fetchExact=async()=>{
     const result=await fetch(url,{method:'POST',redirect:'manual',headers,
       body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(headerRow),
         records_start_index:'1',count:'3',criteria})});
     if(!result.ok)throw error(502,'Falha ao consultar a Chave na Zoho antes da gravação.');
     const raw=await result.text();if(raw.length>250000)throw error(413,'Resposta Zoho excedeu o limite seguro.');
     let parsed;try{parsed=JSON.parse(raw);}catch{throw error(502,'Resposta inválida da Zoho.');}
     if(parsed.status!=='success'||!Array.isArray(parsed.records))
       throw error(502,'A Zoho não confirmou a consulta exata da Chave.');
     if(parsed.records.length!==1)
       throw error(409,parsed.records.length?'Chave duplicada; nenhuma célula alterada.':
         'Chave não encontrada; nenhuma célula alterada.');
     const row=parsed.records[0];
     const keyColumn=Object.entries(row).find(([column])=>normalize(column)==='CHAVE');
     if(!keyColumn||normalize(keyColumn[1]).replace(/[^A-Z0-9]/g,'')!==key)
       throw error(409,'Chave da linha divergente. Nenhuma célula alterada.');
     return row;
   };
   const row=await fetchExact();
   const updates={},oldConditions=[];
   for(const [requested,newValue] of entries){
     const matching=Object.entries(row).filter(([column])=>normalize(column)===normalize(requested));
     if(matching.length!==1)throw error(409,'Coluna '+requested+' não existe de forma única na Zoho.');
     const [column,old]=matching[0];
     const current=String(old??'');
     if(current===newValue)continue;
     updates[column]=newValue;
     oldConditions.push([column,current]);
   }
   if(!oldConditions.length)return json({updated:false,key,columns:Object.keys(changes),reason:'already-current'});
   // A Zoho admite no máximo 5 critérios aninhados: Chave + até 4 colunas.
   // Ler e confirmar CADA lote; caso um lote falhe, não declarar sucesso global.
   const escape=x=>String(x).replace(/\\/g,'\\\\').replace(/"/g,'\\"');
   let completed=0;
   for(let start=0;start<oldConditions.length;start+=4){
     const group=oldConditions.slice(start,start+4);
     const latest=await fetchExact();
     const groupUpdates={};
     for(const [column,old] of group){
       const current=Object.entries(latest).find(([header])=>normalize(header)===normalize(column));
       if(!current||String(current[1]??'')!==old)
        throw error(409,'A coluna '+column+' mudou na Zoho antes da gravação. '+completed+' lote(s) anteriores podem ter sido alterados; confira a planilha.');
       groupUpdates[column]=updates[column];
     }
     const safe=group.filter(([,old])=>old.length>0&&!/["\\\r\n]/.test(old));
     const condition=criteria+safe.map(([column,old])=>' and "'+escape(column)+'"="'+escape(old)+'"').join('');
     const response=await fetch(url,{method:'POST',headers,redirect:'manual',
       body:new URLSearchParams({method:'worksheet.records.update',worksheet_name:worksheet,header_row:String(headerRow),
         criteria:condition,first_match_only:'false',is_case_sensitive:'true',data:JSON.stringify(groupUpdates)})});
     if(!response.ok){
       const raw=await response.text();let code='indisponível';
       try{const info=JSON.parse(raw);const candidate=String(info.error_code??info.code??'');if(/^[0-9]{3,6}$/.test(candidate))code=candidate;}catch{}
       throw error(502,'A Zoho recusou o lote de campos (HTTP '+response.status+', código '+code+'). '+completed+' lote(s) anteriores podem ter sido aplicados; não reenvie sem conferir.');
     }
     const raw=await response.text();if(raw.length>250000)throw error(413,'Resposta da atualização excedeu o limite; confira o resultado antes de reenviar.');
     let update;try{update=JSON.parse(raw);}catch{throw error(502,'A Zoho retornou atualização inválida; confira se a gravação ocorreu.');}
     if(update.status!=='success'||Number(update.no_of_affected_rows)!==1)
       throw error(409,'A Zoho não confirmou atualização única do lote '+(completed+1)+'. Verifique a planilha antes de reenviar.');
     const checked=await fetchExact();
     for(const [column,value] of Object.entries(groupUpdates)){
       const actual=Object.entries(checked).find(([header])=>normalize(header)===normalize(column));
       if(!actual||String(actual[1]??'')!==value)
         throw error(409,'Gravação do lote '+(completed+1)+' enviada, mas confirmação da coluna '+column+' divergiu. Confira a planilha.');
     }
     completed++;
   }
   return json({updated:true,key,columns:Object.keys(updates),affectedRows:1,batches:completed});
 }
 // Update only the status cell in an existing row identified by the exact Chave.
 // Never add rows, rewrite other columns or use a criterion without a key.
 if(path==='/api/update-stage') {
   let input;
   try{input=await request.json();}catch{throw error(400,'Requisição de sincronização inválida.');}
   const resourceId=String(input?.resourceId||'').trim(),worksheet=String(input?.worksheet||'').trim();
   const headerRow=Number(input?.headerRow??2);
   const key=String(input?.key||'').trim().toUpperCase();
   const status=String(input?.status||'').trim();
   const column=String(input?.statusColumn||'STATUS DO PROCESSO').trim();
   if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId)||!worksheet||worksheet.length>100||/[\x00-\x1f]/.test(worksheet)||
      !Number.isInteger(headerRow)||headerRow<1||headerRow>1000)throw error(400,'Planilha, aba ou cabeçalho inválido.');
   if(!/^[A-Z0-9]{2,60}$/.test(key)||!status||status.length>100||/[\x00-\x1f]/.test(status))
     throw error(400,'Chave Obra+Venda ou etapa inválida.');
   if(!['STATUS DO PROCESSO','STATUS DO PROCESSO DE DISTRATO'].includes(column.toUpperCase()))
     throw error(400,'Somente a coluna configurada de Status do Processo pode ser atualizada.');
   const conn=await env.ZOHO_DB.prepare('SELECT * FROM zoho_connections WHERE uid=?').bind(uid).first();
   if(!conn||!REGIONS[conn.accounts_host])throw error(400,'Conecte novamente a conta Zoho com permissão de leitura e edição.');
   const token=await accessToken(env,uid,conn);
   const url='https://'+REGIONS[conn.accounts_host]+'/api/v2/'+encodeURIComponent(resourceId);
   const headers={Authorization:'Zoho-oauthtoken '+token,'Content-Type':'application/x-www-form-urlencoded'};
   // Use o cabeçalho EXATO da aba, pois a Zoho pode diferenciar 'Chave' de 'CHAVE'.
   // Esta leitura é somente diagnóstica e nunca autoriza atualização sem Chave única.
   const probe=await fetch(url,{
    method:'POST',headers,redirect:'manual',
    body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,
      header_row:String(headerRow),records_start_index:'1',count:'1'})
   });
   if(!probe.ok)throw error(502,'Não foi possível conferir os cabeçalhos da aba Zoho (HTTP '+probe.status+'). Nenhuma célula alterada.');
   const probeText=await probe.text();
   if(probeText.length>250000)throw error(413,'Cabeçalhos Zoho excederam o limite de consulta.');
   let probeData;try{probeData=JSON.parse(probeText);}catch{throw error(502,'A Zoho não retornou cabeçalhos válidos.');}
   if(probeData.status!=='success'||!Array.isArray(probeData.records)||probeData.records.length===0)
    throw error(409,'Não foi possível identificar a coluna Chave: verifique a aba e a linha de cabeçalho configuradas.');
   const normalizeHeader=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
   const keyHeaders=Object.keys(probeData.records[0]).filter(name=>normalizeHeader(name)==='CHAVE');
   if(keyHeaders.length!==1)throw error(409,'A aba deve ter uma única coluna Chave na linha de cabeçalho configurada.');
   const actualKeyColumn=keyHeaders[0];
   if(/["\\\x00-\x1f]/.test(actualKeyColumn))throw error(409,'Cabeçalho Chave contém caracteres incompatíveis com critérios Zoho.');
   const criteria='"'+actualKeyColumn+'"="'+key+'"';
   const query=await fetch(url,{
     method:'POST',headers,redirect:'manual',
     body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(headerRow),
       records_start_index:'1',count:'3',criteria})
   });
   if(!query.ok){
    // Não compartilhar payload bruto nem dados de clientes; reportar apenas códigos.
    const problemText=await query.text();
    let code='indisponível';
    try{
      const problem=JSON.parse(problemText);
      const candidate=String(problem.error_code??problem.code??'');
      if(/^[0-9]{3,6}$/.test(candidate))code=candidate;
    }catch{/* HTML ou texto não estruturado */}
    if(query.status===400&&code==='2895'){
      // A sintaxe documentada deveria ser válida. Distinguir problema de
      // parser de ausência da venda SEM criar um caminho alternativo de escrita.
      const PAGE=100,MAX_ROWS=5000;
      let matches=0,scanned=0,complete=false;
      for(let index=1;index<=MAX_ROWS;index+=PAGE){
        const pageResponse=await fetch(url,{method:'POST',headers,redirect:'manual',
          body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,
            header_row:String(headerRow),records_start_index:String(index),count:String(PAGE)})});
        if(!pageResponse.ok)
          throw error(502,'Zoho 2895: filtro rejeitado e consulta de diagnóstico sem filtro falhou (HTTP '+pageResponse.status+'). Nenhuma célula alterada.');
        const pageRaw=await pageResponse.text();
        if(pageRaw.length>1500000)throw error(413,'Consulta diagnóstica Zoho muito grande.');
        let page;try{page=JSON.parse(pageRaw);}catch{throw error(502,'Zoho 2895: retorno de diagnóstico inválido.');}
        if(page.status!=='success'||!Array.isArray(page.records))
          throw error(502,'Zoho 2895: consulta sem filtro também foi rejeitada. Verifique cabeçalho da aba; nenhuma célula alterada.');
        for(const record of page.records){
          const matchedKey=Object.entries(record).find(([column])=>normalizeHeader(column)==='CHAVE');
          const value=String(matchedKey?.[1]??'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
          if(value===key)matches++;
        }
        scanned+=page.records.length;
        if(matches>1)throw error(409,'Zoho 2895: duas ou mais linhas possuem a mesma Chave. Não é seguro atualizar a etapa.');
        if(page.records.length<PAGE){complete=true;break;}
      }
      const diagnosis=complete
        ?matches===1?'A venda foi localizada de forma única sem filtro, mas a Zoho rejeitou a expressão de critérios. É necessário corrigir a API antes de gravar.':
         'A chave não foi encontrada na aba configurada durante a leitura completa sem filtro.'
        :'A planilha ultrapassa '+MAX_ROWS+' linhas; não é possível garantir correspondência única sem busca filtrada.';
      throw error(409,'Zoho 2895: '+diagnosis+' Nenhuma célula foi alterada.');
    }
    throw error(502,'Zoho recusou a consulta prévia pela Chave (HTTP '+query.status+', código Zoho '+code+'). Verifique conexão OAuth READ, permissões na planilha, aba e linha de cabeçalho. Nenhuma célula alterada.');
   }
   const raw=await query.text();if(raw.length>250000)throw error(413,'Consulta de confirmação muito grande.');
   let found;try{found=JSON.parse(raw);}catch{throw error(502,'Zoho retornou confirmação inválida.');}
   if(found.status!=='success'||!Array.isArray(found.records))
     throw error(502,'Zoho não confirmou a consulta pela Chave. Conecte novamente com os escopos READ e UPDATE.');
   if(found.records.length!==1)
     throw error(409,found.records.length?'Chave duplicada: a Zoho encontrou mais de uma linha. Nenhuma célula alterada.':'Chave '+key+' não encontrada. Nenhuma célula alterada.');
   const item=found.records[0];
   const lookup=(header)=>Object.entries(item).find(([name])=>name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase()===header)?.[1];
   const rowKey=String(lookup('CHAVE')||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'');
   if(rowKey!==key)throw error(409,'A linha consultada não corresponde exatamente à Chave. Nenhuma alteração.');
   const existing=lookup(column.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase());
   if(existing===undefined)throw error(409,'A coluna de status não existe na planilha vinculada.');
   if(String(existing??'').trim()===status)return json({updated:false,key,status,worksheet,reason:'already-current'});
   const oldStatus=String(existing??'').trim();
   const actualStatusHeaders=Object.keys(item).filter(name=>normalizeHeader(name)===normalizeHeader(column));
   if(actualStatusHeaders.length!==1||/["\\\x00-\x1f]/.test(actualStatusHeaders[0]))
    throw error(409,'Cabeçalho do status inválido ou duplicado na Zoho. Nenhuma célula alterada.');
   const actualStatusColumn=actualStatusHeaders[0];
   // Restrict the write criterion to the same key AND previously read status.
   // Concurrent edits with a different status must not be silently overwritten.
   const escapeCriteria=value=>String(value).replace(/\\/g,'\\\\').replace(/"/g,'\\"');
   // Critérios vazios ou com aspas podem produzir 2895. Sem status anterior
   // seguro, usar APENAS Chave já verificada; nunca omitir o critério.
   const statusSafeForCriteria=oldStatus.length>0&&!/["\\\r\n]/.test(oldStatus);
   const condition=statusSafeForCriteria
    ?criteria+' and "'+actualStatusColumn+'"="'+escapeCriteria(oldStatus)+'"'
    :criteria;
   if(!statusSafeForCriteria){
    const latest=await fetch(url,{method:'POST',headers,redirect:'manual',
     body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(headerRow),
       records_start_index:'1',count:'3',criteria})});
    if(!latest.ok)throw error(502,'Não foi possível reconferir a Chave e a etapa imediatamente antes da gravação.');
    const latestRaw=await latest.text();if(latestRaw.length>250000)throw error(413,'Resposta de reconferência excedeu o limite seguro.');
    let latestData;try{latestData=JSON.parse(latestRaw);}catch{throw error(502,'A reconferência Zoho retornou JSON inválido.');}
    if(latestData.status!=='success'||!Array.isArray(latestData.records)||latestData.records.length!==1)
     throw error(409,'A Chave deixou de ser única na reconferência. Nenhuma célula alterada.');
    const latestRecord=latestData.records[0];
    const latestKey=Object.entries(latestRecord).find(([name])=>normalizeHeader(name)==='CHAVE')?.[1];
    const latestStatus=Object.entries(latestRecord).find(([name])=>normalizeHeader(name)===normalizeHeader(actualStatusColumn))?.[1];
    if(String(latestKey??'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'')!==key||
       String(latestStatus??'').trim()!==oldStatus)
     throw error(409,'A etapa foi modificada por outra sessão na Zoho. Recarregue antes de sincronizar.');
   }
   const update=await fetch(url,{
     method:'POST',headers,redirect:'manual',
     body:new URLSearchParams({method:'worksheet.records.update',worksheet_name:worksheet,header_row:String(headerRow),
       criteria:condition,first_match_only:'false',is_case_sensitive:'true',data:JSON.stringify({[actualStatusColumn]:status})})
   });
   if(!update.ok){
    // Informar apenas códigos de erro: não expor tokens, valores ou dados da planilha.
    const problemText=await update.text();
    let zohoCode='indisponível';
    try{
      const problem=JSON.parse(problemText);
      const candidate=String(problem.error_code??problem.code??'');
      if(/^[0-9]{3,6}$/.test(candidate))zohoCode=candidate;
    }catch{/* Resposta não JSON */}
    const guidance={
      '2401':'Token expirado ou inválido; reconecte a conta Zoho.',
      '2402':'A conta conectada não possui permissão para editar a planilha.',
      '2403':'Escopo OAuth UPDATE ausente; reconecte e autorize READ e UPDATE.',
      '2404':'A conta Zoho não tem acesso à planilha.',
      '2895':'Critério da atualização rejeitado; verifique o cabeçalho e o status anterior.',
      '2910':'Célula ou coluna de status está bloqueada.',
      '2950':'Limite de chamadas da API Zoho atingido.'
    };
    throw error(502,'Zoho recusou a gravação da etapa (HTTP '+update.status+', código Zoho '+zohoCode+'). '+(guidance[zohoCode]||'Confira permissões UPDATE e parâmetros da planilha.')+' Nenhuma atualização foi confirmada.');
   }
   const resultRaw=await update.text();if(resultRaw.length>250000)throw error(413,'Resposta de atualização excedeu o limite.');
   let result;try{result=JSON.parse(resultRaw);}catch{throw error(502,'Zoho retornou atualização inválida.');}
   if(result.status!=='success'||Number(result.no_of_affected_rows)!==1)
     throw error(409,'A Zoho não confirmou uma única linha atualizada (código '+String(result.error_code||'indisponível').replace(/[^0-9]/g,'')+'). Confira se houve conflito; não reenvie às cegas.');
   // Sucesso na API não basta: conferir novamente Chave e etapa.
   const confirm=await fetch(url,{method:'POST',headers,redirect:'manual',
    body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(headerRow),
      records_start_index:'1',count:'3',criteria})});
   if(!confirm.ok)throw error(409,'Zoho informou gravação, mas falhou a leitura de confirmação. Verifique a planilha antes de reenviar.');
   const confirmText=await confirm.text();if(confirmText.length>250000)throw error(413,'Retorno de confirmação excedeu o limite.');
   let verified;try{verified=JSON.parse(confirmText);}catch{throw error(409,'Gravação enviada, mas a resposta de confirmação foi inválida.');}
   if(verified.status!=='success'||!Array.isArray(verified.records)||verified.records.length!==1)
    throw error(409,'Gravação enviada, mas a Chave não pôde ser confirmada como única após a operação.');
   const verifiedRow=verified.records[0];
   const verifiedKey=Object.entries(verifiedRow).find(([name])=>normalizeHeader(name)==='CHAVE')?.[1];
   const verifiedStatus=Object.entries(verifiedRow).find(([name])=>normalizeHeader(name)===normalizeHeader(actualStatusColumn))?.[1];
   if(String(verifiedKey??'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'')!==key||
      String(verifiedStatus??'').trim()!==status)
    throw error(409,'Zoho recebeu a gravação, mas ainda não confirmou a etapa esperada. Confira a planilha antes de reenviar.');
   return json({updated:true,key,status,previousStatus:oldStatus,worksheet,affectedRows:1});
 }
 if(path==='/api/records') {
   let input;
   try{input=await request.json();}catch{throw error(400,'Informe o link da planilha e a aba.');}
   const resourceId=String(input?.resourceId||'').trim(),worksheet=String(input?.worksheet||'').trim();
   const headerRow=Number(input?.headerRow??1);
   if(!Number.isInteger(headerRow)||headerRow<1||headerRow>1000)throw error(400,'Informe uma linha de cabeçalho entre 1 e 1000.');
   if(!/^[A-Za-z0-9_-]{8,128}$/.test(resourceId)||!worksheet||worksheet.length>100||/[\x00-\x1f]/.test(worksheet))
    throw error(400,'Informe um ID de planilha e nome de aba válidos.');
   console.info('Zoho records: autenticação concluída; consultando conexão D1');
   const conn=await env.ZOHO_DB.prepare('SELECT * FROM zoho_connections WHERE uid=?').bind(uid).first();
   if(!conn||!REGIONS[conn.accounts_host])throw error(400,'Conecte sua conta Zoho.');
   console.info('Zoho records: conexão D1 encontrada; recuperando token');
   const token=await accessToken(env,uid,conn);
   console.info('Zoho records: token recuperado; iniciando chamada da planilha');
   const url='https://'+REGIONS[conn.accounts_host]+'/api/v2/'+encodeURIComponent(resourceId);
   // Apenas leitura: tenta a linha configurada; legado de linha 1 pode usar linha 2
   // quando a primeira linha é título. Nenhum dado é modificado na Zoho.
   const fetchRows=async(row)=>{
     const response=await fetch(url,{method:'POST',headers:{Authorization:'Zoho-oauthtoken '+token,'Content-Type':'application/x-www-form-urlencoded'},
       body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(row),records_start_index:'1',count:'100'}),redirect:'manual'});
     if(!response.ok)throw error(502,'Falha HTTP '+response.status+' ao consultar a planilha no Zoho.');
     const body=await response.text();
     if(body.length>1000000)throw error(413,'A planilha ultrapassa o limite de prévia.');
     let parsed;
     try{parsed=JSON.parse(body);}catch{throw error(502,'Resposta inválida da Zoho.');}
     if(parsed.status!=='success'||!Array.isArray(parsed.records))
       throw error(502,'Zoho recusou a consulta de registros (código '+String(parsed.error_code||'desconhecido').replace(/[^0-9]/g,'')+').');
     return parsed;
   };
   // Paginação controlada. A API recebe no máximo 100 registros por página;
   // os registros permanecem somente em memória durante esta solicitação.
   const LIMIT=5000, PAGE=100;
   let usedHeaderRow=headerRow;
   const collect=async(row)=>{
     const result=[];
     let nextIndex=1;
     while(result.length<LIMIT){
       const response=await fetch(url,{method:'POST',headers:{Authorization:'Zoho-oauthtoken '+token,'Content-Type':'application/x-www-form-urlencoded'},
         body:new URLSearchParams({method:'worksheet.records.fetch',worksheet_name:worksheet,header_row:String(row),records_start_index:String(nextIndex),count:String(PAGE)}),redirect:'manual'});
       if(!response.ok)throw error(502,'Erro HTTP '+response.status+' ao consultar Zoho.');
       const raw=await response.text();
       if(raw.length>1500000)throw error(413,'Resposta de página muito grande.');
       let payload;try{payload=JSON.parse(raw);}catch{throw error(502,'Resposta JSON inválida.');}
       if(payload.status!=='success'||!Array.isArray(payload.records))throw error(502,'Consulta Zoho rejeitada. Código '+String(payload.error_code||'').replace(/[^0-9]/g,''));
       const page=payload.records;
       result.push(...page);
       if(page.length<PAGE)break;
       nextIndex+=PAGE;
     }
     return result;
   };
   let all=await collect(headerRow);
   if(headerRow===1&&all.length===0){const second=await collect(2);if(second.length){all=second;usedHeaderRow=2;}}
   const safeValue=value=>typeof value==='string'?value.slice(0,2000):typeof value==='number'||typeof value==='boolean'?value:String(value??'').slice(0,2000);
   const records=all.map((row,index)=>Object.fromEntries(
     Object.entries(row&&typeof row==='object'&&!Array.isArray(row)?row:{}).slice(0,256).map(([key,value])=>[key.slice(0,150),safeValue(value)])
   )).sort((a,b)=>Number(a.row_index??Number.MAX_SAFE_INTEGER)-Number(b.row_index??Number.MAX_SAFE_INTEGER));
   const API_METADATA=new Set(['row_index','row_num','record_id','__rowid']);
   const columns=[...new Set(records.flatMap(row=>Object.keys(row)))].filter(key=>!API_METADATA.has(key.toLowerCase()));
   console.info('Zoho records: resultados',records.length,'headerRow',usedHeaderRow);
   return json({resourceId,worksheet,headerRow:usedHeaderRow,columns,records,truncated:records.length>=LIMIT,diagnostic:records.length===0?'A API Zoho retornou zero registros para a linha de cabeçalhos '+usedHeaderRow+'.':undefined});
 }
 throw error(404,'Rota desconhecida.');
}
async function callback(request,env) {
 const {account}=config(env);await tables(env.ZOHO_DB);
 const url=new URL(request.url),state=url.searchParams.get('state')||'',code=url.searchParams.get('code')||'';
 const home=new URL(env.ZOHO_APP_RETURN_URL);
 try {
  if(!/^[A-Za-z0-9_-]{43}$/.test(state)||!code||code.length>2048||url.searchParams.has('error'))throw error(400,'Autorização Zoho inválida.');
  const hash=await digest(state);
  const take=await env.ZOHO_DB.prepare('DELETE FROM zoho_oauth_states WHERE state_hash=? AND expires_at>? RETURNING uid')
   .bind(hash,Date.now()).first();
  if(!take?.uid)throw error(400,'Autorização expirada ou já utilizada.');
  // Regional host cannot be supplied by the caller. A single Zoho DC is configured on the Worker.
  const result=await tokenRequest(env,account,{grant_type:'authorization_code',code,redirect_uri:env.ZOHO_REDIRECT_URI});
  if(!result.refresh_token)throw error(502,'Zoho não forneceu refresh token; autorize novamente.');
  await env.ZOHO_DB.prepare('INSERT INTO zoho_connections (uid,accounts_host,refresh_cipher,access_cipher,expires_at,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET accounts_host=excluded.accounts_host,refresh_cipher=excluded.refresh_cipher,access_cipher=excluded.access_cipher,expires_at=excluded.expires_at,created_at=excluded.created_at')
    .bind(take.uid,account,await seal(env,take.uid,result.refresh_token),await seal(env,take.uid,result.access_token),Date.now()+(Number(result.expires_in)||3600)*1000,new Date().toISOString()).run();
  home.searchParams.set('zoho','connected');
 }catch{home.searchParams.set('zoho','error');}
 return Response.redirect(home.toString(),303);
}
export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  try{
   if(url.pathname==='/health'&&request.method==='GET'){
     const response=json({ok:true,service:'flowtask-zoho-api',apiVersion:'2026-11-09',release:WORKER_RELEASE,routes:['/api/worksheets','/api/records','/api/lookup-key','/api/update-stage','/api/update-fields','/api/insert-process']});
     return request.headers.get('origin')===ORIGIN?withCors(response):response;
    }
   if(url.pathname==='/callback'&&request.method==='GET')return callback(request,env);
   if(url.pathname.startsWith('/api/')){
    if(request.method==='OPTIONS'){
     if(request.headers.get('origin')!==ORIGIN)return json({message:'Origem não permitida.'},403);
     return new Response(null,{status:204,headers:ALLOWED_CORS});
    }
    return withCors(await api(request,env,url.pathname));
   }
   return json({message:'Rota não encontrada.'},404);
  }catch(e){
   const status=Number.isInteger(e?.status)?e.status:500;
   if(status===500){
    const stackLine=typeof e?.stack==='string'?e.stack.split('\n').find(line=>/\b(?:at |index\.js:|worker\.js:)/.test(line))||'localização indisponível':'localização indisponível';
    console.error('Zoho Worker: falha interna',e?.name||'Error','Local:',stackLine.replace(/https?:\/\/\S+/g,'[URL]'));
   }
   const response=json({message:status===500?'Falha interna na integração Zoho. Consulte os Logs do Worker e confira o binding ZOHO_DB e as credenciais; nenhum segredo deve ser compartilhado.':e.message},status);
   return url.pathname.startsWith('/api/')&&request.headers.get('origin')===ORIGIN?withCors(response):response;
  }
 }
};

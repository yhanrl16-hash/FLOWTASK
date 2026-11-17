import {auth} from './googleAuth';

export type ZohoRecord = Record<string,string|number|boolean>;
export type ZohoRecords = {records:ZohoRecord[];columns?:string[];truncated:boolean;resourceId:string;worksheet:string;headerRow?:number;diagnostic?:string};
const ZOHO_WORKER='https://flowtask-zoho-api.yhanrl16.workers.dev';
export const ZOHO_REQUIRED_RELEASE='zoho-link-audit-2026-11-17-v1';
// Implantação independente: as duas versões preservam o protocolo de escrita e OAuth.
// A correção de consulta por Chave só funciona depois de publicar o Worker novo.
export const ZOHO_KEY_LOOKUP_RELEASE='zoho-key-lookup-2026-11-09-v2';
export const ZOHO_FIRST_EMPTY_ROW_RELEASE='zoho-first-empty-row-2026-11-10-v3';
const ZOHO_COMPATIBLE_RELEASES=new Set([ZOHO_REQUIRED_RELEASE,ZOHO_KEY_LOOKUP_RELEASE,ZOHO_FIRST_EMPTY_ROW_RELEASE,'zoho-reliability-audit-2026-11-09-v1']);
export type ZohoWorkerHealth={ok:boolean;service:string;release?:string;apiVersion?:string;routes?:string[]};

export async function checkZohoWorkerHealth():Promise<ZohoWorkerHealth>{
 let response:Response;
 try{
  response=await fetch(ZOHO_WORKER+'/health',{method:'GET',mode:'cors',redirect:'error',signal:AbortSignal.timeout(10000)});
 }catch{throw new Error('Não foi possível acessar o diagnóstico do Worker Zoho. Verifique publicação, conexão e CORS.');}
 if(!response.ok)throw new Error('O diagnóstico do Worker Zoho retornou HTTP '+response.status+'.');
 let payload:ZohoWorkerHealth;
 try{payload=await response.json() as ZohoWorkerHealth;}catch{throw new Error('O Worker Zoho retornou diagnóstico inválido.');}
 if(!payload||payload.ok!==true||payload.service!=='flowtask-zoho-api')throw new Error('O diagnóstico retornou outro serviço ou uma versão inválida.');
 return payload;
}

async function ensureWorkerReady(path:string):Promise<void>{
 const isLookup=path==='/api/lookup-key';
 if(!isLookup&&!['/api/update-stage','/api/update-fields','/api/insert-process'].includes(path))return;
 const health=await checkZohoWorkerHealth();
 // A consulta por Chave precisa do fallback 2895. Versões anteriores devolvem
 // apenas o erro "A Zoho recusou a busca exata" e não devem ser anunciadas como aptas.
 if(isLookup){
  if(!new Set([ZOHO_REQUIRED_RELEASE,ZOHO_KEY_LOOKUP_RELEASE,ZOHO_FIRST_EMPTY_ROW_RELEASE]).has(health.release||''))
   throw new Error('A API Zoho publicada não contém a busca alternativa por Chave (release '+(health.release||'desconhecida')+'). Publique o Worker Zoho da branch main. Nenhum dado da planilha foi confirmado; o cadastro manual permanece disponível.');
  if(!health.routes?.includes(path))
   throw new Error('A API Zoho não anuncia a rota de consulta por Chave. Verifique o Worker publicado antes de buscar.');
  return;
 }
 if(!ZOHO_COMPATIBLE_RELEASES.has(health.release||''))
  throw new Error('O Worker Zoho publicado está desatualizado (versão '+(health.release||'não identificada')+'). Publique o arquivo cloudflare/zoho-worker/src/index.js da branch main. Nenhuma gravação Zoho foi solicitada.');
 if(!health.routes?.includes(path))
  throw new Error('O Worker Zoho não anuncia a rota '+path+'. Atualize a versão publicada antes de sincronizar.');
}

async function call<Input,Output>(path:string,data:Input):Promise<Output>{
 const user=auth.currentUser;
 if(!user)throw new Error('Entre no FLOWTASK para acessar a Zoho.');
 await ensureWorkerReady(path);
 const body=JSON.stringify(data);
 const send=async(forceRefresh:boolean):Promise<Response>=>{
  const token=await user.getIdToken(forceRefresh);
  return fetch(ZOHO_WORKER+path,{
   method:'POST',mode:'cors',redirect:'error',signal:AbortSignal.timeout(25000),
   headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},
   body
  });
 };
 let response:Response;
 try{
  response=await send(false);
  // HTTP 401 do próprio Worker acontece ANTES de qualquer escrita no Zoho.
  // Nunca repetir automaticamente 400, 409, 429, 500 ou respostas ambíguas.
  if(response.status===401)response=await send(true);
 }catch(e){
  if(e instanceof Error&&e.name==='TimeoutError')
   throw new Error('A Zoho excedeu o tempo de resposta. A gravação pode ter ocorrido; confira a planilha pela Chave antes de reenviar.');
  throw new Error('Worker Zoho indisponível ou conexão interrompida. A gravação não está confirmada: confira a planilha antes de reenviar.');
 }
 let payload:unknown;
 try{payload=await response.json();}
 catch{throw new Error('O Worker Zoho retornou uma resposta inválida (HTTP '+response.status+'). Confira a planilha antes de reenviar.');}
 if(!response.ok){
  const message=(payload && typeof payload==='object' && 'message' in payload && typeof payload.message==='string')
   ? payload.message:'O Worker Zoho não concluiu a solicitação (HTTP '+response.status+').';
  // Ao consultar uma versão antiga, explicar por que o cadastro ainda bloqueia
  // a busca exata. Verificação pública somente leitura, sem repetir a operação.
  if(path==='/api/lookup-key'&&/A Zoho recusou a busca exata pela Chave/i.test(message)){
   const health=await checkZohoWorkerHealth().catch(()=>null);
   if(health?.release&&!new Set([ZOHO_REQUIRED_RELEASE,ZOHO_KEY_LOOKUP_RELEASE,ZOHO_FIRST_EMPTY_ROW_RELEASE]).has(health.release))
    throw new Error('O Worker Zoho publicado não contém a busca alternativa de Chave (versão '+health.release+'). Publique a versão aprovada do Worker antes de consultar. Nenhum cadastro foi preenchido.');
  }
  if(response.status===404&&/rota desconhecida/i.test(message))
   throw new Error('O Worker Zoho publicado não reconhece '+path+'. Publique a versão atualizada da API separadamente do site FLOWTASK.');
  if(response.status===429)
   throw new Error('O Worker Zoho limitou a frequência das requisições (HTTP 429). Aguarde e confira o resultado antes de reenviar.');
  throw new Error(message);
 }
 if(!payload||typeof payload!=='object'||Array.isArray(payload))
  throw new Error('O Worker Zoho retornou uma confirmação inesperada. Confira a planilha.');
 return payload as Output;
}

export function extractZohoResourceId(value:string):string{
 const text=value.trim();
 if(/^[A-Za-z0-9_-]{8,128}$/.test(text))return text;
 try{
  const url=new URL(text);
  if(!/^sheet\.(?:zoho\.(?:com|eu|in|jp|sa|uk|ae|sg|com\.au|com\.cn)|zohocloud\.ca)$/.test(url.hostname) ||
    url.protocol!=='https:')throw Error('domain');
  const found=url.pathname.match(/\/sheet\/open\/([A-Za-z0-9_-]{8,128})(?:\/|$)/);
  if(found)return found[1];
 }catch{/* Invalid URL */}
 throw new Error('Cole o ID da planilha ou um link seguro do Zoho Sheet.');
}
export const startZohoSheet=()=>call<Record<string,never>,{url:string}>('/api/connect',{});
export const zohoSheetStatus=()=>call<Record<string,never>,{connected:boolean;connectedAt:string|null}>('/api/status',{});
/** Descobre os nomes das abas com autorização existente. Não pede credenciais nem altera células. */
export const listZohoWorksheets=(resourceId:string)=>
 call<{resourceId:string},{resourceId:string;worksheets:string[]}>('/api/worksheets',{resourceId:extractZohoResourceId(resourceId)});

export const disconnectZohoSheet=()=>call<Record<string,never>,{connected:boolean}>('/api/disconnect',{});
export const readZohoSheet=(resourceId:string,worksheet:string,headerRow=1)=>
 call<{resourceId:string;worksheet:string;headerRow:number},ZohoRecords>('/api/records',{resourceId:extractZohoResourceId(resourceId),worksheet:worksheet.trim(),headerRow});

/** Consulta pontual pela mesma Chave Obra+Venda usada para atualizar status. */
export const lookupZohoByKey=(input:{resourceId:string;worksheet:string;headerRow:number;key:string})=>
 call<typeof input,{key:string;resourceId:string;worksheet:string;record:Record<string,string>}>(
  '/api/lookup-key',{...input,resourceId:extractZohoResourceId(input.resourceId)}
 );

/** Atualiza de 1 a 16 colunas explicitamente mapeadas, pela Chave exclusiva. */
export const updateZohoFields=(input:{
 resourceId:string;worksheet:string;headerRow:number;key:string;fields:Record<string,string>
})=>call<typeof input,{updated:boolean;key:string;columns:string[];affectedRows?:number;reason?:string}>(
 '/api/update-fields',{...input,resourceId:extractZohoResourceId(input.resourceId)}
);

/** Atualiza exclusivamente o status da linha existente, pela chave Obra+Venda. */
export const updateZohoStage=(input:{
 resourceId:string;worksheet:string;headerRow:number;key:string;status:string;statusColumn?:string
})=>call<typeof input,{updated:boolean;key:string;status:string;worksheet:string;affectedRows?:number;reason?:string}>(
 '/api/update-stage',{...input,resourceId:extractZohoResourceId(input.resourceId)}
);

/** Cria uma linha apenas quando a Chave Obra+Venda não existir.
 * O Worker valida a unicidade e devolve confirmação; nunca sobrescreve registros. */
export const insertZohoProcess=(input:{
 resourceId:string;worksheet:string;headerRow:number;key:string;fields:Record<string,string>
})=>call<typeof input,{inserted:boolean;key:string;columns:string[];rowIndex:number}>(
 '/api/insert-process',{...input,resourceId:extractZohoResourceId(input.resourceId)}
);

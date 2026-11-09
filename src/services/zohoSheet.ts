import {auth} from './googleAuth';

export type ZohoRecord = Record<string,string|number|boolean>;
export type ZohoRecords = {records:ZohoRecord[];columns?:string[];truncated:boolean;resourceId:string;worksheet:string;headerRow?:number;diagnostic?:string};
const ZOHO_WORKER='https://flowtask-zoho-api.yhanrl16.workers.dev';
async function call<Input,Output>(path:string,data:Input):Promise<Output>{
 const user=auth.currentUser;
 if(!user)throw new Error('Entre no FLOWTASK para acessar a Zoho.');
 const token=await user.getIdToken();
 let response:Response;
 try{
  response=await fetch(ZOHO_WORKER+path,{
   method:'POST',mode:'cors',redirect:'error',
   headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify(data)
  });
 }catch{throw new Error('Worker Zoho indisponível. Verifique a publicação e a configuração CORS no Cloudflare.');}
 let payload:unknown;
 try{payload=await response.json();}
 catch{throw new Error('O Worker Zoho retornou uma resposta inválida.');}
 if(!response.ok){
  const message=(payload && typeof payload==='object' && 'message' in payload && typeof payload.message==='string')
   ? payload.message:'O Worker Zoho não concluiu esta solicitação.';
  if(response.status===404&&/rota desconhecida/i.test(message)){
   throw new Error('O Worker Zoho publicado não reconhece '+path+'. Publique a versão atualizada do Worker flowtask-zoho-api no Cloudflare; atualizar apenas o site FLOWTASK ou a branch main não atualiza a API da Zoho. A alteração permanece sem confirmação na planilha.');
  }
  throw new Error(message);
 }
 return payload as Output;
}

export function extractZohoResourceId(value:string):string{
 const text=value.trim();
 if(/^[A-Za-z0-9_-]{8,128}$/.test(text))return text;
 try{
  const url=new URL(text);
  if(!/^sheet\.zoho\.(com|eu|in|ca|jp|sa|com\.au|com\.cn)$/.test(url.hostname) ||
    url.protocol!=='https:')throw Error('domain');
  const found=url.pathname.match(/\/sheet\/open\/([A-Za-z0-9_-]{8,128})(?:\/|$)/);
  if(found)return found[1];
 }catch{/* Invalid URL */}
 throw new Error('Cole o ID da planilha ou um link seguro do Zoho Sheet.');
}
export const startZohoSheet=()=>call<Record<string,never>,{url:string}>('/api/connect',{});
export const zohoSheetStatus=()=>call<Record<string,never>,{connected:boolean;connectedAt:string|null}>('/api/status',{});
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
})=>call<typeof input,{inserted:boolean;key:string;columns:string[]}>(
 '/api/insert-process',{...input,resourceId:extractZohoResourceId(input.resourceId)}
);

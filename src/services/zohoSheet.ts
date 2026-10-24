import {getFunctions, httpsCallable} from 'firebase/functions';
import {auth} from './googleAuth';

export type ZohoRecord = Record<string,string|number|boolean>;
export type ZohoRecords = {records:ZohoRecord[];truncated:boolean;resourceId:string;worksheet:string};
const call=<Input,Output>(name:string,data:Input):Promise<Output> =>
 httpsCallable<Input,Output>(getFunctions(auth.app),name)(data).then(r=>r.data);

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
export const startZohoSheet=()=>call<Record<string,never>,{url:string}>('zohoSheetStart',{});
export const zohoSheetStatus=()=>call<Record<string,never>,{connected:boolean;connectedAt:string|null}>('zohoSheetStatus',{});
export const disconnectZohoSheet=()=>call<Record<string,never>,{connected:boolean}>('zohoSheetDisconnect',{});
export const readZohoSheet=(resourceId:string,worksheet:string)=>
 call<{resourceId:string;worksheet:string},ZohoRecords>('zohoSheetReadRecords',{resourceId:extractZohoResourceId(resourceId),worksheet:worksheet.trim()});

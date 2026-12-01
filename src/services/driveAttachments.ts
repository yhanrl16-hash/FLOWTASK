import {workerCall} from './calendarConnection';
import {normalizeAttachmentFilename} from '../utils/attachmentFilename';
/** Usa somente o Drive da conexão OAuth do calendário. */
export async function uploadProcessAttachment(file:File,processNumber:string,desiredFilename=file.name){
 const filename=normalizeAttachmentFilename(desiredFilename,file.name);
 if(!file.size)throw Error('Selecione um arquivo não vazio.');
 if(file.size>20*1024*1024)throw Error('O limite inicial é 20 MB por arquivo.');
 const allowed=['application/pdf','image/jpeg','image/png','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
 if(!allowed.includes(file.type))throw Error('Formato não permitido. Utilize PDF, JPG, PNG, DOCX ou XLSX.');
 const {data:{accessToken}}=await workerCall<{accessToken:string}>('token');
 if(!accessToken)throw Error('Conecte a conta em Calendário → Google Calendar.');
 const mime=file.type;
 const metadata={name:filename,description:'Anexo do processo FLOWTASK '+processNumber,mimeType:mime};
 const start=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,mimeType,size',{method:'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Type':mime,'X-Upload-Content-Length':String(file.size)},body:JSON.stringify(metadata)});
 if(start.status===401||start.status===403){
  const details=await start.json().catch(()=>null);
  const reasons=details?.error?.errors?.map((item:{reason?:string})=>item.reason)||[];
  if(reasons.includes('accessNotConfigured'))throw Error('Ative a Google Drive API no projeto OAuth do Google Calendar.');
  throw Error('Reconecte a mesma conta em Calendário → Google Calendar e autorize o Google Drive.');
 }
 if(!start.ok)throw Error('Google Drive recusou o início do envio ('+start.status+'). Verifique se a Drive API está ativada.');
 const session=start.headers.get('Location');
 if(!session)throw Error('O Google Drive não retornou a sessão de envio.');
 const uploaded=await fetch(session,{method:'PUT',headers:{'Content-Type':mime},body:file});
 if(!uploaded.ok)throw Error('Não foi possível enviar o arquivo ao Google Drive ('+uploaded.status+').');
 const result=await uploaded.json() as {id?:string;webViewLink?:string};
 if(!result.id)throw Error('O Google Drive não retornou o identificador do arquivo.');
 return {id:result.id,url:result.webViewLink||'https://drive.google.com/file/d/'+encodeURIComponent(result.id)+'/view'};
}

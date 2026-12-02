// Extrai apenas uma declaração voluntária, não o corpo/diff do PR.
const ACTIONS=new Set(['adicionado','alterado','removido','desfeito','restaurado','nao_executado']);
const VALIDATION=new Set(['aprovada','falhou','parcial','nao_executada']);
const safe=(value,optional=false)=>{
 if(typeof value!=='string'||value.length>240||(!optional&&!value.trim())||/[\r\n\t\u0000-\u001f]/.test(value))return false;
 // Defesa auxiliar, não garantia de anonimização. Proibir contatos e identificadores óbvios.
 return !/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b|https?:\/\/|\b(?:bearer|api[_ -]?key|token|password|senha)\s*[:=])/i.test(value);
};
export function validateEditorProtocol(value){
 if(!value||typeof value!=='object'||!/^FT-\d{8}-[A-Z0-9]{3,24}$/.test(value.id||'')||
 !safe(value.request)||!safe(value.scope)||!safe(value.expected)||!safe(value.notes??'',true)||
 !VALIDATION.has(value.validation)||!Array.isArray(value.changes)||value.changes.length>12)return null;
 const changes=[];
 for(const event of value.changes){
  if(!event||!ACTIONS.has(event.action)||!safe(event.before)||!safe(event.after)||!safe(event.reason)||
   !(event.previousPr===null||event.previousPr===undefined||(Number.isSafeInteger(event.previousPr)&&event.previousPr>0)))return null;
  changes.push({action:event.action,before:event.before,after:event.after,reason:event.reason,previousPr:event.previousPr??null});
 }
 return {id:value.id,request:value.request,scope:value.scope,expected:value.expected,changes,validation:value.validation,notes:value.notes??''};
}
export function parseEditorProtocol(body){
 if(typeof body!=='string')return null;
 const matches=[...body.matchAll(/^FLOWTASK-PROTOCOL-V1:BEGIN\r?\n([\s\S]*?)\r?\nFLOWTASK-PROTOCOL-V1:END\s*$/gm)];
 if(matches.length!==1||matches[0][1].length>12000)return null;
 try{return validateEditorProtocol(JSON.parse(matches[0][1]));}catch{return null;}
}

const unavailable=/\[[^\]\r\n]+\]|\bN[ÃA]O INFORMAD[OA]\b|\bDADO INDISPON[ÍI]VEL\b|\bA DEFINIR\b|\bS\/(?:N|AG|CC|PIX)\b/i;
/** Clean the final view/copy only. Do not modify templates, saved comments or financial input. */
export function finalCommentText(input:string,preserveAccountingTokens=false):string{
 let text=input.replace(/\\\\n/g,'\n').replace(/\\n/g,'\n');
 const protectedTokens=new Map<string,string>();
 if(preserveAccountingTokens)text=text.replace(/\[(PGTO_NUMNF|PGTO_NOMEFORNECEDOR)\]/g,token=>{const marker=`__ACCOUNTING_TOKEN_${protectedTokens.size}__`;protectedTokens.set(marker,token);return marker;});
 // Preserve a missing field together with its explicit instruction before splitting on dashes.
 text=text.replace(/(^|\r?\n)([^\r\n:]+:\s*)(?:N[ÃA]O INFORMAD[OA]|\[([^\]\r\n]+)\])\s*[—–-]\s*PREENCHER NO SISTEMA\.?/gi,(_,start:string,label:string)=>{const marker='__EXPLICIT_MISSING_'+protectedTokens.size+'__';protectedTokens.set(marker,label+'NAO INFORMADO — PREENCHER NO SISTEMA.');return start+marker;});
 text=text.replace(/(^|\r?\n)\s*\[([^\]\r\n]+)\]\s*[—–-]\s*PREENCHER NO SISTEMA\.?/gi,(_,start:string,field:string)=>{const marker='__EXPLICIT_MISSING_'+protectedTokens.size+'__';protectedTokens.set(marker,field+': NAO INFORMADO — PREENCHER NO SISTEMA.');return start+marker;});
 // A combined property clause can retain the filled half (e.g. QUADRA 12 with no LOTE).
 text=text.replace(/\b(?:QUADRA|QD|LOTEAMENTO|LOT\.?|LOTE|LT)[ \t]*(?:\[[^\]\r\n]+\]|S\/N)[ \t]*/gi,'');
 const parts=text.split(/(\r?\n|[;,](?!\d)|\s+[—–-]\s+)/);
 let result='',separator='';
 for(let i=0;i<parts.length;i+=2){
  const segment=parts[i].trim();
  if(segment&&!/^PREENCHER NO SISTEMA\.?$/i.test(segment)&&!unavailable.test(segment)&&!/^[:.,;—–-]+$/.test(segment)){
   result+=(result?(separator||' '):'')+segment;
   separator=parts[i+1]||'';
  }else if((parts[i+1]||'').includes('\n'))separator='\n';
 }
 result=result.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').replace(/\s+([,;.])/g,'$1').replace(/[ \t]*[—–-][ \t]*$/,'').trim();
 for(const [marker,token] of protectedTokens)result=result.replaceAll(marker,token);
 return result;
}

/** Espaçamento visual por altura de linha, sem inserir parágrafos vazios. */
export const JUDICIAL_COMMENT_LINE_HEIGHT=1.85;
export const compactJudicialCommentLines=(text:string):string=>text.replace(/\r\n|\r/g,'\n').replace(/\n(?:[ \t]*\n)+/g,'\n');
export type JudicialEmphasis='normal'|'important'|'critical';
export type JudicialCommentPart={text:string;level:JudicialEmphasis};
const critical=[
 /R\$[ \t]*-?[ \t]*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/gi,
 /VALOR L[ÍI]QUIDO A SER DEVOLVIDO AO CLIENTE [ÉE] DE/gi,
 /\b\d+\s+PARCELAS?\b|\bPARCELA\s+\d+\b/gi,
 /LOTE (?:SEM|COM) CONSTRU[ÇC][ÃA]O\.?/gi,
 /N[ÃA]O HAVER[ÁA] PAGAMENTO DE IPTU\.?|\bHAVER[ÁA] PAGAMENTO DE IPTU\.?/gi,
 /(?:ADITIVO FINANCEIRO|INDENIZA[ÇC][ÃA]O)(?=\s*:)/gi,
];
const important=[
 /N[ÃA]O HOUVE RETEN[ÇC][ÃA]O DE IPTU|FOI RETIDO O VALOR DE|REFERENTE AO IPTU/gi,
 /\b\d{2}\/\d{2}\/\d{4}\b/g,
 /N[ÃA]O HAVER[ÁA] PAGAMENTO DE HONOR[ÁA]RIOS ADVOCAT[ÍI]CIOS|\bHAVER[ÁA] PAGAMENTO DE HONOR[ÁA]RIOS ADVOCAT[ÍI]CIOS|DESTINAM-SE A HONOR[ÁA]RIOS ADVOCAT[ÍI]CIOS/gi,
 /MOTIVO DO CANCELAMENTO(?: RELATADO PELO CLIENTE)?:[^\n]*/gi,
 /^ID(?: DO CLIENTE)?\s*:[^\r\n]*/gim,
 /\b(?:QD|QUADRA|LT|LOTE)\s+\d+[A-Z0-9-]*/gi,
 /\bN[ÃA]O INFORMAD[OA]\b|\bDIVERG[ÊE]NCIA\b|\bATEN[ÇC][ÃA]O\b/gi,
];
/** Presentation only: no mutation, HTML storage, inferred values or whitespace changes. */
export function judicialCommentParts(text:string):JudicialCommentPart[]{
 const marks=new Uint8Array(text.length);
 for(const [patterns,rank] of [[important,1],[critical,2]] as const){
  for(const pattern of patterns)for(const match of text.matchAll(pattern)){
   const start=match.index??0;
   for(let i=start;i<start+match[0].length;i++)marks[i]=Math.max(marks[i],rank);
  }
 }
 const parts:JudicialCommentPart[]=[];
 let start=0;
 while(start<text.length){
  let end=start+1;while(end<text.length&&marks[end]===marks[start])end++;
  parts.push({text:text.slice(start,end),level:marks[start]===2?'critical':marks[start]===1?'important':'normal'});start=end;
 }
 return parts;
}
const escapeHtml=(text:string)=>text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
/** Clipboard HTML is generated only from escaped plain text, with a plain-text alternative. */
export function judicialCommentHtml(text:string):string{
 const body=judicialCommentParts(compactJudicialCommentLines(text)).map(part=>{
  const escaped=escapeHtml(part.text).replace(/\r\n|\r|\n/g,'<br>');
  return part.level==='critical'?'<strong style="color:#c00000;font-weight:700">'+escaped+'</strong>':part.level==='important'?'<strong style="font-weight:700">'+escaped+'</strong>':escaped;
 }).join('');
 return '<div style="font-family:Arial,sans-serif;font-size:12pt;line-height:'+JUDICIAL_COMMENT_LINE_HEIGHT+';color:#111111;background-color:#ffffff;white-space:pre-wrap">'+body+'</div>';
}

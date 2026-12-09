import type {CommentItem,ProcessTask,User} from '../types';
import {canDeleteProcessComment,deleteProcessComment} from './deleteProcessComment';

// Preserve meaning: similarity alone never authorizes deletion. Cosmetic differences only.
export const duplicateKey=(s:string)=>s.normalize('NFC').replace(/\r\n?/g,'\n').split('\n').map(line=>line.replace(/[ \t]+/g,' ').trim()).join('\n').trim();
const similarityKey=(s:string)=>duplicateKey(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
export function commentSimilarity(a:string,b:string){
 const x=similarityKey(a),y=similarityKey(b);if(x===y)return 1;if(x.length<8||y.length<8)return 0;
 const grams=(v:string)=>{const m=new Map<string,number>();for(let i=0;i<v.length-1;i++){const k=v.slice(i,i+2);m.set(k,(m.get(k)||0)+1);}return m;};
 const first=grams(x),second=grams(y);let overlap=0;for(const [k,n] of first)overlap+=Math.min(n,second.get(k)||0);
 return 2*overlap/(x.length+y.length-2);
}
export function auditCommentText(text:string){
 const lines=text.replace(/\r\n?/g,'\n').split('\n');
 const output:string[]=[],removed:{line:number;retainedLine:number}[]=[],similar:{line:number;previousLine:number;score:number}[]=[];
 const seen=new Map<string,number>();
 for(const [i,line] of lines.entries()){
  const key=duplicateKey(line);
  // Exact text repetition without numbers or structured financial placeholders:
  // numeric/financial lines may represent separate installments and are never silently removed.
  const safe=key.length>=12&&!/[\d$%\[\]{}]/.test(key);
  const prior=seen.get(key);
  if(safe&&prior!==undefined&&i>0&&duplicateKey(lines[i-1])===key){removed.push({line:i+1,retainedLine:prior});continue;}
  if(key&&prior===undefined)seen.set(key,i+1);
  if(key&&prior!==undefined&&!safe)similar.push({line:i+1,previousLine:prior,score:1});
  else if(key&&prior===undefined){
   for(const [other,ordinal] of [...seen.entries()].slice(-80)){if(other===key)continue;const score=commentSimilarity(key,other);if(score>=.9){similar.push({line:i+1,previousLine:ordinal,score});break;}}
  }
  output.push(line);
 }
 return {text:output.join('\n'),removed,similar};
}
const standalone=(c:CommentItem)=>!!c.authorId&&/^comm-/.test(c.id)&&!c.editedAt&&!c.parentId&&!c.isResolved&&!c.resolvedAt&&!c.attachments?.length&&!c.replies?.length&&!c.mentions?.length&&!c.mentionIds?.length;
export function duplicateCommentCandidates(task:ProcessTask,comment:CommentItem){
 return task.comments.filter(c=>c.id!==comment.id).map(c=>({comment:c,score:commentSimilarity(c.content,comment.content),exact:duplicateKey(c.content)===duplicateKey(comment.content)})).filter(r=>r.exact||r.score>=.9).sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score);
}
/** Aceita somente diferenças de caixa, espaços, quebras de linha e ponto final.
 * Não altera acentos, números, sinais, palavras, negações ou pontuação interna. */
export const cosmeticDuplicateKey=(text:string)=>duplicateKey(text).toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').replace(/(?<=[\p{L}])\.$/u,'').trim();
export function safeDuplicateComment(task:ProcessTask,a:CommentItem,b:CommentItem){
 const at=Date.parse(a.createdAt),bt=Date.parse(b.createdAt);
 return standalone(a)&&standalone(b)&&a.authorId===b.authorId&&a.authorRole===b.authorRole&&duplicateKey(a.content)!==''&&(duplicateKey(a.content)===duplicateKey(b.content)||(cosmeticDuplicateKey(a.content)===cosmeticDuplicateKey(b.content)&&commentSimilarity(a.content,b.content)>=.95))&&Number.isFinite(at)&&Number.isFinite(bt)&&Math.abs(at-bt)<=120000&&!(task.pendings||[]).some(p=>p.description.startsWith('[Gerado por comentário] ')&&cosmeticDuplicateKey(p.description.slice('[Gerado por comentário] '.length))===cosmeticDuplicateKey(a.content))&&!(task.history||[]).some(h=>{const time=Date.parse(h.timestamp);return time>=Math.min(at,bt)&&time<=Math.max(at,bt);});
}
export function auditDuplicateComment(task:ProcessTask,id:string,actor:User){
 const target=task.comments.find(c=>c.id===id);if(!target)return {task,removed:0};
 const candidates=task.comments.filter(c=>c.id===id||safeDuplicateComment(task,target,c)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));
 const retained=candidates[0];let next=task,removed=0;
 for(const c of candidates.slice(1)){if(!safeDuplicateComment(task,retained,c)||!canDeleteProcessComment(c,actor))continue;next=deleteProcessComment(next,c.id,actor);const [audit,...rest]=next.auditLogs;next={...next,auditLogs:[{...audit,action:'Auditoria de comentário duplicado',details:(duplicateKey(retained.content)===duplicateKey(c.content)?'Repetição exata':'Repetição com diferenças de formatação')+' de '+retained.id+'; removido '+c.id+'. Original preservado.'},...rest]};removed++;}
 return {task:next,removed};
}

/** Process-wide audit, always keeping the earliest eligible original. */
export function auditProcessDuplicateComments(task:ProcessTask,actor:User){
 let next=task,removed=0;
 for(const comment of [...task.comments].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))){
  if(!next.comments.some(c=>c.id===comment.id))continue;
  const result=auditDuplicateComment(next,comment.id,actor);next=result.task;removed+=result.removed;
 }
 return {task:next,removed};
}

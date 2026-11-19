#!/usr/bin/env node
/** Read-only validation of the persistent, sanitized defect registry. */
import {readFileSync,existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

export function checkKnownErrors(base=process.cwd()){
 const errors=[], root=resolve(base);
 const safe=(p)=>{
  if(typeof p!=='string'||!p||p.includes('\\')||p.startsWith('/')||p.split('/').includes('..'))return false;
  const full=resolve(root,p);
  return full.startsWith(root+sep)&&existsSync(full);
 };
 let registry;
 try{registry=JSON.parse(readFileSync(resolve(root,'docs/KNOWN_LOGIC_CALCULATION_ERRORS.json'),'utf8'));}
 catch(err){return {errors:['Registro inexistente ou JSON inválido: '+String(err)],registry:null};}
 if(registry.schemaVersion!==1)errors.push('schemaVersion não suportada');
 if(!Array.isArray(registry.entries)||!registry.entries.length)errors.push('Nenhuma ocorrência registrada');
 const ids=new Set();
 for(const entry of registry.entries||[]){
  if(!/^(CALC|LOGIC|SYNC)-\d{3}$/.test(entry.id||''))errors.push('ID inválido: '+String(entry.id));
  if(ids.has(entry.id))errors.push('ID repetido: '+entry.id);ids.add(entry.id);
  if(!registry.statuses?.includes(entry.status))errors.push('Status inválido em '+entry.id);
  for(const field of ['domain','symptom','rootCause','expected','safety']){
   if(typeof entry[field]!=='string'||entry[field].trim().length<(field==='domain'?3:12))errors.push('Campo insuficiente '+field+' em '+entry.id);
  }
  for(const field of ['sources','tests']){
   if(!Array.isArray(entry[field])||entry[field].length===0)errors.push('Sem '+field+' em '+entry.id);
   for(const path of entry[field]||[])if(!safe(path))errors.push('Caminho ausente ou inseguro: '+entry.id+' '+path);
  }
  if(!Array.isArray(entry.relatedPRs)||entry.relatedPRs.some(n=>!Number.isInteger(n)||n<1))errors.push('PRs inválidos em '+entry.id);
  if(/\b(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11}|sk-[A-Za-z0-9]{10,})\b/.test(JSON.stringify(entry)))errors.push('Possível dado pessoal/segredo em '+entry.id);
 }
 return {errors,registry};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {errors,registry}=checkKnownErrors();
 if(errors.length){errors.forEach(error=>console.error('✗ '+error));process.exitCode=1;}
 else console.log('✓ Memória de erros: '+registry.entries.length+' ocorrências, fontes e testes vinculados.');
}

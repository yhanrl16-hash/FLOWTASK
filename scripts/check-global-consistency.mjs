/**
 * Sistema Corrente: verificador estático de contratos e mapa de impacto.
 * Uso: node scripts/check-global-consistency.mjs
 *      node scripts/check-global-consistency.mjs --impact src/components/NotesView.tsx
 *
 * Não muda arquivos nem corrige processos automaticamente.
 */
import {readFileSync,existsSync} from 'node:fs';
import {resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkKnownErrors} from './check-known-errors.mjs';

export function checkGlobalConsistency(base=process.cwd()){
 const errors=[];
 const root=resolve(base);
 const safePath=(name)=>{
  const full=resolve(root,name);
  if(full!==root&&!full.startsWith(root+sep)){errors.push('Caminho fora do repositório: '+name);return null;}
  return full;
 };
 const get=(name)=>{
  const path=safePath(name);if(!path)return '';
  if(!existsSync(path)){errors.push('Arquivo ausente: '+name);return '';}
  try{return readFileSync(path,'utf8');}catch{errors.push('Não foi possível ler: '+name);return '';}
 };
 const known=checkKnownErrors(base);
 errors.push(...known.errors.map(message=>'Memória de erros: '+message));
 const manifestText=get('docs/CONSISTENCY_MAP.json');
 let manifest;
 try{manifest=JSON.parse(manifestText);}catch{errors.push('Mapa de consistência inválido.');return {errors,manifest:null};}
 if(manifest.mode!=='corrente'||manifest.version!==1)errors.push('Sistema Corrente com versão desconhecida.');
 if(!Array.isArray(manifest.domains)||manifest.domains.length<4)errors.push('Mapa de domínios incompleto.');
 const ids=new Set();
 for(const domain of manifest.domains||[]){
  if(!domain.id||ids.has(domain.id))errors.push('Domínio duplicado ou sem ID.');
  ids.add(domain.id);
  for(const path of [...(domain.sources||[]),...(domain.consumers||[])])get(path);
  for(const marker of domain.markers||[]){
   const source=get(marker.path);
   if(!source.includes(marker.contains))errors.push('Contrato de '+domain.id+' não encontrado em '+marker.path+': '+marker.contains);
  }
 }
 for(const path of [...(manifest.requiredInstructions||[]),...(manifest.requiredChecks||[]),...(manifest.documentation||[])])get(path);
 for(const path of ['AGENTS.md','CLAUDE.md','GEMINI.md','.github/copilot-instructions.md']){
  const instructions=get(path);
  if(!instructions.includes('MODO_CORRENTE.md'))errors.push('Ponteiro ao Sistema Corrente ausente em '+path);
  if(!instructions.includes('REGISTRO_ERROS_LOGICA_CALCULO.md'))errors.push('Ponteiro à Memória de Erros ausente em '+path);
 }
 const notes=get('src/components/NotesView.tsx');
 if(/style=\{\{backgroundColor:validColor\(note\.color\)/.test(notes))
  errors.push('Regressão de cor uniforme: um campo da nota voltou a ter fundo independente.');
 const css=get('src/index.css');
 if(!css.includes('.ft-color-note textarea.ft-note-content')||!css.includes('background:transparent !important;'))
  errors.push('Contrato visual: nota e conteúdo precisam ter um único fundo.');
 const main=get('src/main.tsx');
 if(!main.includes('startGlobalContrastGuard()'))errors.push('O guardião global de contraste não foi iniciado.');
 const packageText=get('package.json');
 if(!packageText.includes('check:consistency'))errors.push('A verificação de consistência não foi conectada ao package.json.');
 return {errors,manifest};
}
const isCli=process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isCli){
 const {errors,manifest}=checkGlobalConsistency();
 if(errors.length){for(const error of errors)console.error('✗ '+error);process.exitCode=1;}
 else console.log('✓ Sistema Corrente: fontes canônicas, consumidores, instruções, notas e contraste verificados.');
 const index=process.argv.indexOf('--impact');
 if(index>=0&&manifest){
  const input=process.argv.slice(index+1).filter(x=>!x.startsWith('--'));
  for(const path of input){
   const affected=manifest.domains.filter(domain=>[...domain.sources,...domain.consumers].includes(path));
   if(!affected.length){console.log('\n'+path+': área não catalogada; procurar importações e adicionar ao mapa quando relevante.');continue;}
   for(const domain of affected){
    console.log('\n'+path+' → '+domain.id+': '+domain.label);
    console.log('Fonte(s): '+domain.sources.join(', '));
    console.log('Verificar: '+domain.consumers.join(', '));
    console.log('Regra: '+domain.instructions);
   }
  }
 }
}

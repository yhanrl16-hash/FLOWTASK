import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assessProcessDuplicate,findDuplicateProcesses,findSimilarProcesses,prepareSimilarProcessSearch,type ProcessIdentityFields} from '../src/utils/processDuplicateGuard';
import {COMPANY_WORKS,COMPANY_WORKS_SETTINGS_KEY} from '../src/services/companyWorks';
import type {ProcessTask} from '../src/types';

// Dados sintéticos: repetição de obras e centenas de registros, como no cadastro.
const existing=Array.from({length:500},(_,i)=>({
 id:'synthetic-'+i,processNumber:'PROC-SYN-'+i,
 enterprise:i%2?'A4':'A5',loteamento:'',clientId:String(9000+i),
 clientName:'Titular teste '+i,clientDoc:'',quadra:String(i),lote:'01',
 currentStageId:'review',history:[],customFields:{Venda:String(8000+i)},
} as unknown as ProcessTask));
const stages=[{id:'review',name:'Conferência'}];
const first=existing[0];
const candidates:ProcessIdentityFields[]=[
 {...first,id:undefined},
 {...first,id:undefined,enterprise:'B1'},
 {...first,id:undefined,customFields:{Venda:'99999'}},
 {...first,id:undefined,customFields:{}},
 {...first,id:undefined,enterprise:'A5 EMPREENDIMENTOS IMOBILIARIOS LTDA'},
 {...first},
 {...existing[22],id:undefined,processNumber:first.processNumber},
];
let reads=0;
const previousStorage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:(key:string)=>{if(key===COMPANY_WORKS_SETTINGS_KEY){reads++;return JSON.stringify(COMPANY_WORKS);}return '1';},
}});
try{
 // Preparar normaliza o catálogo e os processos uma única vez.
 const search=prepareSimilarProcessSearch(existing,stages);
 assert.equal(reads,1,'Uma leitura de catálogo para 500 processos');
 const cached=candidates.map(candidate=>search(candidate));
 assert.equal(reads,1,'Digitação e reaproveitamento da busca não relêem o catálogo');

 // A avaliação completa mantém a semântica, pontuação, ordenação, nome da etapa e motivos.
 for(const [index,candidate] of candidates.entries()){
  const expected=existing.flatMap(task=>{
   if(candidate.id&&candidate.id===task.id)return [];
   const match=assessProcessDuplicate(candidate,task);
   return match?[{task,stageName:'Conferência',...match}]:[];
  }).sort((a,b)=>b.score-a.score||b.matchedFields-a.matchedFields||
   a.task.processNumber.localeCompare(b.task.processNumber));
  assert.deepEqual(cached[index],expected);
 }
 assert.equal(cached[0][0].requiresBlock,true);
 assert.equal(cached[1][0].requiresBlock,false);
 assert.equal(cached[2].filter(match=>match.requiresBlock).length,0);
 assert.equal(cached[5].length,0);
 reads=0;
 assert.deepEqual(findSimilarProcesses(candidates[0],existing,stages),cached[0]);
 assert.equal(reads,1,'A consulta direta também lê o catálogo uma única vez');
 // Uma gravação não pode aceitar uma prévia antiga, caso a lista tenha mudado.
 const unseen={...first,id:'synthetic-new',processNumber:'PROC-NEW',customFields:{Venda:'54321'}} as ProcessTask;
 const input={...unseen,id:undefined,clientId:'99999',clientName:'Titular novo',quadra:'99999'};
 assert.equal(search(input).filter(match=>match.requiresBlock).length,0);
 assert.equal(findDuplicateProcesses(input,[...existing,unseen],stages).length,1);
 // Catálogo novo precisa invalidar a resolução de obras já normalizadas.
 const aliasCandidate={...first,id:undefined,enterprise:'COD-TESTE'};
 const aliases=COMPANY_WORKS.map(row=>row.workCode==='A5'?{...row,loteamento:'Loteamento teste (COD-TESTE)'}:row);
 assert.equal(prepareSimilarProcessSearch(existing,stages,aliases)(aliasCandidate)[0]?.requiresBlock,true);
}finally{
 if(previousStorage)Object.defineProperty(globalThis,'localStorage',previousStorage);
 else Reflect.deleteProperty(globalThis,'localStorage');
}

const modal=readFileSync('src/components/NewProcessModal.tsx','utf8');
assert.match(modal,/useMemo\(\(\)=>prepareSimilarProcessSearch\(existingTasks,stages,workRows\),\[existingTasks,stages,workRows\]\)/);
assert.match(modal,/useDeferredValue\(duplicateAssessmentInput\)/);
assert.match(modal,/duplicatePreviewPending\?'Verificando…'/);
assert.match(modal,/const currentDuplicates=findDuplicateProcesses\(duplicateAssessmentInput,existingTasks,stages\)/);
assert.match(modal,/if\(currentDuplicates.length\)/);
assert.match(modal,/React.memo\(ConfiguredDataLists\)/);
console.log('Cadastro: 500 processos, cache da identidade, equivalência e validação atual no salvamento aprovados.');

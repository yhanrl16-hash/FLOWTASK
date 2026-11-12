/**
 * Run each self-contained regression test in a fresh Node.js process.
 * No Firebase emulator or production credentials are required for these unit tests.
 * Integration tests requiring external resources should be added as separate jobs.
 */
import {appendFileSync,readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const tests=readdirSync('tests').filter(file=>/\.test\.(mjs|ts|tsx)$/.test(file)).sort();
const selected=process.argv.slice(2);
const suite=selected.length?tests.filter(file=>selected.some(filter=>file.includes(filter))):tests;
if(!suite.length){console.error('Nenhum teste encontrado.');process.exit(1);}
const failedTests=[];
for(const test of suite){
 const args=test.endsWith('.mjs')?['tests/'+test]:['--import','tsx','tests/'+test];
 console.log('\n▶ '+test);
 const result=spawnSync(process.execPath,args,{stdio:'inherit',env:process.env});
 if(result.status!==0){
  failedTests.push({test,exitCode:result.status});
  console.error('✗ '+test+' (exit '+result.status+')');
 }
 else console.log('✓ '+test);
}
console.log('\nTestes: '+(suite.length-failedTests.length)+'/'+suite.length+' aprovados.');
if(failedTests.length){
 console.error('\nTESTES REPROVADOS:');
 for(const {test,exitCode} of failedTests){
  console.error(' - tests/'+test+' (exit '+exitCode+')');
  if(process.env.GITHUB_ACTIONS==='true')console.error('::error file=tests/'+test+',title=Teste reprovado::Verifique a falha de '+test+' no log da suíte.');
 }
 if(process.env.GITHUB_STEP_SUMMARY){
  appendFileSync(process.env.GITHUB_STEP_SUMMARY,
   '\n## Testes reprovados\n'+failedTests.map(({test})=>'- `tests/'+test+'`').join('\n')+'\n');
 }
}
process.exitCode=failedTests.length?1:0;

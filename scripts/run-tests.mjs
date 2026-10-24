/**
 * Run each self-contained regression test in a fresh Node.js process.
 * No Firebase emulator or production credentials are required for these unit tests.
 * Integration tests requiring external resources should be added as separate jobs.
 */
import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
const tests=readdirSync('tests').filter(file=>/\.test\.(mjs|ts|tsx)$/.test(file)).sort();
const selected=process.argv.slice(2);
const suite=selected.length?tests.filter(file=>selected.some(filter=>file.includes(filter))):tests;
if(!suite.length){console.error('Nenhum teste encontrado.');process.exit(1);}
let failures=0;
for(const test of suite){
 const args=test.endsWith('.mjs')?['tests/'+test]:['--import','tsx','tests/'+test];
 console.log('\n▶ '+test);
 const result=spawnSync(process.execPath,args,{stdio:'inherit',env:process.env});
 if(result.status!==0){failures++;console.error('✗ '+test+' (exit '+result.status+')');}
 else console.log('✓ '+test);
}
console.log('\nTestes: '+(suite.length-failures)+'/'+suite.length+' aprovados.');
process.exitCode=failures?1:0;

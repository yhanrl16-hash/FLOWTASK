import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkKnownErrors} from '../scripts/check-known-errors.mjs';
const {errors,registry}=checkKnownErrors();
assert.deepEqual(errors,[],'Registro de erros deve permanecer íntegro e rastreável');
assert.ok(registry.entries.length>=10);
for(const path of ['AGENTS.md','CLAUDE.md','GEMINI.md','.github/copilot-instructions.md']){
 assert.match(readFileSync(path,'utf8'),/REGISTRO_ERROS_LOGICA_CALCULO\.md/,'Editor deve receber link para memória: '+path);
}
console.log('Memória de erros: catálogo e instruções de agentes conferidos.');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
// Manual drafts are scoped to the selected process AND comment model.
assert.ok(source.includes("[selected?.id||'no-process',model,id].join(':')"),'Isolamento de rascunho por processo e modelo');
assert.match(source,/useSessionDraftState<Record<string,string>>\(userId,'comment-generator','manualTexts'/);
assert.match(source,/useSessionDraftState<Record<string,boolean>>\(userId,'comment-generator','manualModes'/);
assert.match(source,/effectiveText\('comment',output\)/);
assert.match(source,/onChange=\{event=>updateManual\('comment',event\.target\.value\)\}/);
assert.match(source,/enableManual\('comment',output\)/);
assert.match(source,/disableManual\('comment'\)/);
assert.match(source,/effectiveHistories=histories\.map/);
assert.match(source,/updateManual\(item\.id,event\.target\.value\)/);
assert.match(source,/content:effectiveOutput/);
assert.match(source,/effectiveHistories\.filter\(item=>item\.text\.trim\(\)\)/);
assert.match(source,/copy\(effectiveOutput,'Comentário'\)/);
assert.doesNotMatch(source,/disabled=\{!complete\|\|!onSaveAllGeneratedComments\|\|histories\.some/);
assert.match(source,/manualMode\('comment'\)\?unresolvedManualTokens\.length===0:missingUnique\.length===0/);
console.log('Gerador: textos manuais persistidos por modelo/processo, sem substituir os dados da origem, disponíveis para cópia e salvamento.');

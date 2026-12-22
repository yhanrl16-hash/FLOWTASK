import {test} from 'node:test';
import assert from 'node:assert/strict';
import {originalSystemNoteDefinitions,validateSystemNoteDefinition,duplicateSystemNoteDefinition,restoreSystemNoteDefinition,newSystemNoteDefinition} from '../src/utils/systemNoteDefinitions';
test('quatro notas canônicas, válidas, com IDs preservados e cópias independentes',()=>{
 const notes=originalSystemNoteDefinitions();
 assert.deepEqual(notes.map(n=>n.id),['system-approvals-ready','system-approvals-sent','system-process-correction','system-process-pendings']);
 for(const note of notes)assert.deepEqual(validateSystemNoteDefinition(note),[]);
 notes[0].blocks.length=0;assert.ok(originalSystemNoteDefinitions()[0].blocks.length>0);
});
test('restrições de campos e lista de funções não aceitam campos arbitrários',()=>{
 const notes=originalSystemNoteDefinitions(),sent=notes[1];
 assert.ok(validateSystemNoteDefinition({...sent,blocks:[{kind:'field',field:'folderPath',label:'Caminho'}]}).length);
 assert.ok(validateSystemNoteDefinition({...sent,blocks:[{kind:'field',field:'registrationUser',label:'Autor'}]}).length);
 assert.ok(validateSystemNoteDefinition({...sent,blocks:[{kind:'field',field:'password',label:''}]}).length);
 assert.ok(validateSystemNoteDefinition({...sent,viewRoles:['qualquer']} ).length);
 assert.ok(validateSystemNoteDefinition({...sent,viewRoles:[]} ).length);
 assert.ok(validateSystemNoteDefinition({...sent,color:'url(evil)'}).length);
});
test('duplicar e restaurar não alteram o modelo e nunca ativam a cópia',()=>{
 const source=originalSystemNoteDefinitions()[2],copy=duplicateSystemNoteDefinition(source,'custom-correction',['other']);
 assert.equal(copy.active,false);assert.equal(copy.templateId,source.id);
 copy.blocks.pop();assert.notDeepEqual(copy.blocks,source.blocks);
 assert.deepEqual(restoreSystemNoteDefinition({...source,title:'novo'}),source);
 const restored=restoreSystemNoteDefinition(copy);assert.equal(restored.id,copy.id);assert.equal(restored.active,false);assert.deepEqual(restored.blocks,source.blocks);
 assert.throws(()=>duplicateSystemNoteDefinition(source,'other',['other']));
 assert.throws(()=>restoreSystemNoteDefinition({...copy,templateId:undefined}));
});
test('configurações inválidas são recusadas sem aceitar operadores livres',()=>{
 assert.ok(validateSystemNoteDefinition(null).length);
 const n=originalSystemNoteDefinitions()[0];assert.ok(validateSystemNoteDefinition({...n,purpose:'custom'}).length);
 assert.ok(validateSystemNoteDefinition({...n,conditions:[{field:'clientName',operator:'eval',value:'x'}]}).length);
 assert.ok(validateSystemNoteDefinition({...n,stageIds:['same','same']}).length);
});

test('nova nota nasce como rascunho desativado com acesso mínimo',()=>{
 const draft=newSystemNoteDefinition('custom-a','Nota sintética',[]);
 assert.equal(draft.active,false);assert.deepEqual(draft.viewRoles,['Administrador']);
 assert.deepEqual(validateSystemNoteDefinition(draft),[]);
 assert.throws(()=>newSystemNoteDefinition('custom-a','Duplicada',['custom-a']));
});

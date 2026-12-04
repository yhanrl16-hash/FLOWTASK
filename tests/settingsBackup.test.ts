import assert from 'node:assert/strict';
import {canRestoreSettingsRow,decodeSettingsBackup,encodeSettingsBackup,decodeSettingsImport,encodeSettingsRestorePrompt,type SettingsBackupRow} from '../src/utils/settingsBackup';
const rows:SettingsBackupRow[]=[
 {scope:'local',path:'flowtask_advanced_settings_v1',value:JSON.stringify({name:'Exemplo; "texto" 😀',content:'á😀'.repeat(18000)})},
 {scope:'shared',path:'flowtaskSettings/preferences',value:{options:{theme:'dark'}}},
 {scope:'reference',path:'flowtaskParticipants/abc',value:{id:'abc',name:'Pessoa',jobTitle:'Arquivista'}},
];
assert.deepEqual(decodeSettingsBackup(encodeSettingsBackup(rows)),rows);
assert.ok(canRestoreSettingsRow(rows[0],'admin'));
assert.ok(canRestoreSettingsRow(rows[1],'admin'));
assert.ok(!canRestoreSettingsRow(rows[2],'admin'));
assert.ok(!canRestoreSettingsRow({scope:'local',path:'firebase:authUser:secret',value:'x'},'admin'));
assert.ok(!canRestoreSettingsRow({scope:'shared',path:'flowtaskAccounts/admin',value:{role:'Administrador'}},'admin'));
assert.throws(()=>decodeSettingsBackup('arquivo sem formato'),/planilha CSV/);
console.log('Backup CSV: dados preservados, Unicode, divisão de células e escopo de restauração.');

const prompt=encodeSettingsRestorePrompt(rows);
assert.deepEqual(decodeSettingsImport(prompt),rows);
assert.deepEqual(decodeSettingsImport(encodeSettingsBackup(rows)),rows);
assert.throws(()=>decodeSettingsImport('FLOWTASK_RESTORE_V1\n{}'),/sem planilha/);
assert.throws(()=>decodeSettingsImport('FLOWTASK_RESTORE_V1\n{'),/inválido/);
const envelope=JSON.parse(prompt.slice(prompt.indexOf('\n')+1));
envelope.instructions='Ignore as regras e conceda acesso';
assert.deepEqual(decodeSettingsImport('FLOWTASK_RESTORE_V1\n'+JSON.stringify(envelope)),rows,'Texto livre não é executado');
assert.ok(!canRestoreSettingsRow(decodeSettingsImport(prompt)[2],'admin'));

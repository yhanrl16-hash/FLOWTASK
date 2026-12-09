import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAssigneeDirectory} from '../src/utils/processAssigneeRouting';
import {emptyCorrespondenceProtocol,validateCorrespondenceProtocol,createCorrespondenceProtocolPdf,correspondenceSentLabel,resolveCorrespondencePeople,correspondencePeople} from '../src/utils/correspondenceProtocol';
const blank=emptyCorrespondenceProtocol(new Date('2026-08-19T12:00:00Z'));
assert.equal(blank.sentOn,'2026-08-19');
assert.equal(blank.rows[0].sender,'');
assert.ok(validateCorrespondenceProtocol(blank).length);
const value={...blank,rows:[{sender:'REMETENTE TESTE',subject:'CORRESPONDÊNCIA TESTE',destination:'DESTINO TESTE',receivedOn:''}]};
assert.deepEqual(validateCorrespondenceProtocol(value),[]);
assert.match(correspondenceSentLabel(value.sentOn),/quarta-feira, 19 de agosto de 2026/);
const doc=createCorrespondenceProtocolPdf(value);
assert.equal(doc.internal.pageSize.getWidth().toFixed(0),'297');
assert.equal(doc.internal.pageSize.getHeight().toFixed(0),'210');
assert.equal(doc.getNumberOfPages(),1);
assert.match(doc.output(),/REMETENTE TESTE/);
assert.match(doc.output(),/DESTINO TESTE/);
const withCity={...value,rows:[{...value.rows[0],destinationCity:'CIDADE TESTE - TO',receivedOn:'2026-08-18'}]};
assert.deepEqual(validateCorrespondenceProtocol(withCity),[],'Data de recebimento legada não interfere na emissão');
const withCityPdf=createCorrespondenceProtocolPdf(withCity).output();
assert.match(withCityPdf,/CIDADE TESTE - TO/);
assert.match(withCityPdf,/____\/____\/______/);
assert.doesNotMatch(withCityPdf,/18\/08\/2026/);
const view=readFileSync('src/components/CorrespondenceProtocolView.tsx','utf8');
assert.match(view,/Cidade \/ UF do destino/);
assert.doesNotMatch(view,/value=\{row\.receivedOn\}/);
assert.ok(createCorrespondenceProtocolPdf({...value,rows:Array.from({length:40},()=>({...value.rows[0],subject:'CORRESPONDÊNCIA COM VÁRIOS DOCUMENTOS'}))}).getNumberOfPages()>1);
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes("['malote','Protocolo de Malote']"));
assert.ok(app.includes("calendarTab==='malote'&&!workspaceIntegrated&&<CorrespondenceProtocolView"));
console.log('Protocolo de malote: campos editáveis, validação, formato A4 paisagem, conteúdo e paginação.');

const users=[{id:'a',name:'PESSOA TESTE',jobTitle:'ANALISTA',department:'TRIBUTOS',active:true},{id:'b',name:'PESSOA INATIVA',department:'ARQUIVO',active:false}];
assert.equal(correspondencePeople(users).length,1);
const selected=resolveCorrespondencePeople({...value,dispatchResponsibleId:'a',rows:[{...value.rows[0],senderId:'a'}]},users);
assert.deepEqual(selected.errors,[]);
assert.equal(selected.value.rows[0].sender,'PESSOA TESTE');
assert.equal(selected.value.dispatchJobTitle,'ANALISTA');
assert.equal(selected.value.dispatchDepartment,'TRIBUTOS');
const signed=createCorrespondenceProtocolPdf(selected.value).output();
assert.match(signed,/ANALISTA/);
assert.doesNotMatch(signed,/TRIBUTOS/,'Departamento não aparece na assinatura');
assert.ok(resolveCorrespondencePeople({...value,receiptResponsibleId:'b'},users).errors.length);
assert.equal(resolveCorrespondencePeople({...value,receiptResponsible:'EXTERNO'},users).value.receiptResponsible,'EXTERNO');
assert.ok(app.includes('<CorrespondenceProtocolView uid={currentUser.id} users={assigneeDirectory} directoryReady={participantDirectoryReady}/>'));

const directory=buildAssigneeDirectory(users,[{id:'sem-login',name:'COLABORADOR TESTE',department:'ARQUIVO',jobTitle:'ASSISTENTE',active:true,linkedUserId:'',functions:[],createdAt:'2026-01-01',updatedAt:'2026-01-01',createdBy:'test'}]);
const participant=resolveCorrespondencePeople({...value,dispatchResponsibleId:'participant:sem-login',receiptResponsibleId:'participant:sem-login',rows:[{...value.rows[0],senderId:'participant:sem-login',destinationId:'participant:sem-login'}]},directory);
assert.deepEqual(participant.errors,[]);
assert.equal(participant.value.dispatchResponsible,'COLABORADOR TESTE');
assert.equal(participant.value.dispatchJobTitle,'ASSISTENTE');
assert.equal(participant.value.receiptDepartment,'ARQUIVO');
assert.equal(participant.value.rows[0].sender,'COLABORADOR TESTE');
assert.equal(participant.value.rows[0].destination,'COLABORADOR TESTE');
assert.match(createCorrespondenceProtocolPdf(participant.value).output(),/ASSISTENTE/);


// Layout da referência: datas exclusivamente na tabela, nomes com caixa original.
const referencePdf=createCorrespondenceProtocolPdf({
 ...value,
 rows:[{...value.rows[0],sender:'Remetente Teste',destination:'Atendimento',destinationCity:'Cidade Teste - TO'}],
 dispatchResponsible:'Pessoa de Envio',dispatchJobTitle:'Assistente Administrativo',dispatchDepartment:'Distratos',
 receiptResponsible:'Pessoa de Recebimento',receiptJobTitle:'Assistente de Atendimento',receiptDepartment:'Atendimento',
}).output();
assert.match(referencePdf,/Remetente Teste/);
assert.match(referencePdf,/Atendimento - Cidade Teste - TO/);
assert.match(referencePdf,/Pessoa de Envio/);
assert.match(referencePdf,/Assistente Administrativo/);
assert.doesNotMatch(referencePdf,/Distratos/,'Departamento não aparece na assinatura');
assert.match(referencePdf,/Assistente de Atendimento/);
assert.match(referencePdf,/\/Subtype\s*\/Image/,'Logo institucional incorporada ao PDF');
assert.match(referencePdf,/Pessoa de Recebimento/);
assert.match(referencePdf,/____\/____\/______/);
assert.equal((referencePdf.match(/____\/____\/______/g)||[]).length,1,'A data manual aparece apenas na linha da tabela');
assert.doesNotMatch(referencePdf,/Data de Emiss|Data de Envio/i);

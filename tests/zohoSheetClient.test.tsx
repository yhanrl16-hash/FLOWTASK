import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {extractZohoResourceId} from '../src/services/zohoSheet';
import {ZohoSheetPanel} from '../src/components/ZohoSheetPanel';

const id='abc123def456ghi789';
assert.equal(extractZohoResourceId(id),id);
assert.equal(extractZohoResourceId('https://sheet.zoho.com/sheet/open/'+id+'/sheets/Sheet1'),id);
assert.equal(extractZohoResourceId('https://sheet.zoho.eu/sheet/open/'+id),id);
for(const value of ['https://evil.example/sheet/open/'+id,'https://sheet.zoho.com.evil.example/sheet/open/'+id,
 'http://sheet.zoho.com/sheet/open/'+id,'/sheet/open/'+id,'1','https://sheet.zoho.com/sheet/open/aaa%2Fbbb']){
 assert.throws(()=>extractZohoResourceId(value),value);
}
const html=renderToStaticMarkup(<ZohoSheetPanel currentUserId="test-uid"/>);
assert.ok(html.includes('Zoho Sheet — OAuth 2.0'));
assert.ok(html.includes('atualização de etapa'));
assert.ok(readFileSync('src/components/ZohoSheetPanel.tsx','utf8').includes('Exportar CSV na estrutura original da Zoho'));
assert.ok(readFileSync('src/services/zohoSheet.ts','utf8').includes("'/api/lookup-key'"));
assert.ok(readFileSync('src/services/zohoProcessLookup.ts','utf8').includes('lookupZohoByKey('),
 'O preenchimento de Venda + Obra deve usar consulta direta pela Chave.');

assert.ok(html.includes('Sincronização automática de alterações'),'Configuração de escrita precisa aparecer na tela de Importação');
assert.ok(html.includes('Ativar edição automática na Zoho'),'A gravação não pode ser habilitada sem ação explícita');
assert.ok(html.includes('Coluna Zoho de Nome do titular'),'Mapeamento por campo deve estar editável');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes('syncZohoEditedProcess(previous,candidate,stages)'),'Edições do processo devem disparar sincronização após Firestore');
assert.ok(app.includes('zohoWriteQueues.current.set(task.id,zohoJob)'),'Edições precisam ser enviadas na ordem do processo');
const workerClient=readFileSync('src/services/zohoSheet.ts','utf8');
assert.ok(workerClient.includes("'/api/update-fields'"),'Cliente deve usar endpoint seguro de gravação por Chave');
assert.ok(html.includes('Verificando'));
assert.ok(!html.includes('name="client_secret"'), 'O formulário não deve solicitar o Client Secret');
assert.ok(!html.includes('access_token'));
console.log('Zoho Sheet: domain-safe link parser and initial UI rendering OK.');

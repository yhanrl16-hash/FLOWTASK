import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveZohoMappingForTargetWrite} from '../src/services/sharedZohoConfigs';
import {validateZohoEditSetting} from '../src/services/zohoEditSync';
import type {ZohoEditSetting} from '../src/services/zohoEditSync';

const category='Distrato Unilateral';
const saved:ZohoEditSetting={
 category,enabled:true,
 columns:{clientName:'NOME DO CLIENTE',clientId:'CÓD. CLIENTE',loteamento:'LOTEAMENTO',quadra:'QUADRA'},
 financialColumns:{'adminCancellationData.iptuPendingAmount':'IPTU VALOR CADASTRADO'}
};
const oldCache:ZohoEditSetting={category,enabled:false,columns:{}};
assert.deepEqual(resolveZohoMappingForTargetWrite(category,saved,oldCache),saved,
 'Salvar ou remover o link nunca pode trocar o mapeamento remoto pelo cache vazio');
assert.deepEqual(resolveZohoMappingForTargetWrite(category,null,saved),saved,
 'O primeiro vínculo deve aceitar a configuração atual quando ainda não existe documento');
assert.throws(()=>resolveZohoMappingForTargetWrite(category,{...saved,category:'Distrato Bilateral'},oldCache),
 /Mapeamento remoto inválido/,
 'Mapeamentos de outras categorias nunca podem substituir o vínculo atual');
assert.throws(()=>validateZohoEditSetting({...saved,columns:{clientName:'NOME',clientId:'NOME'}}),
 /mesma coluna Zoho/,
 'Colunas duplicadas devem ser bloqueadas antes de gravar no Firestore');
assert.throws(()=>validateZohoEditSetting({...saved,columns:{clientName:'CHAVE'}}),
 /inválida ou protegida/,
 'Proteção de colunas de identidade permanece ativa');
const panel=readFileSync('src/components/ZohoSheetPanel.tsx','utf8');
const shared=readFileSync('src/services/sharedZohoConfigs.ts','utf8');
assert.match(panel,/if\(!editDirtyRef\.current&&!savingRef\.current\)/,
 'Snapshot externo não pode apagar valores ainda digitados');
assert.match(panel,/if\(!targetDirtyRef\.current&&!savingRef\.current\)/,
 'Snapshot externo não pode apagar link ainda digitado');
assert.match(panel,/const setting=normalizedSetting\(\)/,
 'Salvar usa o mapeamento exibido no formulário');
assert.match(panel,/const persistedSetting=editDirty[\s\S]*saveSharedZohoConfig/,
 'Salvar vínculo com alterações de campos deve confirmar tudo junto');
assert.match(panel,/saveSharedZohoMapping\(activeCategory as ZohoCategory,setting,currentUserId\)/,
 'Salvar mapeamento deve preservar o vínculo atual no Firestore');
assert.match(panel,/saveSharedZohoTarget\(activeCategory as ZohoCategory,null,currentUserId,normalizedSetting\(\)\)/,
 'Remover vínculo deve preservar os campos já configurados');
assert.match(shared,/runTransaction\(accessDb,async transaction=>/,
 'Gravações parciais usam transação para proteger atualizações simultâneas');
assert.doesNotMatch(panel,/setting:getZohoEditSetting\(activeCategory\)/,
 'Nunca gravar cache desatualizado sobre o mapeamento salvo');
console.log('Zoho: mapeamentos preservados no vínculo, rascunhos protegidos e escrita transacional verificados.');

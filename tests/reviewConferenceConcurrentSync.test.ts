import assert from 'node:assert/strict';
import {reconcileProcessFields,ProcessFieldConflictError} from '../src/utils/processFieldReconciliation';
import {adminChangesConfirmed} from '../src/utils/adminSaveConfirmation';

const rule=(id:string,checked=false,notes='')=>({id,title:id,description:'Regra de conferência',checked,notes});
const doc=(id:string,checked=false)=>({id,name:id,checked});
const block=(code:string,status='nao_verificado')=>({code,label:code,description:'',checked:false,status});
const wrap=(rules:unknown[],documents:unknown[]=[],clientBlocks:unknown[]=[])=>({
 adminCancellationData:{conferenceData:{rules,documents,clientBlocks}}
});
const rows=(obj:ReturnType<typeof wrap>)=>obj.adminCancellationData.conferenceData;

{
 const before=wrap([rule('conf-1'),rule('conf-2')]);
 const local=wrap([rule('conf-1',true),rule('conf-2')]);
 const remote=wrap([rule('conf-1'),rule('conf-2',true)]);
 const merged=reconcileProcessFields(before,local,remote);
 assert.deepEqual(rows(merged).rules,[rule('conf-1',true),rule('conf-2',true)],
  'Alterações em regras diferentes devem coexistir');
 assert.equal(adminChangesConfirmed(before.adminCancellationData,local.adminCancellationData,merged.adminCancellationData),true,
  'Confirmação precisa reconhecer somente o item editado localmente');
}
{
 const before=wrap([rule('conf-1')]);
 const local=wrap([rule('conf-1',true)]);
 const remote=wrap([rule('conf-1',false,'Anotação remota')]);
 const merged=reconcileProcessFields(before,local,remote);
 assert.deepEqual(rows(merged).rules,[rule('conf-1',true,'Anotação remota')],
  'Campos diferentes da mesma regra podem ser conciliados');
}
{
 const before=wrap([rule('conf-1',false,'')]);
 const local=wrap([rule('conf-1',false,'Minha anotação')]);
 const remote=wrap([rule('conf-1',false,'Outra anotação')]);
 assert.throws(()=>reconcileProcessFields(before,local,remote),
  (error:unknown)=>error instanceof ProcessFieldConflictError&&
  error.field==='adminCancellationData.conferenceData.rules.conf-1.notes',
  'Mesmo campo alterado de forma diferente exige intervenção');
 assert.equal(adminChangesConfirmed(before.adminCancellationData,local.adminCancellationData,remote.adminCancellationData),false,
  'Conflito do mesmo campo jamais deve confirmar a gravação');
}
{
 const before=wrap([rule('conf-1')],[doc('doc-1')],[block('11')]);
 const local=wrap([rule('conf-1')],[doc('doc-1',true)],[block('11')]);
 const remote=wrap([rule('conf-1')],[doc('doc-1')],[block('11','liberado')]);
 const merged=reconcileProcessFields(before,local,remote);
 assert.equal((rows(merged).documents[0] as ReturnType<typeof doc>).checked,true);
 assert.equal((rows(merged).clientBlocks[0] as ReturnType<typeof block>).status,'liberado');
}
{
 const before=wrap([rule('conf-1')]);
 const local=wrap([rule('conf-1'),rule('conf-2',true)]);
 const remote=wrap([rule('conf-1'),rule('conf-3',true)]);
 const merged=reconcileProcessFields(before,local,remote);
 assert.deepEqual((rows(merged).rules as {id:string}[]).map(item=>item.id),['conf-1','conf-3','conf-2'],
  'Inclusões simultâneas independentes mantêm a ordem do servidor');
}
{
 const before=wrap([rule('conf-1'),rule('conf-2')]);
 const local=wrap([rule('conf-2')]);
 const remote=wrap([rule('conf-1',true),rule('conf-2')]);
 assert.throws(()=>reconcileProcessFields(before,local,remote),ProcessFieldConflictError,
  'Exclusão local nunca pode apagar alteração remota');
}
{
 const before=wrap([rule('conf-1')]);
 const unchanged=wrap([rule('conf-1')]);
 const remote=wrap([rule('conf-1',true)]);
 assert.equal(adminChangesConfirmed(before.adminCancellationData,unchanged.adminCancellationData,remote.adminCancellationData),true,
  'Campos sem alterações locais não bloqueiam confirmação');
}
{
 const before={refundDeductions:[{amount:10}]};
 const requested={refundDeductions:[{amount:20}]};
 const remote={refundDeductions:[{amount:15}]};
 assert.throws(()=>reconcileProcessFields(before,requested,remote),ProcessFieldConflictError,
  'Financeiro sem IDs permanece atômico');
 assert.equal(adminChangesConfirmed(before,requested,remote),false);
}
console.log('Conflitos de revisão por item, mudanças simultâneas, inclusões e proteção financeira: OK.');

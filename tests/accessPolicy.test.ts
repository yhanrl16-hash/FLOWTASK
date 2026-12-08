import assert from 'node:assert/strict';
import {canAccess,validateAccount,normalizeEmail,INITIAL_ADMIN_EMAIL,INITIAL_DEPARTMENTS} from '../src/services/accessPolicy';
import type {AccountProfile} from '../src/services/accessPolicy';
const departments=[{id:'initial-0',name:'Gestão Geral',active:true},{id:'fin',name:'Financeiro',active:false}];
const user:AccountProfile={id:'qa',name:'Teste',email:'teste@example.com',role:'Responsável',department:'Gestão Geral',departmentId:'initial-0',active:true,avatar:'',createdAt:'2026-10-19',updatedAt:'2026-10-19'};
assert.equal(normalizeEmail('  TESTE@Example.com '),'teste@example.com');assert.equal(canAccess(user,true,departments),true);
assert.equal(canAccess(null,true,departments),false);assert.equal(canAccess(user,false,departments),false);assert.equal(canAccess({...user,active:false},true,departments),false);
assert.equal(canAccess({...user,department:'Financeiro',departmentId:'fin'},true,departments),false);assert.equal(canAccess({...user,departmentId:'missing'},true,departments),false);
assert.doesNotThrow(()=>validateAccount(user,departments));assert.throws(()=>validateAccount({...user,email:'inválido'},departments));assert.throws(()=>validateAccount({...user,role:'Root' as any},departments));assert.throws(()=>validateAccount({...user,department:'Financeiro'},departments));
assert.equal(INITIAL_ADMIN_EMAIL,'yhanrl16@gmail.com');assert.ok(INITIAL_DEPARTMENTS.includes('Jurídico'));assert.ok(INITIAL_DEPARTMENTS.includes('Financeiro & Contas a Pagar'));
console.log('Política de acesso: e-mail normalizado, usuário ativo, verificação, departamento ativo, perfis e validação de cadastro: OK. Não substitui testes das regras no emulador Firebase.');

import {validateDepartmentName,selectableDepartments,departmentProtected} from '../src/services/accessPolicy';
assert.equal(validateDepartmentName('  Novo   setor ',departments),'Novo setor');
assert.throws(()=>validateDepartmentName(' gestão geral ',departments));
assert.equal(validateDepartmentName('Gestão Geral',departments,'initial-0'),'Gestão Geral');
assert.deepEqual(selectableDepartments([...departments,{id:'deleted',name:'Excluído',active:false,deletedAt:'2026-12-08'}]).map(d=>d.id),['initial-0']);
assert.equal(departmentProtected(departments[0],[]),true);

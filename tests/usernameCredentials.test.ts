import assert from 'node:assert/strict';
import {normalizeUsername,usernameAuthEmail,usernameFromAuthEmail,strongUsernamePassword,validUsername} from '../src/utils/usernameCredentials';

assert.equal(normalizeUsername('  João  '),'joão');
assert.equal(usernameAuthEmail('  ANA_SILVA  '),'ftu-ana_silva@login.flowtask.invalid');
assert.equal(usernameFromAuthEmail('ftu-ana_silva@login.flowtask.invalid'),'ana_silva');
assert.equal(usernameFromAuthEmail('normal@example.com'),null);
assert.equal(usernameFromAuthEmail('FTU-ANA_SILVA@LOGIN.FLOWTASK.INVALID'),'ana_silva');
for(const value of ['abc','1abc','ana.silva','áaaa','nome com espaço','a'.repeat(33),'']) {
 assert.equal(validUsername(value),false,value);
 assert.throws(()=>usernameAuthEmail(value));
}
assert.equal(validUsername('joao-2026'),true);
assert.equal(strongUsernamePassword('Abcdefgh!123'),true);
for(const password of ['abcdefgh123!','ABCDEFGH123!','Abcdefghijk!','Abcdefgh1234','Ab1!','Abcdefgh123!'.repeat(15)]){
 assert.equal(strongUsernamePassword(password),false,'senha deve respeitar os requisitos: '+password.slice(0,12));
}
console.log('Login por usuário: normalização, identificador interno e senha forte OK.');

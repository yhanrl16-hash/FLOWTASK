import assert from 'node:assert/strict';
import {settings,testMessage,send,message} from '../functions/judicialMail.cjs';
const route={to:'a@example.org',cc:'A@example.org; b@example.org',bcc:'b@example.org,c@example.org'};
const config=settings({hour:8,enabled:false,subject:'Conferência',instructions:'Orientação de exemplo',routes:{10:route,1:route}});
assert.throws(()=>settings({hour:8,routes:{10:{to:'incorreto'}}}));
assert.throws(()=>settings({hour:8,routes:{10:{cc:route.to}}}));
assert.deepEqual(config.routes[10],{to:['a@example.org'],cc:['b@example.org'],bcc:['c@example.org']});
assert.equal(config.enabled,false);
assert.equal(config.routes[3],undefined);
const sample=testMessage(config,1,new Date('2027-01-01T01:00:00Z'));
assert.match(sample.subject,/^\[TESTE\].*Conferência.*01\/01\/2027/);
assert.match(sample.text,/Dados fictícios/);
assert.match(sample.text,/acionem imediatamente/);
assert.match(sample.text,/Orientação de exemplo/);
assert.doesNotMatch(sample.text,/c@example.org/);
assert.match(message(config,{}, {date:'2027-01-05',days:5,approved:true,amountCents:100}).text,/Providenciem a abertura/);
const original=globalThis.fetch;
try {
 globalThis.fetch=async (_,init)=>{
   const payload=JSON.parse(init.body);
   assert.deepEqual(payload.cc,config.routes[1].cc);
   assert.deepEqual(payload.bcc,config.routes[1].bcc);
   assert.equal(init.headers['Idempotency-Key'],'teste');
   return Response.json({id:'simulado'});
 };
 await send('ficticia','teste@example.org',config.routes[1],sample,'teste');
 globalThis.fetch=async()=>new Response('',{status:429});
 await assert.rejects(send('ficticia','teste@example.org',config.routes[1],sample,'teste'));
}finally{globalThis.fetch=original;}

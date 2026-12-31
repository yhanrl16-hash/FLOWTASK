import assert from 'node:assert/strict';
import {batchMessage,settings,testMessage,send,message} from '../functions/judicialMail.cjs';
const route={to:'a@example.org',cc:'A@example.org; b@example.org',bcc:'b@example.org,c@example.org'};
const config=settings({hour:8,enabled:false,subject:'Conferência',instructions:'Orientação de exemplo',routes:{10:route,1:route}});
assert.throws(()=>settings({hour:8,routes:{10:{to:'incorreto'}}}));
assert.throws(()=>settings({hour:8,routes:{10:{cc:route.to}}}));
assert.deepEqual(config.routes[10],{to:['a@example.org'],cc:['b@example.org'],bcc:['c@example.org']});
assert.equal(config.enabled,false);
assert.equal(config.routes[3],undefined);
const sample=testMessage(config,1,new Date('2027-01-01T01:00:00Z'));
assert.match(sample.subject,/^\[TESTE\].*Conferência.*01\/01\/2027/);
const now=new Date('2027-01-01T01:00:00Z');
const task={processNumber:'DEMO-001',enterprise:'Obra de exemplo',loteamento:'Loteamento de exemplo',quadra:'01',lote:'02',sublote:'A',clientName:'Cliente fictício'};
const row={date:'2027-01-01',days:1,amountCents:125000,purpose:'Restituição do requerente',parcel:'1/3',approved:false};
const marked=official=>({...official,subject:'[TESTE] '+official.subject});
assert.deepEqual(sample,marked(message(config,task,row,now)));
const first={task,row},later={task,row:{...row,date:'2027-01-30',days:30,approved:true}};
for(const items of [[first],[later],[first,{task,row:{...row,days:3,date:'2027-01-03'}}],[later,first]]){
  const official=batchMessage(config,items,now);
  assert.deepEqual(batchMessage(config,items,now,true),marked(official));
}
assert.match(batchMessage(config,[later,first],now,true).text,/01\/01\/2027 a 30\/01\/2027/);
assert.match(batchMessage(config,[{task,row:{...row,date:'2026-12-30',days:-1}}],now,true).text,/há 1 dia/);
assert.match(sample.text,/verificação imediata/);
assert.match(sample.text,/Orientação de exemplo/);
assert.doesNotMatch(sample.text,/c@example.org/);
assert.match(message(config,{}, {date:'2027-01-05',days:5,approved:true,amountCents:100}).text,/Com a aprovação registrada/);
let payload;
const mail={getRemainingDailyQuota:()=>3,sendEmail:options=>{payload=options;}};
send(mail,config.routes[1],sample);
assert.equal(payload.cc,'b@example.org');
assert.equal(payload.bcc,'c@example.org');
assert.equal(payload.to,'a@example.org');
assert.equal(payload.body,sample.text);
assert.throws(()=>send({...mail,getRemainingDailyQuota:()=>2},config.routes[1],sample),/Cota/);

const final=testMessage({...config,subject:'[FLOWTASK] Pagamento judicial pendente',instructions:'<script>teste</script>'},10,new Date('2027-01-05T11:00:00Z'));
assert.equal(final.subject,'[TESTE] EXTREMA IMPORTÂNCIA | Pagamento Judicial Pendente | 15/01/2027 | DEMO-001');
assert.ok(final.html.includes('&lt;script&gt;'));
assert.match(final.html,/<table/);
assert.match(final.text,/Prezados, bom dia!/);
for(const body of [final.text,final.html]){
  assert.equal(body.match(/flowtask/gi).length,1);
  assert.match(body,/Planilha do Zoho Mail/);
  assert.match(body,/01\/03/);
  assert.match(body,/© 2027 Yhan Lopes/);
  assert.match(body,/atualização do status/);
}
for(const invalid of [{minute:60},{minute:-1},{frequency:'once'},{startDate:'2027-02-30'}]){
  assert.throws(()=>settings({...invalid,hour:9,routes:{10:route}}));
}

const properties=batchMessage(config,[
  {task:{...task,loteamento:'Jardim & Sol',quadra:'01',lote:'08',sublote:'C'},row},
  {task:{...task,loteamento:'Vista',quadra:'07',lote:'11',sublote:''},row:later.row}
],now);
assert.match(properties.text,/Imóvel: Jardim & Sol • Quadra 01 • Lote 08 • Sublote C/);
assert.match(properties.html,/Jardim &amp; Sol • Quadra 01 • Lote 08 • Sublote C/);
assert.match(properties.text,/PAGAMENTO 2 • 30\/01\/2027[\s\S]+Imóvel: Vista • Quadra 07 • Lote 11/);
assert.equal(properties.text.match(/Sublote/g).length,1);

const {createHash} = require('node:crypto');
const timeZone = 'America/Araguaina';
const hourAt = now => Number(new Intl.DateTimeFormat('pt-BR',{timeZone,hour:'2-digit',hourCycle:'h23'}).format(now));
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fields = ['to','cc','bcc'];
function recipients(input) {
  const seen = new Set(), result = {};
  for (const field of fields) {
    const list = String(input[field] || '').toLowerCase().split(/[,;\s]+/).filter(Boolean);
    result[field] = list.filter(address => {
      if (address.length > 254 || !/^[a-z0-9_+%.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(address)) throw Error('Endereço inválido.');
      if (seen.has(address)) return false;
      seen.add(address);
      return true;
    });
  }
  if (!result.to.length || seen.size > 50) throw Error('Informe Para e até 50 destinatários no total.');
  return result;
}
function settings(input) {
  const hour = input.hour;
  if (!Number.isInteger(hour) || hour<0 || hour>23) throw Error('Horário inválido.');
  const clean = {enabled:input.enabled===true,hour,subject:String(input.subject||'').trim(),
    instructions:String(input.instructions||'').trim(),routes:{}};
  if (clean.subject.length>100 || /[\r\n]/.test(clean.subject) || clean.instructions.length>1500) throw Error('Revise o assunto e as orientações.');
  for (const day of [10,7,5,3,1]) {
    const route = input.routes?.[day];
    if (day!==10 && !route) continue;
    clean.routes[day]=recipients(route || {});
  }
  return clean;
}
const line = value => String(value||'—').replace(/[\r\n\t]+/g,' ').slice(0,120);
function message(config, task, row) {
  const date = row.date.split('-').reverse().join('/');
  const value = (row.amountCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  const action = row.approved ? 'Providenciem a abertura do processo de pagamento com prioridade.' :
    'Confiram a aprovação. Se estiver pendente, acionem imediatamente os responsáveis para priorizar a liberação e, após a aprovação, providenciem a abertura do processo de pagamento.';
  const subject = '[FLOWTASK] EXTREMA IMPORTÂNCIA | '+(config.subject||'Pagamento judicial pendente')+' | '+date+' | '+line(task.processNumber);
  const text = [
    'Prezados,',
    'O pagamento do acordo judicial está programado para '+date+' (em '+row.days+(row.days===1?' dia':' dias')+'). O número do processo de pagamento ainda não consta no Flowtask.',
    ['Processo Flowtask: '+line(task.processNumber),'Empreendimento: '+line(task.enterprise),'Cliente: '+line(task.clientName),
    row.purpose+' • Parcela '+row.parcel+' • '+value,'Etapa: '+line(row.stage),'Aprovação: '+(row.approved?'registrada':'a conferir')].join('\n'),
    action,'Se o processo de pagamento já foi aberto, registrem imediatamente o número na respectiva parcela do Flowtask. Comuniquem qualquer impedimento ao responsável pelo acordo.',
    config.instructions,'Atenciosamente,\nFlowtask | FIX Urbanismo'
  ].filter(Boolean).join('\n\n');
  return {subject,text};
}
function testMessage(config,day,now=new Date()){
  const date = new Date(Date.parse(now.toLocaleDateString('sv-SE',{timeZone}))+Number(day)*86400000).toISOString().slice(0,10);
  const sample = message(config,{processNumber:'DEMO-001',enterprise:'Obra de exemplo',clientName:'Cliente fictício'},
    {date,days:Number(day),amountCents:125000,purpose:'Restituição do requerente',parcel:'1/3',stage:'Exemplo',approved:false});
  return {subject:'[TESTE] '+sample.subject,text:'TESTE • Dados fictícios. Nenhuma providência é necessária.\n\n'+sample.text};
}
async function send(key, from, route, content, id) {
  const payload={from,...content,headers:{'X-Priority':'1',Importance:'high'}};
  for(const field of fields) if(route[field].length) payload[field]=route[field];
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':id},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)
  });
  if(!response.ok || !(await response.json()).id) throw Error('Falha no envio ('+response.status+')');
}
module.exports={testMessage,settings,message,send,digest,timeZone,hourAt};

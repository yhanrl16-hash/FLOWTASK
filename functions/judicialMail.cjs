const timeZone = 'America/Araguaina';
const hourAt = now => Number(new Intl.DateTimeFormat('pt-BR',{timeZone,hour:'2-digit',hourCycle:'h23'}).format(now));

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
  const minute=input.minute??0, startDate=input.startDate??'', frequency=input.frequency??'daily';
  if(!Number.isInteger(minute)||minute<0||minute>59)throw Error('Minutos inválidos.');
  if(!['daily','once','selected-once'].includes(frequency)||(!startDate&&frequency!=='daily')||
     (startDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(startDate)||!Number.isFinite(Date.parse(startDate))||new Date(startDate).toISOString().slice(0,10)!==startDate)))throw Error('Confira a data do agendamento.');
  const clean = {minute,startDate,frequency,enabled:input.enabled===true,hour,subject:String(input.subject||'').trim(),
    instructions:String(input.instructions||'').trim(),routes:{}};
  if (clean.subject.length>100 || /[\r\n]/.test(clean.subject) || clean.instructions.length>1500) throw Error('Revise o assunto e as orientações.');
  for (const day of [10,7,5,3,1]) {
    const route = input.routes?.[day];
    if (day!==10 && !route) continue;
    clean.routes[day]=recipients(route || {});
  }
  // Uma frequência distinta impede que um executor antigo envie a lista geral.
  if(frequency==='selected-once'){
    const {keys,id}=input.schedule||{};
    if(!Array.isArray(keys)||!keys.length||keys.length>200||new Set(keys).size!==keys.length||
      keys.some(k=>typeof k!=='string'||!/^[a-zA-Z0-9_-]{43}$/.test(k))||
      typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw Error('Selecione de 1 a 200 parcelas válidas.');
    return {...clean,schedule:{id,keys}};
  }
  if(input.schedule!=null)throw Error('Confira a modalidade da programação.');
  return clean;
}
const line = value => String(value||'—').replace(/[\r\n\t]+/g,' ').slice(0,120);
function propertyLabel(task){
  const clean=v=>String(v??'').replace(/\s+/g,' ').trim().slice(0,120);
  const subdivision=clean(task.loteamento)||clean(task.customFields?.['Loteamento cadastrado']);
  const block=clean(task.quadra).replace(/^(?:quadra|qd)\.?\s*/i,'');
  const lot=clean(task.lote).replace(/^(?:lote|lt)\.?\s*/i,'');
  const sub=clean(task.sublote)||clean(task.agreementData?.sublote);
  return [subdivision,'Quadra '+(block||'não informada'),'Lote '+(lot||'não informado'),sub&&'Sublote '+sub].filter(Boolean).join(' • ');
}
function message(config, task, row, now=new Date()) {
  return batchMessage(config,[{task,row}],now);
}
function paymentTerm(days){
  if(days===0)return 'Vence hoje';
  if(days===1)return 'Falta 1 dia';
  if(days<0)return 'Vencido há '+(-days)+(days===-1?' dia':' dias');
  return 'Faltam '+days+' dias';
}
function batchMessage(config,items,now=new Date(),isTest=false) {
  items=[...items].sort((a,b)=>a.row.date.localeCompare(b.row.date));
  const {row,task}=items[0], multi=items.length>1;
  const dates=Array.from(new Set(items.map(i=>i.row.date.split('-').reverse().join('/'))));
  const range=dates.length===1?dates[0]:dates[0]+' a '+dates[dates.length-1];
  const approved=items.every(i=>i.row.approved);
  const date=row.date.split('-').reverse().join('/');
  const hour=hourAt(now);
  const greeting='Prezados, '+(hour<12?'bom dia':hour<18?'boa tarde':'boa noite')+'!';
  const title=String(config.subject||'').replace(/\[?flowtask\]?/gi,'').replace(/^[\s|:-]+|[\s|:-]+$/g,'');
  const subject='EXTREMA IMPORTÂNCIA | '+(!title||/^pagamento judicial pendente$/i.test(title)?'Pagamento Judicial Pendente':title)+' | '+(multi?items.length+' pagamentos | '+range:date+' | '+line(task.processNumber));
  const tables=items.map(({task,row})=>[
    ['Identificação do processo',line(task.processNumber)],['Empreendimento',line(task.enterprise)],
    ['Imóvel',propertyLabel(task)],['Cliente',line(task.clientName)],['Natureza',line(row.purpose)],
    ['Parcela',line(row.parcel).split('/').map(n=>n.padStart(2,'0')).join('/')],
    ['Valor',(row.amountCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})],
    ['Vencimento',row.date.split('-').reverse().join('/')],['Aprovação',row.approved?'Registrada':'A conferir'],['Processo de pagamento','Não informado'],['Prazo para pagamento',paymentTerm(row.days)]
  ]);
  const period=items.every(i=>i.row.days>=0&&i.row.days<=10)
    ?'de hoje até os próximos **10 dias**'
    :(dates.length===1?'em ':'no período de ')+'**'+range+'**';
  const due=row.days<0?'há **'+(-row.days)+(row.days===-1?' dia**':' dias**')
    :row.days===0?'**hoje**':row.days===1?'**amanhã**':'em **'+row.days+' dias**';
  const intro=multi
    ?'Foram identificadas **'+items.length+' primeiras parcelas** de acordos judiciais sem número de processo de pagamento, com vencimentos '+period+'.'
    :'Foi identificado um acordo judicial com pagamento programado para **'+date+'**, com vencimento '+due+', sem a identificação do respectivo número de processo de pagamento.';
  const steps=[
    !approved && 'Considerando a proximidade do vencimento, faz-se necessária a **verificação imediata da situação de aprovação do acordo judicial**. Caso ainda esteja pendente, deverá ser solicitado o devido posicionamento ao responsável pela aprovação, com a prioridade que a situação exige.',
    (approved?'Com a aprovação registrada':'Após a aprovação')+', deverá ser providenciada, **em caráter de extrema urgência, a abertura do processo de pagamento no sistema**.',
    'Caso o processo de pagamento já tenha sido aberto, deverá ser realizado o **registro do respectivo número na Planilha do Zoho Mail, bem como a atualização do status do processo**, garantindo a adequada identificação e o acompanhamento da obrigação.',
    'Ressalta-se a importância do **cumprimento rigoroso do prazo estabelecido**, a fim de evitar eventuais penalidades decorrentes do descumprimento do acordo judicial.',
    String(config.instructions||'').replace(/\bflowtask\b/gi,'sistema')
  ].filter(Boolean);
  const info='INFORMAÇÕES DO PROCESSO', actions='PROVIDÊNCIAS NECESSÁRIAS';
  const sign='Atenciosamente,\n\n**FLOWTASK | Sistema de Gestão de Processos**\nFIX Urbanismo';
  const notice='Esta é uma mensagem automática. Por favor, não responda a este e-mail.';
  const rights='© '+now.toLocaleDateString('pt-BR',{timeZone,year:'numeric'})+' Yhan Lopes. Todos os direitos reservados.';
  const heading=i=>multi?'PAGAMENTO '+(i+1)+' • '+items[i].row.date.split('-').reverse().join('/'):info;
  const text=[greeting,intro,...tables.map((data,i)=>heading(i)+'\n\n'+data.map(pair=>pair.join(': ')).join('\n')),actions,...steps,sign,notice,rights].join('\n\n').replace(/\*\*/g,'');
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const para=s=>'<p>'+esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\n/g,'<br>')+'</p>';
  const table=data=>data.map(([key,v],i)=>'<tr style="background:'+(i%2?'#ffffff':'#eff5fa')+'"><th align="left" style="padding:8px">'+key+'</th><td style="padding:8px">'+(['Imóvel','Valor','Vencimento','Processo de pagamento','Prazo para pagamento'].includes(key)?'<strong>'+esc(v)+'</strong>':esc(v))+'</td></tr>').join('');
  const html='<div style="max-width:660px;font:15px/1.55 Arial,sans-serif;color:#18324a"><strong>'+greeting+'</strong>'+para(intro)+tables.map((data,i)=>'<h3>'+heading(i)+'</h3><table style="border-collapse:collapse;width:100%">'+table(data)+'</table>').join('')+'<h3>'+actions+'</h3>'+steps.map(para).join('')+para(sign)+'<hr><small><em>'+notice+'</em><br>'+rights+'</small></div>';
  return {subject:isTest?'[TESTE] '+subject:subject,text,html};
}
function testMessage(config,day,now=new Date()){
  const date=new Date(Date.parse(now.toLocaleDateString('sv-SE',{timeZone}))+Number(day)*86400000).toISOString().slice(0,10);
  const task={processNumber:'DEMO-001',enterprise:'Obra de exemplo',loteamento:'Loteamento de exemplo',quadra:'01',lote:'02',sublote:'A',clientName:'Cliente fictício'};
  const row={date,days:Number(day),amountCents:125000,purpose:'Restituição do requerente',parcel:'1/3',approved:false};
  return batchMessage(config,[{task,row}],now,true);
}

function send(mail,route,content){
  const count = route.to.length+route.cc.length+route.bcc.length;
  if (mail.getRemainingDailyQuota()<count) throw Error('Cota insuficiente');
  const options = {to:route.to.join(','),name:'FLOWTASK | Não Responda',htmlBody:content.html,subject:content.subject,body:content.text};
  if(route.cc.length) options.cc=route.cc.join(',');
  if(route.bcc.length) options.bcc=route.bcc.join(',');
  mail.sendEmail(options);
}
module.exports={propertyLabel,batchMessage,settings,testMessage,message,send,hourAt};

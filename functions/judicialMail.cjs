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
function message(config, task, row, now=new Date()) {
  const date=row.date.split('-').reverse().join('/');
  const hour=hourAt(now);
  const greeting='Prezados, '+(hour<12?'bom dia':hour<18?'boa tarde':'boa noite')+'!';
  const title=String(config.subject||'').replace(/\[?flowtask\]?/gi,'').replace(/^[\s|:-]+|[\s|:-]+$/g,'');
  const subject='EXTREMA IMPORTÂNCIA | '+(!title||/^pagamento judicial pendente$/i.test(title)?'Pagamento Judicial Pendente':title)+' | '+date+' | '+line(task.processNumber);
  const data=[
    ['Identificação do processo',line(task.processNumber)],['Empreendimento',line(task.enterprise)],
    ['Cliente',line(task.clientName)],['Natureza',line(row.purpose)],
    ['Parcela',line(row.parcel).split('/').map(n=>n.padStart(2,'0')).join('/')],
    ['Valor',(row.amountCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})],
    ['Vencimento',date],['Aprovação',row.approved?'Registrada':'A conferir'],['Processo de pagamento','Não informado']
  ];
  const intro='Foi identificado um acordo judicial com pagamento programado para **'+date+'**, com vencimento '+(row.days===1?'**amanhã**':'em **'+row.days+' dias**')+', sem a identificação do respectivo número de processo de pagamento.';
  const steps=[
    !row.approved && 'Considerando a proximidade do vencimento, faz-se necessária a **verificação imediata da situação de aprovação do acordo judicial**. Caso ainda esteja pendente, deverá ser solicitado o devido posicionamento ao responsável pela aprovação, com a prioridade que a situação exige.',
    (row.approved?'Com a aprovação registrada':'Após a aprovação')+', deverá ser providenciada, **em caráter de extrema urgência, a abertura do processo de pagamento no sistema**.',
    'Caso o processo de pagamento já tenha sido aberto, deverá ser realizado o **registro do respectivo número na Planilha do Zoho Mail, bem como a atualização do status do processo**, garantindo a adequada identificação e o acompanhamento da obrigação.',
    'Ressalta-se a importância do **cumprimento rigoroso do prazo estabelecido**, a fim de evitar eventuais penalidades decorrentes do descumprimento do acordo judicial.',
    String(config.instructions||'').replace(/\bflowtask\b/gi,'sistema')
  ].filter(Boolean);
  const info='INFORMAÇÕES DO PROCESSO', actions='PROVIDÊNCIAS NECESSÁRIAS';
  const sign='Atenciosamente,\n\n**FLOWTASK | Sistema de Gestão de Processos**\nFIX Urbanismo';
  const notice='Esta é uma mensagem automática. Por favor, não responda a este e-mail.';
  const rights='© '+now.toLocaleDateString('pt-BR',{timeZone,year:'numeric'})+' Yhan Lopes. Todos os direitos reservados.';
  const text=[greeting,intro,info,data.map(pair=>pair.join(': ')).join('\n'),actions,...steps,sign,notice,rights].join('\n\n').replace(/\*\*/g,'');
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const para=s=>'<p>'+esc(s).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\n/g,'<br>')+'</p>';
  const table=data.map(([key,v],i)=>'<tr style="background:'+(i%2?'#ffffff':'#eff5fa')+'"><th align="left" style="padding:8px">'+key+'</th><td style="padding:8px">'+(i===5||i===6||i===8?'<strong>'+esc(v)+'</strong>':esc(v))+'</td></tr>').join('');
  const html='<div style="max-width:660px;font:15px/1.55 Arial,sans-serif;color:#18324a"><strong>'+greeting+'</strong>'+para(intro)+'<h3>'+info+'</h3><table style="border-collapse:collapse;width:100%">'+table+'</table><h3>'+actions+'</h3>'+steps.map(para).join('')+para(sign)+'<hr><small><em>'+notice+'</em><br>'+rights+'</small></div>';
  return {subject,text,html};
}
function testMessage(config,day,now=new Date()){
  const date=new Date(Date.parse(now.toLocaleDateString('sv-SE',{timeZone}))+Number(day)*86400000).toISOString().slice(0,10);
  const sample=message(config,{processNumber:'DEMO-001',enterprise:'Obra de exemplo',clientName:'Cliente fictício'},
    {date,days:Number(day),amountCents:125000,purpose:'Restituição do requerente',parcel:'1/3',approved:false},now);
  const alert='TESTE • Dados fictícios. Nenhuma providência é necessária.';
  return {subject:'[TESTE] '+sample.subject,text:alert+'\n\n'+sample.text,html:'<p><strong>'+alert+'</strong></p>'+sample.html};
}

function send(mail,route,content){
  const count = route.to.length+route.cc.length+route.bcc.length;
  if (mail.getRemainingDailyQuota()<count) throw Error('Cota insuficiente');
  const options = {to:route.to.join(','),name:'FLOWTASK | Não Responda',htmlBody:content.html,subject:content.subject,body:content.text};
  if(route.cc.length) options.cc=route.cc.join(',');
  if(route.bcc.length) options.bcc=route.bcc.join(',');
  mail.sendEmail(options);
}
module.exports={settings,testMessage,message,send,hourAt};

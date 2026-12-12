// Server-owned browser scripts. Only a validated numeric CCI may enter the script.
export const PORTAL='https://portonacional.prodataweb.inf.br/sig/app.html#/servicosonline/debito-imovel';
export function parseRange(input){
 const m=String(input??'').trim().match(/^(\d{1,12})(?:\s*[-–]\s*(\d{1,12}))?$/);
 if(!m)return [];const a=Number(m[1]),b=Number(m[2]||m[1]);if(a<1||b<a||b-a+1>500)return [];
 return Array.from({length:b-a+1},(_,i)=>String(a+i));
}
// Keep remote source as literal text: bundlers must not inject helper references into page.evaluate.
const INSPECT_SOURCE=String.raw`function inspect({op,cci}){
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
 const text=e=>(e?.innerText||e?.textContent||'').trim().replace(/\s+/g,' ');
 const visible=e=>!!e?.getClientRects().length&&!e.closest('[hidden],[aria-hidden=true]')&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';
 const enabled=e=>!e.disabled&&!e.readOnly&&!e.closest('[inert],[aria-disabled=true],fieldset:disabled')&&!/(^|[\s_-])disabled($|[\s_-])/.test(String(e.className))&&getComputedStyle(e).pointerEvents!=='none';
 const label=e=>{const linked=[...(e.labels||[])].map(text).join(' ');const aria=e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')?.split(/\s+/).map(id=>text(document.getElementById(id))).join(' ');if(linked||aria)return linked||aria;for(let p=e,i=0;p&&i<4;p=p.parentElement,i++){const prev=p.previousElementSibling;if(prev&&!prev.querySelector('input,button,select')&&text(prev)&&text(prev).length<90)return text(prev);const ls=p.parentElement?.querySelectorAll('label');if(ls?.length===1&&p.parentElement.querySelectorAll('input,select').length===1)return text(ls[0]);}return e.placeholder||e.name||e.id;};
 const controls=[...document.querySelectorAll('button,a,input[type=button],input[type=submit],[role=button]')].filter(visible);
 const buttons=n=>controls.filter(e=>norm(text(e)||e.value||e.title||e.getAttribute('aria-label'))===n&&enabled(e)).filter((e,i,a)=>!a.some(x=>x!==e&&e.contains(x)));
 const point=e=>{e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect(),x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;const hit=document.elementFromPoint(x,y);return hit&&e.contains(hit)?{x,y}:null;};
 const leaves=[...document.querySelectorAll('body *')].filter(e=>visible(e)&&!['SCRIPT','STYLE','INPUT','SELECT','TEXTAREA','SVG','PATH'].includes(e.tagName)&&text(e)&&text(e).length<180&&![...e.children].some(c=>visible(c)&&text(c))).map(e=>({e,v:text(e),n:norm(text(e)),r:e.getBoundingClientRect()}));
 const blocked=[...document.querySelectorAll('input[type=password]')].some(visible)||location.origin!=='https://portonacional.prodataweb.inf.br'||[...document.querySelectorAll('iframe[src*=captcha],.g-recaptcha,.h-captcha,[data-sitekey]')].some(visible)||leaves.some(f=>/^(acesso (negado|bloqueado)|sessao expirada|sua sessao expirou|limite de consultas(?: atingido)?|too many requests|captcha obrigatorio|verifique que voce nao e um robo)[.!]?$/.test(f.n));
 const loading=[...document.querySelectorAll('[aria-busy=true],.loading,.spinner,.loading-mask,.k-loading-mask,.blockUI')].some(visible);
 if(blocked)return {blocked:true,loading};
 const fields=[...document.querySelectorAll('input:not([type=hidden]):not([type=button]):not([type=submit])')].filter(e=>visible(e)&&enabled(e)&&/^(codigo do imovel(?:\s*\(cci\))?|cci)\s*[:*]?$/.test(norm(label(e))));
 const search=buttons('pesquisar'),show=buttons('exibir debitos');
 const blue=e=>[e,...e.querySelectorAll('span,div')].some(x=>{const a=getComputedStyle(x).backgroundColor.match(/[\d.]+/g)?.map(Number);return a?.length>=3&&(a.length<4||a[3]>=.5)&&a[2]>=100&&a[2]-a[0]>=35&&a[2]-a[1]>=12&&a[1]-a[0]>=10;});
 const cciHeaders=leaves.filter(f=>/^(cci|codigo do imovel(?: \(cci\))?)$/.test(f.n));
 const candidates=leaves.filter(f=>/^\d+$/.test(f.v)&&Number(f.v)===Number(cci)&&cciHeaders.some(h=>f.r.top>h.r.bottom&&Math.abs(f.r.left-h.r.left)<65));
 const notFound=leaves.some(f=>/^(nenhum (imovel|registro|resultado)( foi)? (encontrado|localizado)|imovel nao (encontrado|localizado)|nenhum registro encontrado)[.!]?$/.test(f.n));
 const selected=show.length===1&&blue(show[0]);
 if(op==='form')return {loading,field:fields.length===1?point(fields[0]):null,search:search.length===1?point(search[0]):null,fieldCount:fields.length,searchCount:search.length};
 if(op==='search')return {loading,search:search.length===1&&fields.length===1&&Number(fields[0].value)===Number(cci)?point(search[0]):null};
 // Only use the matched CCI cell and cells on the same visual row. Never guess another property.
 if(op==='result'){
  const candidate=candidates.length===1?candidates[0]:null;
  const property={CCI:cci};
  if(candidate){
   const head=cciHeaders.filter(h=>candidate.r.top>h.r.bottom&&Math.abs(candidate.r.left-h.r.left)<65).sort((a,b)=>b.r.top-a.r.top)[0];
   const kinds={'cci':'CCI','ccp':'CCP','inscricao':'Inscrição imobiliária','inscricao imobiliaria':'Inscrição imobiliária','numero de inscricao':'Inscrição imobiliária','quadra':'Quadra','lote':'Lote','bairro':'Bairro','logradouro':'Logradouro','numero':'Número','complemento':'Complemento','edificio':'Edifício','cep':'CEP','endereco':'Endereço'};
   const hs=leaves.filter(f=>Math.abs(f.r.top-head.r.top)<16).sort((a,b)=>a.r.left-b.r.left);
   const same=leaves.filter(f=>Math.abs((f.r.top+f.r.bottom-candidate.r.top-candidate.r.bottom)/2)<10);
   for(let i=0;i<hs.length;i++){const h=hs[i],k=kinds[h.n];if(!k||k==='CCI')continue;const v=same.filter(f=>f.r.left>=h.r.left-12&&f.r.left<(hs[i+1]?.r.left??h.r.left+140)-3).sort((a,b)=>a.r.left-b.r.left).map(f=>f.v).join(' ');if(v)property[k]=v.slice(0,160);}
   const points=[candidate,...same.filter(f=>f!==candidate&&f.r.left>=head.r.left&&f.r.left<head.r.left+330)].slice(0,5).map(f=>point(f.e)).filter(Boolean);
   return {loading,matches:1,selected,show:selected?point(show[0]):null,points,property};
  }
  return {loading,matches:candidates.length,notFound,selected:false,points:[]};
 }
 if(op==='debt'){
  const kind=n=>/^duam\b/.test(n)?'DUAM':/^exerc|^ano\b/.test(n)?'Exercício':/^receita|^tributo/.test(n)?'Receita':/^parcela|^cota/.test(n)?'Parcela':/^vencimento/.test(n)?'Vencimento':/^processo em exec/.test(n)?'Processo em execução':/^valor (?:do )?debito|^valor atualizado|^valor a pagar/.test(n)?'Valor débito':/^desconto/.test(n)?'Desconto':null;
  const required=['DUAM','Exercício','Receita','Parcela','Vencimento','Valor débito'];
  const fragments=[];
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=walker.nextNode();n;n=walker.nextNode()){const e=n.parentElement,v=n.textContent.trim().replace(/\s+/g,' ');if(!v||v.length>180||!visible(e)||e.closest('script,style,select,textarea,svg'))continue;const rr=document.createRange();rr.selectNodeContents(n);const r=rr.getBoundingClientRect();if(r.width>0&&r.height>0)fragments.push({e,v,r,cy:(r.top+r.bottom)/2,k:kind(norm(v))||kind(norm(e.title))});}
  const rows=[],headers=new Set();let partial=0,grid=false,gridCount=0,expectedRows=null;
  for(const a of fragments.filter(f=>f.k==='DUAM')){
   const hs=fragments.filter(f=>f.k&&Math.abs(f.cy-a.cy)<22&&f.r.left>=a.r.left-4).sort((x,y)=>x.r.left-y.r.left).filter((f,i,all)=>all.findIndex(x=>x.k===f.k)===i);
   if(!required.slice(0,5).every(k=>hs.some(h=>h.k===k)))continue;
   grid=true;gridCount++;
   const container=a.e.closest('[role=grid],[role=table]');
   const headerRow=a.e.closest('[role=row]');
   // ARIA rowcount includes header rows. Require an explicit first header row and a single grid.
   if(container&&headerRow?.getAttribute('aria-rowindex')==='1'&&headerRow.querySelector('[role=columnheader]')){
    const n=Number(container.getAttribute('aria-rowcount'));if(Number.isInteger(n)&&n>=1)expectedRows=n-1;
   }
   hs.forEach(h=>headers.add(h.k));const endY=fragments.filter(f=>f.k==='DUAM'&&f.cy>a.cy+22).sort((x,y)=>x.cy-y.cy)[0]?.cy??Infinity;
   const cell=(i,y)=>fragments.filter(f=>Math.abs(f.cy-y)<10&&f.r.left>=hs[i].r.left-15&&f.r.left<(hs[i+1]?.r.left??hs[i].r.left+180)-3).sort((x,y)=>x.r.left-y.r.left).map(f=>f.v).join(' ');
   for(const d of fragments.filter(f=>f.cy>a.cy+12&&f.cy<endY&&/^\d{4,20}$/.test(f.v)&&Math.abs(f.r.left-a.r.left)<45)){
    const row={};hs.forEach((h,i)=>row[h.k]=cell(i,d.cy));
    if(row.DUAM!==d.v||!/^\d{4}$/.test(row['Exercício']||'')||!row.Receita||!/^(unica|cota unica|\d+(?:\s*\/\s*\d+)?)$/.test(norm(row.Parcela))||!/^\d{2}\/\d{2}\/\d{4}$/.test(row.Vencimento||''))continue;
    if(!/^(?:R\$\s*)?\d[\d.]*,\d{2}$/.test(row['Valor débito']||'')){row['Valor débito']='';partial++;}
    if(!rows.some(r=>r.DUAM===row.DUAM&&r.Parcela===row.Parcela&&r['Exercício']===row['Exercício']&&r.Receita===row.Receita))rows.push(row);
   }
  }
  const summary={};for(const f of leaves.filter(x=>/^(total (?:do )?debito|total a pagar|total (?:de )?descontos?)$/.test(x.n))){const k=/pagar/.test(f.n)?'Total a pagar':/desconto/.test(f.n)?'Total descontos':'Total débito';const next=leaves.filter(x=>/^(?:R\$\s*)?\d[\d.]*,\d{2}$/.test(x.v)&&Math.abs(x.r.left-f.r.left)<90&&x.r.top>=f.r.bottom-2&&x.r.top<f.r.bottom+85).sort((a,b)=>a.r.top-b.r.top)[0];if(next)summary[k]=next.v;}
  const context=grid||controls.some(e=>/^(pagamento a vista|talao da divida)$/.test(norm(text(e))));
  const explicit=leaves.some(f=>/^(nenhum debito( foi)? (encontrado|localizado)|nao (ha|existem) debitos(?: em aberto| para (?:este|o) imovel)?|(?:o )?imovel nao possui debitos|sem debitos|nao foram encontrados debitos|nao constam pendencias tributarias)[.!]?$/.test(f.n));
  const zero=v=>/^(?:R\$\s*)?0,00$/.test(v||'');
  return {loading,grid,context,explicit,expectedRows:gridCount===1?expectedRows:null,coverage:gridCount===1&&expectedRows!==null&&rows.length===expectedRows&&rows.length<=1500&&partial===0,zero:zero(summary['Total débito'])&&zero(summary['Total a pagar']),rows:rows.slice(0,1500),partial,headers:[...headers],summary};
 }
 return {};
}`;
const SELECT_SOURCE=String.raw`async function selectScript(page,inspect,cci,portal){
 const log=[],wait=ms=>new Promise(r=>setTimeout(r,ms)),read=op=>page.evaluate(inspect,{op,cci}),click=p=>page.mouse.click(p.x,p.y);
 const add=(message,details)=>log.push({at:new Date().toISOString(),message,details});
 const fail=(state,message,property)=>({state,message,property,logs:log});
 const samePage=page.url()===portal;
 const response=await (samePage?page.reload({waitUntil:'domcontentloaded',timeout:30000}):page.goto(portal,{waitUntil:'domcontentloaded',timeout:30000}));
 if(response&&[401,403,429].includes(response.status()))return fail('blocked','Portal restringiu o acesso: HTTP '+response.status());
 add(samePage?'Página recarregada na mesma sessão':'Página carregada',{http:response?.status()??null});
 let form;
 for(let i=0;i<15;i++){form=await read('form');if(form.blocked)return fail('blocked','Restrição ou CAPTCHA no portal');if(form.field&&form.search&&!form.loading)break;await wait(800);}
 add('Inspeção do formulário',{fields:form?.fieldCount??0,searchButtons:form?.searchCount??0,loading:!!form?.loading});
 if(!form?.field||!form.search||form.loading)return fail('error','Formulário CCI não reconhecido ou ainda carregando');
 await click(form.field);await page.keyboard.press('Control+A');await page.keyboard.type(cci);
 const search=await read('search');if(!search.search)return fail('error','CCI não confirmado no formulário');
 await click(search.search);add('CCI preenchido; pesquisa acionada');await wait(1000);
 let result,property;
 for(let i=0;i<25;i++){
  result=await read('result');if(result.blocked)return fail('blocked','Restrição ou CAPTCHA no portal',property);
  if(i%5===0)add('Inspeção da seleção',{matches:result.matches,selected:!!result.selected,loading:!!result.loading});
  if(!result.loading&&result.notFound&&!result.matches)return fail('not_found','Imóvel não localizado');
  if(result.matches===1){property=result.property;if(result.selected&&result.show){add('Imóvel selecionado; botão azul',{matches:1});return {state:'selected',property,logs:log};}if(result.points.length){await click(result.points[i%result.points.length]);add('Tentativa de seleção',{attempt:i+1,matches:1});}}
  await wait(900);
 }
 return fail('error','Seleção inequívoca ou botão azul não confirmado',property);
}`;
const EXTRACT_SOURCE=String.raw`async function extractScript(page,inspect,cci){
 const logs=[],wait=ms=>new Promise(r=>setTimeout(r,ms)),read=op=>page.evaluate(inspect,{op,cci});
 const add=(message,details)=>logs.push({at:new Date().toISOString(),message,details});
 const selected=await read('result');
 if(selected.blocked)return {state:'blocked',message:'Restrição ou CAPTCHA no portal',logs};
 if(selected.matches!==1||!selected.selected||!selected.show)return {state:'error',message:'Seleção anterior não confirmada',logs};
 await page.mouse.click(selected.show.x,selected.show.y);add('Exibir débitos acionado');
 let data,signature='',stable=0;
 for(let i=0;i<24;i++){
  await wait(1000);data=await read('debt');
  if(data.blocked)return {state:'blocked',message:'Restrição ou CAPTCHA no portal',logs};
  const sig=JSON.stringify([data.rows,data.summary,data.explicit,data.context]);
  stable=!data.loading&&sig===signature?stable+1:0;signature=sig;
  if(i%4===0)add('Inspeção da grade',{grid:data.grid,rows:data.rows.length,loading:data.loading,headers:data.headers,zero:data.zero,explicit:data.explicit,expectedRows:data.expectedRows,coverage:data.coverage});
  if(!data.loading&&stable>=2&&(data.context||data.explicit)&&data.rows.length===0&&(data.explicit||data.zero))return {state:'no_debts',summary:data.summary,debts:[],logs,message:'Ausência confirmada no extrato'};
  if(!data.loading&&stable>=3&&data.context&&data.rows.length)return {state:data.coverage?'complete':'partial',summary:data.summary,debts:data.rows,logs,message:data.coverage?'Quantidade de linhas confirmada pelo contador da grade':'Linhas carregadas extraídas; cobertura integral da grade não comprovada'};
 }
 return {state:'partial',summary:data?.summary||{},debts:data?.rows||[],logs,message:'Leitura incompleta; ausência de dívida não confirmada'};
}`;
export function buildScript(phase,cci){
 if(!/^\d{1,12}$/.test(cci)||!['select','extract'].includes(phase))throw Error('Invalid job');
 const body=phase==='select'?SELECT_SOURCE:EXTRACT_SOURCE;
 return 'async ({ page }) => { const inspect='+INSPECT_SOURCE+'; const cci='+JSON.stringify(cci)+'; const portal='+JSON.stringify(PORTAL)+'; return ('+body+')(page,inspect,cci,portal); }';
}

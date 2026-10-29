import React from 'react';
type Block={id:string;label:string;x:number;y:number;kind:'process'|'document'|'decision'|'financial'|'rule'};
const blocks:Block[]=[
{id:'center',label:'PROCESSO DE CANCELAMENTO BILATERAL',x:430,y:275,kind:'process'},
{id:'docs',label:'DOCUMENTOS DO CLIENTE',x:225,y:275,kind:'decision'},
{id:'contract',label:'POSSUI CONTRATO?',x:225,y:385,kind:'decision'},
{id:'yes',label:'SIM',x:35,y:355,kind:'decision'},
{id:'no',label:'NÃO',x:35,y:440,kind:'decision'},
{id:'contractdoc',label:'CONTRATO DE COMPRA E VENDA',x:35,y:285,kind:'document'},
{id:'loss',label:'TERMO DE EXTRAVIO',x:35,y:520,kind:'document'},
{id:'address',label:'COMPROVANTE DE ENDEREÇO',x:225,y:65,kind:'document'},
{id:'id',label:'DOCUMENTO DE IDENTIFICAÇÃO',x:225,y:135,kind:'document'},
{id:'civil',label:'CERTIDÃO DE NASCIMENTO OU CASAMENTO',x:225,y:205,kind:'document'},
{id:'screen',label:'TELA DE DISTRATO',x:430,y:135,kind:'document'},
{id:'paid',label:'VALOR PAGO',x:635,y:65,kind:'financial'},
{id:'zero',label:'ZERO RECEBIMENTO',x:820,y:65,kind:'financial'},
{id:'payment',label:'EXTRATO DE PAGAMENTO',x:430,y:405,kind:'document'},
{id:'com',label:'COMISSÃO',x:635,y:515,kind:'financial'},
{id:'spe',label:'SPE',x:820,y:515,kind:'financial'},
{id:'utilities',label:'DECLARAÇÃO DE INEXISTÊNCIA DE HIDRÔMETRO E PADRÃO DE ENERGIA',x:820,y:205,kind:'document'},
{id:'termination',label:'TERMO DE RESCISÃO',x:820,y:285,kind:'document'},
{id:'request',label:'REQUERIMENTO',x:820,y:365,kind:'document'}
];
const colors={process:'#bfd7fa',document:'#ffdf55',decision:'#ffffff',financial:'#f6cfae',rule:'#fdba74'};
const links:[string,string][]=[['center','docs'],['docs','contract'],['contract','yes'],['contract','no'],['yes','contractdoc'],['no','loss'],['docs','address'],['docs','id'],['docs','civil'],['center','screen'],['screen','paid'],['screen','zero'],['center','payment'],['payment','com'],['payment','spe'],['center','utilities'],['center','termination'],['center','request']];
const coords=(a:Block,b:Block)=>{const dx=b.x-a.x,dy=b.y-a.y;if(Math.abs(dx)>Math.abs(dy)){const sx=dx>0?a.x+155:a.x,ex=dx>0?b.x:b.x+155;return `M${sx} ${a.y+24} H${(sx+ex)/2} V${b.y+24} H${ex}`;}const sy=dy>0?a.y+48:a.y,ey=dy>0?b.y:b.y+48;return `M${a.x+77.5} ${sy} V${(sy+ey)/2} H${b.x+77.5} V${ey}`;};
export function BilateralRegistrationFlowchart(){
 const [open,setOpen]=React.useState(true);
 return <section className="rounded-xl border border-sky-300 bg-white p-3 sm:p-4" aria-label="Fluxograma de cadastro de distrato bilateral">
  <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-bold text-blue-950">Fluxograma documental · Distrato Bilateral</h3><p className="text-xs text-slate-600">Referência visual do procedimento. Preencha os dados do cliente e imóvel normalmente abaixo.</p></div><button type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open} className="rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-800">{open?'Recolher fluxograma':'Mostrar fluxograma'}</button></div>
  {open&&<><div className="mt-3 flex flex-wrap gap-3 text-[11px]">{(Object.entries(colors) as [keyof typeof colors,string][]).map(([key,color])=><span key={key} className="flex items-center gap-1 text-slate-700"><span style={{background:color}} className="h-3 w-5 rounded border border-slate-400"/>{{process:'Processo',document:'Documento',decision:'Decisão',financial:'Financeiro',rule:'Regra'}[key]}</span>)}</div>
  <div className="mt-3 overflow-x-auto rounded-lg border bg-slate-50 p-2"><svg viewBox="0 0 995 590" width="995" height="590" role="img" aria-label="Fluxograma de cancelamento bilateral: documentos do cliente, contrato, tela de distrato, pagamentos, comissão, SPE e documentos necessários">
  <defs><marker id="bilateral-signup-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="none" stroke="#88909c" strokeWidth="1"/></marker></defs>
  {links.map(([from,to],i)=>{const a=blocks.find(b=>b.id===from)!,b=blocks.find(b=>b.id===to)!;return <path key={i} d={coords(a,b)} fill="none" stroke="#88909c" strokeWidth="1.3" markerEnd="url(#bilateral-signup-arrow)"/>;})}
  {blocks.map(b=><g key={b.id}><rect x={b.x} y={b.y} width="155" height="48" rx="7" fill={colors[b.kind]} stroke="#a6a6a6" strokeWidth="1.2"/><text x={b.x+77.5} y={b.y+(b.label.length>23?17:28)} textAnchor="middle" fontSize="9" fontWeight="500" fill="#26303c">{b.label.length>23?<><tspan x={b.x+77.5}>{b.label.slice(0,23)}</tspan><tspan x={b.x+77.5} dy="12">{b.label.slice(23,46)}</tspan><tspan x={b.x+77.5} dy="12">{b.label.slice(46,67)}</tspan></>:b.label}</text></g>)}
  </svg></div><p className="mt-2 text-xs text-slate-600">O fluxograma é apenas orientativo: os campos de conferência específicos do bilateral aparecem mais abaixo no formulário.</p></>}
 </section>;
}

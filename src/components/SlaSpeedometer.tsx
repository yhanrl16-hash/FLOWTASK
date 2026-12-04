import React from 'react';

// Equal visual zones, with explicitly labelled health thresholds.
export function slaNeedlePosition(percent:number):number{
 const p=Math.max(0,Math.min(100,percent));
 return p>=90?(100-p)/10/3:p>=70?1/3+(90-p)/20/3:2/3+(70-p)/70/3;
}
export function slaHealthLevel(percent:number){return percent>=90?'Saudável':percent>=70?'Atenção':'Crítico';}
const point=(fraction:number,radius:number)=>{
 const angle=Math.PI*(1-fraction);
 return [125+radius*Math.cos(angle),110-radius*Math.sin(angle)];
};
const arc=(from:number,to:number)=>{
 const a=point(from,88),b=point(to,88);
 return 'M'+a.join(' ')+' A88 88 0 0 1 '+b.join(' ');
};
export function SlaSpeedometer({percent,className}:{percent:number|null|undefined;className?:string}){
 const valid=typeof percent==='number'&&Number.isFinite(percent);
 const p=valid?Math.max(0,Math.min(100,percent!)):null;
 const display=p===null?'—':p.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
 const level=p===null?'Sem amostra':slaHealthLevel(p);
 const tip=p===null?null:point(slaNeedlePosition(p),70);
 return <svg className={className} viewBox="0 0 250 168" role="img" aria-label={p===null?'Sem amostra de SLA':display+' de SLA no prazo · '+level}>
  <title>{p===null?'Sem dados confirmados':'Verde: 90–100%; amarelo: 70–menos de 90%; vermelho: abaixo de 70%'}</title>
  <g opacity={p===null?.35:1}>
   {['#34d399','#facc15','#f43f5e'].map((color,i)=><path key={color} d={arc(i/3+.008,(i+1)/3-.008)} fill="none" stroke={color} strokeWidth="18" strokeLinecap="butt"/>)}
   {Array.from({length:19},(_,i)=>{const a=point(i/18,75),b=point(i/18,i%6===0?65:70);return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="currentColor" opacity={i%6===0?.9:.4} strokeWidth={i%6===0?1.5:1}/>;})}
   {['100','90','70','0'].map((label,i)=>{const pos=point(i/3,105);return <text key={label} x={pos[0]} y={pos[1]+4} textAnchor="middle" fontSize="9" fill="currentColor">{label}</text>;})}
  </g>
  {tip&&<g><line x1="125" y1="110" x2={tip[0]} y2={tip[1]} stroke="currentColor" strokeWidth="3.5" strokeLinecap="round"/><circle cx="125" cy="110" r="7" fill="#17283b" stroke="currentColor" strokeWidth="2"/></g>}
  <text x="125" y="138" textAnchor="middle" fill="currentColor" fontSize="25" fontWeight="800">{display}</text>
  <text x="125" y="153" textAnchor="middle" fill="currentColor" fontSize="10">{p===null?'Sem amostra de SLA':'SLA dentro do prazo · '+level}</text>
 </svg>;
}

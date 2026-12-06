import React from 'react';
import type {LayoutColors} from './LayoutThemeSettings';

export function AppearanceLivePreview({value}:{value:LayoutColors}) {
 const radius=value.radius??12;
 const opacity=Math.min(1,Math.max(0,(value.cardOpacity??92)/100));
 const image=value.wallpaper||'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=70';
 const foreground=value.fontColor||'#f8fafc';
 const muted=value.mutedColor||'#c0cbdc';
 const panel=value.surface||'#202a3c';
 const active=value.primary||'#2563eb';
 const accent=value.accent||'#0e7490';
 const border=value.borderColor||'#65728a';
 const textScale=(value.fontScale??100)/100;
 const overlay=(value.photoOverlay??76)/100;
 const cardBg=`color-mix(in srgb, ${panel} ${Math.round(opacity*100)}%, transparent)`;
 return <section aria-label="Prévia em tempo real da aparência" className="space-y-2 rounded-xl border border-slate-400/40 p-3">
  <div><h3 className="text-sm font-bold">Prévia em tempo real</h3><p className="text-xs">Experimente os parâmetros acima: esta representação muda imediatamente; o sistema só muda ao aplicar o tema.</p></div>
  <div style={{borderRadius:radius,overflow:'hidden',border:`1px solid ${border}`,backgroundImage:`linear-gradient(rgba(9,15,26,${overlay}),rgba(9,15,26,${overlay})),url("${image}")`,backgroundPosition:'center',backgroundSize:'cover',filter:`contrast(${(value.contrast??100)/100}) saturate(${(value.saturation??100)/100})`,fontSize:`${12*textScale}px`,letterSpacing:`${value.letterSpacing??0}px`,lineHeight:(value.lineHeight??150)/100}}>
   <div style={{display:'flex',minHeight:245}}>
    <aside style={{width:'29%',minWidth:95,padding:10,background:`color-mix(in srgb, ${value.sidebar} ${value.navOpacity??85}%, transparent)`,color:value.sidebarText||'#e1e8f5'}}>
     <strong style={{display:'block',fontSize:'1.05em',marginBottom:16}}>▦ FLOWTASK</strong>
     {['Dashboard','Processos','Calendário','Configurações'].map((item,i)=><div key={item} style={{padding:'8px 5px',borderRadius:radius/2,marginBottom:4,background:i===3?active:'transparent',color:i===3?'#fff':undefined}}>{item}</div>)}
    </aside>
    <div style={{flex:1,minWidth:0}}>
     <div style={{padding:10,display:'flex',gap:7,alignItems:'center',background:`color-mix(in srgb, ${value.sidebar} ${value.topbarOpacity??88}%, transparent)`,color:value.topbarText||'#fff'}}>
      <span style={{flex:1,background:value.inputBackground||'#202633',padding:'6px',borderRadius:radius/2,color:value.inputTextColor||'#fff',overflow:'hidden',whiteSpace:'nowrap'}}>⌕ Pesquisar processos...</span>
      <span style={{background:active,color:value.buttonText||'#fff',padding:'6px',borderRadius:radius/2}}>+ Nova</span>
     </div>
     <div style={{padding:10,position:'relative',isolation:'isolate'}}><svg aria-hidden="true" viewBox="0 0 200 200" style={{position:'absolute',width:'70%',maxWidth:value.globeSize??620,top:0,right:0,zIndex:-1,opacity:(value.globeOpacity??34)/100,filter:`brightness(${(value.globeBrightness??122)/100}) contrast(${(value.globeContrast??116)/100}) saturate(${(value.globeSaturation??128)/100})`}}><g stroke="#34d399" fill="none"><circle cx="100" cy="100" r="70"/><ellipse cx="100" cy="100" rx="35" ry="70"/><ellipse cx="100" cy="100" rx="70" ry="35"/><ellipse cx="100" cy="100" rx="92" ry="24" transform="rotate(-25 100 100)"/></g><circle cx="100" cy="30" r="3" fill="#a7f3d0"/></svg>
      <strong style={{display:'block',color:value.headingColor||'#fff',marginBottom:8,fontSize:'1.15em'}}>Central de Configurações</strong>
      <div style={{display:'flex',gap:5,flexWrap:'wrap',marginBottom:10}}>
       <span style={{background:active,color:value.settingsTabActiveText||'#fff',padding:7,borderRadius:radius/2}}>Aparência e cores</span>
       <span style={{background:value.settingsTabBg||'#202a3c',color:value.settingsTabText||'#e8f0fc',padding:7,borderRadius:radius/2}}>Configurações gerais</span>
      </div>
      <div style={{background:cardBg,backdropFilter:opacity===0?'none':`blur(${value.cardBlur??24}px)`,border:`${value.borderWidth??1}px solid ${border}`,borderRadius:radius,padding:value.panelPadding??16,color:value.cardText||foreground,boxShadow:`0 6px 18px rgba(0,0,0,${(value.shadowStrength??30)/100})`}}>
       <strong style={{color:value.headingColor||'#fff'}}>Exemplo de cartão</strong>
       <p style={{color:muted,margin:'6px 0'}}>Acompanhe a cor, transparência e o contraste.</p>
       <div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}>
        <span style={{padding:'6px 9px',borderRadius:radius/2,background:active,color:value.buttonText||'#fff'}}>Confirmar</span>
        <span style={{color:accent}}>● Destaque</span>
       </div>
      </div>
     </div>
    </div>
   </div>
  </div>
 </section>;
}

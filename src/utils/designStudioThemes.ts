import type {LayoutColors} from '../components/LayoutThemeSettings';
import {validRemoteWallpaper,normalizeWallpaperCredit} from './wallpaperProviders';
import {auditThemeContrast} from './themeContrastAudit';

export const DESIGN_THEMES=[
 ['glassy','Glassy Original','#0b1321','#101c30','#1b293d','#2456b0','#a6ccff'],
 ['midnight','Midnight Blue','#091225','#10203a','#1b2c49','#244db3','#a5c7ff'],
 ['emerald','Emerald Glass','#071c17','#102e2b','#193732','#16604e','#92f1d2'],
 ['obsidian','Obsidian','#101014','#1b1b22','#282830','#4d4d61','#d4d4e8'],
 ['royal','Royal Purple','#151125','#241c39','#2b2340','#6037ac','#d1baff'],
 ['ocean','Ocean Deep','#081a24','#102b3b','#1a3546','#175d83','#9ee6ff'],
 ['graphite','Graphite Pro','#111820','#1c2730','#2a3640','#40556b','#cadce9'],
 ['ruby','Ruby Night','#210d17','#341626','#422132','#8a2949','#ffc3d3'],
 ['copper','Copper Executive','#20150e','#302117','#403022','#86502a','#ffdbac'],
 ['aurora','Aurora Boreal','#091c24','#152b35','#203842','#226276','#9cf2ee'],
 ['indigo','Indigo Matrix','#11152d','#1a2142','#262e50','#4845a9','#c5ceff'],
 ['slate','Slate Corporate','#111c29','#1a2b3e','#283a4d','#355b83','#c4d9f2'],
 ['teal','Teal Horizon','#0a1e20','#122e32','#1c3b3d','#216662','#b2f5e8'],
 ['forest','Forest Glass','#111d13','#1a2e21','#283e2b','#38673e','#d2efb7'],
 ['amethyst','Amethyst','#20152b','#2d2040','#392c4a','#744492','#f0c9ff'],
 ['wine','Bordeaux','#201019','#321a2a','#412637','#85364e','#ffd0df'],
 ['solar','Solar Amber','#211b10','#342919','#41331d','#805a24','#ffe0a3'],
 ['steel','Steel Blue','#101a24','#1b2b39','#293b4b','#3c617e','#c7e6ff'],
 ['cyber','Cyber Green','#081a11','#11291a','#1b3824','#25603b','#b3ffba'],
 ['eclipse','Eclipse','#10131c','#1d2230','#292f40','#474d79','#d0d8ff'],
 ['lagoon','Lagoon','#0c1b23','#132c39','#203b48','#265f78','#b6e9f4'],
 ['espresso','Espresso','#1c1511','#30251e','#3d3028','#775039','#f5d5bc'],
 ['contrast','Glassy Alto Contraste','#090e18','#111b2b','#162237','#2353a4','#c5e0ff'],
 ['nordic','Nordic Night','#111d2c','#1b2b3d','#283c50','#395d86','#d4e6ff']
] as const;
export type DesignThemeId=typeof DESIGN_THEMES[number][0];
export const DEFAULT_DESIGN_THEME:DesignThemeId='glassy';
export const DESIGN_RANGES=[
 ['cardOpacity','Opacidade dos cartões',0,100,1,'%'],['cardBlur','Desfoque dos cartões',0,36,2,'px'],['radius','Arredondamento',0,28,2,'px'],['shadowStrength','Sombras',0,80,5,'%'],['borderWidth','Espessura das bordas',1,4,1,'px'],['panelPadding','Espaçamento interno',8,32,2,'px'],
 ['fontScale','Escala de texto',100,135,5,'%'],['fontWeight','Peso',400,700,100,''],['lineHeight','Altura da linha',140,190,5,'%'],['letterSpacing','Espaçamento das letras',0,2,.5,'px'],
 ['photoOverlay','Proteção da fotografia',85,100,1,'%'],['saturation','Saturação',85,125,5,'%'],['contrast','Contraste',100,115,5,'%'],['navOpacity','Opacidade do menu',90,100,1,'%'],['topbarOpacity','Opacidade da barra superior',90,100,1,'%'],['navHoverOpacity','Realce de navegação',10,50,5,'%'],['buttonOpacity','Opacidade dos botões',95,100,1,'%'],['fieldOpacity','Opacidade dos campos',95,100,1,'%'],['focusWidth','Contorno de foco',2,5,1,'px'],['scrollbarWidth','Largura da rolagem',5,16,1,'px'],['transitionSpeed','Transições',0,500,50,'ms'],
 ['globeOpacity','Intensidade do globo ambiente',0,65,1,'%'],['globeBrightness','Brilho do globo',100,150,2,'%'],['globeContrast','Contraste do globo',100,150,2,'%'],['globeSaturation','Saturação do globo',100,150,2,'%'],['globeSize','Tamanho do globo ambiente',320,800,20,'px'],['globeRed','Globo · R',0,255,1,''],['globeGreen','Globo · G',0,255,1,''],['globeBlue','Globo · B',0,255,1,'']
] as const;
export const EFFECT_DEFAULTS={cardBlur:24,globeOpacity:34,globeBrightness:122,globeContrast:116,globeSaturation:128,globeSize:620,globeRed:34,globeGreen:197,globeBlue:94};
export function designTheme(id:unknown){return DESIGN_THEMES.find(t=>t[0]===id)??DESIGN_THEMES[0];}
export function themeColors(id:unknown):Partial<LayoutColors>{
 const [themeId,,background,sidebar,surface,primary,accent]=designTheme(id);
 return {themeId,background,sidebar,surface,primary,accent,fontColor:'#f8fafc',cardText:'#f8fafc',headingColor:'#ffffff',mutedColor:'#d7e2f0',linkColor:accent,inputBackground:background,inputTextColor:'#f8fafc',borderColor:'#8495aa',sidebarText:'#f8fafc',topbarText:'#f8fafc',buttonText:'#ffffff',settingsTabBg:surface,settingsTabText:'#f8fafc',settingsTabActiveText:'#ffffff',successColor:'#86efac',warningColor:'#fde68a',dangerColor:'#fda4af'};
}
export function normalizeDesignTheme(value:LayoutColors,defaults:LayoutColors):LayoutColors{
 // Stored arbitrary colors are never trusted; the selected theme controls all pairs.
 const legacy:Record<string,DesignThemeId>={'#315cce':'midnight','#176e5e':'emerald','#7045cd':'royal'};
 const chosen=value.themeId??legacy[String(value.primary).toLowerCase()]??DEFAULT_DESIGN_THEME;
 const next:LayoutColors={...defaults,...EFFECT_DEFAULTS,...value,...themeColors(chosen)};
 for(const [key,,min,max] of DESIGN_RANGES){
  const n=next[key];const fallback=defaults[key]??EFFECT_DEFAULTS[key as keyof typeof EFFECT_DEFAULTS]??min;
  const effectiveMin=key==='photoOverlay'&&validRemoteWallpaper(value.wallpaper)?0:min;
  next[key]=Math.min(max,Math.max(effectiveMin,typeof n==='number'&&Number.isFinite(n)?n:fallback as number));
 }
 next.wallpaperCredit=normalizeWallpaperCredit(next.wallpaperCredit,next.wallpaper);
 if(auditThemeContrast(next).length)Object.assign(next,themeColors(DEFAULT_DESIGN_THEME));
 return next;
}
export function themeFingerprint(value:LayoutColors){return JSON.stringify(value);}

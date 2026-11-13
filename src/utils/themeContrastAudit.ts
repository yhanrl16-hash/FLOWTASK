import type {LayoutColors} from '../components/LayoutThemeSettings';
import {contrastRatio,parseCssColor,readableInk,MIN_FORM_CONTRAST} from './globalContrastGuard';

/** Verifica pares de cores da personalização, sem modificar preferências ou dados. */
type ColorKey=Extract<keyof LayoutColors,string>;
export type ThemeContrastIssue={
 label:string;
 backgroundKey:ColorKey;
 foregroundKey:ColorKey;
 background:string;
 foreground:string;
 ratio:number;
 recommended:string;
};
const PAIRS:{label:string;background:ColorKey;foreground:ColorKey}[]=[
 {label:'Menu lateral',background:'sidebar',foreground:'sidebarText'},
 {label:'Barra superior',background:'surface',foreground:'topbarText'},
 {label:'Botões principais',background:'primary',foreground:'buttonText'},
 {label:'Guias de configurações',background:'settingsTabBg',foreground:'settingsTabText'},
 {label:'Guia ativa (aproximação sobre a cor principal)',background:'primary',foreground:'settingsTabActiveText'},
 {label:'Campos de formulário',background:'inputBackground',foreground:'inputTextColor'},
 {label:'Cartões e painéis (fundo sólido de referência)',background:'surface',foreground:'cardText'},
 {label:'Texto do conteúdo (fundo de referência)',background:'background',foreground:'fontColor'},
 {label:'Títulos do conteúdo (fundo de referência)',background:'background',foreground:'headingColor'},
 {label:'Texto secundário (fundo de referência)',background:'background',foreground:'mutedColor'},
 {label:'Links (fundo de referência)',background:'background',foreground:'linkColor'},
];
export function auditThemeContrast(colors:LayoutColors):ThemeContrastIssue[]{
 const issues:ThemeContrastIssue[]=[];
 for(const pair of PAIRS){
  const background=colors[pair.background],foreground=colors[pair.foreground];
  if(typeof background!=='string'||typeof foreground!=='string')continue;
  const bg=parseCssColor(background),fg=parseCssColor(foreground);
  if(!bg||!fg||bg.a<1||fg.a<1)continue;
  const ratio=contrastRatio(fg,bg);
  if(ratio>=MIN_FORM_CONTRAST)continue;
  issues.push({label:pair.label,backgroundKey:pair.background,foregroundKey:pair.foreground,
   background,foreground,ratio,recommended:readableInk(bg)});
 }
 return issues;
}
/** Corrige somente cores de texto explicitamente reprovadas, preservando fundos personalizados. */
export function suggestAccessibleTheme(colors:LayoutColors):LayoutColors{
 const next={...colors};
 for(const issue of auditThemeContrast(colors)){
  // Somente pares que não compartilham a mesma chave de texto entram na sugestão.
  // Uma correção poderá precisar ser refinada para temas com fundos translúcidos.
  (next as unknown as Record<string,unknown>)[issue.foregroundKey]=issue.recommended;
 }
 return next;
}

import type {LayoutColors} from '../components/LayoutThemeSettings';
import {designTheme} from './designStudioThemes';

export const DESIGN_HISTORY_KEY='flowtask_design_studio_history_v1';
export type ThemeVersion={at:string;protocol:0|1;previous:LayoutColors;next:LayoutColors;reason:string};
export type ThemePreview={value:LayoutColors;protocol:0|1};
type ThemeStorage=Pick<Storage,'getItem'|'setItem'>;
export function historySnapshot(v:LayoutColors):LayoutColors{
 return {...v,wallpaper:v.wallpaper?.startsWith('data:')?undefined:v.wallpaper};
}
export function readThemeVersions(storage:ThemeStorage):ThemeVersion[]{
 try{const v=JSON.parse(storage.getItem(DESIGN_HISTORY_KEY)||'[]');
 return Array.isArray(v)?v.filter(p=>p&&p.previous&&p.next&&typeof p.at==='string').slice(0,20):[];
 }catch{return [];}
}
export function makeThemeVersion(previous:LayoutColors,preview:ThemePreview,at=new Date().toISOString()):ThemeVersion{
 return {at,protocol:preview.protocol,previous:historySnapshot(previous),next:historySnapshot(preview.value),
 reason:(preview.protocol===1?'Restauração visual':'Alteração visual')+' · '+designTheme(previous.themeId)[1]+' → '+designTheme(preview.value.themeId)[1]};
}
/** A preview never calls this function. Only explicit confirmation persists it. */
export function persistThemePreview(storage:ThemeStorage,key:string,previous:LayoutColors,preview:ThemePreview):{historySaved:boolean}{
 const entry=makeThemeVersion(previous,preview);
 const history=[entry,...readThemeVersions(storage)].slice(0,20);
 // If the theme write fails, leave the preview open and the old theme untouched.
 storage.setItem(key,JSON.stringify(preview.value));
 try{storage.setItem(DESIGN_HISTORY_KEY,JSON.stringify(history));return {historySaved:true};}
 catch{return {historySaved:false};}
}

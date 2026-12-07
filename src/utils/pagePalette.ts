import type {LayoutColors} from '../components/LayoutThemeSettings';

export const PAGE_PALETTE_FIELDS=['cardOpacity','globeRed','globeGreen','globeBlue'] as const;
export type PagePalette=Partial<Pick<LayoutColors,typeof PAGE_PALETTE_FIELDS[number]>>;
export const PAGE_PALETTE_PREFIX='flowtask_page_palette_v1:';
type StorageReader=Pick<Storage,'getItem'>;
type StorageWriter=Pick<Storage,'setItem'|'removeItem'>;

export function pagePaletteKey(uid:string,scope:string){
 return PAGE_PALETTE_PREFIX+encodeURIComponent(uid)+':'+encodeURIComponent(scope);
}
export function normalizePagePalette(value:unknown):PagePalette{
 const patch:PagePalette={};
 if(!value||typeof value!=='object')return patch;
 const record=value as Record<string,unknown>;
 for(const key of PAGE_PALETTE_FIELDS){
  const n=record[key];
  if(typeof n==='number'&&Number.isFinite(n))patch[key]=Math.min(key==='cardOpacity'?100:255,Math.max(0,Math.round(n)));
 }
 return patch;
}
export function readPagePalette(storage:StorageReader,key:string):PagePalette{
 try{return normalizePagePalette(JSON.parse(storage.getItem(key)||'{}'));}catch{return {};}
}
export function writePagePalette(storage:StorageWriter,key:string,patch:PagePalette){
 const safe=normalizePagePalette(patch);
 if(Object.keys(safe).length)storage.setItem(key,JSON.stringify(safe));
 else storage.removeItem(key);
}
export function effectivePagePalette(base:LayoutColors,local:PagePalette):LayoutColors{
 return {...base,...normalizePagePalette(local)};
}
export function pagePaletteScope(viewScope:string,options:{categoryView?:string;integratedWorkspace?:boolean;archiveDestination?:string;archiveNavigationTab?:string;processTab?:string}={}){
 if(options.processTab)return 'process/'+options.processTab;
 if(options.integratedWorkspace)return 'calendar/integrated';
 if(options.categoryView)return options.categoryView;
 if(viewScope.startsWith('archive/'))return 'archive/'+(options.archiveNavigationTab||viewScope.slice(8))+'/'+(options.archiveDestination||'archive');
 return viewScope;
}

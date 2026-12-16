// Only presentation preferences, never process data or authorization.
export const SUMMARY_WINDOW_IDS=['financeiro','pendencias','andamento','datas','conferencias','cadastro','observacoes','equipe'] as const;
export type SummaryWindowId=typeof SUMMARY_WINDOW_IDS[number];
export type SummaryLane='left'|'right'|'wide';
export type SummaryWindow={id:SummaryWindowId;lane:SummaryLane;returnLane:'left'|'right';locked:boolean};
export type SummaryLayout={locked:boolean;windows:SummaryWindow[]};
export function defaultSummaryLayout():SummaryLayout{
 return {locked:true,windows:SUMMARY_WINDOW_IDS.map(id=>{
  const returnLane=id==='cadastro'||id==='observacoes'||id==='andamento'?'left':'right';
  const lane=id==='financeiro'||id==='pendencias'?'wide':returnLane;
  return {id,lane,returnLane,locked:false};
 })};
}
export function normalizeSummaryLayout(value:unknown):SummaryLayout{
 const defaults=defaultSummaryLayout();
 if(!value||typeof value!=='object')return defaults;
 const raw=value as Partial<SummaryLayout>;
 if(!Array.isArray(raw.windows))return defaults;
 const windows:SummaryWindow[]=[];
 const seen=new Set<SummaryWindowId>();
 for(const entry of raw.windows){
  if(!entry||!SUMMARY_WINDOW_IDS.includes(entry.id)||seen.has(entry.id))continue;
  const fallback=defaults.windows.find(x=>x.id===entry.id)!;
  const lane=entry.lane==='left'||entry.lane==='right'||entry.lane==='wide'?entry.lane:fallback.lane;
  const returnLane=entry.returnLane==='left'||entry.returnLane==='right'?entry.returnLane:fallback.returnLane;
  windows.push({id:entry.id,lane,returnLane,locked:entry.locked===true});seen.add(entry.id);
 }
 for(const item of defaults.windows)if(!seen.has(item.id))windows.push(item);
 return {locked:raw.locked!==false,windows};
}
export function moveSummaryWindow(layout:SummaryLayout,id:SummaryWindowId,lane:SummaryLane,before?:SummaryWindowId):SummaryLayout{
 const item=layout.windows.find(x=>x.id===id);
 const target=before?layout.windows.find(x=>x.id===before):undefined;
 if(layout.locked||!item||item.locked||id===before||target?.locked||target&&target.lane!==lane)return layout;
 const windows=layout.windows.filter(x=>x.id!==id);
 const next={...item,lane,returnLane:lane==='wide'?item.returnLane:lane};
 const index=before?windows.findIndex(x=>x.id===before):-1;
 windows.splice(index<0?windows.length:index,0,next);
 return {...layout,windows};
}
export function stepSummaryWindow(layout:SummaryLayout,id:SummaryWindowId,direction:-1|1,visibleIds:readonly SummaryWindowId[]):SummaryLayout{
 const item=layout.windows.find(x=>x.id===id);
 if(!item||layout.locked||item.locked)return layout;
 const siblings=layout.windows.filter(x=>x.lane===item.lane&&visibleIds.includes(x.id));
 const index=siblings.findIndex(x=>x.id===id),target=siblings[index+direction];
 if(index<0||!target||target.locked)return layout;
 const windows=[...layout.windows],from=windows.findIndex(x=>x.id===id),to=windows.findIndex(x=>x.id===target.id);
 [windows[from],windows[to]]=[windows[to],windows[from]];
 return {...layout,windows};
}
export function toggleSummaryWidth(layout:SummaryLayout,id:SummaryWindowId):SummaryLayout{
 const item=layout.windows.find(x=>x.id===id);
 return item?moveSummaryWindow(layout,id,item.lane==='wide'?item.returnLane:'wide'):layout;
}
export function setSummaryWindowLock(layout:SummaryLayout,id:SummaryWindowId):SummaryLayout{
 return layout.locked?layout:{...layout,windows:layout.windows.map(x=>x.id===id?{...x,locked:!x.locked}:x)};
}
const storageKey=(uid:string)=>'flowtask:summary-windows:v1:'+encodeURIComponent(uid);
export function loadSummaryLayout(uid?:string):SummaryLayout{
 if(!uid||typeof window==='undefined')return defaultSummaryLayout();
 try{return normalizeSummaryLayout(JSON.parse(window.localStorage.getItem(storageKey(uid))||'null'));}catch{return defaultSummaryLayout();}
}
export function saveSummaryLayout(uid:string|undefined,layout:SummaryLayout):boolean{
 if(!uid||typeof window==='undefined')return false;
 try{window.localStorage.setItem(storageKey(uid),JSON.stringify(normalizeSummaryLayout(layout)));return true;}catch{return false;}
}

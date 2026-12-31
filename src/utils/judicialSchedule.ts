type Route={to:string[];cc:string[];bcc:string[]};
type Plan={hour:number;minute:number;startDate:string;frequency:string;routes:Record<number,Route>;schedule?:{id:string;keys:string[]}};
type Item={id:string;name:string;number:string;property:string;client:string;row:{id:string;date:string;purpose:string;parcel:string}};
type Batch={date:string;route:Route;items:{item:Item;days:number;day:number}[]};
const dayMs=86400000;

// Simula apenas a janela de cada parcela, mesmo quando o vencimento está a anos de distância.
export async function projectSchedule(plan:Plan,items:Item[],today:string,
  hash:(value:unknown)=>Promise<string>,lookup:(ids:string[])=>Promise<Set<string>>){
  const time=[plan.hour,plan.minute].map(n=>String(n).padStart(2,'0')).join(':');
  const selected=plan.frequency==='selected-once'?plan.schedule:undefined;
  const request=selected?'scheduled-'+selected.id:'';
  const batches=new Map<string,Batch>();
  const result={time,batches:[] as Batch[],missing:0,completed:false,expired:false};
  if(plan.frequency!=='daily'&&plan.startDate<today)return {...result,expired:true};
  const wanted=new Set(selected?.keys);
  const first=Math.max(Date.parse(today),Date.parse(plan.startDate||today));
  const proposals:{date:string;route:Route;item:Item;days:number;day:number;group:string;token:string}[]=[];
  const keys=new Map<string,Promise<string>>();
  for(const item of items){
    if(selected&&!wanted.delete(item.id))continue;
    const due=Date.parse(item.row.date);
    const daily=plan.frequency==='daily';
    const seen=new Set<number>();
    for(let t=daily?Math.max(first,due-10*dayMs):first;t<=(daily?due:first);t+=dayMs){
      const days=(due-t)/dayMs;
      if(!selected&&(days<0||days>10))continue;
      const day=plan.routes[days]?days:10;
      if(seen.has(day))continue;
      seen.add(day);
      // Qualquer lembrete também consome a primeira oportunidade de aviso.
      seen.add(10);
      const route=plan.routes[day];
      const group=JSON.stringify([route.to,route.cc,route.bcc].map(list=>[...list].sort()));
      const key=[item.name,item.row.id,item.row.date,day];
      const token=selected?group:JSON.stringify(key);
      if(!keys.has(token))keys.set(token,selected?hash(group).then(id=>request+'-'+id):hash(key));
      proposals.push({date:new Date(t).toISOString().slice(0,10),route,item,days,day,group,token});
    }
  }
  const ids=new Map(await Promise.all([...keys].map(async ([token,p])=>[token,await p] as const)));
  const reserved=await lookup([...ids.values(),...(request?[request]:[])]);
  if(request&&reserved.has(request))return {...result,completed:true};
  result.missing=wanted.size;
  for(const {date,route,item,days,day,group,token} of proposals){
    if(reserved.has(ids.get(token)!))continue;
    const key=date+group;
    const batch=batches.get(key)??{date,route,items:[]};
    batch.items.push({item,days,day});
    batches.set(key,batch);
  }
  result.batches=[...batches.values()].sort((a,b)=>a.date.localeCompare(b.date));
  return result;
}

// A entrada na janela é uma data de calendário, independente da automação salva.
export function futureWindows(items:Item[],today:string,batches:Batch[]){
  const next=new Map<string,Batch>();
  for(const batch of batches){
    for(const {item} of batch.items){
      if(!next.has(item.id))next.set(item.id,batch);
    }
  }
  const now=Date.parse(today);
  return items.flatMap(item=>{
    const start=Date.parse(item.row.date)-10*dayMs;
    if(!Number.isFinite(start)||start<=now)return [];
    const batch=next.get(item.id);
    return [{
      item,start:new Date(start).toISOString().slice(0,10),waitDays:(start-now)/dayMs,
      sendDate:batch?.date,route:batch?.route
    }];
  }).sort((a,b)=>a.start.localeCompare(b.start));
}

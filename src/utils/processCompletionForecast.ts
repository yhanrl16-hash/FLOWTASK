import type { ProcessTask, Stage } from '../types';

const MIN_SAMPLE = 5;
const HOUR_MS = 3_600_000;
const time = (value?: string) => Date.parse(value ?? '');
const normalize = (value?: string) => (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const stageName = (stageId:string,stages:readonly Stage[]) => {
  const name=normalize(stages.find(s=>s.id===stageId)?.name);
  return name && stages.filter(s=>normalize(s.name)===name).length===1 ? name : '';
};
function canceled(task:ProcessTask,stages:readonly Stage[]){
  const stage=stages.find(s=>s.id===task.currentStageId);
  return task.currentStageId==='stage-12'||stage?.isCanceled||/^(?:processo )?cancelad[oa]s?$/.test(normalize(stage?.name));
}
function archiveDate(task:ProcessTask){
  if(task.archiveDestination==='Depto Financeiro')return NaN;
  if(task.isArchived===true)return time(task.archivedAt);
  return NaN;
}
function completionDate(task:ProcessTask,stages:readonly Stage[],at:number){
  if(canceled(task,stages))return NaN;
  const opened=time(task.openedAt);
  const valid=(date:number)=>Number.isFinite(date)&&date>opened&&date<=at;
  const registered=time(task.completionRegistration?.registeredAt);
  if(valid(registered)&&(!task.completionRegistration?.stageId||task.completionRegistration.stageId===task.currentStageId))return registered;
  const archived=archiveDate(task);
  if(valid(archived))return archived;
  const stage=stages.find(s=>s.id===task.currentStageId);
  // A configured final stage alone (e.g. imported from a spreadsheet) is not a timestamp.
  // Recover only an actual transition to a final, non-payment stage.
  const name=stageName(task.currentStageId,stages);
  if(!stage?.isFinal||stage.isPaymentStage||!name)return NaN;
  const transitions=(task.history||[]).filter(h=>valid(time(h.timestamp))).sort((a,b)=>time(b.timestamp)-time(a.timestamp));
  const last=transitions[0];
  if(last&&normalize(last.newStageName)===name&&normalize(last.previousStageName)!==name)return time(last.timestamp);
  return NaN;
}
function openPending(task: ProcessTask, stageId: string, at: number) {
  return (task.pendings ?? []).some(pending => {
    if (pending.stageId && pending.stageId !== stageId) return false;
    if (!(time(pending.createdAt) <= at) || pending.status === 'cancelada') return false;
    const completed = time(pending.completedAt);
    return Number.isFinite(completed) ? completed > at : pending.status !== 'concluida';
  });
}
function milestone(task: ProcessTask, start: number, end: number, analysisCommentId: string) {
  const candidates = [
    { label: 'Aprovação efetiva', at: time(task.approvalEffectiveRegistration?.approvedAt) },
    { label: 'Encaminhamento para aprovação', at: time(task.approvalForwardedAt) },
    { label: 'Início da conferência', at: time(task.comments?.find(c => c.id === analysisCommentId)?.createdAt) },
  ];
  return candidates.filter(m => m.at >= start && m.at <= end).sort((a, b) => b.at - a.at)[0];
}
function recordedStageVisits(task:ProcessTask,stageId:string,opened:number,end:number,stages:readonly Stage[]){
  const visits:{entry:number;exit:number}[]=[];
  const add=(entry:number,exit:number)=>{
    if(opened<=entry&&entry<exit&&exit<=end&&!visits.some(v=>v.entry===entry&&v.exit===exit))visits.push({entry,exit});
  };
  const transitions=(task.history||[]).filter(h=>opened<=time(h.timestamp)&&time(h.timestamp)<=end).sort((a,b)=>time(a.timestamp)-time(b.timestamp));
  const name=stageName(stageId,stages);
  for(const timer of task.timers||[]){
    if(timer.stageId!==stageId||timer.status==='cancelado')continue;
    const entry=time(timer.startedAt),recordedExit=time(timer.endedAt);
    const actualExit=name?transitions.find(h=>time(h.timestamp)>entry&&normalize(h.previousStageName)===name&&normalize(h.newStageName)!==name):undefined;
    const exit=Number.isFinite(recordedExit)?Math.min(recordedExit,end):actualExit?time(actualExit.timestamp):task.currentStageId===stageId?end:NaN;
    add(entry,exit);
  }
  // History records stage names rather than IDs. Recover only unambiguous names and actual recorded transitions.
  if(name){
    for(let i=0;i<transitions.length;i++){
      const h=transitions[i];
      if(normalize(h.newStageName)!==name||normalize(h.previousStageName)===name)continue;
      const next=transitions.slice(i+1).find(t=>normalize(t.previousStageName)===name&&normalize(t.newStageName)!==name);
      add(time(h.timestamp),next?time(next.timestamp):task.currentStageId===stageId?end:NaN);
    }
  }
  return visits;
}

export function forecastProcessCompletion(
  task: ProcessTask,
  history: readonly ProcessTask[] | undefined,
  now: Date,
  analysisCommentId: string,
  stages: readonly Stage[] = [],
) {
  const at = now.getTime();
  const registered = completionDate(task,stages,at);
  if (Number.isFinite(registered)) return { status: 'completed' as const, at: registered };
  if (task.archivedAt||task.isArchived||canceled(task,stages)) return { status: 'archived' as const };
  if (!history) return { status: 'unavailable' as const };

  const opened = time(task.openedAt);
  if (!(opened <= at)) return { status: 'missing-stage' as const };
  let started = time(task.currentStageStartedAt);
  if (!(opened <= started && started <= at)) {
    const name=stageName(task.currentStageId,stages);
    const recovered=(task.history||[]).filter(h=>name&&normalize(h.newStageName)===name&&normalize(h.previousStageName)!==name&&opened<=time(h.timestamp)&&time(h.timestamp)<=at).sort((a,b)=>time(b.timestamp)-time(a.timestamp))[0];
    started=time(recovered?.timestamp);
  }
  const hasStage=opened<=started&&started<=at;
  const current = hasStage?milestone(task, started, at, analysisCommentId):undefined;
  const pending = openPending(task, task.currentStageId, at);
  const stageAge = hasStage?at - started:undefined;
  const phaseAge = hasStage?at - (current?.at ?? started):0;
  const age=at-opened;

  const peers=new Map<string,{peer:ProcessTask;opened:number;end:number}>();
  for(const peer of history){
    if(peer.id===task.id||peer.category!==task.category)continue;
    const number=normalize(peer.processNumber);
    if(number&&number===normalize(task.processNumber))continue;
    const peerOpened=time(peer.openedAt),end=completionDate(peer,stages,at);
    if(!(peerOpened<end&&end<=at))continue;
    const key=number?'process:'+number:'id:'+peer.id;
    if(!peers.has(key)||end>peers.get(key)!.end)peers.set(key,{peer,opened:peerOpened,end});
  }
  const samples=[...peers.values()].flatMap(({peer,opened:peerOpened,end})=>{
    if(stageAge===undefined)return [];
    const visits=recordedStageVisits(peer,task.currentStageId,peerOpened,end,stages).flatMap(({entry,exit})=>{
      const stageCheckpoint=entry+stageAge;
      const phase=milestone(peer,entry,exit,analysisCommentId);
      const phaseCheckpoint=phase&&phase.label===current?.label?phase.at+phaseAge:stageCheckpoint;
      const matchingMilestone=phaseCheckpoint<exit&&milestone(peer,entry,phaseCheckpoint,analysisCommentId)?.label===current?.label;
      const checkpoint=matchingMilestone?phaseCheckpoint:stageCheckpoint;
      if(!(checkpoint<exit))return [];
      return [{
        entry,remaining:end-checkpoint,matchingMilestone,
        matchingPending:openPending(peer,task.currentStageId,checkpoint)===pending,
        matchingPriority:peer.priority===task.priority,
        ageDifference:Math.abs((checkpoint-peerOpened)-age),
      }];
    });
    return visits.sort((a,b)=>Number(b.matchingMilestone)-Number(a.matchingMilestone)||a.ageDifference-b.ageDifference||b.entry-a.entry).slice(0,1);
  });
  // Category-level fallback conditions on the time already elapsed, not on a
  // fabricated stage duration or a date in the past.
  const categoryRows=[...peers.values()].flatMap(({opened:peerOpened,end})=>{
    const remaining=end-peerOpened-age;
    return remaining>0?[{remaining,ageDifference:remaining}]:[];
  });
  const bands=[
    {label:'Etapa, marco, pendências e prioridade',rows:samples.filter(s=>s.matchingMilestone&&s.matchingPending&&s.matchingPriority),fallback:false},
    {label:'Etapa, marco e pendências',rows:samples.filter(s=>s.matchingMilestone&&s.matchingPending),fallback:false},
    {label:'Etapa e marco',rows:samples.filter(s=>s.matchingMilestone),fallback:false},
    {label:'Etapa e tempo decorrido',rows:samples,fallback:false},
    {label:'Categoria e idade total do processo (sem comparação de etapa)',rows:categoryRows,fallback:true},
  ];
  // Five is a reliability threshold, not a hard prohibition on a preliminary estimate.
  const band=bands.find(b=>b.rows.length>=MIN_SAMPLE)||[...bands].sort((a,b)=>b.rows.length-a.rows.length).find(b=>b.rows.length>0);
  if(!band)return {status:'insufficient' as const,count:0,minimum:MIN_SAMPLE,completedCount:peers.size};
  const remaining=(band.fallback?band.rows:band.rows.sort((a,b)=>a.ageDifference-b.ageDifference).slice(0,30)).map(row=>row.remaining).sort((a,b)=>a-b);
  const percentile=(p:number)=>{
    const index=(remaining.length-1)*p,lower=Math.floor(index);
    const duration=remaining[lower]+(remaining[Math.ceil(index)]-remaining[lower])*(index-lower);
    return at+Math.ceil(duration/HOUR_MS)*HOUR_MS;
  };
  return {
    status:'forecast' as const,optimisticAt:percentile(0.25),medianAt:percentile(0.50),conservativeAt:percentile(0.80),
    count:remaining.length,criteria:band.label,milestone:current?.label,openedAt:opened,stageAge,pending,
    preliminary:remaining.length<MIN_SAMPLE||band.fallback,minimum:MIN_SAMPLE,completedCount:peers.size,
  };
}

import {isPaymentScheduleConfirmed,resolvePaymentAllocations} from '../utils/paymentAllocations';
import {calendarCategories,calendarCategoryLabels,type CalendarCategory} from '../utils/calendarCategories';
import {DEFAULT_CALENDAR_LAYOUT,normalizeCalendarLayout,layoutColor,calendarLocalDay,calendarWeek,calendarPeriod,inCalendarPeriod,shiftCalendarDay,FLOWTASK_CHANGE_PROMPT,type CalendarLayout,type CalendarMode} from '../utils/flowCalendarLayout';
import './FlowCalendar.css';
import {GoogleCalendarConnection} from './GoogleCalendarConnection';
import {TodayEventsNote, buildTodayEvents, unlinkedGoogleEvents} from './TodayEventsNote';
import type {GoogleCalendarEntry,ProcessSyncEvent} from './GoogleCalendarConnection';
import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { ProcessTask,Stage } from '../types';
import {processCalendarDescription,publicProcessCalendarDescription,combineCalendarDescription} from '../utils/processCalendarDescription';
import {getSlaSaturdayAccess,type SlaWorkSchedule} from '../utils/slaWorkSchedule';

type CalendarEvent = { id: string; task: ProcessTask; date: string; label: string; amount?: number; paid?: boolean; kind: 'parcela' | 'prazo' | 'pagamento' };
const validDay = (raw?: string): string | null => {
  if (!raw) return null;
  const day = raw.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(day + 'T12:00:00');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : null;
};
const money = (value?: number) => value === undefined ? '' : value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dateLabel = (day: string) => day.split('-').reverse().join('/');
const localDay = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

export function buildProcessCalendarEvents(tasks: ProcessTask[]): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  for (const task of tasks) {
    const add = (raw: string | undefined, label: string, kind: CalendarEvent['kind'], key: string, amount?: number, paid?: boolean) => {
      const day = validDay(raw);
      if (day) events.push({ id: task.id + ':' + key, task, date: day, label, kind, amount: Number.isFinite(amount) ? amount : undefined, paid });
    };
    const agreement = task.agreementData;
    const admin = task.adminCancellationData;
    const applicant = agreement?.applicantInstallments ?? [];
    const lawyer = agreement?.lawyerInstallments ?? [];
    for (const installment of applicant) add(installment.dueDate, 'Acordo · requerente · parcela ' + installment.number, 'parcela', 'applicant-' + installment.number, installment.amount, installment.status === 'Pago');
    for (const installment of lawyer) add(installment.dueDate, 'Acordo · advogado · parcela ' + installment.number, 'parcela', 'lawyer-' + installment.number, installment.amount, installment.status === 'Pago');
    if (!applicant.length) add(agreement?.firstDueDate, 'Acordo · 1ª parcela do requerente', 'parcela', 'applicant-first', agreement?.installmentAmount);
    if (!lawyer.length) add(agreement?.lawyerFirstDueDate, 'Acordo · 1ª parcela do advogado', 'parcela', 'lawyer-first', agreement?.lawyerInstallmentAmount);
    add(admin?.refundFirstDueDate, 'Restituição · 1ª parcela', 'parcela', 'refund-first', admin?.refundInstallmentAmount);
    for (const [i, installment] of (admin?.overdueInstallments ?? []).entries()) add(installment.dueDate, 'Parcela inadimplente ' + installment.number, 'parcela', 'overdue-' + i, installment.amount);
    for (const [i, installment] of (admin?.notificationInstallments ?? []).entries()) add(installment.dueDate, 'Notificação administrativa · parcela ' + installment.number, 'parcela', 'notice-' + i, installment.amount);
    add(admin?.refundFinalDueDate, 'Prazo final de restituição', 'prazo', 'refund-final');
    // Datas vinculadas ao próprio processo: acompanham alterações do Firestore,
    // sem criar uma cópia manual ou duplicar a mesma previsão de pagamento.
    // Três compromissos do próprio processo, com IDs estáveis para evitar duplicação.
    // A alteração da data atualiza o evento quando a tarefa é salva no Firestore.
    const allocationLabels={iptu:'IPTU',costs:'Custas',provisioned:'Provisionado'};
    const allocations=resolvePaymentAllocations(task);
    for(const key of ['iptu','costs','provisioned'] as const){
      const allocation=allocations[key];
      if(isPaymentScheduleConfirmed(allocation)){
        add(allocation.paymentDate,'Pagamento previsto · '+allocationLabels[key]+
          (allocation.paymentProcessNumber?' · Proc. '+allocation.paymentProcessNumber:''),'pagamento',
          'allocation-'+key,allocation.amount);
      }
    }
    const paymentConfirmed=task.payment?.status==='pago';
    if(task.payment?.dueDate && validDay(task.payment.dueDate)!==validDay(task.paymentDate))
      add(task.payment.dueDate, 'Pagamento · vencimento financeiro', 'pagamento', 'payment-due', task.payment.amount, paymentConfirmed);
    if(paymentConfirmed && task.payment?.paidAt && validDay(task.payment.paidAt)!==validDay(task.paymentDate))
      add(task.payment.paidAt, 'Pagamento · liquidação confirmada', 'pagamento', 'payment-paid', task.payment.amount, true);
    // Lembrete operacional único para encerrar o atendimento no CAPYS.
    // O lançamento da data não comprova quitação nem encerra atendimento.
    // Prioriza a data efetiva, quando existir, e senão a data do provisionado.
    const capysReminderDate=paymentConfirmed && task.payment?.paidAt
      ? task.payment.paidAt
      : isPaymentScheduleConfirmed(allocations.provisioned) ? allocations.provisioned.paymentDate : undefined;
    add(capysReminderDate,'Lembrete · fechar atendimento no CAPYS após conferir o pagamento',
      'prazo','capys-close-after-payment');
    add(task.expectedEndAt, 'Prazo previsto do processo', 'prazo', 'process-deadline');
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.task.processNumber.localeCompare(b.task.processNumber));
}

export type PersonalCalendarEvent = {id:string;title:string;date:string;time:string;description:string;processId:string;color?:string};
const EVENT_STORAGE_KEY = 'flowtask_manual_events_v1';
function readManualEvents(): PersonalCalendarEvent[] {
 try {
  const value:unknown = JSON.parse(localStorage.getItem(EVENT_STORAGE_KEY) || '[]');
  return Array.isArray(value) ? value.filter((x):x is PersonalCalendarEvent => Boolean(x && typeof x.id==='string' && typeof x.title==='string' && validDay(x.date) && typeof x.time==='string' && typeof x.description==='string' && typeof x.processId==='string')) : [];
 } catch {return [];}
}

export function CalendarView({ tasks, stages=[], onOpenTask, slaWorkSchedule, canManageSlaSchedule=false, onSaveSlaWorkSchedule, slaScheduleReady=true, slaScheduleError='', visible:calendarVisible=true, userId='', settingsOpen=false, onCloseSettings, saturdayAccessRevision=0, saturdayAccessError='' }: { visible?:boolean; settingsOpen?:boolean; onCloseSettings?:()=>void; saturdayAccessRevision?:number; saturdayAccessError?:string; userId?:string; tasks: ProcessTask[]; stages?:Stage[]; onOpenTask: (task: ProcessTask) => void; slaWorkSchedule:SlaWorkSchedule; canManageSlaSchedule?:boolean; onSaveSlaWorkSchedule?:(schedule:SlaWorkSchedule)=>Promise<void>; slaScheduleReady?:boolean; slaScheduleError?:string }) {
  const saturdayAccess=useMemo(()=>getSlaSaturdayAccess(new Date()),[saturdayAccessRevision]);
  const [scheduleDraft,setScheduleDraft]=useState<SlaWorkSchedule>(slaWorkSchedule);
  const [scheduleOpen,setScheduleOpen]=useState(false);
  const [scheduleSaving,setScheduleSaving]=useState(false);
  const [scheduleMessage,setScheduleMessage]=useState('');
  React.useEffect(()=>setScheduleDraft(slaWorkSchedule),[slaWorkSchedule]);
  const workDays=[{id:1,label:'Seg'},{id:2,label:'Ter'},{id:3,label:'Qua'},{id:4,label:'Qui'},{id:5,label:'Sex'},{id:6,label:'Sáb'},{id:0,label:'Dom'}];
  const toggleWorkDay=(day:number)=>setScheduleDraft(prev=>({...prev,workingDays:prev.workingDays.includes(day)?prev.workingDays.filter(v=>v!==day):[...prev.workingDays,day]}));
  const updateInterval=(index:number,field:'start'|'end',value:string)=>setScheduleDraft(prev=>({...prev,intervals:prev.intervals.map((v,i)=>i===index?{...v,[field]:value}:v)}));
  const addInterval=()=>setScheduleDraft(prev=>prev.intervals.length>=4?prev:{...prev,intervals:[...prev.intervals,{start:'13:00',end:'18:00'}]});
  const removeInterval=(index:number)=>setScheduleDraft(prev=>({...prev,intervals:prev.intervals.filter((_,i)=>i!==index)}));
  const saveSchedule=async()=>{if(!scheduleDraft.workingDays.length||!scheduleDraft.intervals.length||scheduleDraft.intervals.some(v=>!v.start||!v.end||v.start>=v.end)||scheduleDraft.intervals.some((v,i)=>i>0&&v.start<scheduleDraft.intervals[i-1].end)){setScheduleMessage('Revise os dias e horários. Os intervalos não podem se sobrepor.');return;}if(!onSaveSlaWorkSchedule)return;setScheduleSaving(true);setScheduleMessage('');try{await onSaveSlaWorkSchedule(scheduleDraft);setScheduleMessage('Expediente salvo. Os SLAs foram recalculados automaticamente.');}catch(e){setScheduleMessage(e instanceof Error?e.message:'Não foi possível salvar o expediente.');}finally{setScheduleSaving(false);}};

  const [today,setToday] = useState(() => localDay(new Date()));
  React.useEffect(() => {
    const refreshToday=()=>setToday(localDay(new Date()));
    const timer=window.setInterval(refreshToday,60_000);
    document.addEventListener('visibilitychange',refreshToday);
    return ()=>{
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refreshToday);
    };
  },[]);
  const [manualEvents,setManualEvents] = useState<PersonalCalendarEvent[]>(readManualEvents);
  const [googleEvents,setGoogleEvents] = useState<GoogleCalendarEntry[]>([]);
  const [googleRefreshTarget,setGoogleRefreshTarget] = useState<HTMLDivElement|null>(null);
  const [editing,setEditing] = useState<string | null>(null);
  const [formOpen,setFormOpen] = useState(false);
  const [title,setTitle] = useState('');
  const [eventDate,setEventDate] = useState(today);
  const [eventTime,setEventTime] = useState('');
  const [description,setDescription] = useState('');
  const [processId,setProcessId] = useState('');
  const [formError,setFormError] = useState('');
  const startForm = (event?:PersonalCalendarEvent) => {
    setEditing(event?.id??null);setTitle(event?.title??'');setEventDate(event?.date??selected??today);setEventTime(event?.time??'');setDescription(event?.description??'');setProcessId(event?.processId??'');setFormError('');setFormOpen(true);
  };
  const persist = (events:PersonalCalendarEvent[]) => {
    try {localStorage.setItem(EVENT_STORAGE_KEY,JSON.stringify(events));setManualEvents(events);return true;}
    catch {setFormError('Falha ao gravar no navegador. Confira o espaço disponível.');return false;}
  };
  const saveEvent = (e:React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !validDay(eventDate)) {setFormError('Informe título e data válida.');return;}
    const event:PersonalCalendarEvent={id:editing??(typeof crypto!=='undefined'&&'randomUUID' in crypto?crypto.randomUUID():String(Date.now())+'-'+Math.random()),title:title.trim(),date:eventDate,time:eventTime,description:description.trim(),processId};
    const next=editing?manualEvents.map(item=>item.id===editing?event:item):[...manualEvents,event];
    if(persist(next)){setFormOpen(false);setSelected(event.date);setMonth(Number(event.date.slice(5,7))-1);setYear(Number(event.date.slice(0,4)));}
  };
  const deleteEvent=(event:PersonalCalendarEvent)=>{if(window.confirm('Excluir este evento manual?'))persist(manualEvents.filter(item=>item.id!==event.id));};

  const [month, setMonth] = useState(() => new Date().getMonth());
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const layoutKey='flowtask_calendar_layout_v2:'+userId;
  const readLayout=()=>{try{return normalizeCalendarLayout(JSON.parse(localStorage.getItem(layoutKey)||'null'));}catch{return normalizeCalendarLayout(null);}};
  const [layout,setLayout]=useState<CalendarLayout>(readLayout);
  React.useEffect(()=>setLayout(readLayout()),[userId]);
  const [studioOpen,setStudioOpen]=useState(false),[studioMessage,setStudioMessage]=useState(''),[focus,setFocus]=useState(false);
  const [categories,setCategories]=useState<CalendarCategory[]>([...calendarCategories]);
  const [inspected,setInspected]=useState('');
  const [agendaSort,setAgendaSort]=useState<'date'|'urgency'>('date');
  const changeLayout=(patch:Partial<CalendarLayout>)=>{const next=normalizeCalendarLayout({...layout,...patch});setLayout(next);try{localStorage.setItem(layoutKey,JSON.stringify(next));setStudioMessage('Preferências salvas neste navegador.');}catch{setStudioMessage('Preferências aplicadas, mas não foi possível salvar.');}};
  const categoryColor=(category:CalendarCategory)=>layoutColor(layout,category);
  const anchor=selected||calendarLocalDay(new Date(year,month,1));
  const selectDate=(day:string)=>{setSelected(day);setYear(Number(day.slice(0,4)));setMonth(Number(day.slice(5,7))-1);setInspected('');};
  const setMode=(mode:CalendarMode)=>{changeLayout({mode});setInspected('');if(mode==='day'||mode==='week')selectDate(selected||(today.slice(0,7)===anchor.slice(0,7)?today:anchor));else setSelected(null);};
  const navigatePeriod=(delta:number)=>{if(layout.mode==='day'||layout.mode==='week')selectDate(shiftCalendarDay(anchor,delta*(layout.mode==='week'?7:1)));else{const d=new Date(year,month+delta,1);setYear(d.getFullYear());setMonth(d.getMonth());setSelected(null);setInspected('');}};
  const period=calendarPeriod(layout.mode,year,month,anchor),monthPeriod=calendarPeriod('month',year,month,anchor);
  const offset=new Date(year,month,1).getDay(),lastDay=new Date(year,month+1,0).getDate();
  const dayCells=layout.mode==='week'?calendarWeek(anchor):Array.from({length:Math.ceil((offset+lastDay)/7)*7},(_,i)=>{const d=i-offset+1;return d<1||d>lastDay?null:calendarLocalDay(new Date(year,month,d));});
  const copyPrompt=async()=>{try{await navigator.clipboard.writeText(FLOWTASK_CHANGE_PROMPT);setStudioMessage('Modelo copiado.');}catch{setStudioMessage('Selecione e copie o texto do modelo.');}};

  // Paleta única por categoria: preferências antigas individuais não alteram os dados.
  const all = useMemo(() => buildProcessCalendarEvents(tasks), [tasks]);
  const processEvents=useMemo<ProcessSyncEvent[]>(()=>all.map(event=>({id:event.id,date:event.date,time:'',title:'FLOWTASK · '+event.label.split(' · Proc. ')[0]+' · Processo '+event.task.processNumber,description:publicProcessCalendarDescription(event.task,event),detailedDescription:processCalendarDescription(event.task,stages,event)})),[all,stages]);
  const manualProcessDetails=useMemo(()=>Object.fromEntries(manualEvents.flatMap(event=>{const task=tasks.find(t=>t.id===event.processId);return task?[[event.id,processCalendarDescription(task,stages)]]:[];})),[manualEvents,tasks,stages]);
  const selectedProcess=tasks.find(task=>task.id===processId);
  const q=search.trim().toLocaleLowerCase('pt-BR');
  const matches=(values:unknown[])=>values.some(value=>String(value??'').toLocaleLowerCase('pt-BR').includes(q));
  const filtered=all.filter(e=>categories.includes(e.kind)&&matches([e.task.processNumber,e.task.clientName,e.task.taskName,e.label]));
  const filteredManual=manualEvents.filter(e=>categories.includes('manual')&&matches([e.title,e.description,tasks.find(t=>t.id===e.processId)?.processNumber]));
  const filteredGoogle=unlinkedGoogleEvents(manualEvents,googleEvents,all).filter(e=>categories.includes(e.holiday?'feriado':'google')&&matches([e.title,e.description]));
  const visible=filtered.filter(e=>inCalendarPeriod(e.date,period));
  const manualVisible=filteredManual.filter(e=>inCalendarPeriod(e.date,period));
  const googleVisible=filteredGoogle.filter(e=>inCalendarPeriod(e.date,period));
  const selectedRange=(date:string)=>!selected||layout.mode==='day'||date===selected;
  const linkedGoogleByProcessId=new Map(googleEvents.filter(e=>e.processEventId).map(e=>[e.processEventId!,e]));
  const linkedGoogleByManualId=new Map(googleEvents.filter(e=>e.manualId).map(e=>[e.manualId!,e]));
  const shown=visible.filter(e=>selectedRange(e.date)&&(!inspected||inspected==='process:'+e.id));
  const manualShown=manualVisible.filter(e=>selectedRange(e.date)&&(!inspected||inspected==='manual:'+e.id));
  const googleShown=googleVisible.filter(e=>selectedRange(e.date)&&(!inspected||inspected==='google:'+e.id));
  const monthRows=[...filtered,...filteredManual,...filteredGoogle].filter(e=>inCalendarPeriod(e.date,monthPeriod));
  const overdue=filtered.filter(e=>e.kind==='parcela'&&!e.paid&&e.date<today&&inCalendarPeriod(e.date,monthPeriod));
  const displayMonth=new Date(year,month,1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  const periodTitle=layout.mode==='week'?dateLabel(period.start)+' – '+dateLabel(period.end):layout.mode==='day'?dateLabel(anchor):displayMonth;
  const allRows=[...visible.map(e=>({key:'process:'+e.id,date:e.date,time:'',title:e.label,category:e.kind,late:e.kind==='parcela'&&!e.paid&&e.date<today,ref:e.task.processNumber})),...manualVisible.map(e=>({key:'manual:'+e.id,date:e.date,time:e.time,title:e.title,category:'manual' as const,late:false,ref:tasks.find(t=>t.id===e.processId)?.processNumber||''})),...googleVisible.map(e=>({key:'google:'+e.id,date:e.date,time:e.time,title:e.title,category:e.holiday?'feriado' as const:'google' as const,late:false,ref:''}))].sort((a,b)=>(agendaSort==='urgency'?Number(b.late)-Number(a.late):0)||a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.title.localeCompare(b.title,'pt-BR'));
  const inspect=(key:string,date:string)=>{setSelected(date);setInspected(key);setFocus(false);if(!layout.right)changeLayout({right:true});};
  const left=layout.left&&!focus,right=layout.right&&!focus;
  const columns=[...(left?[layout.leftWidth+'%']:[]),'minmax(0,1fr)',...(right?[layout.rightWidth+'%']:[])].join(' ');
  const rootStyle={'--fc-columns':columns,'--fc-opacity':layout.opacity+'%','--fc-font':layout.fontSize+'px','--fc-day-height':layout.density==='compact'?'76px':'110px'} as React.CSSProperties;
  const todayEvents=useMemo(()=>buildTodayEvents(today,all,manualEvents,googleEvents,stages,manualProcessDetails),[today,all,manualEvents,googleEvents,stages,manualProcessDetails]);
  return <>
    <TodayEventsNote key={userId} day={today} userId={userId} events={todayEvents} tasks={tasks} onOpenTask={onOpenTask}/>
    <GoogleCalendarConnection year={year} month={month} onEvents={setGoogleEvents} manualEvents={manualEvents} processEvents={processEvents} manualProcessDetails={manualProcessDetails} active={calendarVisible} today={today} refreshTarget={googleRefreshTarget} settingsOpen={settingsOpen} onCloseSettings={onCloseSettings}>
    <section hidden={!settingsOpen} className="ft-nexus-schedule rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-bold text-indigo-950">Expediente para cálculo do SLA</h2><p className="text-xs text-indigo-800">Somente dias e horários configurados contam. Noites, intervalos e dias não trabalhados ficam fora do cronômetro.</p></div>{canManageSlaSchedule&&<button type="button" onClick={()=>setScheduleOpen(v=>!v)} className="rounded-lg border border-indigo-300 bg-white px-3 py-2 text-xs font-bold text-indigo-800">{scheduleOpen?"Fechar configuração":"Configurar expediente"}</button>}</div>
      <p className="text-xs font-semibold text-indigo-900">{scheduleDraft.workingDays.length} dia(s) trabalhado(s) · {scheduleDraft.intervals.map(v=>v.start+"–"+v.end).join(" / ")} · SLA padrão: 48 horas úteis</p>
      <p className="text-xs font-semibold text-indigo-900">{saturdayAccess!==undefined?'Sábado de expediente confirmado: '+new Date(saturdayAccess).toLocaleString('pt-BR',{timeZone:'America/Araguaina'}):'Sábado excepcional: ativação automática pelo primeiro acesso confirmado.'}</p>
      {saturdayAccessError&&<p role="alert" className="text-xs text-rose-700">{saturdayAccessError}</p>}
      {scheduleOpen&&canManageSlaSchedule&&<div className="space-y-3 rounded-lg border border-indigo-200 bg-white p-3">
        <div><h3 className="text-xs font-bold text-slate-800 mb-2">Dias trabalhados</h3><div className="flex flex-wrap gap-2">{workDays.map(day=><label key={day.id} className="flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs"><input type="checkbox" checked={scheduleDraft.workingDays.includes(day.id)} onChange={()=>toggleWorkDay(day.id)}/>{day.label}</label>)}</div></div>
        <div><div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-bold text-slate-800">Horários de expediente</h3><button type="button" disabled={scheduleDraft.intervals.length>=4} onClick={addInterval} className="text-[11px] font-bold text-indigo-700 disabled:opacity-40">+ Adicionar período</button></div><div className="grid gap-2 sm:grid-cols-2">{scheduleDraft.intervals.map((v,i)=><div key={i} className="rounded-lg border border-slate-200 p-2"><div className="mb-1 flex items-center justify-between"><p className="text-[11px] font-semibold text-slate-600">{i+1}º período</p><button type="button" disabled={scheduleDraft.intervals.length===1} onClick={()=>removeInterval(i)} className="text-[10px] font-semibold text-rose-600 disabled:opacity-40">Remover</button></div><div className="grid grid-cols-2 gap-2"><label className="text-[10px] text-slate-500">Início<input aria-label={"Início do período "+(i+1)} type="time" value={v.start} onChange={e=>updateInterval(i,"start",e.target.value)} className="mt-1 w-full rounded border p-2 text-sm"/></label><label className="text-[10px] text-slate-500">Fim<input aria-label={"Fim do período "+(i+1)} type="time" value={v.end} onChange={e=>updateInterval(i,"end",e.target.value)} className="mt-1 w-full rounded border p-2 text-sm"/></label></div></div>)}</div><p className="mt-1 text-[10px] text-slate-500">Padrão inicial: segunda a sexta, 08h–12h e 13h–18h.</p></div>
        {scheduleMessage&&<p role="status" className="text-xs font-semibold text-indigo-800">{scheduleMessage}</p>}{slaScheduleError&&<p role="alert" className="text-xs text-rose-700">Falha ao carregar configuração compartilhada: {slaScheduleError}</p>}
        <div className="flex justify-end"><button type="button" disabled={scheduleSaving||!slaScheduleReady} onClick={saveSchedule} className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{scheduleSaving?"Salvando…":"Salvar expediente e recalcular SLAs"}</button></div>
      </div>}
    </section>
    </GoogleCalendarConnection>
    <div className="flow-calendar ft-nexus-calendar-content mx-auto max-w-none space-y-2" hidden={!calendarVisible} style={!calendarVisible?{...rootStyle,display:'none'}:rootStyle}>
      <header className="fc-toolbar"><div className="flex min-w-0 flex-1 items-center gap-2"><CalendarDays size={23} aria-hidden="true"/><div><h1 className="font-bold text-lg">FlowCalendar 2.0</h1><p className="text-xs fc-muted">Planejamento operacional</p></div></div><button type="button" className="bg-emerald-700 text-white" onClick={()=>startForm()}>+ Novo evento</button><button type="button" onClick={()=>setStudioOpen(v=>!v)} aria-expanded={studioOpen}>Calendar Studio</button><button type="button" aria-pressed={focus} onClick={()=>setFocus(v=>!v)}>{focus?'Sair do foco':'Modo foco'}</button>{!focus&&<><button type="button" aria-pressed={layout.left} onClick={()=>changeLayout({left:!layout.left})}>Filtros</button><button type="button" aria-pressed={layout.right} onClick={()=>changeLayout({right:!layout.right})}>Detalhes</button></>}<div ref={setGoogleRefreshTarget} className="contents"/></header>
      {layout.summary&&<div className="grid grid-cols-2 gap-2 xl:grid-cols-4">{[['Hoje neste mês',monthRows.filter(e=>e.date===today).length],['Próximos no mês',monthRows.filter(e=>e.date>today).length],['Parcelas vencidas sem baixa',overdue.length],['Eventos no mês',monthRows.length]].map(([label,n])=><div className="fc-stat" key={label}><span>{label}</span><strong>{n}</strong></div>)}</div>}
      <div className="fc-toolbar"><button type="button" aria-label="Período anterior" onClick={()=>navigatePeriod(-1)}><ChevronLeft size={17}/></button><strong className="capitalize">{periodTitle}</strong><button type="button" aria-label="Próximo período" onClick={()=>navigatePeriod(1)}><ChevronRight size={17}/></button><button type="button" onClick={()=>{const d=localDay(new Date());setToday(d);selectDate(d);}}>Hoje</button><div className="flex flex-wrap gap-1" role="group" aria-label="Visualização">{([['month','Mês'],['week','Semana'],['day','Dia'],['agenda','Agenda']] as const).map(([id,label])=><button type="button" key={id} className="fc-action" aria-pressed={layout.mode===id} onClick={()=>setMode(id)}>{label}</button>)}</div><label className="relative min-w-32 flex-1"><span className="sr-only">Buscar processo ou evento</span><Search className="absolute left-2 top-2 h-4 w-4 opacity-60"/><input className="w-full rounded border bg-transparent py-1.5 pl-7 pr-2" placeholder="Buscar processo, cliente ou evento" value={search} onChange={e=>{setSearch(e.target.value);setInspected('');}}/></label></div>
      <div className="fc-workspace">
      {left&&<aside className="fc-panel fc-sidebar space-y-3" aria-label="Navegação e filtros"><section className="space-y-2"><h2 className="font-bold capitalize">{displayMonth}</h2><div className="fc-mini">{['D','S','T','Q','Q','S','S'].map((d,i)=><span key={'wd'+i} className="fc-muted">{d}</span>)}{Array.from({length:offset},(_,i)=><span key={'empty'+i}/>)}{Array.from({length:lastDay},(_,i)=>{const d=calendarLocalDay(new Date(year,month,i+1));return <button key={d} type="button" aria-pressed={selected===d} onClick={()=>selectDate(d)}>{i+1}</button>;})}</div></section><section className="space-y-2" aria-label="Legenda por categoria"><div className="flex items-center justify-between"><h2 className="font-bold">Categorias</h2><button type="button" onClick={()=>{setCategories([...calendarCategories]);setInspected('');}}>Todas</button></div>{calendarCategories.map(cat=><button type="button" className="fc-filter flex w-full items-center gap-2 text-left" aria-pressed={categories.includes(cat)} key={cat} onClick={()=>{setCategories(old=>old.includes(cat)?old.filter(v=>v!==cat):[...old,cat]);setInspected('');}}><span className="ft-calendar-category-swatch h-3 w-3 rounded-full" style={{'--ft-calendar-category-color':categoryColor(cat)} as React.CSSProperties}/>{calendarCategoryLabels[cat]}</button>)}</section><section className="space-y-1"><h2 className="font-bold">Smart Agenda</h2><label className="block">Ordenação<select className="block w-full rounded border p-1" value={agendaSort} onChange={e=>setAgendaSort(e.target.value==='urgency'?'urgency':'date')}><option value="date">Data e horário</option><option value="urgency">Parcelas vencidas primeiro</option></select></label></section></aside>}
      <div className="fc-panel fc-calendar space-y-2" aria-label="Calendário principal">
      {(layout.mode==='month'||layout.mode==='week')&&<section aria-label={layout.mode==='month'?'Calendário mensal':'Calendário semanal'} className="overflow-hidden rounded-lg border">
<div className="ft-calendar-weekdays grid grid-cols-7 border-b bg-slate-50 text-center text-xs font-bold text-slate-600">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(day=><div key={day} className={'p-2 '+(['Sáb','Dom'].includes(day)?'ft-calendar-weekend-heading bg-amber-100 text-amber-900':'')}>{day}</div>)}</div>
      <div className="ft-calendar-grid grid grid-cols-7">
        {dayCells.map((date,i)=>{
           if(!date)return <div key={i} className="ft-calendar-outside min-h-20 border-b border-r bg-slate-50/70"/>;
          const day=Number(date.slice(8,10));
          const events=visible.filter(event=>event.date===date);
          const manual=manualVisible.filter(event=>event.date===date);
          const googleDay=googleVisible.filter(event=>event.date===date);
          const googleCount=googleDay.length;
          const count=events.length+manual.length+googleCount;
          const isToday=date===today;
          const weekend=[0,6].includes(new Date(date+'T12:00:00').getDay());
          const colors=[...new Set([
            ...events.map(event=>categoryColor(event.kind)),
            ...manual.map(()=>categoryColor('manual')),
            ...googleDay.map(event=>categoryColor(event.holiday?'feriado':'google')),
          ])];
          const bands=colors.map((color,index)=>
            `${color}53 ${index/colors.length*100}% ${(index+1)/colors.length*100}%`);
          return <button key={date} type="button" aria-current={isToday?'date':undefined}
            aria-label={dateLabel(date)+(isToday?', hoje':'')+', '+count+' compromissos'+(googleDay.some(e=>e.holiday)?', feriado':'')}
            aria-pressed={selected===date} onClick={()=>{setSelected(selected===date&&layout.mode==='month'?null:date);setInspected('');if(!layout.right||focus){setFocus(false);changeLayout({right:true});}}}
            style={{
              '--ft-calendar-day-fill':bands.length&&layout.heatmap?`linear-gradient(90deg, ${bands.length===1?colors[0]+'53, '+colors[0]+'53':bands.join(', ')})`:undefined,
              boxShadow:isToday?'inset 0 0 0 2px #3b82f6':selected===date?'inset 0 0 0 2px #818cf8':undefined,
            } as React.CSSProperties}
            className={'fc-day-cell ft-calendar-day relative min-h-20 min-w-0 border-b border-r p-1.5 text-left align-top hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 '+
              (selected===date?'ft-calendar-selected bg-blue-100':weekend?'ft-calendar-weekend bg-amber-50 border-amber-200':'')}>
            <span className={'inline-flex min-h-7 min-w-7 items-center justify-center rounded-md text-sm '+(isToday?'bg-blue-700 px-1 font-bold text-white':'text-slate-800')}>{day}</span>
            {isToday&&<span className="ml-1 text-[10px] font-bold text-blue-700">Hoje</span>}
            {weekend&&<span className="block text-[10px] font-semibold text-amber-800">Fim de semana</span>}
            {googleDay.filter(event=>event.holiday).map(event=><span key={event.id} title={event.title} className="ft-calendar-holiday-label block truncate rounded px-1 text-[10px] font-bold" style={{'--ft-calendar-category-color':categoryColor('feriado')} as React.CSSProperties}>{event.title}</span>)}
            {colors.length>0&&<span className="ft-calendar-category-strip" aria-hidden="true">{colors.map(color=><span key={color} className="ft-calendar-category-band" style={{'--ft-calendar-category-color':color} as React.CSSProperties}/>)}</span>}
            {allRows.filter(r=>r.date===date&&r.category!=='feriado').slice(0,2).map(r=><span key={r.key} title={r.title} className="fc-day-preview" style={{'--fc-event-color':categoryColor(r.category)} as React.CSSProperties}>{r.title}</span>)}
             {count>0&&<span className="mt-1 block rounded px-1 py-0.5 text-center text-xs font-semibold text-slate-800">{count} evento(s)</span>}
            {events.some(event=>!event.paid&&event.kind==='parcela'&&event.date<today)&&<span className="mt-1 block text-center text-[10px] font-bold text-rose-700">Vencidas</span>}
          </button>;
        })}
      </div>
          </section>}
      {(layout.mode==='day'||layout.mode==='agenda')&&<div className="space-y-2">{allRows.length===0?<p className="p-3">Nenhum compromisso no período e filtros selecionados.</p>:allRows.map((row,i)=><React.Fragment key={row.key}>{(i===0||allRows[i-1].date!==row.date)&&<h3 className="font-semibold pt-2">{dateLabel(row.date)}</h3>}<button type="button" className="fc-action w-full text-left flex gap-2 items-center" onClick={()=>inspect(row.key,row.date)}><span className="h-8 w-1 rounded" style={{background:categoryColor(row.category)}}/><span className="min-w-0 flex-1 break-words"><strong>{row.title}</strong><span className="block text-xs fc-muted">{row.time||'Dia inteiro'}{row.ref?' · '+row.ref:''}{row.late?' · Vencida sem baixa':''}</span></span></button></React.Fragment>)}</div>}
      <div className="flex flex-wrap justify-between gap-2"><button type="button" className="fc-action" onClick={()=>startForm()}>+ Evento {selected?'em '+dateLabel(selected):''}</button>{selected&&layout.mode!=='day'&&layout.mode!=='week'&&<button type="button" className="fc-action" onClick={()=>{setSelected(null);setInspected('');}}>Mostrar período completo</button>}</div>
      </div>
      {right&&<aside className="fc-panel fc-agenda space-y-2" aria-label="Agenda e detalhes do processo">
<section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-lg font-bold text-blue-950">{inspected?'Detalhes do evento':selected?'Eventos em '+dateLabel(selected):'Agenda do período'}</h2>{(inspected||selected)&&<button type="button" className="text-xs underline" onClick={()=>{setInspected('');if(layout.mode==='month'||layout.mode==='agenda')setSelected(null);}}>Mostrar todos</button>}</div>{shown.length===0&&manualShown.length===0&&googleShown.length===0?<p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-600">Nenhum compromisso com data cadastrada para este período e filtro.</p>:shown.map(event=><div key={event.id} className="ft-calendar-event-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4" style={{'--ft-calendar-category-color':categoryColor(event.kind)} as React.CSSProperties}><div><p className="text-xs font-semibold text-blue-700">{dateLabel(event.date)} · {event.kind==='parcela'?'Parcela':event.kind==='prazo'?'Prazo':'Pagamento'}</p><p className="font-semibold text-slate-900">{event.label}</p><p className="text-sm text-slate-600">{event.task.processNumber} · {event.task.clientName} · {event.task.taskName}</p>{event.amount!==undefined&&<p className="text-sm font-semibold text-slate-800">{money(event.amount)}</p>}<details className="mt-2 text-xs"><summary className="cursor-pointer font-semibold text-slate-700">Descrição e detalhes do processo</summary><p className="mt-1 whitespace-pre-wrap break-words text-slate-700">{processCalendarDescription(event.task,stages,event)}</p></details>{linkedGoogleByProcessId.has(event.id)&&<p className="text-xs font-semibold text-emerald-700">Sincronizado com Google Calendar</p>}{linkedGoogleByProcessId.get(event.id)?.url&&<a href={linkedGoogleByProcessId.get(event.id)!.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-700 underline">Abrir no Google Calendar</a>}{event.paid?<p className="text-xs font-semibold text-emerald-700">Pagamento confirmado</p>:event.kind==='parcela'&&event.date<today?<p className="text-xs font-semibold text-rose-700">Vencida · sem baixa confirmada</p>:null}</div><div className="flex flex-wrap items-center gap-2"><button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800" onClick={()=>onOpenTask(event.task)}>Abrir processo</button></div></div>)}</section>
    {googleShown.map(event=><article key={'google-'+event.id} className="ft-calendar-event-card ft-calendar-source-card ft-calendar-google-card rounded-lg border border-emerald-200 bg-white p-4" style={{'--ft-calendar-category-color':categoryColor(event.holiday?'feriado':'google')} as React.CSSProperties}><p className="text-xs font-semibold text-slate-700">{dateLabel(event.date)} {event.time&&'· '+event.time} · {event.holiday?'Feriado':'Google Calendar'} (somente leitura)</p><h3 className="font-semibold text-slate-900">{event.title}</h3>{event.description&&<p className="whitespace-pre-wrap text-sm text-slate-700">{event.description}</p>}{event.url&&<a href={event.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-700 underline">Abrir no Google Calendar</a>}</article>)}
    {manualShown.map(event=><article key={event.id} className="ft-calendar-event-card ft-calendar-source-card ft-calendar-manual-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-200 bg-white p-4" style={{'--ft-calendar-category-color':categoryColor('manual')} as React.CSSProperties}><div><p className="text-xs font-semibold text-cyan-800">{dateLabel(event.date)} {event.time && '· '+event.time} · {linkedGoogleByManualId.has(event.id)?'Evento manual · Sincronizado com Google Calendar':'Evento manual'}</p><h3 className="font-semibold text-slate-900">{event.title}</h3>{(event.description||manualProcessDetails[event.id])&&<p className="whitespace-pre-wrap break-words text-sm text-slate-700">{combineCalendarDescription(event.description,manualProcessDetails[event.id])}</p>}{linkedGoogleByManualId.get(event.id)?.url&&<a href={linkedGoogleByManualId.get(event.id)!.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-700 underline">Abrir no Google Calendar</a>}{event.processId&&<p className="text-xs text-slate-600">Processo: {tasks.find(t=>t.id===event.processId)?.processNumber||'Processo não encontrado'}</p>}</div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>startForm(event)} className="rounded-lg border border-cyan-700 px-3 py-2 text-xs font-semibold text-cyan-800">Editar</button><button type="button" onClick={()=>deleteEvent(event)} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700">Excluir</button>{tasks.some(t=>t.id===event.processId)&&<button type="button" onClick={()=>onOpenTask(tasks.find(t=>t.id===event.processId)!)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white">Abrir processo</button>}</div></article>)}
      </aside>}
      </div>
      {studioOpen&&<section className="fc-studio space-y-3" aria-label="Calendar Studio"><div className="flex items-center justify-between"><h2 className="font-bold text-lg">Calendar Studio</h2><button type="button" className="fc-action" onClick={()=>setStudioOpen(false)}>Fechar</button></div><p className="text-xs">Preferências visuais individuais, sem modificar eventos.</p>
      <label className="block">Painel esquerdo · {layout.leftWidth}%<input type="range" className="w-full" min={12} max={26} value={layout.leftWidth} onChange={e=>changeLayout({leftWidth:Number(e.target.value)})}/></label>
      <label className="block">Painel direito · {layout.rightWidth}%<input type="range" className="w-full" min={18} max={36} value={layout.rightWidth} onChange={e=>changeLayout({rightWidth:Number(e.target.value)})}/></label>
      <label className="block">Transparência · {100-layout.opacity}%<input type="range" className="w-full" min={0} max={100} value={100-layout.opacity} onChange={e=>changeLayout({opacity:100-Number(e.target.value)})}/></label>
      <label className="block">Tamanho do texto · {layout.fontSize}px<input type="range" className="w-full" min={11} max={16} value={layout.fontSize} onChange={e=>changeLayout({fontSize:Number(e.target.value)})}/></label>
      <label className="block">Densidade <select value={layout.density} onChange={e=>changeLayout({density:e.target.value==='comfortable'?'comfortable':'compact'})}><option value="compact">Compacta</option><option value="comfortable">Confortável</option></select></label>
      <div className="grid grid-cols-2 gap-2">{([['left','Filtros'],['right','Agenda'],['heatmap','Mapa de calor'],['summary','Indicadores']] as const).map(([key,label])=><label key={key} className="flex items-center gap-2"><input type="checkbox" checked={layout[key]} onChange={e=>changeLayout({[key]:e.target.checked})}/>{label}</label>)}</div>
      <div className="grid grid-cols-2 gap-2">{calendarCategories.map(cat=><label key={cat} className="flex items-center gap-2"><input aria-label={calendarCategoryLabels[cat]} type="color" value={categoryColor(cat)} onChange={e=>changeLayout({colors:{...layout.colors,[cat]:e.target.value}})}/>{calendarCategoryLabels[cat]}</label>)}</div>
      <button type="button" className="fc-action" onClick={()=>{changeLayout({...DEFAULT_CALENDAR_LAYOUT,colors:{}});setFocus(false);setCategories([...calendarCategories]);setSelected(null);setInspected('');}}>Restaurar layout padrão</button>
      <details><summary className="cursor-pointer font-semibold">Modelo de prompt para alterações</summary><textarea readOnly rows={8} className="mt-2 p-2 text-xs" value={FLOWTASK_CHANGE_PROMPT}/><button type="button" className="fc-action mt-2" onClick={()=>void copyPrompt()}>Copiar prompt</button></details>
      {studioMessage&&<p role="status" className="text-xs">{studioMessage}</p>}</section>}
    {formOpen&&<div role="dialog" aria-modal="true" aria-label={editing?'Editar evento':'Novo evento'} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"><form onSubmit={saveEvent} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"><h2 className="text-xl font-bold text-slate-900">{editing?'Editar evento':'Adicionar evento ao calendário'}</h2><label className="block text-sm font-semibold">Título *<input required maxLength={150} value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Data *<input required type="date" value={eventDate} onChange={e=>setEventDate(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-sm font-semibold">Horário<input type="time" value={eventTime} onChange={e=>setEventTime(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label></div><label className="block text-sm font-semibold">Processo (opcional)<select value={processId} onChange={e=>setProcessId(e.target.value)} className="mt-1 w-full rounded-lg border p-2"><option value="">Sem vínculo</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.processNumber} — {t.taskName}</option>)}</select></label><label className="block text-sm font-semibold">Descrição<textarea value={description} maxLength={2000} onChange={e=>setDescription(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border p-2"/></label>{selectedProcess&&<section className="rounded-lg border border-slate-300 p-3 text-xs"><strong>Detalhes automáticos do processo</strong><p className="mt-1 whitespace-pre-wrap break-words">{processCalendarDescription(selectedProcess,stages)}</p><p className="mt-2">Os detalhes acompanham o processo vinculado, sem modificar sua descrição manual.</p></section>}{formError&&<p role="alert" className="text-sm text-red-700">{formError}</p>}<p className="text-xs text-amber-800">Eventos manuais são armazenados apenas neste navegador. Não são sincronizados com o Firestore ou outros usuários.</p><div className="flex justify-end gap-2"><button type="button" className="rounded-lg border px-4 py-2" onClick={()=>setFormOpen(false)}>Cancelar</button><button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Salvar evento</button></div></form></div>}
    <p className="text-xs text-slate-500">Atenção: simulações de parcelas e registros de inadimplência podem representar o mesmo compromisso; os eventos são identificados por origem. Uma data de pagamento registrada não comprova liquidação. Valores e baixas devem ser conferidos no processo.</p>
  </div></>;
}

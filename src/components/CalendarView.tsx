import {GoogleCalendarConnection} from './GoogleCalendarConnection';
import {TodayEventsNote, buildTodayEvents, unlinkedGoogleEvents} from './TodayEventsNote';
import type {GoogleCalendarEntry,ProcessSyncEvent} from './GoogleCalendarConnection';
import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { ProcessTask } from '../types';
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
    for(const key of ['iptu','costs','provisioned'] as const){
      const allocation=task.paymentAllocations?.[key];
      if(allocation?.paymentDate && allocation.scheduleConfirmed===true){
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
      : task.paymentAllocations?.provisioned?.scheduleConfirmed===true ? task.paymentAllocations.provisioned.paymentDate : undefined;
    add(capysReminderDate,'Lembrete · fechar atendimento no CAPYS após conferir o pagamento',
      'prazo','capys-close-after-payment');
    add(task.expectedEndAt, 'Prazo previsto do processo', 'prazo', 'process-deadline');
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || a.task.processNumber.localeCompare(b.task.processNumber));
}

export const EVENT_COLORS = [
 {value:'#2563eb',label:'Azul'}, {value:'#0d9488',label:'Verde-água'},
 {value:'#16a34a',label:'Verde'}, {value:'#a855f7',label:'Roxo'},
 {value:'#ea580c',label:'Laranja'}, {value:'#db2777',label:'Rosa'},
 {value:'#dc2626',label:'Vermelho'}, {value:'#64748b',label:'Cinza'},
] as const;
const DEFAULT_EVENT_COLOR = EVENT_COLORS[0].value;
const safeEventColor = (value:unknown):string => typeof value==='string' && EVENT_COLORS.some(c=>c.value===value) ? value : DEFAULT_EVENT_COLOR;
export type PersonalCalendarEvent = {id:string;title:string;date:string;time:string;description:string;processId:string;color?:string};
const EVENT_STORAGE_KEY = 'flowtask_manual_events_v1';
function readManualEvents(): PersonalCalendarEvent[] {
 try {
  const value:unknown = JSON.parse(localStorage.getItem(EVENT_STORAGE_KEY) || '[]');
  return Array.isArray(value) ? value.filter((x):x is PersonalCalendarEvent => Boolean(x && typeof x.id==='string' && typeof x.title==='string' && validDay(x.date) && typeof x.time==='string' && typeof x.description==='string' && typeof x.processId==='string')) : [];
 } catch {return [];}
}

export function CalendarView({ tasks, onOpenTask, slaWorkSchedule, canManageSlaSchedule=false, onSaveSlaWorkSchedule, slaScheduleReady=true, slaScheduleError='', visible:calendarVisible=true, userId='', settingsOpen=false, onCloseSettings, saturdayAccessRevision=0, saturdayAccessError='' }: { visible?:boolean; settingsOpen?:boolean; onCloseSettings?:()=>void; saturdayAccessRevision?:number; saturdayAccessError?:string; userId?:string; tasks: ProcessTask[]; onOpenTask: (task: ProcessTask) => void; slaWorkSchedule:SlaWorkSchedule; canManageSlaSchedule?:boolean; onSaveSlaWorkSchedule?:(schedule:SlaWorkSchedule)=>Promise<void>; slaScheduleReady?:boolean; slaScheduleError?:string }) {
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
  const [eventColor,setEventColor] = useState<string>(DEFAULT_EVENT_COLOR);
  const [formError,setFormError] = useState('');
  const startForm = (event?:PersonalCalendarEvent) => {
    setEditing(event?.id??null);setTitle(event?.title??'');setEventDate(event?.date??selected??today);setEventTime(event?.time??'');setDescription(event?.description??'');setProcessId(event?.processId??'');setEventColor(safeEventColor(event?.color));setFormError('');setFormOpen(true);
  };
  const persist = (events:PersonalCalendarEvent[]) => {
    try {localStorage.setItem(EVENT_STORAGE_KEY,JSON.stringify(events));setManualEvents(events);return true;}
    catch {setFormError('Falha ao gravar no navegador. Confira o espaço disponível.');return false;}
  };
  const saveEvent = (e:React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !validDay(eventDate)) {setFormError('Informe título e data válida.');return;}
    const event:PersonalCalendarEvent={id:editing??(typeof crypto!=='undefined'&&'randomUUID' in crypto?crypto.randomUUID():String(Date.now())+'-'+Math.random()),title:title.trim(),date:eventDate,time:eventTime,description:description.trim(),processId,color:eventColor};
    const next=editing?manualEvents.map(item=>item.id===editing?event:item):[...manualEvents,event];
    if(persist(next)){setFormOpen(false);setSelected(event.date);setMonth(Number(event.date.slice(5,7))-1);setYear(Number(event.date.slice(0,4)));}
  };
  const deleteEvent=(event:PersonalCalendarEvent)=>{if(window.confirm('Excluir este evento manual?'))persist(manualEvents.filter(item=>item.id!==event.id));};

  const [month, setMonth] = useState(() => new Date().getMonth());
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('todos');
  // Preferências de cor dos eventos derivados: não alteram os dados financeiros do processo.
  const COLOR_KEY='flowtask_calendar_event_colors_v1';
  const [eventColors,setEventColors]=useState<Record<string,string>>(()=>{
    try {const parsed:unknown=JSON.parse(localStorage.getItem(COLOR_KEY)||'{}');return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed as Record<string,string>:{};}catch{return {};}
  });
  const setCalendarColor=(id:string,value:string)=>{
    const next={...eventColors,[id]:safeEventColor(value)};
    try {localStorage.setItem(COLOR_KEY,JSON.stringify(next));setEventColors(next);}
    catch {window.alert('Não foi possível salvar a cor neste navegador.');}
  };
  const colorPicker=(value:string,onChange:(color:string)=>void,label:string)=> <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">{label}<select aria-label={label} value={safeEventColor(value)} onChange={e=>onChange(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs">{EVENT_COLORS.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}</select><span aria-hidden="true" className="h-4 w-4 rounded-full border border-slate-300" style={{backgroundColor:safeEventColor(value)}}/></label>;
  const all = useMemo(() => buildProcessCalendarEvents(tasks), [tasks]);
  const processEvents=useMemo<ProcessSyncEvent[]>(()=>all.map(event=>({id:event.id,date:event.date,time:'',title:'FLOWTASK · '+event.label.split(' · Proc. ')[0]+' · Processo '+event.task.processNumber,description:'Compromisso registrado no FLOWTASK. Confira os detalhes no sistema.'})),[all]);
  const filtered = useMemo(() => all.filter(event => (kind === 'todos' || event.kind === kind) && [event.task.processNumber, event.task.clientName, event.task.taskName, event.label].some(value => value.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))), [all, kind, search]);
  const changeMonth = (delta: number) => { const next = new Date(year, month + delta, 1); setYear(next.getFullYear()); setMonth(next.getMonth()); setSelected(null); };
  const offset = new Date(year, month, 1).getDay();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const prefix = year + '-' + String(month + 1).padStart(2, '0') + '-';
  const visible = filtered.filter(event => event.date.startsWith(prefix));
  const manualVisible = manualEvents.filter(event => event.date.startsWith(prefix) && (kind==='todos'||kind==='manual') && [event.title,event.description,tasks.find(t=>t.id===event.processId)?.processNumber??''].some(v=>v.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const shown = selected ? visible.filter(event => event.date === selected) : visible;
  const linkedGoogleByProcessId=new Map(googleEvents.filter(e=>e.processEventId).map(e=>[e.processEventId!,e]));
  const linkedGoogleByManualId=new Map(googleEvents.filter(e=>e.manualId).map(e=>[e.manualId!,e]));
  const googleVisible=(kind==='todos'?unlinkedGoogleEvents(manualEvents,googleEvents,all):googleEvents).filter(event=>event.date.startsWith(prefix)&&(kind==='todos'||kind==='google')&&[event.title,event.description].some(v=>v.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))));
  const googleShown=selected?googleVisible.filter(event=>event.date===selected):googleVisible;
  const manualShown = selected ? manualVisible.filter(event=>event.date===selected) : manualVisible;
  const outstanding = visible.filter(event => !event.paid && event.kind === 'parcela');
  const overdue = outstanding.filter(event => event.date < today);
  const displayMonth = new Date(year, month, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const todayEvents=useMemo(()=>buildTodayEvents(today,all,manualEvents,googleEvents),[today,all,manualEvents,googleEvents]);
  return <>
    <TodayEventsNote key={userId} day={today} userId={userId} events={todayEvents} tasks={tasks} onOpenTask={onOpenTask}/>
    <GoogleCalendarConnection year={year} month={month} onEvents={setGoogleEvents} manualEvents={manualEvents} processEvents={processEvents} active={calendarVisible} today={today} refreshTarget={googleRefreshTarget} settingsOpen={settingsOpen} onCloseSettings={onCloseSettings}>
    <section className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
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
    <div className="mx-auto max-w-7xl space-y-5" hidden={!calendarVisible} style={!calendarVisible?{display:'none'}:undefined}>
    <header><h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><CalendarDays aria-hidden="true" className="h-6 w-6 text-blue-700"/> Calendário de vencimentos</h1><p className="mt-1 text-sm text-slate-600">Parcelas, restituições, datas de pagamento, liquidações e prazos vinculados aos processos. Atualizações nos processos refletem automaticamente aqui; datas não cadastradas não são estimadas.</p></header>
    <div className="grid gap-3 sm:grid-cols-3">{[['Compromissos no mês', visible.length+manualVisible.length+googleVisible.length], ['Parcelas sem baixa confirmada', outstanding.length], ['Parcelas vencidas sem baixa', overdue.length]].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-600">{label}</p><strong className="text-2xl text-blue-950">{value}</strong></div>)}</div>
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <label className="relative min-w-48 flex-1"><span className="sr-only">Buscar processo ou cliente</span><Search aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar processo, cliente ou evento" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"/></label>
      <label className="text-sm text-slate-600">Tipo <select value={kind} onChange={e=>setKind(e.target.value)} className="ml-2 rounded-lg border border-slate-300 bg-white p-2"><option value="todos">Todos</option><option value="manual">Eventos manuais</option><option value="google">Google Calendar</option><option value="parcela">Parcelas</option><option value="pagamento">Pagamentos</option><option value="prazo">Prazos</option></select></label>
      <button type="button" onClick={()=>startForm()} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-800">+ Novo evento</button>
      <div ref={setGoogleRefreshTarget} className="contents"/>
      <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm" onClick={()=>{const now = new Date();setMonth(now.getMonth());setYear(now.getFullYear());setSelected(null);}}>Hoje</button>
    </div>
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label="Calendário mensal">
      <div className="flex items-center justify-between border-b border-slate-200 p-4"><button aria-label="Mês anterior" className="rounded-lg p-2 hover:bg-slate-100" onClick={()=>changeMonth(-1)}><ChevronLeft/></button><div className="text-center">
        <h2 className="text-lg font-bold capitalize text-blue-950">{displayMonth}</h2>
        <button type="button" className="text-sm font-semibold text-blue-700 underline" onClick={()=>{
          const now=new Date();
          const currentDay=localDay(now);
          setToday(currentDay);
          setYear(now.getFullYear());
          setMonth(now.getMonth());
          setSelected(currentDay);
        }}>Hoje</button>
      </div><button aria-label="Próximo mês" className="rounded-lg p-2 hover:bg-slate-100" onClick={()=>changeMonth(1)}><ChevronRight/></button></div>
      <div className="ft-calendar-weekdays grid grid-cols-7 border-b bg-slate-50 text-center text-xs font-bold text-slate-600">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(day=><div key={day} className={'p-2 '+(['Sáb','Dom'].includes(day)?'ft-calendar-weekend-heading bg-amber-100 text-amber-900':'')}>{day}</div>)}</div>
      <div className="ft-calendar-grid grid grid-cols-7">
        {Array.from({length:Math.ceil((offset+lastDay)/7)*7},(_,i)=>{
          const day=i-offset+1;
          if(day<1||day>lastDay)return <div key={i} className="ft-calendar-outside min-h-20 border-b border-r bg-slate-50/70"/>;
          const date=prefix+String(day).padStart(2,'0');
          const events=visible.filter(event=>event.date===date);
          const manual=manualVisible.filter(event=>event.date===date);
          const googleCount=googleVisible.filter(event=>event.date===date).length;
          const count=events.length+manual.length+googleCount;
          const isToday=date===today;
          const weekend=[0,6].includes(new Date(year,month,day).getDay());
          const colors=[...new Set([
            ...events.map(event=>safeEventColor(eventColors[event.id]||(event.kind==='pagamento'?'#16a34a':DEFAULT_EVENT_COLOR))),
            ...manual.map(event=>safeEventColor(event.color)),
            ...(googleCount?['#0d9488']:[]),
          ])];
          const bands=colors.map((color,index)=>
            `${color}40 ${index/colors.length*100}% ${(index+1)/colors.length*100}%`);
          return <button key={date} type="button" aria-current={isToday?'date':undefined}
            aria-label={dateLabel(date)+(isToday?', hoje':'')+', '+count+' compromissos'}
            aria-pressed={selected===date} onClick={()=>setSelected(selected===date?null:date)}
            style={{
              backgroundImage:bands.length?`linear-gradient(90deg, ${bands.length===1?colors[0]+'40, '+colors[0]+'40':bands.join(', ')})`:undefined,
              boxShadow:isToday?'inset 0 0 0 2px #3b82f6':selected===date?'inset 0 0 0 2px #818cf8':undefined,
            }}
            className={'min-h-20 min-w-0 border-b border-r p-1.5 text-left align-top hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 '+
              (selected===date?'ft-calendar-selected bg-blue-100':weekend?'ft-calendar-weekend bg-amber-50 border-amber-200':'')}>
            <span className={'inline-flex min-h-7 min-w-7 items-center justify-center rounded-md text-sm '+(isToday?'bg-blue-700 px-1 font-bold text-white':'text-slate-800')}>{day}</span>
            {isToday&&<span className="ml-1 text-[10px] font-bold text-blue-700">Hoje</span>}
            {weekend&&<span className="block text-[10px] font-semibold text-amber-800">Fim de semana</span>}
            {count>0&&<span className="mt-1 block rounded px-1 py-0.5 text-center text-xs font-semibold text-slate-800">{count} evento(s)</span>}
            {events.some(event=>!event.paid&&event.kind==='parcela'&&event.date<today)&&<span className="mt-1 block text-center text-[10px] font-bold text-rose-700">Vencidas</span>}
          </button>;
        })}
      </div>
    </section>
    <section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-lg font-bold text-blue-950">{selected?'Eventos em '+dateLabel(selected):'Compromissos do mês'}</h2>{selected&&<button className="text-sm font-semibold text-blue-700 underline" onClick={()=>setSelected(null)}>Mostrar o mês inteiro</button>}</div>{shown.length===0&&manualShown.length===0&&googleShown.length===0?<p className="rounded-lg border border-dashed border-slate-300 p-6 text-sm text-slate-600">Nenhum compromisso com data cadastrada para este período e filtro.</p>:shown.map(event=><div key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4" style={{borderLeftWidth:5,borderLeftColor:safeEventColor(eventColors[event.id])}}><div><p className="text-xs font-semibold text-blue-700">{dateLabel(event.date)} · {event.kind==='parcela'?'Parcela':event.kind==='prazo'?'Prazo':'Pagamento'}</p><p className="font-semibold text-slate-900">{event.label}</p><p className="text-sm text-slate-600">{event.task.processNumber} · {event.task.clientName} · {event.task.taskName}</p>{event.amount!==undefined&&<p className="text-sm font-semibold text-slate-800">{money(event.amount)}</p>}{linkedGoogleByProcessId.has(event.id)&&<p className="text-xs font-semibold text-emerald-700">Sincronizado com Google Calendar</p>}{linkedGoogleByProcessId.get(event.id)?.url&&<a href={linkedGoogleByProcessId.get(event.id)!.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-700 underline">Abrir no Google Calendar</a>}{event.paid?<p className="text-xs font-semibold text-emerald-700">Pagamento confirmado</p>:event.kind==='parcela'&&event.date<today?<p className="text-xs font-semibold text-rose-700">Vencida · sem baixa confirmada</p>:null}</div><div className="flex flex-wrap items-center gap-2">{colorPicker(eventColors[event.id]||DEFAULT_EVENT_COLOR,c=>setCalendarColor(event.id,c),'Cor do evento')}<button className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800" onClick={()=>onOpenTask(event.task)}>Abrir processo</button></div></div>)}</section>
    {googleShown.map(event=><article key={'google-'+event.id} className="ft-calendar-source-card ft-calendar-google-card rounded-lg border border-emerald-200 bg-emerald-50 p-4"><p className="text-xs font-semibold text-emerald-800">{dateLabel(event.date)} {event.time&&'· '+event.time} · Google Calendar (somente leitura)</p><h3 className="font-semibold text-slate-900">{event.title}</h3>{event.description&&<p className="whitespace-pre-wrap text-sm text-slate-700">{event.description}</p>}{event.url&&<a href={event.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-700 underline">Abrir no Google Calendar</a>}</article>)}
    {manualShown.map(event=><article key={event.id} className="ft-calendar-source-card ft-calendar-manual-card flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-200 bg-cyan-50 p-4" style={{borderLeftWidth:5,borderLeftColor:safeEventColor(event.color)}}><div><p className="text-xs font-semibold text-cyan-800">{dateLabel(event.date)} {event.time && '· '+event.time} · {linkedGoogleByManualId.has(event.id)?'Evento manual · Sincronizado com Google Calendar':'Evento manual'}</p><h3 className="font-semibold text-slate-900">{event.title}</h3>{event.description&&<p className="whitespace-pre-wrap text-sm text-slate-700">{event.description}</p>}{linkedGoogleByManualId.get(event.id)?.url&&<a href={linkedGoogleByManualId.get(event.id)!.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-700 underline">Abrir no Google Calendar</a>}{event.processId&&<p className="text-xs text-slate-600">Processo: {tasks.find(t=>t.id===event.processId)?.processNumber||'Processo não encontrado'}</p>}</div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>startForm(event)} className="rounded-lg border border-cyan-700 px-3 py-2 text-xs font-semibold text-cyan-800">Editar</button><button type="button" onClick={()=>deleteEvent(event)} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700">Excluir</button>{tasks.some(t=>t.id===event.processId)&&<button type="button" onClick={()=>onOpenTask(tasks.find(t=>t.id===event.processId)!)} className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white">Abrir processo</button>}</div></article>)}
    {formOpen&&<div role="dialog" aria-modal="true" aria-label={editing?'Editar evento':'Novo evento'} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"><form onSubmit={saveEvent} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"><h2 className="text-xl font-bold text-slate-900">{editing?'Editar evento':'Adicionar evento ao calendário'}</h2><label className="block text-sm font-semibold">Título *<input required maxLength={150} value={title} onChange={e=>setTitle(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Data *<input required type="date" value={eventDate} onChange={e=>setEventDate(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label><label className="text-sm font-semibold">Horário<input type="time" value={eventTime} onChange={e=>setEventTime(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label></div><label className="block text-sm font-semibold">Processo (opcional)<select value={processId} onChange={e=>setProcessId(e.target.value)} className="mt-1 w-full rounded-lg border p-2"><option value="">Sem vínculo</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.processNumber} — {t.taskName}</option>)}</select></label>{colorPicker(eventColor,setEventColor,'Cor do evento')}<label className="block text-sm font-semibold">Descrição<textarea value={description} maxLength={2000} onChange={e=>setDescription(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border p-2"/></label>{formError&&<p role="alert" className="text-sm text-red-700">{formError}</p>}<p className="text-xs text-amber-800">Eventos manuais são armazenados apenas neste navegador. Não são sincronizados com o Firestore ou outros usuários.</p><div className="flex justify-end gap-2"><button type="button" className="rounded-lg border px-4 py-2" onClick={()=>setFormOpen(false)}>Cancelar</button><button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Salvar evento</button></div></form></div>}
    <p className="text-xs text-slate-500">Atenção: simulações de parcelas e registros de inadimplência podem representar o mesmo compromisso; os eventos são identificados por origem. Uma data de pagamento registrada não comprova liquidação. Valores e baixas devem ser conferidos no processo.</p>
  </div></>;
}

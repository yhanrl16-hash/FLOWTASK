import React from 'react';
import type {ProcessTask} from '../types';
import {buildFlowTimeline} from '../utils/flowIntelligence';
import {formatDateTime} from '../utils/sla';

export function ProcessCommentTimeline({task,now,syncState}:{task:ProcessTask;now:Date;syncState?:'confirmado'|'pendente'|'indisponível'}){
 const events=buildFlowTimeline(task,now);
 return <details className="rounded-xl border border-slate-300 bg-white p-4 text-slate-900 shadow-sm" data-flow-comment-timeline={task.id}>
  <summary className="cursor-pointer text-sm font-bold">Linha do tempo do processo ({events.length} registros)</summary>
  <p className="mt-2 text-xs text-slate-600">Histórico somente leitura, do mais recente ao mais antigo. Fontes diferentes podem descrever a mesma movimentação. Nenhum comentário é criado ou modificado.</p>
  {syncState&&syncState!=='confirmado'&&<p role="status" className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">A confirmação dos dados deste processo está {syncState}. Os registros exibidos podem conter alterações locais ainda não confirmadas.</p>}
  {events.length?<ol className="mt-3 space-y-2 border-l-2 border-indigo-200 pl-4">{events.map(event=><li key={event.id} className="rounded border border-slate-200 p-3"><p className="text-xs text-slate-600">{formatDateTime(event.at)} · {event.source}{event.actor?' · '+event.actor:''}</p><p className="whitespace-pre-wrap break-words text-sm font-medium">{event.detail}</p></li>)}</ol>:<p className="mt-3 text-sm text-slate-600">Nenhuma movimentação datada foi registrada.</p>}
 </details>;
}

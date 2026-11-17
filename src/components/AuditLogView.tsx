import {auditProcessTarget} from '../utils/auditProcessTarget';
import {SearchableSelect} from './SearchableSelect';
import React, { useState } from 'react';
import { ShieldCheck, Search, AlertTriangle, RotateCcw, BellOff } from 'lucide-react';
import type {DuplicateAuditSnapshot} from '../utils/periodicDuplicateAudit';
import type {ZohoAuditSnapshot,ZohoAuditDifference} from '../utils/zohoSheetAudit';
import type {AuditEvent,ArchivedProcess} from '../services/sharedAudit';
import { ProcessTask, AuditLogEntry } from '../types';
import { formatDateTime } from '../utils/sla';

interface AuditLogViewProps {
  tasks: ProcessTask[];
  sharedEvents?: AuditEvent[];
  archivedProcesses?: ArchivedProcess[];
  onOpenTask?: (task:ProcessTask)=>void;
  duplicateAuditEnabled?:boolean;
  duplicateAuditSnapshot?:DuplicateAuditSnapshot|null;
  duplicateAuditDismissed?:string;
  onRunDuplicateAudit?:()=>void;
  onToggleDuplicateAudit?:(enabled:boolean)=>void;
  onDismissDuplicateAudit?:()=>void;
  sheetAudit?:ZohoAuditSnapshot|null;
  sheetAuditBusy?:boolean;
  sheetAuditAutomatic?:boolean;
  sheetAuditDismissed?:string;
  onRunSheetAudit?:()=>void;
  onToggleSheetAudit?:(enabled:boolean)=>void;
  onDismissSheetAudit?:()=>void;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({
 tasks,sharedEvents=[],archivedProcesses=[],onOpenTask,
 duplicateAuditEnabled=false,duplicateAuditSnapshot=null,duplicateAuditDismissed='',
 onRunDuplicateAudit,onToggleDuplicateAudit,onDismissDuplicateAudit,
 sheetAudit=null,sheetAuditBusy=false,sheetAuditAutomatic=true,sheetAuditDismissed='',
 onRunSheetAudit,onToggleSheetAudit,onDismissSheetAudit
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAction, setFilterAction] = useState('');
  const [tab,setTab]=useState<'events'|'deleted'>('events');
  const [opened,setOpened]=useState<string|null>(null);

  const allLogs: (AuditLogEntry & { processNumber?: string; taskName?: string })[] = [];
  tasks.forEach((t) => {
    t.auditLogs.forEach((aud) => {
      allLogs.push({
        ...aud,
        taskId: t.id,
        processNumber: t.processNumber,
        taskName: t.taskName,
      });
    });
  });

  sharedEvents.forEach(event=>allLogs.push({...event,taskName:''}));
  allLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const filteredLogs = allLogs.filter((log) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        (log.processNumber && log.processNumber.toLowerCase().includes(q)) ||
        (log.user && log.user.toLowerCase().includes(q)) ||
        (log.action && log.action.toLowerCase().includes(q)) ||
        (log.newValue && log.newValue.toLowerCase().includes(q)) ||
        (log.previousValue && log.previousValue.toLowerCase().includes(q));
      if (!match) return false;
    }
    if (filterAction && !log.action.toLowerCase().includes(filterAction.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-4 pb-12">
      <section aria-label="Auditoria de divergências com a planilha" className="space-y-3 rounded-xl border border-cyan-300 bg-white p-4 text-slate-900 shadow-sm">
       <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-sm font-extrabold text-slate-950">Conferência dos processos com a planilha Zoho</h2>
         <p className="text-xs text-slate-700">Identifica processos novos, processos atuais, diferenças de campos e chaves duplicadas, sem substituir dados nem movimentar etapas.</p>
         <p className="mt-1 text-xs text-slate-700">{sheetAuditAutomatic?'Verificação a cada 30 minutos enquanto o FLOWTASK estiver aberto.':'Verificação automática desativada; conferência manual disponível.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
         <button type="button" disabled={!onRunSheetAudit||sheetAuditBusy} onClick={()=>onRunSheetAudit?.()}
          className="rounded-lg border border-cyan-500 bg-white px-3 py-2 text-xs font-bold text-cyan-900 disabled:opacity-50">
          {sheetAuditBusy?'Consultando...':'Conferir planilha agora'}
         </button>
         <button type="button" disabled={!onToggleSheetAudit} onClick={()=>onToggleSheetAudit?.(!sheetAuditAutomatic)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 disabled:opacity-50">
          {sheetAuditAutomatic?'Cancelar conferência automática':'Reativar conferência automática'}
         </button>
        </div>
       </div>
       {!sheetAudit?<p className="text-xs text-slate-600">Aguardando primeira consulta das planilhas salvas.</p>:<>
        <div role="status" aria-live="polite" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
         <strong>Conexão:</strong> {sheetAudit.connection==='connected'?'Autorizada':sheetAudit.connection==='disconnected'?'Não autorizada':sheetAudit.connection==='not-configured'?'Nenhuma planilha salva':'Falha de verificação'}
         {' · '}Conferida em {formatDateTime(sheetAudit.checkedAt)}
         {' · '}Divergências: {sheetAudit.sections.reduce((sum,section)=>sum+section.differences.length,0)}
         {sheetAudit.message&&<p className="mt-1 text-amber-900">{sheetAudit.message}</p>}
        </div>
        {sheetAudit.sections.map(section=><div key={section.category+section.worksheet} className="rounded-lg border border-slate-200 p-3">
          <div className="flex flex-wrap justify-between gap-2 text-xs"><strong>{section.category} · {section.worksheet}</strong>
           <span>{section.state==='checked'?'Conferida':'Indisponível'} · {section.checkedRows} linhas · {section.differences.length} divergências</span>
          </div>
          {section.message&&<p className="mt-1 text-xs text-amber-900">{section.message}</p>}
          {section.state==='checked'&&!section.differences.length&&<p className="mt-1 text-xs text-emerald-800">Nenhuma divergência nas linhas consultadas.</p>}
          {section.state==='checked'&&section.differences.length>0&&sheetAuditDismissed!==sheetAudit.fingerprint&&
           <div role="alert" className="mt-3 space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">
            <div className="flex flex-wrap justify-between gap-2">
             <p className="text-xs font-extrabold"><AlertTriangle className="mr-1 inline h-4 w-4"/> Divergências entre FLOWTASK e planilha</p>
             <button type="button" disabled={!onDismissSheetAudit} onClick={()=>onDismissSheetAudit?.()}
              className="rounded border border-amber-400 bg-white px-2 py-1 text-xs font-semibold disabled:opacity-50">Dispensar alerta</button>
            </div>
            <div className="max-h-80 space-y-2 overflow-y-auto">
             {section.differences.slice(0,100).map((difference,index)=>{
              const labels:Record<ZohoAuditDifference['kind'],string>={
               'new-process':'Na planilha, ainda não cadastrado no FLOWTASK','missing-row':'No FLOWTASK, não localizado na planilha',
               'different-field':'Campo divergente','duplicate-row':'Chave duplicada na planilha',
               'duplicate-process':'Chave repetida em processos','missing-key':'Chave ou identidade ausente'
              };
              const found=difference.taskId?tasks.find(task=>task.id===difference.taskId):undefined;
              return <div key={difference.key+':'+difference.kind+':'+difference.field+':'+index} className="rounded border border-amber-200 bg-white p-2 text-xs">
               <div className="flex flex-wrap gap-2"><strong>{labels[difference.kind]}{difference.field?' — '+difference.field:''}</strong>
                {difference.key&&<span>Chave: {difference.key}</span>}
                {difference.rowNumber&&<span>Linha: {difference.rowNumber}</span>}
                {difference.processNumber&&<span>Processo: {difference.processNumber}</span>}
                {found&&onOpenTask&&<button type="button" onClick={()=>onOpenTask(found)}
                 className="font-semibold text-indigo-700 underline">Abrir processo</button>}
               </div>
               {difference.kind==='different-field'&&<p className="mt-1 break-words">
                <strong>FLOWTASK:</strong> {difference.systemValue||'(vazio)'} {' · '}
                <strong>Planilha:</strong> {difference.sheetValue||'(vazio)'}
               </p>}
              </div>;
             })}
             {section.differences.length>100&&<p className="text-xs font-semibold">Exibindo 100 de {section.differences.length} ocorrências.</p>}
            </div>
           </div>}
        </div>)}
       </>}
      </section>
      <section aria-label="Auditoria periódica de duplicidades"
        className="space-y-3 rounded-xl border border-indigo-200 bg-white p-4 text-slate-900 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-950">Conferência automática de possíveis duplicidades</h2>
            <p className="text-xs text-slate-700">
              {duplicateAuditEnabled?'Ativa: conferência ao abrir a base e a cada 30 minutos enquanto o FLOWTASK estiver aberto.':
               'Verificação automática cancelada neste navegador. A conferência manual permanece disponível.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={()=>onRunDuplicateAudit?.()}
              disabled={!onRunDuplicateAudit} className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-xs font-bold text-indigo-800 disabled:opacity-50">
              <RotateCcw className="h-4 w-4"/> Conferir agora
            </button>
            <button type="button" onClick={()=>onToggleDuplicateAudit?.(!duplicateAuditEnabled)}
              disabled={!onToggleDuplicateAudit}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-900 disabled:opacity-50">
              <BellOff className="h-4 w-4"/> {duplicateAuditEnabled?'Cancelar auditoria automática':'Reativar auditoria automática'}
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-700">
          {duplicateAuditSnapshot
            ?'Última conferência: '+formatDateTime(duplicateAuditSnapshot.checkedAt)+' · '+duplicateAuditSnapshot.pairCount+
              ' par(es) suspeito(s), '+duplicateAuditSnapshot.veryHighCount+' com índice muito alto.'
            :'Nenhuma conferência automática realizada neste navegador.'}
        </p>
        {duplicateAuditSnapshot&&duplicateAuditSnapshot.pairCount>0&&
         duplicateAuditDismissed!==duplicateAuditSnapshot.fingerprint&&
         <div role="status" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-950">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-extrabold">
                <AlertTriangle className="h-4 w-4"/> Notificação de auditoria: {duplicateAuditSnapshot.pairCount} par(es) para revisão
              </p>
              <p className="mt-1 text-xs">
                Processos envolvidos: {duplicateAuditSnapshot.affectedProcessNumbers.slice(0,24).join(', ')}
                {duplicateAuditSnapshot.affectedProcessNumbers.length>24?' e outros.':''}
              </p>
              <p className="mt-1 text-xs">Abra Processos → Revisão de possíveis duplicidades para comparar e excluir individualmente após confirmação.</p>
            </div>
            <button type="button" onClick={()=>onDismissDuplicateAudit?.()}
              className="rounded border border-amber-400 bg-white px-3 py-1 text-xs font-bold text-amber-950">
              Dispensar aviso
            </button>
          </div>
         </div>}
        <p className="text-[11px] text-slate-600">O cancelamento interrompe novas conferências automáticas, sem excluir processos, relatórios ou o resultado da última análise. Não há execução quando o aplicativo estiver fechado.</p>
      </section>
      <div className="flex flex-wrap gap-2"><button onClick={()=>setTab('events')} className={`rounded-lg px-4 py-2 text-sm font-bold ${tab==='events'?'bg-indigo-700 text-white':'bg-white border'}`}>Histórico de auditoria</button><button onClick={()=>setTab('deleted')} className={`rounded-lg px-4 py-2 text-sm font-bold ${tab==='deleted'?'bg-indigo-700 text-white':'bg-white border'}`}>Processos excluídos ({archivedProcesses.length})</button></div>
      {tab==='deleted' ? <div className="space-y-3"><p className="text-sm text-slate-600">Registros preservados após a exclusão da base oficial. Exemplos de demonstração não são arquivados.</p>{archivedProcesses.length===0&&<div className="rounded-xl border bg-white p-6 text-sm text-slate-500">Nenhum processo excluído arquivado. Somente exclusões feitas com a auditoria ativada são preservadas.</div>}{[...archivedProcesses].sort((a,b)=>b.deletedAt.localeCompare(a.deletedAt)).map(item=><article key={item.id} className="rounded-xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold text-indigo-700">{item.task.processNumber}</p><p className="text-sm">{item.task.taskName} · {item.task.clientName||'Cliente não informado'}</p><p className="mt-1 text-xs text-slate-500">Excluído por {item.deletedBy} em {formatDateTime(item.deletedAt)}</p></div><button onClick={()=>setOpened(opened===item.id?null:item.id)} className="rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700">{opened===item.id?'Ocultar':'Visualizar registro'}</button></div>{opened===item.id&&<div className="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-2"><p><strong>Cliente:</strong> {item.task.clientName||'-'}</p><p><strong>CPF/CNPJ:</strong> {item.task.clientDoc||'-'}</p><p><strong>ID do cliente:</strong> {item.task.clientId||'-'}</p><p><strong>Tipo:</strong> {item.task.processType||'-'}</p><p><strong>Quadra/Lote:</strong> {item.task.quadra||'-'} / {item.task.lote||'-'}</p><p><strong>Loteamento:</strong> {item.task.loteamento||'-'}</p><p><strong>Responsável:</strong> {item.task.currentAssignee||'-'}</p><p><strong>Etapa:</strong> {item.task.currentStageId||'-'}</p><p className="sm:col-span-2"><strong>Descrição:</strong> {item.task.description||'-'}</p><p className="sm:col-span-2"><strong>Observações:</strong> {item.task.notes||'-'}</p><p className="sm:col-span-2 text-xs text-slate-500">Registro somente para consulta. Nenhum dado é restaurado ou alterado.</p></div>}</article>)}</div> : <>
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h1 className="text-xl font-black text-slate-900 tracking-tight">
            Auditoria Geral do Sistema
          </h1>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Rastreabilidade completa de todas as ações: Usuário, Data, Hora, Ação, Informação Anterior e Informação Nova.
        </p>

        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por usuário, ação, processo ou dado..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
            />
          </div>

          <div>
            <SearchableSelect
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="w-full py-2 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="">Todas as Ações</option>
              <option value="Exclusão">Exclusão de Processo</option>
              <option value="Criação">Criação de Processo</option>
              <option value="Mudança de Etapa">Mudança de Etapa</option>
              <option value="Transferência">Transferência de Responsável</option>
              <option value="Aprovação">Decisões de Aprovação</option>
              <option value="Pagamento">Controle de Pagamento</option>
              <option value="Comentário">Comentários</option>
              <option value="Documento">Documentos & Versões</option>
              <option value="Pendência">Pendências</option>
            </SearchableSelect>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px]">
                <th className="py-3 px-3.5">Data / Hora</th>
                <th className="py-3 px-3.5">Processo</th>
                <th className="py-3 px-3.5">Usuário Responsável</th>
                <th className="py-3 px-3.5">Ação Realizada</th>
                <th className="py-3 px-3.5">Informação Anterior</th>
                <th className="py-3 px-3.5">Nova Informação Registrada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Nenhum registro de auditoria encontrado.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const target=onOpenTask?auditProcessTarget(log,tasks):null;
                  return <tr key={log.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-3.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-3 px-3.5 font-mono font-bold text-indigo-700 whitespace-nowrap">
                      {target ? (
                        <button type="button"
                          aria-label={`Abrir processo ${log.processNumber||target.processNumber}`}
                          title="Abrir detalhes do processo"
                          onClick={()=>onOpenTask?.(target)}
                          className="rounded font-mono font-bold text-indigo-700 underline underline-offset-2 hover:text-indigo-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600">
                          {log.processNumber||target.processNumber}
                        </button>
                      ) : (
                        <span title={log.taskId||log.processNumber?'Processo não disponível na lista atual ou referência não única':'Registro sem vínculo de processo'}
                          className="text-slate-500">{log.processNumber||'-'}</span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-slate-900 whitespace-nowrap">
                      {log.user}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-slate-500 max-w-[200px] truncate">
                      {log.previousValue || '-'}
                    </td>
                    <td className="py-3 px-3.5 text-slate-900 font-medium max-w-[300px] truncate" title={log.newValue || log.details}>
                      {log.newValue || log.details || '-'}
                    </td>
                  </tr>;
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>}
    </div>
  );
};

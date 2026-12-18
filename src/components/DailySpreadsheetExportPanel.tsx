import React from 'react';
import type {useDailySpreadsheetExport} from '../hooks/useDailySpreadsheetExport';
import {DAILY_EXPORT_NAME} from '../utils/dailySpreadsheetExport';

export function DailySpreadsheetExportPanel({control}:{control:ReturnType<typeof useDailySpreadsheetExport>}){
 const {supported,loaded,settings,busy,status,choose,reauthorize,stop,runNow,end,ready}=control;
 const button='rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50';
 return <details className="rounded-lg border border-slate-300 p-3">
  <summary className="cursor-pointer text-sm font-bold">Exportação automática diária {settings?' · Ativada':''}</summary>
  <div className="mt-3 space-y-2 text-xs">
   <p>Ao final do expediente ({end} · Tocantins), o FlowTask salva todos os processos em um único arquivo:</p>
   <p className="font-bold break-all">{DAILY_EXPORT_NAME}</p>
   <p>O arquivo anterior será substituído, sem cópias. Utilize uma pasta protegida: a planilha contém dados pessoais.</p>
   <p>O FlowTask precisa estar aberto, autenticado e conectado. Se estiver fechado no horário, tentará atualizar quando for reaberto. A permissão da pasta pode precisar ser renovada.</p>
   {!supported?<p role="status" className="font-semibold">A seleção de pasta para gravação automática não está disponível neste navegador. Use Chrome ou Edge em um computador.</p>:<>
    <p><strong>Pasta selecionada:</strong> {settings?.folder.name||'Nenhuma'}</p>
    {settings?.lastSavedAt&&<p><strong>Última gravação:</strong> {new Date(settings.lastSavedAt).toLocaleString('pt-BR',{timeZone:'America/Araguaina'})} · {settings.lastCount} processos</p>}
    <div className="flex flex-wrap gap-2">
     <button type="button" className={button} disabled={!loaded||busy} onClick={()=>void choose()}>{settings?'Alterar pasta':'Selecionar pasta e ativar'}</button>
     {settings&&<>
      <button type="button" className={button} disabled={busy} onClick={()=>void reauthorize()}>Reautorizar pasta</button>
      <button type="button" className={button} disabled={busy||!ready} onClick={()=>void runNow()}>Exportar agora</button>
      <button type="button" className={button} disabled={busy} onClick={()=>void stop()}>Desativar</button>
     </>}
    </div>
   </>}
   {status&&<p role="status" aria-live="polite" className="font-semibold">{status}</p>}
  </div>
 </details>;
}

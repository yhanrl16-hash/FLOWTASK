import React,{useState} from 'react';
import type {AccountProfile} from '../services/accessPolicy';
import {collectSettingsBackup,restoreSettingsBackup} from '../services/settingsBackup';
import {canRestoreSettingsRow,decodeSettingsBackup,encodeSettingsBackup,SETTINGS_BACKUP_PROMPT,type SettingsBackupRow} from '../utils/settingsBackup';
import {downloadExport} from '../utils/exportDownload';
const exportRows=(rows:SettingsBackupRow[])=>downloadExport(new Blob([encodeSettingsBackup(rows)],{type:'text/csv;charset=utf-8'}),'FLOWTASK_Configuracoes_'+new Date().toISOString().slice(0,10)+'.csv');
export function SettingsBackupPanel({actor}:{actor:AccountProfile}){
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[rows,setRows]=useState<SettingsBackupRow[]>([]),[selected,setSelected]=useState<string[]>([]);
 const [current,setCurrent]=useState<SettingsBackupRow[]>([]);
 const eligible=rows.filter(r=>canRestoreSettingsRow(r,actor.id));
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setStatus('');try{await fn();}catch(e){setStatus(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 if(!actor.active||actor.role!=='Administrador')return null;
 return <section className="rounded-xl border bg-white p-5 space-y-3">
 <h2 className="text-lg font-bold">Backup e restauração das configurações</h2>
 <p className="text-sm">CSV compatível com Excel. Exporta os registros oficiais disponíveis e personalizações deste navegador. Configurações de acesso, etapas e demais registros de referência exigem restauração pelo módulo oficial. Não exporta senhas, tokens ou processos.</p>
 <div className="flex flex-wrap gap-2">
 <button disabled={busy} type="button" className="rounded bg-blue-700 px-3 py-2 text-white" onClick={()=>void run(async()=>{const data=await collectSettingsBackup(actor);exportRows(data);setStatus('Planilha exportada. '+data.filter(r=>r.scope==='notice').length+' avisos de disponibilidade; consulte as linhas de aviso.');})}>Exportar configurações (CSV)</button>
 <label className="rounded border p-2 text-sm">Importar planilha <input type="file" accept=".csv,text/csv" disabled={busy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void run(async()=>{setRows([]);setSelected([]);const data=decodeSettingsBackup(await file.text());setCurrent(await collectSettingsBackup(actor));setRows(data);setStatus('Prévia carregada. Selecione os parâmetros que deseja restaurar.');});}}/></label>
 </div>
 {rows.length>0&&<div className="space-y-2"><p className="text-sm">{rows.length} registros; {eligible.length} restauráveis neste ambiente. Compare os dados abaixo.</p><div className="max-h-80 overflow-auto border rounded"><table className="w-full text-xs text-left"><thead><tr><th>Aplicar</th><th>Configuração</th><th>Atual</th><th>Importada</th></tr></thead><tbody>{rows.map(r=><tr className="border-t" key={r.scope+'|'+r.path}><td className="p-2">{canRestoreSettingsRow(r,actor.id)?<input type="checkbox" aria-label={'Restaurar '+r.path} checked={selected.includes(r.path)} onChange={e=>setSelected(old=>e.target.checked?[...old,r.path]:old.filter(x=>x!==r.path))}/>:r.scope==='notice'?'Aviso':'Referência'}</td><td className="p-2 break-all">{r.path}</td><td className="p-2"><pre className="max-h-24 max-w-xs overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(current.find(c=>c.path===r.path)?.value??null)}</pre></td><td className="p-2"><pre className="max-h-24 max-w-xs overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(r.value)}</pre></td></tr>)}</tbody></table></div>
 {(['shared','local'] as const).map(scope=><button key={scope} type="button" disabled={busy||!eligible.some(r=>r.scope===scope&&selected.includes(r.path))} className="mr-2 rounded border px-3 py-2 text-sm disabled:opacity-40" onClick={()=>void run(async()=>{const chosen=eligible.filter(r=>r.scope===scope&&selected.includes(r.path));if(!window.confirm('Restaurar '+chosen.length+' configurações selecionadas?'))return;const backup=await collectSettingsBackup(actor);exportRows(backup);const count=await restoreSettingsBackup(chosen,actor);setStatus(count+' configurações restauradas. Backup anterior exportado. Recarregue a página para atualizar as preferências.');setCurrent(await collectSettingsBackup(actor));setSelected(old=>old.filter(id=>!chosen.some(r=>r.path===id)));})}>Restaurar {scope==='shared'?'compartilhadas':'locais'}</button>)}</div>}
 {status&&<p role="status" className="text-sm font-semibold">{status}</p>}
 <div className="border-t pt-3"><h3 className="font-semibold text-sm">Prompt de restauração assistida</h3><p className="text-xs">{SETTINGS_BACKUP_PROMPT}</p><button type="button" className="mt-2 rounded border p-2 text-xs" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(SETTINGS_BACKUP_PROMPT);setStatus('Prompt copiado.');})}>Copiar prompt</button></div>
 </section>;
}

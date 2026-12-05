import React,{useState} from 'react';
import type {useDriveProcessBackup} from '../hooks/useDriveProcessBackup';

export function DriveProcessBackupPanel({backup}:{backup:ReturnType<typeof useDriveProcessBackup>}){
 const [consent,setConsent]=useState(false);
 const {connected,automatic,busy,status,progress,version,sourceReady,count}=backup;
 return <section className="space-y-4 rounded-xl border bg-white p-5" aria-label="Backup de processos no Google Drive">
  <header><h2 className="text-lg font-bold">Google Drive · Backup de processos</h2><p className="text-sm">Uma cópia completa e versionada dos registros oficiais em JSON, sem substituir o Firestore.</p></header>
  <div className="rounded-lg border p-3 text-sm space-y-1"><strong>FLOWTASK - BACKUP</strong><p>Versao_… / processo-ID-hash.json</p><p>Versao_… / manifesto-completo.json</p><p className="text-xs">Cada arquivo preserva o documento completo do processo. O manifesto registra o conjunto de versões, os identificadores dos arquivos e os hashes SHA-256. Versões anteriores nunca são apagadas pelo sistema.</p></div>
  <p className="text-sm font-medium">{sourceReady?count+' processos confirmados pelo Firestore.':'Aguardando dados completos confirmados pelo Firestore. Nenhum backup será sobrescrito.'}</p>
  <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} disabled={connected||busy} onChange={e=>setConsent(e.target.checked)}/><span>Confirmo que a conta Google utilizada é autorizada pela empresa para armazenar dados de clientes e financeiros. A pasta deve permanecer privada.</span></label>
  <div className="flex flex-wrap gap-2">
   {!connected?<button type="button" disabled={!consent||busy} onClick={()=>void backup.connect()} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">Autorizar Google Drive</button>:<><button type="button" disabled={busy||!sourceReady} onClick={()=>void backup.run(true)} className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">Gerar backup integral</button><button type="button" disabled={busy||!sourceReady} onClick={()=>void backup.run()} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">Atualizar backup</button><button type="button" disabled={busy} onClick={backup.disconnect} className="rounded-lg border px-3 py-2 text-sm">Desconectar</button></>}
  </div>
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={automatic} disabled={!connected||busy} onChange={e=>backup.setAutomatic(e.target.checked)}/>Atualizar automaticamente a cada 5 minutos, se houver alterações confirmadas</label>
  <p className="text-xs">A automação funciona somente com o Flowtask aberto e visível e a autorização Google válida. Não realiza uma nova consulta integral aos processos: utiliza o snapshot confirmado existente. Após reconectar, a primeira cópia volta a ser integral.</p>
  {progress&&<div><progress className="w-full" value={progress.done} max={progress.total}/><p className="text-xs">{progress.done} de {progress.total} registros verificados</p></div>}
  {status&&<p role="status" className="text-sm font-semibold">{status}</p>}
  {version&&<div className="rounded border p-3 text-sm"><strong>Último backup concluído nesta sessão</strong><p>{new Date(version.manifest.createdAt).toLocaleString('pt-BR')} · {version.manifest.count} processos</p><a className="underline" href={'https://drive.google.com/drive/folders/'+encodeURIComponent(version.rootId)} target="_blank" rel="noopener noreferrer">Abrir pasta de backups</a><p><a className="underline" href={'https://drive.google.com/drive/folders/'+encodeURIComponent(version.folderId)} target="_blank" rel="noopener noreferrer">Abrir versão concluída</a></p></div>}
  <p className="text-xs">O backup não inclui o conteúdo binário dos anexos externos, apenas os metadados e referências existentes no registro. Não restaura processos automaticamente nem modifica permissões.</p>
 </section>;
}

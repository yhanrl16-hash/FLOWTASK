import {AllProcessesImportPreview} from './AllProcessesImportPreview';
import {isAllProcessesExport,isAllProcessesImportHeaders,type SpreadsheetRowPlan} from '../utils/allProcessesImport';
import {readProcessXlsx} from '../utils/processXlsx';
import type {SpreadsheetImportResult} from '../services/allProcessesImport';
import {WindowGlobe} from './holograms/WindowGlobe';
import {SearchableSelect} from './SearchableSelect';
import {BackupImportPreview} from './BackupImportPreview';
import {generateProcessBackup,readProcessBackup,validateImportedProcesses} from '../utils/backupFormats';
import React, { useState, useRef } from 'react';
import {CsvColumnMappingPreview} from './CsvColumnMappingPreview';
import {decodeCsvBytes,readAdministrativeCsv,csvHeaderKey,administrativeHeaderIndex} from '../utils/administrativeCsv';
import {
  X,
  FileSpreadsheet,
  ExternalLink,
  Plus,
  Link as LinkIcon,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Upload,
  Download,
  Trash2,
  RotateCcw,
  Copy,
  FileUp,
  Info,
  HelpCircle,
} from 'lucide-react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  createProcessSpreadsheet,
  syncAllTasksToSpreadsheet,
  fetchTasksFromSpreadsheetOrLink,
  extractSpreadsheetId,
  downloadTasksCSV,
  copyTasksToClipboardTSV,
  importProcessCsv,
} from '../services/googleSheets';
import { ProcessTask, Stage, User } from '../types';

interface GoogleSheetsModalProps {
  currentUser: User;
  firebaseUser: FirebaseUser | null;
  accessToken: string | null;
  linkedSpreadsheetId: string | null;
  linkedSpreadsheetTitle: string | null;
  autoSync: boolean;
  tasks: ProcessTask[];
  stages: Stage[];
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onSetLinkedSpreadsheet: (id: string | null, title?: string | null) => void;
  onSetAutoSync: (enabled: boolean) => void;
  onImportTasks: (importedTasks: ProcessTask[]) => void;
  onImportAllProcesses:(source:string,rows:SpreadsheetRowPlan[],reason:string)=>Promise<SpreadsheetImportResult>;
  onImportAssociatedTasks: (tasks:ProcessTask[]) => Promise<number>;
  onStandardizeProcesses?: () => Promise<number>;
  onImportBackupTasks: (tasks:ProcessTask[]) => Promise<number>;
  onSafeSync: () => Promise<number>;
  onClearAllTasks: () => Promise<boolean>;

  sheetReadAllowed: boolean;
  sheetWriteAllowed: boolean;
}

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  currentUser,
  firebaseUser,
  accessToken,
  linkedSpreadsheetId,
  linkedSpreadsheetTitle,
  autoSync,
  tasks,
  stages,
  onClose,
  onGoogleSignIn,
  onGoogleSignOut,
  onSetLinkedSpreadsheet,
  onSetAutoSync,
  onImportTasks,
  onImportAllProcesses,
  onImportAssociatedTasks,
  onImportBackupTasks,
  onStandardizeProcesses,
  onSafeSync,
  onClearAllTasks,

  sheetReadAllowed,
  sheetWriteAllowed,
}) => {
  const [standardizing,setStandardizing]=useState(false);
  const [identityResult,setIdentityResult]=useState('');
  const [backupPreview,setBackupPreview]=useState<{tasks:ProcessTask[];format:string}|null>(null);
  const [backupFormat,setBackupFormat]=useState<'json'|'comma'|'semicolon'>('json');
  const [csvSeparator,setCsvSeparator]=useState<'auto'|','|';'>('auto');
  const [csvEncoding,setCsvEncoding]=useState<'auto'|'utf-8'|'windows-1252'>('auto');
  const [roundtripSource,setRoundtripSource]=useState<string|null>(null);
  const [csvSource,setCsvSource]=useState<{text:string;separator:'auto'|','|';'}|null>(null);
  const [csvPastedText,setCsvPastedText]=useState('');
  const [existingInput, setExistingInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error' | 'warning' | 'info';
    message: string;
    details?: string;
  } | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [actionConfirm, setActionConfirm] = useState<'export' | 'import' | null>(null);
  const [showHelpSharing, setShowHelpSharing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Autenticação Google
  const handleGoogleSignInClick = async () => {
    try {
      setLoading(true);
      setFeedback(null);
      await onGoogleSignIn();
      setFeedback({
        type: 'success',
        message: 'Conta Google conectada com sucesso! Permissões de planilha ativadas.',
      });
    } catch (err: any) {
      console.error('Erro na autenticação:', err);
      const msg = err?.message || 'Falha ao autenticar com o Google.';
      setFeedback({
        type: 'error',
        message: msg,
        details:
          'Use a conta exibida acima. Se necessário, permita pop-ups neste site e tente novamente.',
      });
    } finally {
      setLoading(false);
    }
  };

  // Criar nova planilha no Google Drive
  const handleCreateNewSheet = async () => {
    if (currentUser.role !== 'Administrador') {
      setFeedback({ type: 'error', message: 'Somente administradores podem criar e vincular planilhas.' });
      return;
    }
    if (!accessToken) {
      setFeedback({
        type: 'error',
        message: 'Conecte sua conta do Google primeiro para criar uma planilha no seu Google Drive.',
      });
      return;
    }

    try {
      setLoading(true);
      setFeedback(null);
      const res = await createProcessSpreadsheet(
        accessToken,
        'GestãoFluxo - Controle de Processos',
        tasks,
        stages
      );
      onSetLinkedSpreadsheet(res.spreadsheetId, res.title);
      setFeedback({
        type: 'success',
        message: `Planilha "${res.title}" criada com sucesso no seu Google Drive e vinculada!`,
      });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Erro ao criar planilha no Google Drive.' });
    } finally {
      setLoading(false);
    }
  };

  // Vincular planilha existente por URL ou ID
  const handleLinkExisting = async () => {
    if (currentUser.role !== 'Administrador') {
      setFeedback({ type: 'error', message: 'Somente administradores podem vincular planilhas.' });
      return;
    }
    const raw = existingInput.trim();
    if (!raw) {
      setFeedback({ type: 'error', message: 'Cole o link ou o ID da planilha do Google Sheets.' });
      return;
    }

    const id = extractSpreadsheetId(raw);
    if (!id || id.length < 5) {
      setFeedback({
        type: 'error',
        message: 'Formato de link ou ID de planilha inválido. Verifique o link copiado da barra do navegador.',
      });
      return;
    }

    try {
      setLoading(true);
      setFeedback(null);

      // Testa se a planilha pode ser lida
      let testSuccess = false;
      let tasksCount = 0;
      let methodUsed = '';

      try {
        const res = await fetchTasksFromSpreadsheetOrLink(accessToken, id, stages, currentUser.name);
        testSuccess = true;
        tasksCount = res.tasks.length;
        methodUsed = res.method === 'api' ? 'API Google autenticada' : 'Link Compartilhado do Sheets';
      } catch (testErr: any) {
        // Falha no teste de leitura
        console.warn('Aviso ao testar acesso da planilha:', testErr);
      }

      onSetLinkedSpreadsheet(id, 'Planilha Vinculada');
      setExistingInput('');

      if (testSuccess) {
        setFeedback({
          type: 'success',
          message: `Planilha vinculada com sucesso (${methodUsed})! Encontrados ${tasksCount} processo(s).`,
          details: 'Clique em "Importar do Sheets" para carregar as linhas ou "Enviar Tarefas" para atualizar.',
        });
      } else {
        setFeedback({
          type: 'warning',
          message: 'Planilha vinculada!',
          details:
            'Aviso de permissão: Esta planilha pode ser restrita. Para ler ou enviar dados: Conecte sua conta Google no item 1 acima, OU no Google Sheets clique em "Compartilhar" e marque "Qualquer pessoa com o link pode ler".',
        });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Erro ao vincular planilha.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSafeSync = async () => {
    try {
      setLoading(true);
      setFeedback(null);
      const count = await onSafeSync();
      setFeedback({ type: 'success', message: `Sincronização concluída: ${count} processos conciliados.` });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Conflito na sincronização. Nenhuma alteração enviada.' });
    } finally {
      setLoading(false);
    }
  };

  // Both legacy actions now use the same conflict-aware reconciliation.
  const handleExecuteExportToSheet = async () => {
    setActionConfirm(null);
    await handleSafeSync();
  };

  const handleExecuteImportFromSheet = async () => {
    if (!requireAdmin()) return;
    setActionConfirm(null);
    await handleSafeSync();
  };

  const handleDownloadBackup = () => {
    if(backupFormat==='json'){
      const blob=new Blob([generateProcessBackup(tasks,stages)],{type:'application/json;charset=utf-8'});
      const url=URL.createObjectURL(blob),anchor=document.createElement('a');
      anchor.href=url;anchor.download='flowtask-backup-'+new Date().toISOString().slice(0,10)+'.json';
      document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
    }else downloadTasksCSV(tasks,stages,'flowtask-backup-'+backupFormat+'.csv',backupFormat==='semicolon'?';':',');
    setFeedback({type:'success',message:'Backup exportado com '+tasks.length+' processo(s). Guarde o arquivo em local seguro.'});
  };

  const handleCopyTsv = async () => {
    try {
      await copyTasksToClipboardTSV(tasks, stages);
      setCopiedTsv(true);
      setFeedback({
        type: 'success',
        message: 'Dados copiados para a área de transferência! Abra o Google Sheets e pressione Ctrl + V para colar.',
      });
      setTimeout(() => setCopiedTsv(false), 3000);
    } catch (err: any) {
      setFeedback({ type: 'error', message: 'Falha ao copiar dados para a área de transferência.' });
    }
  };

  const requireAdmin = () => { if (currentUser.role === 'Administrador') return true; setFeedback({type:'error',message:'Somente administradores podem importar, limpar ou restaurar dados.'}); return false; };

  // Arquivos e conteúdo colado percorrem exatamente a mesma validação e prévia.
  const previewCsvText=(text:string)=>{
    if(!text.trim())throw Error('Cole um cabeçalho e pelo menos uma linha de dados.');
    if(new Blob([text]).size>5*1024*1024)throw Error('O CSV deve ter até 5 MB.');
    const parsedRows=readAdministrativeCsv(text,csvSeparator),headers=parsedRows[0]||[];
    if(isAllProcessesExport(headers)){setRoundtripSource(text);setFeedback(null);return;}
    if(administrativeHeaderIndex(parsedRows)>=0){
      setCsvSource({text,separator:csvSeparator});setFeedback(null);return;
    }
    if(parsedRows.length<=1)throw Error('O CSV está vazio ou não possui linhas de dados. Confira o conteúdo e o separador.');
    let importedTasks:ProcessTask[];
    try{importedTasks=importProcessCsv(text,stages,currentUser.name,csvSeparator);}
    catch(error){
      if(error instanceof Error&&error.message.includes('Formato CSV não reconhecido')){
        setCsvSource({text,separator:csvSeparator});setFeedback(null);return;
      }
      throw error;
    }
    if(!importedTasks.length)throw Error('Nenhum processo válido encontrado no CSV.');
    validateImportedProcesses(importedTasks,10000);
    setBackupPreview({tasks:importedTasks,format:headers.some(h=>h.includes('Dados completos JSON'))?'CSV FLOWTASK completo':'CSV cadastral sem dados completos'});
    setFeedback(null);
  };
  const handlePastedCsv=()=>{
    if(!requireAdmin())return;
    setCsvSource(null);setBackupPreview(null);setRoundtripSource(null);
    try{previewCsvText(csvPastedText);}
    catch(error){setFeedback({type:'error',message:error instanceof Error?error.message:'Falha ao interpretar o CSV.',details:'Confira o cabeçalho, a separação de colunas e os registros antes de importar.'});}
  };

  // Importar arquivo CSV do computador
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!requireAdmin()) { e.target.value = ''; return; }
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvSource(null);setBackupPreview(null);setRoundtripSource(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        if(file.name.toLowerCase().endsWith('.xlsx')){
          const rows=await readProcessXlsx(event.target?.result as ArrayBuffer);
          if(!isAllProcessesImportHeaders(rows[0]||[]))throw Error('O XLSX deve conter os cabeçalhos de Todos os Processos.');
          const csv=rows.map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(';')).join('\r\n');
          setRoundtripSource(csv);setFeedback(null);return;
        }
        const text = decodeCsvBytes(event.target?.result as ArrayBuffer,file.name.toLowerCase().endsWith('.json')?'utf-8':csvEncoding);
        if (!text) throw new Error('Arquivo vazio');
        if(file.name.toLowerCase().endsWith('.json')){
          const backup=readProcessBackup(text);setBackupPreview({tasks:backup.processes,format:'JSON completo'});setFeedback(null);return;
        }
        previewCsvText(text);
      } catch (err: any) {
        setFeedback({
          type: 'error',
          message: err.message || 'Erro ao processar o arquivo CSV.',
          details:'Confira a linha de cabeçalhos e o separador. Arquivos externos podem ter suas colunas relacionadas manualmente antes da inclusão.',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror=()=>setFeedback({type:'error',message:'Não foi possível ler o arquivo CSV.'});
    reader.readAsArrayBuffer(file);
  };

  // Limpar base de dados para começar do zero
  const handleConfirmClearZero = async () => {
    if (!requireAdmin() || loading) return;
    setLoading(true);
    try {
      const success = await onClearAllTasks();
      if (!success) {
        setFeedback({type:'error',message:'A limpeza não foi confirmada no Firestore. Os processos podem permanecer na base.'});
        return;
      }
      setShowClearConfirm(false);
      setFeedback({type:'success',message:'Limpeza confirmada pelo Firestore. A coleção de processos foi verificada no servidor.'});
    } catch (error) {
      setFeedback({type:'error',message:'Falha ao limpar o Firestore: '+(error instanceof Error?error.message:String(error))});
    } finally {setLoading(false);}
  };

  const spreadsheetUrl = linkedSpreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${linkedSpreadsheetId}`
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="ft-globe-shell bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-emerald-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-700 rounded-lg text-white shadow-xs">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Importação, backup e Google Sheets
              </h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                Envie CSV ou JSON do computador, ou conecte uma planilha do Google.
              </p>
            </div>
          </div>
          <WindowGlobe/>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-700 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          {feedback && (
            <div
              className={`p-3.5 rounded-xl text-xs flex flex-col gap-1 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                  : feedback.type === 'error'
                  ? 'bg-rose-50 text-rose-900 border-rose-200'
                  : feedback.type === 'warning'
                  ? 'bg-amber-50 text-amber-900 border-amber-200'
                  : 'bg-blue-50 text-blue-900 border-blue-200'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : feedback.type === 'error' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                ) : (
                  <Info className="w-4 h-4 text-amber-600 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
              {feedback.details && (
                <p className="text-[11px] leading-relaxed opacity-90 pl-6">
                  {feedback.details}
                </p>
              )}
            </div>
          )}

          <section className="space-y-3 rounded-xl border border-blue-200 bg-white p-4">
            <h3 className="font-bold text-blue-950">Importação de arquivos locais</h3>
            <p className="text-xs text-slate-600">Importe a planilha Todos os Processos (.xlsx ou .csv) para atualizar os registros correspondentes ou incluir novos. Não é necessário autorizar o Google Sheets.</p>
            {/* Alternativas de Exportação / Importação Rápida */}
            <div className="pt-2 border-t border-slate-200">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-2">
                Importar arquivos e exportar backups:
              </span>
              <p className="mb-2 text-xs text-slate-600">JSON e CSV FLOWTASK incluem os dados completos dos processos. A restauração inclui somente registros ausentes. Os arquivos guardam referências a anexos, sem baixar documentos externos.</p>
              <label className="mb-3 block text-xs font-semibold">Formato do backup<SearchableSelect aria-label="Formato de exportação do backup" value={backupFormat} onChange={e=>setBackupFormat(e.target.value as typeof backupFormat)} className="ml-2 rounded border p-2"><option value="json">JSON completo</option><option value="comma">CSV FLOWTASK — vírgula</option><option value="semicolon">CSV FLOWTASK — ponto e vírgula (Excel)</option></SearchableSelect></label>
              <div className="mb-3 flex flex-wrap gap-3 text-xs"><label>Separador na importação CSV<SearchableSelect aria-label="Separador na importação CSV" value={csvSeparator} onChange={e=>setCsvSeparator(e.target.value as typeof csvSeparator)} className="ml-2 rounded border p-2"><option value="auto">Automático</option><option value=",">Vírgula</option><option value=";">Ponto e vírgula</option></SearchableSelect></label><label>Codificação na importação CSV<SearchableSelect aria-label="Codificação na importação" value={csvEncoding} onChange={e=>setCsvEncoding(e.target.value as typeof csvEncoding)} className="ml-2 rounded border p-2"><option value="auto">Automática</option><option value="utf-8">UTF-8</option><option value="windows-1252">Windows-1252 (Excel antigo)</option></SearchableSelect></label></div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer"
                  title="Baixa um arquivo .csv pronto para abrir no Excel ou Google Sheets"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  Exportar backup
                </button>

                <button
                  type="button"
                  onClick={handleCopyTsv}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer"
                  title="Copia os dados para colar direto no Google Sheets (Ctrl+V)"
                >
                  <Copy className="w-3.5 h-3.5 text-indigo-600" />
                  {copiedTsv ? 'Copiado!' : 'Copiar Dados para Colar (Ctrl+V)'}
                </button>

                <label className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer">
                  <FileUp className="w-3.5 h-3.5 text-blue-600" />
                  <span>Importar planilha Excel, CSV ou backup JSON {currentUser.role !== 'Administrador' ? '(somente administrador)' : ''}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.csv,.json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {currentUser.role==='Administrador'&&<div className="mt-3 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
                <label htmlFor="ft-import-csv-paste" className="block text-xs font-bold text-indigo-950">Ou cole o conteúdo CSV diretamente (Ctrl+V)</label>
                <textarea id="ft-import-csv-paste" aria-label="Colar conteúdo CSV para importação"
                  value={csvPastedText} onChange={event=>setCsvPastedText(event.target.value)}
                  rows={5} placeholder="Cole aqui os cabeçalhos e registros do CSV ou células copiadas do Excel."
                  className="w-full rounded-lg border border-indigo-300 bg-white p-3 font-mono text-xs text-slate-900"/>
                <button type="button" disabled={!csvPastedText.trim()} onClick={handlePastedCsv}
                  className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-800 disabled:opacity-50">Analisar CSV colado</button>
                <p className="text-xs text-indigo-900">A colagem abre a mesma prévia, mapeamento de colunas, verificação de duplicidade e confirmação da importação usada por arquivos CSV. Nada é salvo antes da confirmação.</p>
              </div>}
            </div>
          </section>
          {currentUser.role==='Administrador'&&onStandardizeProcesses&&<section aria-label="Padronizar identificação dos processos" className="rounded-xl border p-4 space-y-2">
            <p className="text-sm">Padronizar nomes e números dos {tasks.length} processos existentes. Identificadores PROC válidos são mantidos; os demais recebem a próxima sequência. Ordem: data de abertura e ID. A chave original e o histórico são preservados.</p>
            <button type="button" disabled={standardizing} onClick={async()=>{setStandardizing(true);setIdentityResult('');try{const count=await onStandardizeProcesses();setIdentityResult(`${count} processo(s) padronizado(s).`);}catch(error){setIdentityResult('Falha na padronização: '+(error instanceof Error?error.message:String(error))+' Lotes anteriores podem ter sido concluídos. Você pode repetir sem renumerar os já padronizados.');}finally{setStandardizing(false);}}} className="rounded border px-3 py-2 text-sm disabled:opacity-50">{standardizing?'Padronizando…':'Aplicar padrão aos processos existentes'}</button>
            {!!identityResult&&<p role="status" className="text-sm">{identityResult}</p>}
          </section>}
          {roundtripSource&&<AllProcessesImportPreview key={roundtripSource} source={roundtripSource} tasks={tasks} stages={stages} actor={currentUser} onImport={onImportAllProcesses} onCancel={()=>setRoundtripSource(null)}/>}
          {backupPreview&&<BackupImportPreview incoming={backupPreview.tasks} format={backupPreview.format} existing={tasks} stages={stages} actor={currentUser} onImport={onImportBackupTasks} onCancel={()=>setBackupPreview(null)}/>}
          {csvSource&&<CsvColumnMappingPreview key={csvSource.text} text={csvSource.text} separator={csvSource.separator} stages={stages} actor={currentUser} existing={tasks} onImport={onImportAssociatedTasks} onCancel={()=>setCsvSource(null)}/>}


          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">1. Conta do login no FLOWTASK</h3>
            <p className="text-sm font-semibold text-slate-900">{firebaseUser?.displayName || 'Usuário conectado'}</p>
            <p className="text-xs text-slate-600 break-all">{firebaseUser?.email}</p>
            <p role="status" className="text-xs text-slate-600">
              {accessToken ? 'Sheets autorizado com a mesma conta do login.' : 'Autorize o acesso às planilhas com a mesma conta usada no FLOWTASK.'}
            </p>
            {accessToken ? (
              <button type="button" disabled={loading} onClick={onGoogleSignOut}
                className="px-3 py-2 rounded-lg border border-rose-200 text-xs font-semibold text-rose-700 disabled:opacity-50">
                Desconectar Sheets
              </button>
            ) : (
              <button type="button" disabled={loading} onClick={handleGoogleSignInClick}
                className="px-3 py-2 rounded-lg bg-emerald-700 text-xs font-bold text-white disabled:opacity-50">
                {loading ? 'Autorizando...' : 'Autorizar Sheets com minha conta'}
              </button>
            )}
            <p className="text-[11px] text-slate-500">A autorização pode ser solicitada novamente após recarregar a página ou expirar. Desconectar o Sheets mantém seu acesso ao FLOWTASK.</p>
          </div>

          {/* Section 2: Google Spreadsheet Linking & Synchronization */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                2. Planilha do Google Sheets
              </h3>
              <button
                type="button"
                onClick={() => setShowHelpSharing(!showHelpSharing)}
                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Como compartilhar o link?
              </button>
            </div>

            {showHelpSharing && (
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-indigo-950">
                  <Info className="w-4 h-4 text-indigo-600" />
                  Como usar qualquer planilha do Google Sheets pelo link:
                </div>
                <ol className="list-decimal list-inside space-y-1 text-[11px] text-indigo-800 pl-1">
                  <li>Abra sua planilha no Google Sheets (docs.google.com/spreadsheets).</li>
                  <li>Clique no botão <strong>Compartilhar</strong> (canto superior direito).</li>
                  <li>Mantenha o acesso <strong>Restrito</strong> e compartilhe com o e-mail usado no login do FLOWTASK. Para sincronizar alterações, conceda permissão de Editor.</li>
                  <li>Copie o link da barra do navegador, cole no campo abaixo e autorize o Sheets com sua conta.</li>
                </ol>
              </div>
            )}

            {linkedSpreadsheetId ? (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
                      Planilha Atualmente Vinculada:
                    </span>
                    <h4 className="text-sm font-black text-slate-900 mt-0.5">
                      {linkedSpreadsheetTitle || 'Planilha de Processos'}
                    </h4>
                    <p className="text-[10px] text-slate-500 font-mono mt-0.5 truncate max-w-sm">
                      ID: {linkedSpreadsheetId}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={spreadsheetUrl!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition active:scale-95"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Abrir no Sheets
                    </a>
                    <button
                      type="button"
                      onClick={() => onSetLinkedSpreadsheet(null, null)}
                      disabled={currentUser.role !== 'Administrador'}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                      title="Desvincular Planilha"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-emerald-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoSync}
                      onChange={(e) => onSetAutoSync(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <span>Sincronização automática ao salvar processos</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {if(requireAdmin())setActionConfirm('import');}}
                      disabled={loading || Boolean(actionConfirm)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Importar do Sheets
                    </button>

                    <button
                      type="button"
                      onClick={() => setActionConfirm('export')}
                      disabled={loading || Boolean(actionConfirm)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-100 shadow-2xs transition cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Enviar para o Sheets
                    </button>
                  </div>
                </div>

                <button type="button" onClick={handleSafeSync}
                  disabled={loading || !accessToken}
                  className="w-full px-3 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold">
                  {loading ? 'Conciliando...' : 'Sincronizar nos dois sentidos (com proteção de conflitos)'}
                </button>
                <p className="text-xs text-amber-800">Importação e envio utilizam a mesma proteção contra conflitos. É necessário conectar sua conta Google.</p>
                {/* Inline Confirmation for Export or Import */}
                {actionConfirm && (
                  <div className="mt-3 p-3 bg-white border border-emerald-300 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>
                        {actionConfirm === 'export'
                          ? `Deseja enviar os ${tasks.length} processos atuais para a planilha vinculada?`
                          : 'Deseja importar as tarefas da planilha? Isso carregará os processos da planilha no sistema.'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      {actionConfirm === 'export' ? (
                        <button
                          type="button"
                          onClick={handleExecuteExportToSheet}
                          disabled={loading}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                        >
                          {loading ? 'Enviando...' : 'Confirmar Envio'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleExecuteImportFromSheet}
                          disabled={loading || currentUser.role !== 'Administrador'}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                        >
                          {loading ? 'Importando...' : 'Confirmar Importação'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActionConfirm(null)}
                        disabled={loading}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Criar Nova */}
                  <button
                    type="button"
                    onClick={handleCreateNewSheet}
                      disabled={currentUser.role !== 'Administrador' || (loading || !accessToken)}
                    className="p-4 bg-white hover:bg-emerald-50/50 border border-emerald-300 hover:border-emerald-500 rounded-xl flex flex-col items-center justify-center text-center gap-2 shadow-2xs transition active:scale-95 disabled:opacity-50 cursor-pointer"
                  >
                    <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-full">
                      <Plus className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-black text-slate-900">
                        Criar Nova Planilha no Meu Drive
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Cria arquivo com as colunas formatadas (requer login acima)
                      </div>
                    </div>
                  </button>

                  {/* Vincular por Link */}
                  <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <LinkIcon className="w-4 h-4 text-indigo-600" />
                      <span>Vincular por Link ou ID</span>
                    </div>
                    <input
                      type="text"
                      value={existingInput}
                      onChange={(e) => setExistingInput(e.target.value)}
                      placeholder="Cole a URL ou ID do Google Sheets..."
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleLinkExisting}
                      disabled={currentUser.role !== 'Administrador' || loading || !existingInput.trim()}
                      className="w-full py-2 px-3 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs transition active:scale-95 disabled:opacity-50 cursor-pointer"
                    >
                      {loading ? 'Verificando...' : 'Vincular Planilha Existente'}
                    </button>
                  </div>
                </div>
              </div>
            )}


          </div>

          {/* Section 3: Iniciar Base do Zero */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xs font-black text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                  <RotateCcw className="w-4 h-4 text-amber-700" />
                  3. Iniciar Base de Processos do Zero
                </h3>
                <p className="text-xs text-amber-900 mt-1">
                  Atualmente há <strong>{tasks.length} processo(s)</strong> cadastrados. Se você deseja cadastrar todos os seus processos reais a partir do zero (sem as tarefas fictícias de demonstração), limpe a base abaixo.
                </p>
              </div>
            </div>

            {!showClearConfirm ? (
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={currentUser.role !== 'Administrador'}
                  onClick={() => {if(requireAdmin())setShowClearConfirm(true);}}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition active:scale-95 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Limpar Dados e Começar do Zero (0)
                </button>
              </div>
            ) : (
              <div className="p-3 bg-white border border-rose-200 rounded-lg space-y-2">
                <div className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  Confirmação: Tem certeza que deseja limpar todos os processos atuais?
                </div>
                <p className="text-[11px] text-slate-600">
                  Esta ação deixará a listagem com 0 tarefas, pronta para você cadastrar seus dados reais ou importar da sua planilha do Google Sheets.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleConfirmClearZero}
                    disabled={loading || currentUser.role !== 'Administrador'}
                    className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-md text-xs font-bold transition cursor-pointer"
                  >
                    Sim, Limpar Tudo e Começar do Zero
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-xs font-semibold transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-slate-500">
            {linkedSpreadsheetId
              ? `Planilha vinculada: ${linkedSpreadsheetTitle || linkedSpreadsheetId}`
              : 'Nenhuma planilha vinculada no momento'}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold shadow-xs transition cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

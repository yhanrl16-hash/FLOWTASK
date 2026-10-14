import React, { useState, useRef } from 'react';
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
  parseCSV,
  rowToTask,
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
  onSafeSync: () => Promise<number>;
  onClearAllTasks: () => void;
  onRestoreMockTasks: () => void;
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
  onSafeSync,
  onClearAllTasks,
  onRestoreMockTasks,
}) => {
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
          'Se a janela de contas do Google não abriu, verifique se o seu navegador bloqueou o pop-up (ícone de aviso na barra de navegação/URL). Você também pode sincronizar colando o link da planilha compartilhada abaixo.',
      });
    } finally {
      setLoading(false);
    }
  };

  // Criar nova planilha no Google Drive
  const handleCreateNewSheet = async () => {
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
    setActionConfirm(null);
    await handleSafeSync();
  };

  // Download do arquivo CSV formatado
  const handleDownloadCsv = () => {
    downloadTasksCSV(tasks, stages);
    setFeedback({
      type: 'success',
      message: 'Arquivo "processos-gestaofluxo.csv" baixado! Compatível com Google Sheets e Excel.',
    });
  };

  // Copiar dados TSV para colar no Sheets (Ctrl+V)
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

  // Importar arquivo CSV do computador
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        if (!text) throw new Error('Arquivo vazio');
        const rows = parseCSV(text);
        if (rows.length <= 1) {
          throw new Error('O arquivo CSV não possui linhas de registros suficientes.');
        }

        const importedTasks = rows
          .slice(1)
          .filter((r) => r.length > 0 && Boolean(r[0] || r[1] || r[6]))
          .map((r, i) => rowToTask(r, stages, currentUser.name, i));

        if (importedTasks.length === 0) {
          throw new Error('Nenhum processo válido encontrado no arquivo.');
        }

        onImportTasks(importedTasks);
        setFeedback({
          type: 'success',
          message: `${importedTasks.length} processo(s) importados com sucesso a partir do arquivo CSV local!`,
        });
      } catch (err: any) {
        setFeedback({
          type: 'error',
          message: err.message || 'Erro ao processar o arquivo CSV.',
        });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  // Limpar base de dados para começar do zero
  const handleConfirmClearZero = () => {
    onClearAllTasks();
    setShowClearConfirm(false);
    setFeedback({
      type: 'success',
      message: 'Base limpa com sucesso! Agora você possui 0 processos para cadastrar ou importar.',
    });
  };

  const spreadsheetUrl = linkedSpreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${linkedSpreadsheetId}`
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden my-auto">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-emerald-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-700 rounded-lg text-white shadow-xs">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Sincronização & Integração Google Sheets
              </h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                Vincule processos a uma planilha do Google por Conta ou Link Direto.
              </p>
            </div>
          </div>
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

          {/* Section 1: Google Account Connection */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                1. Conexão com Conta Google
              </h3>
              {firebaseUser ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Conectado
                </span>
              ) : (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                  Não Conectado
                </span>
              )}
            </div>

            {!firebaseUser ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Conecte sua conta do Google para permitir criar e sincronizar planilhas diretamente no seu Google Drive.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleGoogleSignInClick}
                    disabled={loading}
                    className="flex items-center justify-center gap-2.5 px-4 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg shadow-2xs text-xs font-bold text-slate-700 transition active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 48 48">
                      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                    </svg>
                    <span>Conectar / Selecionar Conta Google</span>
                  </button>

                  <span className="text-[11px] text-slate-500">
                    (Se o navegador bloquear o pop-up, utilize o link direto da planilha no item 2)
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3">
                  {firebaseUser.photoURL ? (
                    <img
                      src={firebaseUser.photoURL}
                      alt={firebaseUser.displayName || 'Google User'}
                      className="w-9 h-9 rounded-full border border-slate-300"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-xs">
                      {firebaseUser.displayName?.[0] || 'G'}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {firebaseUser.displayName || 'Usuário Google Conectado'}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {firebaseUser.email}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onGoogleSignOut}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Desconectar
                </button>
              </div>
            )}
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
                  <li>Em "Acesso geral", selecione <strong>Qualquer pessoa com o link</strong> (como Leitor ou Editor).</li>
                  <li>Copie o link da barra do navegador e cole no campo abaixo. Pronto! Você poderá importar diretamente sem login.</li>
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
                      onClick={() => setActionConfirm('import')}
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
                          disabled={loading}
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
                    disabled={loading || !firebaseUser}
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
                      disabled={loading || !existingInput.trim()}
                      className="w-full py-2 px-3 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs transition active:scale-95 disabled:opacity-50 cursor-pointer"
                    >
                      {loading ? 'Verificando...' : 'Vincular Planilha Existente'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Alternativas de Exportação / Importação Rápida */}
            <div className="pt-2 border-t border-slate-200">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-2">
                Ações Rápidas (Exportação e Importação de Arquivos):
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer"
                  title="Baixa um arquivo .csv pronto para abrir no Excel ou Google Sheets"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  Baixar Planilha CSV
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
                  <span>Importar Arquivo CSV Local</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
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
                  onClick={() => setShowClearConfirm(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition active:scale-95 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Limpar Dados e Começar do Zero (0)
                </button>

                {tasks.length === 0 && (
                  <button
                    type="button"
                    onClick={onRestoreMockTasks}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restaurar Dados de Demonstração
                  </button>
                )}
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

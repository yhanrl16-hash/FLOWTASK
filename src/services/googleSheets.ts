import {readAdministrativeCsv} from '../utils/administrativeCsv';
import {repairTextEncoding} from '../utils/textEncoding';
import {exportedPaymentReferences} from '../utils/exportedPaymentReferences';
import { ProcessTask, Stage, Priority, PaymentMethod } from '../types';
import { calculateSLA, SLA_MS, isTaskClosed } from '../utils/sla';

export function parsePossibleDate(val?: string): string {
  if (!val || !val.trim()) return new Date().toISOString();
  const trimmed = val.trim();
  // Support DD/MM/YYYY, HH:MM:SS or DD/MM/YYYY às HH:MM
  const ptBrMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(?:às )?(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (ptBrMatch) {
    const [, d, m, y, hr, min, sec] = ptBrMatch;
    const date = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hr || 0),
      Number(min || 0),
      Number(sec || 0)
    );
    if (!isNaN(date.getTime())) return date.toISOString();
  }
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) return parsed.toISOString();
  return new Date().toISOString();
}

export function parseCurrencyString(val: any): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const str = String(val || '').trim();
  if (!str) return 0;
  if (str.includes(',') && str.includes('.')) {
    const cleaned = str.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
  }
  if (str.includes(',')) {
    const cleaned = str.replace(/[^\d,-]/g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
  }
  const cleaned = str.replace(/[^\d.-]/g, '');
  return parseFloat(cleaned) || 0;
}

export const SHEETS_COLUMNS = [
  'ID do Processo',
  'Nome da Tarefa',
  'Tipo de Processo',
  'Empreendimento',
  'Quadra',
  'Lote',
  'Cliente / Titular',
  'CPF / CNPJ',
  'SPE / Construtora',
  'Responsável',
  'Departamento',
  'Prioridade',
  'Etapa Atual',
  'Início da Etapa',
  'Prazo SLA 48h',
  'Status SLA',
  'Data Abertura',
  'Previsão Conclusão',
  'Descrição',
  'Observações',
  'Valor a Pagar (R$)',
  'Beneficiário',
  'Forma de Pagamento',
  'Vencimento Pagamento',
  'Status do Pagamento',
  'Processos de PGTO',
];

// Formato antigo: JSON em Z. Novo: referência de pagamento em Z e JSON em AA.
const LEGACY_FULL_DATA_COLUMN = 25;
const FULL_DATA_COLUMN = SHEETS_COLUMNS.length;
const fullDataColumn=(header:readonly string[])=>repairTextEncoding(String(header[LEGACY_FULL_DATA_COLUMN]||'')).trim()===SHEETS_COLUMNS[LEGACY_FULL_DATA_COLUMN]?FULL_DATA_COLUMN:LEGACY_FULL_DATA_COLUMN;
const JSON_CHUNK_SIZE = 30000;
const MAX_JSON_PARTS = 675; // A:ZZ comporta 702 colunas.
const FULL_DATA_HEADER = 'Dados completos JSON (parte 1)';

function completeTaskCells(task: ProcessTask): string[] {
  const json = JSON.stringify(task);
  if (!json) throw new Error('Processo inválido para exportação.');
  const parts:string[]=[];
  for(let offset=0;offset<json.length;){
    let end=Math.min(offset+JSON_CHUNK_SIZE,json.length);
    // Never split a Unicode surrogate pair across CSV cells (UTF-8 would replace it).
    if(end<json.length&&/[\uD800-\uDBFF]/.test(json[end-1])&&/[\uDC00-\uDFFF]/.test(json[end]))end--;
    parts.push(json.slice(offset,end));offset=end;
  }
  if (parts.length > MAX_JSON_PARTS) throw new Error(`Processo ${task.processNumber} excede o limite de dados do Google Sheets.`);
  return parts;
}

function exportRows(tasks: ProcessTask[], stages: Stage[]): (string | number)[][] {
  const rows = tasks.map(task => [...taskToRow(task, stages), ...completeTaskCells(task)]);
  const partCount = Math.max(1, ...rows.map(row => row.length - FULL_DATA_COLUMN));
  const header = [...SHEETS_COLUMNS, ...Array.from({length: partCount}, (_, i) => `Dados completos JSON (parte ${i + 1})`)];
  return [header, ...rows];
}

function importRows(rows: string[][], stages: Stage[], defaultAssignee: string, header:readonly string[]=[]): ProcessTask[] {
  const ids = new Set<string>();
  const numbers = new Set<string>();
  return rows.filter(r => r.length > 0 && Boolean(r[0] || r[1])).map((row, index) => {
    const pieces = row.slice(fullDataColumn(header)).filter(Boolean);
    let task: ProcessTask;
    if (pieces.length) {
      try {
        task = JSON.parse(pieces.join('')) as ProcessTask;
        if (!task || typeof task !== 'object' || !task.id || !task.processNumber || !Array.isArray(task.history)) throw new Error('Estrutura incompleta');
      } catch {
        throw new Error(`Dados completos inválidos na linha ${index + 2}. Importação cancelada para evitar perda de informações.`);
      }
    } else {
      task = rowToTask(row, stages, defaultAssignee, index);
    }
    const numberKey = task.processNumber.trim().toLowerCase();
    if (ids.has(task.id) || numbers.has(numberKey)) throw new Error(`Processo duplicado na linha ${index + 2}: ${task.processNumber}.`);
    ids.add(task.id);
    numbers.add(numberKey);
    return task;
  });
}

/** CSV de backup do próprio FLOWTASK; preserva as partes JSON completas. */
export function importProcessCsv(text:string,stages:Stage[],assignee:string,separator:'auto'|','|';'='auto'):ProcessTask[]{
 const [header,...rows]=readAdministrativeCsv(text,separator);
 if(!header||SHEETS_COLUMNS.slice(0,LEGACY_FULL_DATA_COLUMN).some((name,i)=>repairTextEncoding(header[i]||'').trim()!==name))throw Error('Formato CSV não reconhecido. Use o modelo administrativo com cabeçalhos ou o CSV exportado pelo FLOWTASK.');
 return importRows(rows,stages,assignee,header);
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) {
    return match[1];
  }
  return trimmed;
}

export function taskToRow(task: ProcessTask, stages: Stage[]): (string | number)[] {
  const currentStage = stages.find((s) => s.id === task.currentStageId);
  const isCompleted = isTaskClosed(task.currentStageId, stages);
  const sla = calculateSLA(task.currentStageStartedAt, new Date(), isCompleted);

  return [
    task.processNumber || '',
    task.taskName || '',
    task.processType || '',
    task.enterprise || '',
    task.quadra || '',
    task.lote || '',
    task.clientName || '',
    task.clientDoc || '',
    task.companySpe || '',
    task.currentAssignee || '',
    task.department || '',
    task.priority.toUpperCase(),
    currentStage?.name || task.currentStageId,
    task.currentStageStartedAt ? new Date(task.currentStageStartedAt).toLocaleString('pt-BR') : '',
    task.currentStageDeadlineAt ? new Date(task.currentStageDeadlineAt).toLocaleString('pt-BR') : '',
    sla.statusLabel,
    task.openedAt ? new Date(task.openedAt).toLocaleString('pt-BR') : '',
    task.expectedEndAt ? new Date(task.expectedEndAt).toLocaleString('pt-BR') : '',
    task.description || '',
    task.notes || '',
    task.payment?.amount ? Number(task.payment.amount) : '',
    task.payment?.beneficiary || '',
    task.payment?.paymentType || '',
    task.payment?.dueDate || '',
    task.payment?.status ? task.payment.status.toUpperCase() : '',
    exportedPaymentReferences(task),
  ];
}

export function rowToTask(row: string[], stages: Stage[], defaultAssignee: string, index: number): ProcessTask {
  const [
    processNumber = `PROC-2026-${String(index + 1).padStart(4, '0')}`,
    taskName = `Tarefa ${index + 1}`,
    processType = 'Geral',
    enterprise = 'Empreendimento Principal',
    quadra = 'Qd 01',
    lote = 'Lt 01',
    clientName = 'Cliente Titular',
    clientDoc = '000.000.000-00',
    companySpe = 'SPE Incorporadora',
    currentAssignee = defaultAssignee,
    department = 'Administrativo',
    priorityRaw = 'normal',
    stageName = 'Aguardando Conferência',
    stageStartedRaw = '',
    stageDeadlineRaw = '',
    _slaStatus = '',
    openedAtRaw = '',
    expectedEndAtRaw = '',
    description = '',
    notes = '',
    paymentAmount = '',
    paymentBeneficiary = '',
    paymentType = 'Boleto',
    paymentDueDate = '',
    paymentStatus = '',
  ] = row;

  let priority: Priority = 'normal';
  const pLower = (priorityRaw || '').toLowerCase();
  if (pLower.includes('urgente')) priority = 'urgente';
  else if (pLower.includes('alta')) priority = 'alta';
  else if (pLower.includes('baixa')) priority = 'baixa';

  const matchedStage = stages.find(
    (s) => s.name.toLowerCase() === (stageName || '').toLowerCase()
  ) || stages[0];

  const nowIso = new Date().toISOString();
  const stageStartedIso = stageStartedRaw ? parsePossibleDate(stageStartedRaw) : nowIso;
  const stageDeadlineIso = stageDeadlineRaw
    ? parsePossibleDate(stageDeadlineRaw)
    : new Date(new Date(stageStartedIso).getTime() + SLA_MS).toISOString();

  const numAmount = parseCurrencyString(paymentAmount);
  const hasPayment = numAmount > 0 || Boolean(paymentBeneficiary);

  return {
    id: `task-sheets-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 4)}`,
    taskName: taskName || 'Tarefa Importada',
    processNumber: processNumber || `PROC-2026-${String(index + 1).padStart(4, '0')}`,
    category: 'Distrato Bilateral',
    clientId: `CLI-${String(index + 1).padStart(4, '0')}`,
    loteamento: enterprise || 'Loteamento Principal',
    processType: processType || 'Geral',
    enterprise: enterprise || 'Empreendimento',
    quadra: quadra || '01',
    lote: lote || '01',
    clientName: clientName || 'Cliente',
    clientDoc: clientDoc || '000.000.000-00',
    companySpe: companySpe || 'SPE',
    currentAssignee: currentAssignee || defaultAssignee,
    assignedAt: nowIso,
    department: department || 'Administrativo',
    priority,
    openedAt: openedAtRaw ? parsePossibleDate(openedAtRaw) : nowIso,
    expectedEndAt: expectedEndAtRaw ? parsePossibleDate(expectedEndAtRaw) : new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
    description: description || '',
    notes: notes || '',
    currentStageId: matchedStage.id,
    currentStageStartedAt: stageStartedIso,
    currentStageDeadlineAt: stageDeadlineIso,
    isOverdueEver: false,
    hasPayment,
    payment: hasPayment
      ? {
          amount: numAmount,
          beneficiary: paymentBeneficiary || clientName,
          bank: '001 - Banco do Brasil S.A.',
          agency: '',
          account: '',
          dueDate: paymentDueDate || new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString().split('T')[0],
          paymentType: (paymentType as PaymentMethod) || 'Boleto',
          requestedAt: nowIso,
          status: paymentStatus.toLowerCase().includes('pago') ? 'pago' : 'solicitado',
          responsiblePayer: currentAssignee || defaultAssignee,
        }
      : undefined,
    timers: [
      {
        id: `timer-init-${Date.now()}`,
        stageId: matchedStage.id,
        stageName: matchedStage.name,
        startedAt: stageStartedIso,
        deadlineAt: stageDeadlineIso,
        status: 'em_andamento',
        elapsedMs: 0,
      },
    ],
    history: [
      {
        id: `hist-init-${Date.now()}`,
        timestamp: nowIso,
        user: 'Google Sheets Import',
        previousStageName: '',
        newStageName: matchedStage.name,
        reason: 'Importado / Criado via integração Google Sheets',
        previousTimerDurationMs: 0,
        completedOnTime: true,
        newDeadline: stageDeadlineIso,
      },
    ],
    auditLogs: [
      {
        id: `aud-init-${Date.now()}`,
        taskId: `task-sheets-${index}`,
        processNumber,
        timestamp: nowIso,
        user: 'Google Sheets',
        action: 'Sincronização',
        newValue: `Registro sincronizado com o Google Sheets`,
      },
    ],
    comments: [],
    pendings: [],
    documents: [],
    approvals: [],
  };
}

export async function createProcessSpreadsheet(
  accessToken: string,
  title?: string,
  initialTasks: ProcessTask[] = [],
  stages: Stage[] = []
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; title: string }> {
  const sheetTitle = title || 'GestãoFluxo - Controle de Processos e Tarefas';

  const rows = exportRows(initialTasks, stages);

  const createBody = {
    properties: {
      title: sheetTitle,
    },
    sheets: [
      {
        properties: {
          title: 'Processos',
          gridProperties: {
            frozenRowCount: 1,
          },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              {
                values: rows[0].map((col) => ({
                  userEnteredValue: { stringValue: col },
                  userEnteredFormat: {
                    backgroundColor: { red: 0.29, green: 0.33, blue: 0.91 },
                    textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
                    horizontalAlignment: 'CENTER',
                  },
                })),
              },
              ...rows.slice(1).map((row) => ({
                values: row.map((val) => {
                  if (typeof val === 'number') {
                    return { userEnteredValue: { numberValue: val } };
                  }
                  return { userEnteredValue: { stringValue: String(val) } };
                }),
              })),
            ],
          },
        ],
      },
    ],
  };

  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(createBody),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Erro ao criar planilha: HTTP ${res.status}`);
  }

  const data = await res.json();
  const spreadsheetId = data.spreadsheetId;
  const spreadsheetUrl = data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;

  return {
    spreadsheetId,
    spreadsheetUrl,
    title: sheetTitle,
  };
}

export async function syncAllTasksToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  tasks: ProcessTask[],
  stages: Stage[]
): Promise<void> {
  const sheetMetadataRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!sheetMetadataRes.ok) {
    throw new Error('Não foi possível verificar as abas da planilha. Envio cancelado para preservar os dados.');
  }
  const metadata = await sheetMetadataRes.json();
  const sheetTabName = metadata.sheets?.find((sheet: { properties?: { title?: string } }) => sheet.properties?.title === 'Processos')?.properties?.title;
  if (!sheetTabName) {
    throw new Error('A aba Processos não foi encontrada. Envio cancelado para não modificar outras abas.');
  }

  // Prepare the complete payload before changing the remote sheet.
  const values = exportRows(tasks, stages);
  // Clear existing content from row 1 onwards
  const clearRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'${encodeURIComponent(sheetTabName)}'!A1:ZZ:clear`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!clearRes.ok) {
    const error = await clearRes.json().catch(() => ({}));
    throw new Error(error.error?.message || 'Falha ao limpar a aba Processos. Envio interrompido.');
  }

  // Write headers + data

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'${encodeURIComponent(sheetTabName)}'!A1?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values }),
    }
  );

  if (!updateRes.ok) {
    const err = await updateRes.json().catch(() => ({}));
    throw new Error(err.error?.message || `Erro ao atualizar dados na planilha: HTTP ${updateRes.status}`);
  }
}

export async function appendTaskToSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  task: ProcessTask,
  stages: Stage[]
): Promise<void> {
  const sheetMetadataRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  let sheetTabName = 'Sheet1';
  if (sheetMetadataRes.ok) {
    const meta = await sheetMetadataRes.json();
    const firstSheet = meta.sheets?.[0]?.properties?.title;
    if (firstSheet) sheetTabName = firstSheet;
  }

  // Append with the schema currently present, without shifting legacy JSON cells.
  const headerRes=await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'${encodeURIComponent(sheetTabName)}'!A1:ZZ1`,{headers:{Authorization:`Bearer ${accessToken}`}});
  if(!headerRes.ok)throw Error('Não foi possível confirmar o cabeçalho da planilha. Inclusão cancelada.');
  const header:string[]=(await headerRes.json()).values?.[0]||[];
  if(SHEETS_COLUMNS.slice(0,LEGACY_FULL_DATA_COLUMN).some((name,i)=>repairTextEncoding(String(header[i]||'')).trim()!==name))throw Error('Cabeçalho incompatível. Sincronize a planilha antes de incluir registros.');
  const offset=fullDataColumn(header);
  const row = [...taskToRow(task, stages).slice(0,offset), ...completeTaskCells(task)];

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'${encodeURIComponent(sheetTabName)}'!A1:append?valueInputOption=RAW`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [row],
      }),
    }
  );

  if (!appendRes.ok) {
    const err = await appendRes.json().catch(() => ({}));
    throw new Error(err.error?.message || `Erro ao inserir linha no Google Sheets: HTTP ${appendRes.status}`);
  }
}

export async function fetchTasksFromSpreadsheet(
  accessToken: string,
  spreadsheetId: string,
  stages: Stage[],
  defaultAssignee: string
): Promise<ProcessTask[]> {
  const sheetMetadataRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  let sheetTabName = 'Sheet1';
  if (sheetMetadataRes.ok) {
    const meta = await sheetMetadataRes.json();
    const firstSheet = meta.sheets?.[0]?.properties?.title;
    if (firstSheet) sheetTabName = firstSheet;
  }

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/'${encodeURIComponent(sheetTabName)}'!A1:ZZ`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Erro ao carregar dados da planilha: HTTP ${res.status}`);
  }

  const data = await res.json();
  const rows: string[][] = data.values || [];

  return importRows(rows.slice(1), stages, defaultAssignee, rows[0]||[]);
}

/**
 * Analisador robusto de CSV suportando aspas e quebras de linha
 */
export function parseCSV(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let insideQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    const nextChar = csvText[i + 1];

    if (char === '"') {
      if (insideQuotes && nextChar === '"') {
        currentVal += '"';
        i++; // pula aspas escapadas
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === ',' && !insideQuotes) {
      currentRow.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\r' || char === '\n') && !insideQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      currentRow.push(currentVal.trim());
      if (currentRow.some((c) => c !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentVal = '';
    } else {
      currentVal += char;
    }
  }

  if (currentVal || currentRow.length > 0) {
    currentRow.push(currentVal.trim());
    if (currentRow.some((c) => c !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

/**
 * Lê tarefas de uma planilha pública ou compartilhada ("Qualquer pessoa com o link pode ler")
 * utilizando a API GViz/CSV do Google Sheets (não exige OAuth de login).
 */
export async function fetchTasksFromPublicSpreadsheet(
  spreadsheetId: string,
  stages: Stage[],
  defaultAssignee: string
): Promise<ProcessTask[]> {
  const cleanId = extractSpreadsheetId(spreadsheetId);
  const url = `https://docs.google.com/spreadsheets/d/${cleanId}/gviz/tq?tqx=out:csv`;

  let res: Response;
  try {
    res = await fetch(url);
  } catch (netErr: any) {
    throw new Error('Falha de rede ao conectar com o Google Sheets. Verifique sua conexão à internet.');
  }

  if (!res.ok) {
    throw new Error(
      `Não foi possível acessar a planilha (HTTP ${res.status}). Verifique o link e certifique-se de que o compartilhamento no Google Sheets está definido como "Qualquer pessoa com o link pode ler".`
    );
  }

  const csvText = await res.text();
  // Se o Google redirecionou para tela de login HTML, a planilha é privada
  if (
    csvText.includes('<!DOCTYPE html>') ||
    csvText.includes('accounts.google.com') ||
    csvText.includes('<html')
  ) {
    throw new Error(
      'A planilha informada é restrita/privada no Google Drive. Para sincronizar: 1) Conecte sua conta Google nesta tela, OU 2) No Google Sheets, clique em "Compartilhar" e selecione "Qualquer pessoa com o link pode ler".'
    );
  }

  const rows = parseCSV(csvText);
  if (rows.length <= 1) {
    throw new Error('A planilha está vazia ou não contém colunas de processos válidas.');
  }

  // Linha 0 = Cabeçalho; Linha 1+ = Registros
  return importRows(rows.slice(1), stages, defaultAssignee, rows[0]||[]);
}

/**
 * Tenta carregar tarefas do Google Sheets usando OAuth (se conectado) ou via Link Público/Compartilhado.
 */
export async function fetchTasksFromSpreadsheetOrLink(
  accessToken: string | null,
  spreadsheetId: string,
  stages: Stage[],
  defaultAssignee: string
): Promise<{ tasks: ProcessTask[]; method: 'api' | 'public_link' }> {
  const cleanId = extractSpreadsheetId(spreadsheetId);

  // 1. Se tem accessToken, tenta primeiro a API autenticada
  if (accessToken) {
    try {
      const tasks = await fetchTasksFromSpreadsheet(accessToken, cleanId, stages, defaultAssignee);
      return { tasks, method: 'api' };
    } catch (err: any) {
      console.warn('Falha na API autenticada, tentando link compartilhado...', err);
    }
  }

  // 2. Tenta como planilha compartilhada / pública via GViz
  const tasks = await fetchTasksFromPublicSpreadsheet(cleanId, stages, defaultAssignee);
  return { tasks, method: 'public_link' };
}

/**
 * Gera string CSV formatada de todos os processos
 */
export function generateTasksCSV(tasks: ProcessTask[], stages: Stage[],separator:','|';'=','): string {
  const rows = exportRows(tasks, stages);

  return rows
    .map((row) =>
      row
         .map((val, index) => {
          const raw=String(val ?? '');
          const safe=index===LEGACY_FULL_DATA_COLUMN&&/^[\s\uFEFF\u200B]*[=+\-@]/u.test(raw)?"'"+raw:raw;
          const str = safe.replace(/"/g, '""');
          return `"${str}"`;
        })
        .join(separator)
    )
    .join('\n');
}

/**
 * Efetua download de arquivo CSV compatível com Google Sheets e Excel
 */
export function downloadTasksCSV(
  tasks: ProcessTask[],
  stages: Stage[],
  filename = 'processos-gestaofluxo.csv',
  separator:','|';' = ','
): void {
  const csv = generateTasksCSV(tasks, stages,separator);
  // BOM UTF-8 (\uFEFF) para garantir acentuação correta no Excel e Google Sheets
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Copia dados no formato TSV (separado por tabulação) para colar diretamente no Google Sheets (Ctrl+V)
 */
export async function copyTasksToClipboardTSV(tasks: ProcessTask[], stages: Stage[]): Promise<void> {
  const rows = [
    SHEETS_COLUMNS,
    ...tasks.map((t) => taskToRow(t, stages)),
  ];

  const tsv = rows
    .map((row) =>
      row
        .map((val) => String(val ?? '').replace(/\t/g, ' ').replace(/\r?\n/g, ' '))
        .join('\t')
    )
    .join('\n');

  await navigator.clipboard.writeText(tsv);
}


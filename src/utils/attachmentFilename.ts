import {BOLETO_RECEITA_TEMPLATE,validateBoletoReceitaTemplate} from './boletoReceitaSettings';
/** Modelos seguros para nomear anexos; nunca alterar o conteúdo do arquivo. */
export type BoletoIptuNameFields = {
  anoInicial: string;
  anoFinal: string;
  quadra: string;
  lote: string;
  obra: string;
  vencimento: string; // YYYY-MM-DD, para input type="date"
};

const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'docx', 'xlsx']);

function extensionOf(originalName: string): string {
  const extension = /\.([A-Za-z0-9]{2,6})$/.exec(originalName.trim())?.[1].toLowerCase();
  if (!extension || !ALLOWED_EXTENSIONS.has(extension)) {
    throw Error('Extensão do arquivo não permitida.');
  }
  return extension;
}

function normalizePart(value: string, title: string, uppercase = true): string {
  const normalized = value.normalize('NFKC').trim()
    .replace(/[<>:"|?*\u0000-\u001F]/g, ' ').replaceAll('/', ' ').replaceAll('\\', ' ')
    .replace(/\s+/g, ' ').replace(/[. ]+$/g, '');
  if (!normalized || normalized.length > 100 || normalized === '.' || normalized === '..') {
    throw Error('Informe ' + title + ' válido(a).');
  }
  return uppercase ? normalized.toUpperCase() : normalized;
}

/** Aplica o nome escolhido preservando o tipo real do anexo selecionado. */
export function normalizeAttachmentFilename(desiredName: string, originalName: string): string {
  const extension = extensionOf(originalName);
  const candidate = desiredName.trim();
  const requestedExtension = /\.([A-Za-z0-9]{2,6})$/.exec(candidate)?.[1].toLowerCase();
  if (requestedExtension && requestedExtension !== extension) {
    throw Error('A extensão informada não corresponde ao arquivo selecionado.');
  }
  const stem = requestedExtension ? candidate.slice(0, -requestedExtension.length - 1) : candidate;
  return normalizePart(stem, 'um nome de arquivo', false) + '.' + extension;
}

/** BOLETO IPTU XXXX A XXXX QD XX LT XX (OBRA) VENC. DD-MM-AAAA.pdf */
export function formatBoletoIptuFilename(fields: BoletoIptuNameFields, originalName: string): string {
  const year = (value: string, description: string) => {
    if (!/^\d{4}$/.test(value.trim())) throw Error('Informe ' + description + ' com quatro dígitos.');
    return Number(value.trim());
  };
  const start = year(fields.anoInicial, 'o ano inicial');
  const end = year(fields.anoFinal, 'o ano final');
  if (end < start) throw Error('O ano final não pode ser anterior ao inicial.');
  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fields.vencimento);
  if (!matched) throw Error('Informe a data de vencimento.');
  const [, y, m, d] = matched;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (date.getUTCFullYear() !== Number(y) || date.getUTCMonth() + 1 !== Number(m) || date.getUTCDate() !== Number(d)) {
    throw Error('Data de vencimento inválida.');
  }
  const name = [
    'BOLETO IPTU', String(start), 'A', String(end),
    'QD', normalizePart(fields.quadra, 'a quadra'),
    'LT', normalizePart(fields.lote, 'o lote'),
    '(' + normalizePart(fields.obra, 'a obra') + ')',
    'VENC.', d + '-' + m + '-' + y,
  ].join(' ');
  return normalizeAttachmentFilename(name, originalName);
}

// Modelo de renomeação do Gerador de Comentários (sem extensão, para copiar).
export type BoletoReceitaNameFields = {
  quadra: string;
  lote: string;
  obra: string;
  receitaTipo: string;
  receitaAnoInicial: string;
  receitaAnoFinal: string;
  vencimento: string; // YYYY-MM-DD
};

/**
 * BOLETO QD XX LT XX [OBRA] RECEITA [TIPO] XXXX [A XXXX] VENC DD-MM-AAAA
 * Os dados do processo podem preencher quadra/lote/obra; anos e vencimento
 * nunca são presumidos.
 */
export function formatBoletoReceitaName(fields: BoletoReceitaNameFields, template=BOLETO_RECEITA_TEMPLATE): string {
  validateBoletoReceitaTemplate(template);
  const parseYear = (value: string, label: string) => {
    const normalized = value.trim();
    if (!/^\d{4}$/.test(normalized)) {
      throw Error('Informe ' + label + ' com quatro dígitos.');
    }
    return Number(normalized);
  };
  const start = parseYear(fields.receitaAnoInicial, 'o ano inicial da receita');
  const end = parseYear(fields.receitaAnoFinal, 'o ano final da receita');
  if (end < start) throw Error('O ano final da receita não pode ser anterior ao inicial.');

  const matched = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fields.vencimento);
  if (!matched) throw Error('Informe o vencimento do boleto.');
  const [, year, month, day] = matched;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() + 1 !== Number(month) ||
      date.getUTCDate() !== Number(day)) {
    throw Error('Data de vencimento inválida.');
  }
  const values:Record<string,string>={
    quadra:normalizePart(fields.quadra,'a quadra'),
    lote:normalizePart(fields.lote,'o lote'),
    obra:normalizePart(fields.obra,'a obra'),
    receitaTipo:normalizePart(fields.receitaTipo,'o tipo de receita'),
    periodoReceita:String(start)+(start===end?'':' A '+String(end)),
    vencimento:day+'-'+month+'-'+year,
  };
  // Somente variáveis permitidas. O resultado é um nome-base, sem extensão.
  const name=template.replace(/\[([^\[\]\r\n]+)\]/g,(_token,key:string)=>values[key]);
  const safe=name.normalize('NFKC').replace(/[<>:"|?*\u0000-\u001F]/g,' ')
    .replaceAll('/',' ').replaceAll('\\',' ').replace(/\s+/g,' ').replace(/[. ]+$/g,'').trim().toUpperCase();
  if(!safe||safe.length>220)throw Error('O nome gerado está muito longo (máximo de 220 caracteres).');
  return safe;
}

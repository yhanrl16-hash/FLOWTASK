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

/** BOLETO QD XX LT XX OBRA RECEITA XXXX A XXXX VENC DD-MM-AAAA.pdf */
export function formatBoletoReceitaFilename(fields: BoletoIptuNameFields, originalName: string): string {
  // Reutiliza a validação dos dados e da data aplicada ao boleto IPTU.
  const validated = formatBoletoIptuFilename(fields, originalName);
  const matched = /^BOLETO IPTU (\d{4}) A (\d{4}) QD (.+?) LT (.+?) \((.+)\) VENC\. (\d{2}-\d{2}-\d{4})\.[a-z0-9]+$/.exec(validated);
  if (!matched) throw Error('Não foi possível formatar o boleto de receita.');
  const [,inicio,fim,quadra,lote,obra,data] = matched;
  return normalizeAttachmentFilename(
    ['BOLETO QD',quadra,'LT',lote,obra,'RECEITA',inicio,'A',fim,'VENC',data].join(' '),
    originalName,
  );
}

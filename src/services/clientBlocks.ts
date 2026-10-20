export const BLOCK_CATALOG_KEY = 'flowtask_client_block_catalog_v1';
export const DEFAULT_CLIENT_BLOCKS = [
  '11 - CLIENTES INELEGÍVEIS',
  '5 - BLOQUEIO INCLUSÃO NO SPC',
  '6 - BLOQUEIO CARTA COBRANÇA E INCLUSÃO NO SPC',
  '12 - INELEGÍVEIS DISTRATAR ADM'
];
export function loadClientBlockCatalog(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(BLOCK_CATALOG_KEY) || 'null');
    if (Array.isArray(stored)) return [...new Set([...DEFAULT_CLIENT_BLOCKS, ...stored.filter((s): s is string => typeof s === 'string' && !!s.trim()).map(s => s.trim())])];
  } catch { /* Use defaults when storage is unavailable. */ }
  return DEFAULT_CLIENT_BLOCKS;
}
export function saveClientBlockCatalog(items: string[]): void {
  localStorage.setItem(BLOCK_CATALOG_KEY, JSON.stringify([...new Set(items.map(s => s.trim()).filter(Boolean))]));
}

export const BLOCK_CATALOG_KEY = 'flowtask_client_block_catalog_v1';
export const DEFAULT_CLIENT_BLOCKS = [
  'Bloqueio financeiro', 'Bloqueio jurídico', 'Bloqueio administrativo',
  'Bloqueio cadastral', 'Bloqueio por inadimplência', 'Bloqueio documental',
  'Bloqueio de transferência', 'Bloqueio judicial'
];
export function loadClientBlockCatalog(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(BLOCK_CATALOG_KEY) || 'null');
    if (Array.isArray(stored)) return [...new Set(stored.filter((s): s is string => typeof s === 'string' && !!s.trim()).map(s => s.trim()))];
  } catch { /* Use defaults when storage is unavailable. */ }
  return DEFAULT_CLIENT_BLOCKS;
}
export function saveClientBlockCatalog(items: string[]): void {
  localStorage.setItem(BLOCK_CATALOG_KEY, JSON.stringify([...new Set(items.map(s => s.trim()).filter(Boolean))]));
}

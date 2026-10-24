export const FIELD_PRESENCE_WINDOW_MS = 45_000;
export const FIELD_PRESENCE_COLORS = ['#7c3aed', '#0369a1', '#b45309', '#be185d', '#047857'];
export type FieldEditor = {uid: string; name: string; field: string; lastSeen: number};
export type RawFieldEditor = {uid?: unknown; name?: unknown; field?: unknown; lastSeen?: {toMillis?: () => number}; expiresAt?: {toMillis?: () => number}};
export const validFieldKey = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_.:-]{1,512}$/.test(value);
// Persisted row/field IDs, never array indices or editable labels/values.
export function rowField(group: string, id: string, property: string): string {
  const encoded = Array.from(new TextEncoder().encode(id), byte => byte.toString(16).padStart(2, '0')).join('');
  return `${group}.${encoded}.${property}`;
}
export function editorColor(uid: string): string {
  let hash = 0;
  for (const char of uid) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return FIELD_PRESENCE_COLORS[hash % FIELD_PRESENCE_COLORS.length];
}
export function activeFieldEditors(records: RawFieldEditor[], ownUid: string, now: number): FieldEditor[] {
  const unique = new Map<string, FieldEditor>();
  for (const record of records) {
    if (typeof record.uid !== 'string' || record.uid === ownUid || typeof record.name !== 'string' || !validFieldKey(record.field)) continue;
    const seen = record.lastSeen?.toMillis?.(), expires = record.expiresAt?.toMillis?.();
    if (typeof seen !== 'number' || !Number.isFinite(seen) || typeof expires !== 'number' || !Number.isFinite(expires) ||
        seen > now + 30_000 || now - seen > FIELD_PRESENCE_WINDOW_MS || expires <= now) continue;
    const key = `${record.uid}:${record.field}`;
    if (!unique.has(key) || unique.get(key)!.lastSeen < seen) unique.set(key, {uid: record.uid, name: record.name, field: record.field, lastSeen: seen});
  }
  return [...unique.values()].sort((a, b) => a.uid.localeCompare(b.uid) || a.field.localeCompare(b.field));
}

/** Serialize writes so blur/close always wins over a slow previous focus write. */
export function createFieldPublisher(write: (field: string) => Promise<unknown>, remove: () => Promise<unknown>, result: (error: unknown | null) => void) {
  let latest: string | null = null, version = 0, running = false, closed = false;
  const flush = async () => {
    if (running) return;
    running = true;
    let handled: number;
    do {
      handled = version;
      const field = latest;
      try { if (field === null) await remove(); else await write(field); result(null); }
      catch (error) { result(error); }
    } while (handled !== version);
    running = false;
  };
  return {
    set(field: string | null) { if (closed) return; latest = field; version++; void flush(); },
    close() { closed = true; latest = null; version++; void flush(); },
  };
}

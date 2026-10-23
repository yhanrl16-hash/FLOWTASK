/**
 * Pure presence logic. Firestore sessions are per tab, so we deduplicate by UID.
 * "Online" means heartbeat activity in the last 90 seconds, not a socket guarantee.
 */
export const ONLINE_WINDOW_MS = 90_000;

export type PresenceEntry = {
  uid: string;
  name: string;
  department: string;
  role: string;
  lastSeen: number;
};

export type RawPresence = {
  uid?: unknown;
  name?: unknown;
  department?: unknown;
  role?: unknown;
  lastSeen?: { toMillis?: () => number };
  expiresAt?: { toMillis?: () => number };
};

/** Ignore expired/malformed sessions and keep each user's freshest browser tab. */
export function activePresence(entries: RawPresence[], atMs: number): PresenceEntry[] {
  const deduped = new Map<string, PresenceEntry>();
  for (const entry of entries) {
    if (typeof entry.uid !== 'string' || typeof entry.name !== 'string' ||
        typeof entry.department !== 'string' || typeof entry.role !== 'string') continue;
    const lastSeen = entry.lastSeen?.toMillis?.();
    const expiresAt = entry.expiresAt?.toMillis?.();
    if (typeof lastSeen !== 'number' || !Number.isFinite(lastSeen) ||
        typeof expiresAt !== 'number' || !Number.isFinite(expiresAt) ||
        lastSeen > atMs + 30_000 || atMs - lastSeen > ONLINE_WINDOW_MS || expiresAt <= atMs) continue;
    const previous = deduped.get(entry.uid);
    if (!previous || lastSeen > previous.lastSeen) {
      deduped.set(entry.uid, {uid: entry.uid, name: entry.name, department: entry.department, role: entry.role, lastSeen});
    }
  }
  return [...deduped.values()].sort((a, b) => b.lastSeen - a.lastSeen || a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Pure presence logic. Firestore sessions are per tab, so we deduplicate by UID.
 * "Online" means heartbeat activity in the last 90 seconds, not a socket guarantee.
 */
import { isPresenceLocation } from './presenceLocation';
import type { PresenceLocation } from './presenceLocation';

export const ONLINE_WINDOW_MS = 90_000;

export type PresenceEntry = {
  uid: string;
  name: string;
  department: string;
  role: string;
  lastSeen: number;
  location?: PresenceLocation;
  isVisible: boolean;
};

export type RawPresence = {
  uid?: unknown;
  name?: unknown;
  department?: unknown;
  role?: unknown;
  lastSeen?: { toMillis?: () => number };
  expiresAt?: { toMillis?: () => number };
  location?: unknown;
  isVisible?: unknown;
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
    const isVisible = entry.isVisible === true;
    // A background tab's heartbeat must not replace the section in the visible tab.
    if (!previous || (isVisible && !previous.isVisible) ||
        (isVisible === previous.isVisible && lastSeen > previous.lastSeen)) {
      deduped.set(entry.uid, {
        uid: entry.uid, name: entry.name, department: entry.department, role: entry.role, lastSeen,
        location: isPresenceLocation(entry.location) ? entry.location : undefined,
        isVisible,
      });
    }
  }
  return [...deduped.values()].sort((a, b) => b.lastSeen - a.lastSeen || a.name.localeCompare(b.name, 'pt-BR'));
}


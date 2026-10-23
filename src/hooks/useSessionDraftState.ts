import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

/**
 * Session-only draft storage for non-password FLOWTASK form fields.
 *
 * - Same browser tab, same authenticated UID, 8-hour expiration.
 * - No cookies, Firebase writes or cross-tab broadcasts.
 * - Does NOT encrypt PII at rest: browser session storage is accessible to
 *   scripts on the origin. Never persist secrets, OAuth tokens or passwords.
 * - A draft is not a successfully saved process; Firestore remains canonical.
 */
export const DRAFT_TTL_MS = 8 * 60 * 60 * 1000;
const PREFIX = 'flowtask:session-draft:v1:';
const MAX_ENTRY_BYTES = 120_000;

export function draftStorageKey(userId: string, scope: string, field: string) {
  return `${PREFIX}${encodeURIComponent(userId)}:${encodeURIComponent(scope)}:${encodeURIComponent(field)}`;
}

export function readSessionDraft<T>(userId: string, scope: string, field: string, fallback: T): T {
  if (!userId || typeof window === 'undefined') return fallback;
  try {
    const key = draftStorageKey(userId, scope, field);
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    const entry = JSON.parse(raw) as { time?: unknown; value?: T };
    if (typeof entry.time !== 'number' || entry.time > Date.now() + 60_000 || Date.now() - entry.time > DRAFT_TTL_MS || !Object.hasOwn(entry, 'value')) {
      window.sessionStorage.removeItem(key);
      return fallback;
    }
    return entry.value as T;
  } catch {
    return fallback;
  }
}

export function writeSessionDraft<T>(userId: string, scope: string, field: string, value: T): boolean {
  if (!userId || typeof window === 'undefined') return false;
  try {
    const raw = JSON.stringify({time: Date.now(), value});
    if (raw.length > MAX_ENTRY_BYTES) return false;
    window.sessionStorage.setItem(draftStorageKey(userId, scope, field), raw);
    return true;
  } catch {
    // Private browsing and storage policies may block sessionStorage.
    return false;
  }
}

export function clearSessionDraftScope(userId: string, scope: string): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    const prefix = `${PREFIX}${encodeURIComponent(userId)}:${encodeURIComponent(scope)}:`;
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(prefix)) window.sessionStorage.removeItem(key);
    }
  } catch { /* browser storage unavailable */ }
}

export function clearSessionDraftsForUser(userId: string): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    const prefix = `${PREFIX}${encodeURIComponent(userId)}:`;
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(prefix)) window.sessionStorage.removeItem(key);
    }
  } catch { /* browser storage unavailable */ }
}

export function useSessionDraftState<T>(
  userId: string,
  scope: string,
  field: string,
  initial: T | (() => T),
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const fallback = typeof initial === 'function' ? (initial as () => T)() : initial;
    return readSessionDraft(userId, scope, field, fallback);
  });
  useEffect(() => {
    writeSessionDraft(userId, scope, field, value);
  }, [userId, scope, field, value]);
  return [value, setValue];
}

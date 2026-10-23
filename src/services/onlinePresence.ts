import { useEffect, useMemo, useState } from 'react';
import {
  collection, deleteDoc, doc, onSnapshot, query, serverTimestamp,
  setDoc, Timestamp, where,
} from 'firebase/firestore';
import { accessDb } from './accountAccess';
import { auth } from './googleAuth';
import type { User } from '../types';

/**
 * Firestore heartbeat presence: "online" means active within the last 90s,
 * not a guaranteed open socket. Each browser tab has its own session document
 * so closing one tab does not mark another tab offline.
 *
 * Requires firestore.rules for flowtaskPresenceSessions, deployed separately
 * from Cloudflare Pages. A Firestore TTL policy for expiresAt is recommended.
 */
export const ONLINE_WINDOW_MS = 90_000;
const HEARTBEAT_INTERVAL_MS = 25_000;
const EXPIRY_WINDOW_MS = 180_000;

export type PresenceEntry = {
  uid: string;
  name: string;
  department: string;
  role: string;
  lastSeen: number;
};

type RawPresence = {
  uid?: unknown;
  name?: unknown;
  department?: unknown;
  role?: unknown;
  lastSeen?: { toMillis?: () => number };
  expiresAt?: { toMillis?: () => number };
};

/** Pure deduplication for independently open tabs; no duplicate users. */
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

export function useOnlinePresence(currentUser: User) {
  const [records, setRecords] = useState<RawPresence[]>([]);
  const [clock, setClock] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    let posting = false;
    setRecords([]);
    setReady(false);
    setError(null);

    const sessionId = crypto.randomUUID();
    const presenceCollection = collection(accessDb, 'flowtaskPresenceSessions');
    const sessionRef = doc(presenceCollection, `${currentUser.id}_${sessionId}`);

    const heartbeat = async () => {
      if (!mounted || posting || !navigator.onLine || auth.currentUser?.uid !== currentUser.id) return;
      posting = true;
      try {
        await setDoc(sessionRef, {
          uid: currentUser.id,
          name: currentUser.name,
          department: currentUser.department,
          role: currentUser.role,
          lastSeen: serverTimestamp(),
          expiresAt: Timestamp.fromMillis(Date.now() + EXPIRY_WINDOW_MS),
        }, { merge: true });
        if (mounted) setError(null);
      } catch (cause) {
        console.warn('FLOWTASK: presença não registrada', cause);
        if (mounted) setError('Presença indisponível. Verifique a publicação das regras no Firebase.');
      } finally {
        posting = false;
      }
    };

    const visibleHeartbeat = () => {
      if (document.visibilityState === 'visible') void heartbeat();
    };

    const onlineHeartbeat = () => void heartbeat();
    const unsubscribe = onSnapshot(
      query(presenceCollection, where('expiresAt', '>', Timestamp.fromMillis(Date.now()))),
      snapshot => {
        if (!mounted) return;
        setRecords(snapshot.docs.map(d => d.data() as RawPresence));
        setReady(true);
      },
      cause => {
        console.warn('FLOWTASK: consulta de presença indisponível', cause);
        if (mounted) {
          setReady(true);
          setError('Presença indisponível. Verifique a publicação das regras no Firebase.');
        }
      }
    );

    void heartbeat();
    const postingTimer = window.setInterval(() => void heartbeat(), HEARTBEAT_INTERVAL_MS);
    const clockTimer = window.setInterval(() => setClock(Date.now()), 10_000);
    window.addEventListener('online', onlineHeartbeat);
    document.addEventListener('visibilitychange', visibleHeartbeat);

    return () => {
      mounted = false;
      unsubscribe();
      window.clearInterval(postingTimer);
      window.clearInterval(clockTimer);
      window.removeEventListener('online', onlineHeartbeat);
      document.removeEventListener('visibilitychange', visibleHeartbeat);
      // Best effort: offline closures/crashes are naturally removed by the 90s window.
      if (auth.currentUser?.uid === currentUser.id) void deleteDoc(sessionRef).catch(() => {});
    };
  }, [currentUser.id, currentUser.name, currentUser.department, currentUser.role]);

  const users = useMemo(() => activePresence(records, clock), [records, clock]);
  return { users, ready, error };
}

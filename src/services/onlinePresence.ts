import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection, deleteDoc, doc, onSnapshot, query, serverTimestamp,
  setDoc, Timestamp, where,
} from 'firebase/firestore';
import { accessDb } from './accountAccess';
import { auth } from './googleAuth';
import type { User } from '../types';
import { activePresence } from '../utils/presenceStatus';
import type { RawPresence } from '../utils/presenceStatus';
import type { PresenceLocation } from '../utils/presenceLocation';

/**
 * Firestore heartbeat presence: "online" means active within the last 90s,
 * not a guaranteed open socket. Each browser tab has its own session document
 * so closing one tab does not mark another tab offline.
 *
 * Requires firestore.rules for flowtaskPresenceSessions, deployed separately
 * from Cloudflare Pages. A Firestore TTL policy for expiresAt is recommended.
 */
const HEARTBEAT_INTERVAL_MS = 25_000;
const EXPIRY_WINDOW_MS = 180_000;

export function useOnlinePresence(currentUser: User, location: PresenceLocation) {
  const [records, setRecords] = useState<RawPresence[]>([]);
  const [clock, setClock] = useState(Date.now());
  const [readError, setReadError] = useState<string | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const latestLocation = useRef(location);
  const publish = useRef<(() => void) | null>(null);

  // Navigation is published immediately, without recreating the tab session/listener.
  useEffect(() => {
    latestLocation.current = location;
    publish.current?.();
  }, [location]);

  useEffect(() => {
    let mounted = true;
    let posting = false;
    let pending = false;
    setRecords([]);
    setReady(false);
    setReadError(null);
    setWriteError(null);

    const sessionId = crypto.randomUUID();
    const presenceCollection = collection(accessDb, 'flowtaskPresenceSessions');
    const sessionRef = doc(presenceCollection, `${currentUser.id}_${sessionId}`);

    const heartbeat = async () => {
      if (!mounted || !navigator.onLine || auth.currentUser?.uid !== currentUser.id) return;
      if (posting) { pending = true; return; }
      posting = true;
      pending = false;
      try {
        await setDoc(sessionRef, {
          uid: currentUser.id,
          name: currentUser.name,
          department: currentUser.department,
          role: currentUser.role,
          location: latestLocation.current,
          isVisible: document.visibilityState === 'visible',
          lastSeen: serverTimestamp(),
          expiresAt: Timestamp.fromMillis(Date.now() + EXPIRY_WINDOW_MS),
        }, { merge: true });
        if (mounted) setWriteError(null);
      } catch (cause) {
        console.warn('FLOWTASK: presença não registrada', cause);
        if (mounted) setWriteError('Presença indisponível. Verifique a publicação das regras no Firebase.');
      } finally {
        posting = false;
        if (!mounted) {
          // A write already in flight may finish after cleanup; remove that session too.
          if (auth.currentUser?.uid === currentUser.id) void deleteDoc(sessionRef).catch(() => {});
        } else if (pending) {
          void heartbeat();
        }
      }
    };

    const visibleHeartbeat = () => {
      void heartbeat();
    };

    const onlineHeartbeat = () => void heartbeat();
    const unsubscribe = onSnapshot(
      query(presenceCollection, where('expiresAt', '>', Timestamp.fromMillis(Date.now()))),
      snapshot => {
        if (!mounted) return;
        setRecords(snapshot.docs.map(d => d.data() as RawPresence));
        setClock(Date.now());
        setReady(true);
        setReadError(null);
      },
      cause => {
        console.warn('FLOWTASK: consulta de presença indisponível', cause);
        if (mounted) {
          setReady(true);
          setReadError('Presença indisponível. Verifique a publicação das regras no Firebase.');
        }
      }
    );

    publish.current = () => void heartbeat();
    void heartbeat();
    const postingTimer = window.setInterval(() => void heartbeat(), HEARTBEAT_INTERVAL_MS);
    const clockTimer = window.setInterval(() => setClock(Date.now()), 10_000);
    window.addEventListener('online', onlineHeartbeat);
    document.addEventListener('visibilitychange', visibleHeartbeat);

    return () => {
      mounted = false;
      publish.current = null;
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
  return { users, ready, error: readError || writeError };
}


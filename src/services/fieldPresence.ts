import {useEffect, useMemo, useRef, useState} from 'react';
import {collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, Timestamp} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {auth} from './googleAuth';
import type {User} from '../types';
import {activeFieldEditors, createFieldPublisher, validFieldKey} from '../utils/fieldPresence';
import type {RawFieldEditor} from '../utils/fieldPresence';

export function useFieldPresence(user: User, processId: string) {
  const [field, setField] = useState<string | null>(null);
  const [records, setRecords] = useState<RawFieldEditor[]>([]);
  const [clock, setClock] = useState(Date.now());
  const [readError, setReadError] = useState(false);
  const [ready, setReady] = useState(false);
  const [writeError, setWriteError] = useState(false);
  const publisher = useRef<ReturnType<typeof createFieldPublisher> | null>(null);
  const currentField = useRef(field);
  useEffect(() => {
    currentField.current = field;
    publisher.current?.set(document.visibilityState === 'visible' ? field : null);
  }, [field]);
  useEffect(() => {
    let mounted = true;
    setRecords([]); setReadError(false); setWriteError(false); setReady(false);
    const sessions = collection(accessDb, 'flowtaskProcesses', processId, 'editingPresence');
    const session = doc(sessions, `${user.id}_${crypto.randomUUID()}`);
    const ownsSession = () => auth.currentUser?.uid === user.id;
    const transport = createFieldPublisher(async focused => {
      if (!ownsSession()) return;
      if (!navigator.onLine) throw new Error('offline');
      await setDoc(session, {uid: user.id, name: user.name, field: focused,
        lastSeen: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 120_000)});
    }, async () => { if (ownsSession()) await deleteDoc(session); }, error => { if (mounted) setWriteError(Boolean(error)); });
    publisher.current = transport;
    const publish = () => transport.set(document.visibilityState === 'visible' ? currentField.current : null);
    const unsubscribe = onSnapshot(sessions, snapshot => {
      if (!mounted) return;
      setRecords(snapshot.docs.map(item => item.data() as RawFieldEditor));
      setClock(Date.now()); setReadError(false); setReady(true);
    }, () => { if (mounted) { setReadError(true); setRecords([]); } });
    if (currentField.current) publish();
    const timer = window.setInterval(() => { setClock(Date.now()); if (currentField.current && document.visibilityState === 'visible') publish(); }, 15_000);
    document.addEventListener('visibilitychange', publish);
    window.addEventListener('online', publish);
    return () => {
      mounted = false; publisher.current = null; transport.close(); unsubscribe();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', publish);
      window.removeEventListener('online', publish);
    };
  }, [user.id, user.name, processId]);
  const editors = useMemo(() => activeFieldEditors(records, user.id, clock), [records, user.id, clock]);
  return {field, setField: (value: string | null) => setField(validFieldKey(value) ? value : null), editors, ready,
    unavailable: readError || writeError};
}

import {useEffect, useMemo, useRef, useState} from 'react';
import {collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, Timestamp} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {auth} from './googleAuth';
import type {User} from '../types';
import {activeFieldEditors, createFieldPublisher, validFieldKey} from '../utils/fieldPresence';
import type {RawFieldEditor} from '../utils/fieldPresence';

/** Diagnóstico sem expor UID, conteúdo dos campos ou tokens de autenticação. */
export function fieldPresenceErrorMessage(error:unknown):string{
 const code=typeof error==='object'&&error!==null&&'code'in error?String((error as {code:unknown}).code):'';
 if(code==='permission-denied')return 'O Firestore recusou a presença por campo. Confira a publicação das regras, o cadastro ativo e as permissões da sessão.';
 if(code==='unauthenticated')return 'A sessão de autenticação expirou. Entre novamente no FLOWTASK.';
 if(code==='unavailable'||code==='deadline-exceeded'||(error instanceof Error&&error.message==='offline'))return 'A conexão com o Firestore está indisponível. Confira a rede e tente reconectar.';
 return 'Falha de sincronização da marcação por campo. Tente reconectar; se persistir, confira os logs do Firebase.';
}

export function useFieldPresence(user: User, processId: string) {
  const [field, setField] = useState<string | null>(null);
  const [records, setRecords] = useState<RawFieldEditor[]>([]);
  const [clock, setClock] = useState(Date.now());
  const [readError, setReadError] = useState<string | null>(null);
  const [retryAttempt,setRetryAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const [writeError, setWriteError] = useState<string | null>(null);
  const publisher = useRef<ReturnType<typeof createFieldPublisher> | null>(null);
  const currentField = useRef(field);
  useEffect(() => {
    currentField.current = field;
    publisher.current?.set(document.visibilityState === 'visible' ? field : null);
  }, [field]);
  useEffect(() => {
    let mounted = true;
    setRecords([]); setReadError(null); setWriteError(null); setReady(false);
    const sessions = collection(accessDb, 'flowtaskProcesses', processId, 'editingPresence');
    const session = doc(sessions, `${user.id}_${crypto.randomUUID()}`);
    const ownsSession = () => auth.currentUser?.uid === user.id;
    let sessionCreated=false;
    const transport = createFieldPublisher(async focused => {
      if (!ownsSession()) return;
      if (!navigator.onLine) throw new Error('offline');
      await setDoc(session, {uid: user.id, name: user.name, field: focused,
        lastSeen: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 120_000)});
      sessionCreated=true;
    }, async () => {
      // Nenhuma exclusão para sessão ainda não criada ou já removida.
      // Isso evita permission-denied falso ao sair de um campo.
      if(!sessionCreated || !ownsSession())return;
      await deleteDoc(session);
      sessionCreated=false;
    }, error => { if (mounted) setWriteError(error?fieldPresenceErrorMessage(error):null); });
    publisher.current = transport;
    const publish = () => transport.set(document.visibilityState === 'visible' ? currentField.current : null);
    const unsubscribe = onSnapshot(sessions, snapshot => {
      if (!mounted) return;
      setRecords(snapshot.docs.map(item => item.data() as RawFieldEditor));
      setClock(Date.now()); setReadError(null); setReady(true);
    }, error => { if (mounted) { setReadError(fieldPresenceErrorMessage(error)); setRecords([]); setReady(false); } });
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
  }, [user.id, user.name, processId, retryAttempt]);
  const editors = useMemo(() => activeFieldEditors(records, user.id, clock), [records, user.id, clock]);
  return {field, setField: (value: string | null) => setField(validFieldKey(value) ? value : null), editors, ready,
    unavailable: Boolean(readError || writeError),
    errorMessage: readError || writeError,
    reconnect: () => setRetryAttempt(attempt => attempt+1)};
}

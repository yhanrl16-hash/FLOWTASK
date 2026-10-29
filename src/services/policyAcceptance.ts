import { FirebaseError } from 'firebase/app';
import { doc, getDocFromServer, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth } from './googleAuth';
import { accessDb } from './accountAccess';
import { POLICY_ACCEPTANCE_VERSION } from '../content/flowtaskPolicies';

/**
 * Immutable acceptance record, indexed by authenticated UID and policy version.
 * These writes MUST also be validated by published firestore.rules.
 */
function consentRef(uid: string) {
  return doc(accessDb, 'flowtaskPolicyAcceptances', `${uid}_${POLICY_ACCEPTANCE_VERSION}`);
}

export async function hasAcceptedCurrentPolicy(uid: string): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sessão alterada. Entre novamente no FLOWTASK.');
  }
  // Always confirm with Firestore server, not local cache or localStorage.
  try {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const pending = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error(
        'A consulta ao Firestore não respondeu em 12 segundos. Verifique a conexão, o acesso ao Firebase e as regras publicadas para flowtaskPolicyAcceptances.')), 12000);
    });
    const snapshot = await Promise.race([getDocFromServer(consentRef(uid)), pending])
      .finally(() => { if (timeout !== undefined) clearTimeout(timeout); });
    return snapshot.exists() &&
      snapshot.data().uid === uid &&
      snapshot.data().policyVersion === POLICY_ACCEPTANCE_VERSION;
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      throw new Error(
        'O Firebase recusou a consulta ao termo de privacidade. O administrador deve publicar as regras atualizadas de firestore.rules no projeto FLOWTASK (flowtask-81d5f). O acesso permanece protegido até a correção.'
      );
    }
    throw error;
  }
}

export async function registerPolicyAcceptance(uid: string): Promise<void> {
  const user = auth.currentUser;
  if (!user?.emailVerified || !user.email || user.uid !== uid) {
    throw new Error('É necessário entrar com uma conta verificada.');
  }
  if (await hasAcceptedCurrentPolicy(uid)) return;
  try {
    await setDoc(consentRef(uid), {
      uid,
      email: user.email.trim().toLowerCase(),
      policyVersion: POLICY_ACCEPTANCE_VERSION,
      acceptedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'permission-denied') {
      throw new Error(
        'Não foi possível registrar o aceite. As regras de segurança do Firestore precisam autorizar flowtaskPolicyAcceptances para esta conta. Verifique a publicação das regras Firebase e tente novamente.'
      );
    }
    throw error;
  }
  if (!(await hasAcceptedCurrentPolicy(uid))) {
    throw new Error('Não foi possível confirmar o registro de aceite. Tente novamente.');
  }
}

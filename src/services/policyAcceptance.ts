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

/** Error classification for policy checks; no user data or tokens are logged. */
export function explainPolicyReadFailure(error: unknown): Error {
 const code=error instanceof FirebaseError?error.code:'';
 if(code==='permission-denied')return new Error('PERMISSION_DENIED: O Firestore recusou a leitura do aceite. Confira as regras publicadas de flowtaskPolicyAcceptances e a identidade da sessão.');
 if(code==='unavailable')return new Error('UNAVAILABLE: O serviço Firestore ou a conexão está indisponível. Confira a rede e tente novamente.');
 if(code==='unauthenticated')return new Error('UNAUTHENTICATED: A sessão Firebase expirou ou não foi reconhecida. Saia e entre novamente.');
 if(code==='failed-precondition')return new Error('FAILED_PRECONDITION: O Firebase recusou a operação devido à configuração do projeto.');
 if(code==='resource-exhausted')return new Error('RESOURCE_EXHAUSTED: O Firestore atingiu um limite de uso. Verifique as cotas do projeto.');
 if(error instanceof Error&&error.message.includes('12 segundos'))return new Error('TIMEOUT: A leitura do aceite não respondeu em 12 segundos. Verifique a rede, bloqueadores e a disponibilidade do Firestore.');
 return new Error('POLICY_READ_FAILED: Não foi possível consultar o aceite no Firestore. '+(code?'Código Firebase: '+code+'.':'Confira a conexão e tente novamente.'));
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
    throw explainPolicyReadFailure(error);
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

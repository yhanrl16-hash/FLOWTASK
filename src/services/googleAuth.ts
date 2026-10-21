import { initializeApp } from 'firebase/app';
import {
  getAuth, signInWithPopup, reauthenticateWithPopup, GoogleAuthProvider,
  onAuthStateChanged, User, UserCredential, signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

function sheetsProvider(user?: User) {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/spreadsheets');
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters(user?.email
    ? { login_hint: user.email }
    : { prompt: 'select_account' });
  return provider;
}

// OAuth credentials belong only to this Firebase user and remain in memory.
let cachedAccessToken: string | null = null;
let tokenUid: string | null = null;
let tokenAcquiredAt = 0;
let expiryTimer: ReturnType<typeof setTimeout> | undefined;
const TOKEN_MAX_AGE_MS = 50 * 60 * 1000;
const listeners = new Set<() => void>();

export function disconnectSheets() {
  cachedAccessToken = null;
  tokenUid = null;
  tokenAcquiredAt = 0;
  clearTimeout(expiryTimer);
  expiryTimer = undefined;
  listeners.forEach(notify => notify());
}

function validAccessToken(): string | null {
  if (!cachedAccessToken || tokenUid !== auth.currentUser?.uid ||
      Date.now() - tokenAcquiredAt >= TOKEN_MAX_AGE_MS) return null;
  return cachedAccessToken;
}

function rememberCredential(result: UserCredential) {
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) throw new Error('Não foi possível obter a autorização do Google Sheets.');
  if (auth.currentUser?.uid !== result.user.uid) throw new Error('A sessão foi alterada. Autorize novamente com a conta conectada.');
  cachedAccessToken = credential.accessToken;
  tokenUid = result.user.uid;
  tokenAcquiredAt = Date.now();
  clearTimeout(expiryTimer);
  expiryTimer = setTimeout(disconnectSheets, TOKEN_MAX_AGE_MS);
  listeners.forEach(notify => notify());
  return { user: result.user, accessToken: credential.accessToken };
}

// Login does not request sensitive Google Sheets or Drive permissions.
export async function signInGoogleAccount() {
  // Login requests only basic identity scopes; Sheets access is optional and separate.
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  return signInWithPopup(auth, provider);
}

// Reauthorizing Sheets cannot switch the authenticated FLOWTASK account.
export async function googleSignIn(): Promise<{ user: User; accessToken: string }> {
  const user = auth.currentUser;
  if (!user) throw new Error('Entre no FLOWTASK antes de autorizar o Google Sheets.');
  const token = validAccessToken();
  if (token) return { user, accessToken: token };
  try {
    return rememberCredential(await reauthenticateWithPopup(user, sheetsProvider(user)));
  } catch (error: any) {
    if (error?.code === 'auth/user-mismatch') {
      throw new Error('Use a mesma conta Google do login no FLOWTASK: ' + user.email);
    }
    if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
      throw new Error('Autorização do Google Sheets cancelada. Sua sessão no FLOWTASK continua ativa.');
    }
    if (error?.code === 'auth/popup-blocked') {
      throw new Error('Permita pop-ups para este site e clique novamente em Autorizar Sheets.');
    }
    throw error;
  }
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  const notify = () => {
    const user = auth.currentUser;
    const token = validAccessToken();
    if (user && token) onAuthSuccess?.(user, token);
    else onAuthFailure?.();
  };
  listeners.add(notify);
  const unsubscribe = onAuthStateChanged(auth, user => {
    if (tokenUid && tokenUid !== user?.uid) disconnectSheets();
    else notify();
  });
  notify();
  return () => { listeners.delete(notify); unsubscribe(); };
};

export const getAccessToken = async (): Promise<string | null> => validAccessToken();
export const logout = async () => {
  await signOut(auth);
  disconnectSheets();
};

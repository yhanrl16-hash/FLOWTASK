import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Workspace Scopes for Google Sheets and Drive files
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/drive.file');
// Forçar a tela de seleção de contas do Google ('select_account')
provider.setCustomParameters({
  prompt: 'select_account',
});

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory (never localStorage per guidelines)
let cachedAccessToken: string | null = null;
let tokenAcquiredAt = 0;
const TOKEN_MAX_AGE_MS = 50 * 60 * 1000;

function validAccessToken(): string | null {
  if (!cachedAccessToken || !tokenAcquiredAt || Date.now() - tokenAcquiredAt >= TOKEN_MAX_AGE_MS) {
    cachedAccessToken = null;
    tokenAcquiredAt = 0;
    return null;
  }
  return cachedAccessToken;
}

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      const token = validAccessToken();
      if (token) {
        if (onAuthSuccess) onAuthSuccess(user, token);
      } else if (!isSigningIn) {
        // Token might have expired or page reloaded
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Must be called from a button click or user interaction
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Falha ao obter token de acesso OAuth do Google.');
    }

    cachedAccessToken = credential.accessToken;
    tokenAcquiredAt = Date.now();
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    // If the user closed the popup or canceled, it is a normal user action, not a system failure
    if (
      error?.code === 'auth/popup-closed-by-user' ||
      error?.code === 'auth/cancelled-popup-request'
    ) {
      return null;
    }

    if (error?.code === 'auth/popup-blocked') {
      throw new Error(
        'O navegador bloqueou a janela pop-up de seleção de conta do Google. Clique em "Abrir em Nova Aba" ou permita pop-ups para este site nas configurações do navegador.'
      );
    }

    if (error?.code === 'auth/unauthorized-domain') {
      throw new Error(
        'O domínio atual não está na lista autorizada do Firebase Auth. Use o botão "Abrir em Nova Aba" para autenticar diretamente.'
      );
    }

    if (error?.code === 'auth/internal-error') {
      throw new Error(
        'Erro interno no pop-up do Google. Verifique se cookies de terceiros estão permitidos ou abra o app em uma nova aba.'
      );
    }

    throw new Error(error?.message || 'Falha ao autenticar com o Google.');
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return validAccessToken();
};

export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
  tokenAcquiredAt = 0;
};

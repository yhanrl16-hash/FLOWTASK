import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';

const source = transformSync(readFileSync(new URL('../src/services/googleAuth.ts', import.meta.url), 'utf8'), { loader: 'ts', format: 'cjs' }).code;
function setup() {
  const user = { uid: 'login-user', email: 'usuario@example.com' };
  const auth = { currentUser: null };
  let calls = 0, capturedProvider, expired, authListener, rejectReauth;
  const module = { exports: {} };
  class Provider {
    scopes = [];
    addScope(scope) { this.scopes.push(scope); }
    setCustomParameters(parameters) { this.parameters = parameters; }
    static credentialFromResult(result) { return { accessToken: result.token }; }
  }
  const firebase = {
    getAuth: () => auth, GoogleAuthProvider: Provider,
    signInWithPopup: async (_, provider) => { calls++; capturedProvider = provider; auth.currentUser = user; return { user, token: 'google-token' }; },
    reauthenticateWithPopup: async (current, provider) => { calls++; capturedProvider = provider; assert.equal(current, user); if (rejectReauth) throw rejectReauth; return { user, token: 'renewed-token' }; },
    onAuthStateChanged: (_, listener) => { authListener = listener; return () => { authListener = undefined; }; },
    signOut: async () => { auth.currentUser = null; authListener?.(null); },
  };
  runInNewContext(source, { module, exports: module.exports, setTimeout: fn => { expired = fn; return 1; }, clearTimeout: () => {}, Date, require: name => name === 'firebase/app' ? { initializeApp: () => ({}) } : name === 'firebase/auth' ? firebase : {} });
  return { api: module.exports, auth, user, get calls() { return calls; }, get provider() { return capturedProvider; }, expire: () => expired(), changeUser: user => { auth.currentUser = user; authListener?.(user); }, reject: error => { rejectReauth = error; } };
}
{
  const s = setup(); const updates = [];
  const stop = s.api.initAuth((user, token) => updates.push([user.uid, token]));
  await s.api.signInGoogleAccount();
  assert.equal(await s.api.getAccessToken(), null, 'login básico não deve conceder token do Sheets');
  assert.equal(s.provider.scopes.length, 0, 'login não solicita permissões do Sheets ou Drive');
  assert.equal(s.calls, 1, 'login usa apenas a autenticação padrão');
  assert.equal((await s.api.googleSignIn()).user, s.user);
  assert.ok(s.provider.scopes.includes('https://www.googleapis.com/auth/spreadsheets'));
  assert.ok(s.provider.scopes.includes('https://www.googleapis.com/auth/drive.file'));
  assert.equal(s.provider.parameters.login_hint, s.user.email);
  assert.equal(await s.api.getAccessToken(), 'renewed-token');
  assert.deepEqual(updates, [['login-user', 'renewed-token']]);
  assert.equal(s.calls, 2, 'Sheets requer reautenticação com permissões específicas');
  await s.api.googleSignIn();
  assert.equal(s.calls, 2, 'token válido de Sheets pode ser reutilizado sem novo popup');
  stop();
}
{
  const s = setup(); await s.api.signInGoogleAccount(); await s.api.googleSignIn();
  s.api.disconnectSheets();
  assert.equal(s.auth.currentUser, s.user, 'desconectar Sheets deve preservar o login');
  assert.equal(await s.api.getAccessToken(), null);
  await s.api.googleSignIn();
  assert.equal(s.provider.parameters.login_hint, s.user.email);
  assert.equal(s.auth.currentUser, s.user);
  assert.equal(await s.api.getAccessToken(), 'renewed-token');
}
{
  const s = setup(); await s.api.signInGoogleAccount(); await s.api.googleSignIn(); let failures = 0;
  s.api.initAuth(undefined, () => failures++);
  s.expire();
  assert.equal(await s.api.getAccessToken(), null);
  assert.equal(failures, 1, 'expiração avisa o sistema');
  assert.equal(s.auth.currentUser, s.user);
}
{
  const s = setup(); await s.api.signInGoogleAccount(); await s.api.googleSignIn(); s.api.initAuth();
  s.changeUser({ uid: 'other-user' });
  assert.equal(await s.api.getAccessToken(), null, 'outro usuário não pode reutilizar o token');
}
for (const code of ['auth/user-mismatch', 'auth/popup-closed-by-user', 'auth/popup-blocked']) {
  const s = setup(); s.auth.currentUser = s.user; s.reject({ code });
  await assert.rejects(s.api.googleSignIn());
  assert.equal(s.auth.currentUser, s.user);
  assert.equal(await s.api.getAccessToken(), null);
}
{
  const s = setup(); await assert.rejects(s.api.googleSignIn());
  assert.equal(s.calls, 0, 'Sheets não pode criar sessão independente');
  await s.api.signInGoogleAccount(); await s.api.googleSignIn(); await s.api.logout();
  assert.equal(s.auth.currentUser, null);
  assert.equal(await s.api.getAccessToken(), null);
}
console.log('Google Auth: login sem escopos sensíveis, autorização Sheets separada, renovação, desconexão, expiração, isolamento por UID e logout OK.');

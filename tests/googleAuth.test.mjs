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
  const s = setup(); let updates = [];
  const stop = s.api.initAuth((user, token) => updates.push([user.uid, token]));
  await s.api.signInGoogleAccount();
  assert.equal(await s.api.getAccessToken(), 'google-token');
  assert.deepEqual(updates, [['login-user', 'google-token']]);
  assert.ok(s.provider.scopes.includes('https://www.googleapis.com/auth/spreadsheets'));
  assert.equal((await s.api.googleSignIn()).user, s.user);
  assert.equal(s.calls, 1, 'Sheets reuses login credential without a second popup');
  stop();
}
{
  const s = setup(); await s.api.signInGoogleAccount();
  s.api.disconnectSheets();
  assert.equal(s.auth.currentUser, s.user, 'disconnect must keep app login');
  assert.equal(await s.api.getAccessToken(), null);
  await s.api.googleSignIn();
  assert.equal(s.provider.parameters.login_hint, s.user.email);
  assert.equal(s.auth.currentUser, s.user);
  assert.equal(await s.api.getAccessToken(), 'renewed-token');
}
{
  const s = setup(); await s.api.signInGoogleAccount(); let failures = 0;
  s.api.initAuth(undefined, () => failures++);
  s.expire();
  assert.equal(await s.api.getAccessToken(), null);
  assert.equal(failures, 1, 'expiry notifies mounted app');
  assert.equal(s.auth.currentUser, s.user);
}
{
  const s = setup(); await s.api.signInGoogleAccount(); s.api.initAuth();
  s.changeUser({ uid: 'other-user' });
  assert.equal(await s.api.getAccessToken(), null, 'another UID cannot use cached token');
}
for (const code of ['auth/user-mismatch', 'auth/popup-closed-by-user', 'auth/popup-blocked']) {
  const s = setup(); s.auth.currentUser = s.user; s.reject({ code });
  await assert.rejects(s.api.googleSignIn());
  assert.equal(s.auth.currentUser, s.user);
  assert.equal(await s.api.getAccessToken(), null);
}
{
  const s = setup(); await assert.rejects(s.api.googleSignIn());
  assert.equal(s.calls, 0, 'Sheets cannot create an unrelated app session');
  await s.api.signInGoogleAccount(); await s.api.logout();
  assert.equal(s.auth.currentUser, null);
  assert.equal(await s.api.getAccessToken(), null);
}
console.log('Google Auth: shared credential, reuse, renewal, disconnect, expiry, UID isolation, popup errors and logout OK.');

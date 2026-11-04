import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  buildGuardedApi, createMemoryRateLimiter, createMemorySessionStore,
} from '../server/accessShield.mjs';

const ORIGIN = 'https://flowtask.example';
const AUDIT_KEY = 'FLOWTASK_TEST_ONLY_REPLACE_WITH_A_REAL_SECRET_KEY_IN_SERVER';
const cookieFrom = response => response.headers.get('set-cookie')?.split(';')[0] || '';

async function fixture() {
  const records = [];
  const account = {id: 'pessoa-1', active: true, roles: ['Operador'], permissions: ['process:read']};
  let clock = Date.now();
  const {app} = buildGuardedApi({
    verifyCredentials: async (username, password) =>
      username === 'permitido' && password === 'senha-correta' ? {id: account.id} : null,
    getAccount: async uid => uid === account.id ? account : null,
    sessionStore: createMemorySessionStore(),
    limiter: createMemoryRateLimiter(),
    audit: async item => { records.push(item); },
    auditKey: AUDIT_KEY,
    allowedOrigins: [ORIGIN],
    now: () => clock,
  }, (router, shield) => {
    router.get('/processos', shield.requirePermission('process:read'), (_req, res) =>
      res.json({processos: []}));
    router.post('/processos', shield.requirePermission('process:write'), (_req, res) =>
      res.json({created: true}));
  });
  const server = await new Promise(resolve => {
    const current = app.listen(0, '127.0.0.1', () => resolve(current));
  });
  const url = 'http://127.0.0.1:' + server.address().port;
  const stop = () => new Promise(resolve => server.close(resolve));
  const login = (username = 'permitido', password = 'senha-correta', origin = ORIGIN) =>
    fetch(url + '/api/auth/login', {
      method: 'POST',
      headers: {'content-type': 'application/json', ...(origin ? {origin} : {})},
      body: JSON.stringify({username, password}),
    });
  return {url, stop, login, records, account, advance: ms => { clock += ms; }};
}

test('bloqueia programa externo sem cookie, inclusive em rota inexistente', async () => {
  const app = await fixture();
  try {
    for (const route of ['/api/processos', '/api/desconhecida']) {
      const response = await fetch(app.url + route);
      assert.equal(response.status, 401);
      assert.deepEqual(await response.json(), {error: 'authentication_required'});
    }
    assert.equal(app.records.filter(x => x.event === 'anonymous_request').length, 2);
    assert.equal(app.records[0].networkFingerprint.length, 24);
    assert.equal(JSON.stringify(app.records).includes('senha-correta'), false);
  } finally { await app.stop(); }
});

test('sem origem permitida ou credenciais válidas, não cria sessão', async () => {
  const app = await fixture();
  try {
    assert.equal((await app.login('permitido', 'senha-correta', null)).status, 403);
    const invalid = await app.login('permitido', 'errada');
    assert.equal(invalid.status, 401);
    assert.equal(invalid.headers.get('set-cookie'), null);
    assert.ok(app.records.some(x => x.event === 'login_failed'));
  } finally { await app.stop(); }
});

test('token aleatório HttpOnly, CSRF, autorização por permissão e logout', async () => {
  const app = await fixture();
  try {
    const logged = await app.login();
    assert.equal(logged.status, 200);
    const cookie = cookieFrom(logged);
    assert.match(cookie, /^__Host-flowtask_session=[A-Za-z0-9_-]{43}$/);
    assert.match(logged.headers.get('set-cookie'), /HttpOnly/i);
    assert.match(logged.headers.get('set-cookie'), /Secure/i);
    assert.match(logged.headers.get('set-cookie'), /SameSite=Strict/i);
    const {csrf} = await logged.json();
    assert.match(csrf, /^[A-Za-z0-9_-]{43}$/);
    assert.ok(!cookie.includes(csrf));
    const current = await fetch(app.url + '/api/auth/session', {headers: {cookie}});
    assert.equal(current.status, 200);
    assert.equal((await current.json()).csrf, csrf);

    const list = await fetch(app.url + '/api/processos', {headers: {cookie}});
    assert.equal(list.status, 200);
    const denied = await fetch(app.url + '/api/processos', {
      method: 'POST', headers: {cookie, origin: ORIGIN, 'x-flowtask-csrf': csrf},
    });
    assert.equal(denied.status, 403);
    const noCsrf = await fetch(app.url + '/api/processos', {method: 'POST', headers: {cookie, origin: ORIGIN}});
    assert.equal(noCsrf.status, 403);
    const wrongOrigin = await fetch(app.url + '/api/auth/logout', {
      method: 'POST', headers: {cookie, origin: 'https://fraude.example', 'x-flowtask-csrf': csrf},
    });
    assert.equal(wrongOrigin.status, 403);
    const logout = await fetch(app.url + '/api/auth/logout', {
      method: 'POST', headers: {cookie, origin: ORIGIN, 'x-flowtask-csrf': csrf},
    });
    assert.equal(logout.status, 204);
    assert.equal((await fetch(app.url + '/api/processos', {headers: {cookie}})).status, 401);
  } finally { await app.stop(); }
});

test('revoga acesso quando perfil é desativado e quando a sessão expira', async () => {
  const app = await fixture();
  try {
    const first = cookieFrom(await app.login());
    app.account.active = false;
    assert.equal((await fetch(app.url + '/api/processos', {headers: {cookie: first}})).status, 401);
    app.account.active = true;
    const next = cookieFrom(await app.login());
    app.advance(21 * 60_000);
    assert.equal((await fetch(app.url + '/api/processos', {headers: {cookie: next}})).status, 401);
    assert.ok(app.records.some(x => x.event === 'session_rejected'));
  } finally { await app.stop(); }
});

test('limita força bruta e registra varredura de caminhos sensíveis', async () => {
  const app = await fixture();
  try {
    for (let attempt = 0; attempt < 6; attempt++) {
      assert.equal((await app.login('permitido', 'incorreta')).status, 401);
    }
    assert.equal((await app.login('permitido', 'incorreta')).status, 429);
    assert.ok(app.records.some(x => x.event === 'login_rate_limited'));
    const probe = await fetch(app.url + '/api/.git/config');
    assert.equal(probe.status, 404);
    assert.ok(app.records.some(x => x.event === 'probe_rejected'));
  } finally { await app.stop(); }
});

test('não permite adaptadores de memória em produção', async () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    assert.throws(() => buildGuardedApi({
      verifyCredentials: async () => null,
      getAccount: async () => null,
      sessionStore: createMemorySessionStore(),
      limiter: createMemoryRateLimiter(),
      audit: async () => {},
      auditKey: AUDIT_KEY,
      allowedOrigins: [ORIGIN],
    }, () => {}), /produção/);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

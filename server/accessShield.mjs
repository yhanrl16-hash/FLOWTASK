/**
 * FLOWTASK Access Shield: proteção independente para NOVAS APIs Express.
 *
 * Não altera nem substitui a autenticação atual do aplicativo. O gateway deve
 * ser implantado e todas as rotas privadas devem ser montadas sob /api.
 * Nenhuma "chave secreta" é enviada no JavaScript público.
 */
import {createHash, createHmac, randomBytes, randomUUID, timingSafeEqual} from 'node:crypto';
import express from 'express';

const DEFAULT_COOKIE = '__Host-flowtask_session';
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SESSION_LIFETIME_MS = 8 * 60 * 60_000;
const IDLE_LIMIT_MS = 20 * 60_000;
const PROBE = /(?:^|\/)(?:\.git|\.env(?:\.[^/]*)?|\.svn|\.htaccess|debug|__debug|backup(?:s)?|dump(?:s)?)(?:\/|$)/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

const digest = token => createHash('sha256').update(token).digest('hex');
const secureCompare = (left, right) => {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};
const errorJson = (res, status, code) => res.status(status).json({error: code});
const cookieValue = (header = '', name) => {
  const entry = header.split(';').map(part => part.trim()).find(part => part.startsWith(name + '='));
  return entry?.slice(name.length + 1) || '';
};
const safeHandler = fn => (req, res, next) =>
  Promise.resolve().then(() => fn(req, res, next)).catch(next);

/** Adaptador SOMENTE para testes/desenvolvimento; use Redis/SQL em produção. */
export function createMemorySessionStore() {
  const map = new Map();
  return {
    insecureDevelopmentOnly: true,
    async get(key) {
      const item = map.get(key);
      if (!item) return null;
      if (item.expires <= Date.now()) { map.delete(key); return null; }
      return item.value;
    },
    async put(key, value, ttlMs) {
      map.set(key, {value: structuredClone(value), expires: Date.now() + ttlMs});
    },
    async delete(key) { map.delete(key); },
  };
}

/** Adaptador SOMENTE para testes/desenvolvimento; use contador distribuído em produção. */
export function createMemoryRateLimiter() {
  const records = new Map();
  return {
    insecureDevelopmentOnly: true,
    async hit(key, maximum, windowMs) {
      const now = Date.now();
      let item = records.get(key);
      if (!item || item.until <= now) item = {count: 0, until: now + windowMs};
      item.count++;
      records.set(key, item);
      return item.count <= maximum;
    },
  };
}

export function createAccessShield({
  verifyCredentials, getAccount, sessionStore, limiter, audit,
  auditKey, allowedOrigins, cookieName = DEFAULT_COOKIE,
  now = () => Date.now(), sessionLifetimeMs = SESSION_LIFETIME_MS,
  idleLimitMs = IDLE_LIMIT_MS,
}) {
  if (typeof verifyCredentials !== 'function' || typeof getAccount !== 'function' ||
      typeof audit !== 'function' || !sessionStore ||
      !['get', 'put', 'delete'].every(method => typeof sessionStore[method] === 'function') ||
      typeof limiter?.hit !== 'function' ||
      typeof auditKey !== 'string' || auditKey.length < 32 ||
      !Array.isArray(allowedOrigins) || !allowedOrigins.length ||
      !allowedOrigins.every(origin => {
        try { return new URL(origin).origin === origin; } catch { return false; }
      })) {
    throw Error('Access Shield: configure credenciais, contas, auditoria, armazenamento, limite, segredo e origens.');
  }
  if (process.env.NODE_ENV === 'production' &&
      (sessionStore.insecureDevelopmentOnly || limiter.insecureDevelopmentOnly)) {
    throw Error('Access Shield: armazenamento de memória não é permitido em produção.');
  }
  if (sessionLifetimeMs < 60_000 || idleLimitMs < 60_000 || idleLimitMs > sessionLifetimeMs) {
    throw Error('Access Shield: tempos de sessão inválidos.');
  }

  const fingerprint = value => createHmac('sha256', auditKey).update(String(value)).digest('hex').slice(0,24);
  const peer = req => fingerprint(req.ip || req.socket?.remoteAddress || 'unknown');
  const log = async (req, event, reason) => {
    try {
      await audit({
        event, reason, at: new Date(now()).toISOString(),
        requestId: req.flowtaskRequestId, networkFingerprint: peer(req),
      });
    } catch {
      // Monitorar também a saúde do coletor de auditoria fora desta API.
      // Jamais incluir senha, cookie, token, corpo ou query string nos logs.
    }
  };

  function headers(req, res, next) {
    req.flowtaskRequestId = randomUUID();
    res.set({
      'X-Request-ID': req.flowtaskRequestId,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    });
    next();
  }

  const allowedOrigin = req => {
    const origin = req.get('origin');
    return typeof origin === 'string' && allowedOrigins.includes(origin);
  };

  const blockProbes = safeHandler(async (req, res, next) => {
    if (!await limiter.hit('request:' + peer(req), 600, 60_000)) {
      await log(req, 'request_rate_limited', 'too_many_requests');
      res.set('Retry-After', '60');
      return errorJson(res, 429, 'try_again_later');
    }
    let path;
    try { path = decodeURIComponent(req.path); }
    catch { await log(req, 'probe_rejected', 'malformed_path'); return errorJson(res, 404, 'not_found'); }
    if (PROBE.test(path) || path.includes('..') || path.includes('\0')) {
      await log(req, 'probe_rejected', 'sensitive_path');
      return errorJson(res, 404, 'not_found');
    }
    next();
  });

  const requireSession = safeHandler(async (req, res, next) => {
    const rawToken = cookieValue(req.get('cookie'), cookieName);
    if (!TOKEN.test(rawToken)) {
      await log(req, 'anonymous_request', 'no_session');
      return errorJson(res, 401, 'authentication_required');
    }
    const key = digest(rawToken);
    const saved = await sessionStore.get(key);
    const clock = now();
    if (!saved || typeof saved.uid !== 'string' || !Number.isFinite(saved.createdAt) ||
        !Number.isFinite(saved.lastSeenAt) || !Number.isFinite(saved.expiresAt) ||
        saved.expiresAt <= clock || clock - saved.lastSeenAt > idleLimitMs) {
      if (saved) await sessionStore.delete(key);
      await log(req, 'session_rejected', 'missing_or_expired');
      return errorJson(res, 401, 'authentication_required');
    }
    const account = await getAccount(saved.uid);
    if (!account || account.id !== saved.uid || account.active !== true) {
      await sessionStore.delete(key);
      await log(req, 'session_rejected', 'account_disabled');
      return errorJson(res, 401, 'authentication_required');
    }
    req.flowtaskAccess = {
      uid: saved.uid,
      roles: Array.isArray(account.roles) ? account.roles : [],
      permissions: Array.isArray(account.permissions) ? account.permissions : [],
      csrf: saved.csrf,
      sessionKey: key,
    };
    await sessionStore.put(key, {...saved, lastSeenAt: clock}, Math.max(1, saved.expiresAt - clock));
    next();
  });

  const requireCsrf = safeHandler(async (req, res, next) => {
    if (!UNSAFE.has(req.method)) return next();
    if (!allowedOrigin(req) || !secureCompare(req.get('x-flowtask-csrf'), req.flowtaskAccess?.csrf)) {
      await log(req, 'csrf_rejected', 'missing_or_invalid');
      return errorJson(res, 403, 'request_not_authorized');
    }
    next();
  });

  const requirePermission = permission => safeHandler(async (req, res, next) => {
    if (!req.flowtaskAccess?.permissions.includes(permission)) {
      await log(req, 'permission_denied', 'missing_permission');
      return errorJson(res, 403, 'forbidden');
    }
    next();
  });

  const router = express.Router();
  router.use(express.json({limit: '8kb'}));

  router.post('/login', safeHandler(async (req, res) => {
    if (!allowedOrigin(req)) {
      await log(req, 'login_rejected', 'origin');
      return errorJson(res, 403, 'request_not_authorized');
    }
    const {username, password} = req.body || {};
    if (typeof username !== 'string' || username.length < 1 || username.length > 128 ||
        typeof password !== 'string' || password.length < 1 || password.length > 512) {
      await log(req, 'login_rejected', 'invalid_input');
      return errorJson(res, 400, 'invalid_request');
    }
    const ipKey = 'ip:' + peer(req);
    const usernameKey = 'login:' + fingerprint(username.trim().toLowerCase());
    const [ipAllowed, usernameAllowed] = await Promise.all([
      limiter.hit(ipKey, 30, 10 * 60_000),
      limiter.hit(usernameKey, 6, 10 * 60_000),
    ]);
    if (!ipAllowed || !usernameAllowed) {
      await log(req, 'login_rate_limited', 'too_many_attempts');
      res.set('Retry-After', '600');
      return errorJson(res, 429, 'try_again_later');
    }
    const identity = await verifyCredentials(username, password);
    if (!identity?.id) {
      await log(req, 'login_failed', 'invalid_credentials');
      return errorJson(res, 401, 'invalid_credentials');
    }
    const account = await getAccount(identity.id);
    if (!account || account.active !== true || account.id !== identity.id) {
      await log(req, 'login_failed', 'account_not_authorized');
      return errorJson(res, 401, 'invalid_credentials');
    }
    // Um novo login nunca reutiliza a sessão anterior (rotação contra fixação).
    const previous = cookieValue(req.get('cookie'), cookieName);
    if (TOKEN.test(previous)) await sessionStore.delete(digest(previous));
    const token = randomBytes(32).toString('base64url');
    const csrf = randomBytes(32).toString('base64url');
    const clock = now();
    await sessionStore.put(digest(token), {
      uid: account.id, csrf, createdAt: clock, lastSeenAt: clock,
      expiresAt: clock + sessionLifetimeMs,
    }, sessionLifetimeMs);
    res.cookie(cookieName, token, {
      httpOnly: true, secure: true, sameSite: 'strict', path: '/',
      maxAge: sessionLifetimeMs,
    });
    await log(req, 'login_ok', 'authorized');
    res.status(200).json({authenticated: true, csrf});
  }));

  router.get('/session', requireSession, (req, res) => {
    res.json({authenticated: true, csrf: req.flowtaskAccess.csrf});
  });

  router.post('/logout', requireSession, requireCsrf, safeHandler(async (req, res) => {
    await sessionStore.delete(req.flowtaskAccess.sessionKey);
    res.clearCookie(cookieName, {httpOnly: true, secure: true, sameSite: 'strict', path: '/'});
    await log(req, 'logout', 'user_action');
    res.status(204).end();
  }));

  return {headers, blockProbes, requireSession, requireCsrf, requirePermission, authRouter: router};
}

/**
 * Todas as rotas /api (exceto /api/auth) são privadas por padrão.
 * configurePrivateRoutes recebe um Router do Express; nunca monte endpoints
 * privados fora dele.
 */
export function buildGuardedApi(options, configurePrivateRoutes) {
  if (typeof configurePrivateRoutes !== 'function') throw Error('Rotas privadas obrigatórias.');
  const shield = createAccessShield(options);
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', shield.headers, shield.blockProbes);
  app.use('/api/auth', shield.authRouter);
  const privateRouter = express.Router();
  configurePrivateRoutes(privateRouter, shield);
  app.use('/api', shield.requireSession, shield.requireCsrf, privateRouter);
  app.use('/api', (_req, res) => errorJson(res, 404, 'not_found'));
  app.use((err, req, res, _next) => {
    // Não retornar detalhes de erros ou stack traces ao cliente.
    if (res.headersSent) return;
    const invalid = err?.type === 'entity.too.large' || err instanceof SyntaxError;
    return errorJson(res, invalid ? 400 : 503, invalid ? 'invalid_request' : 'temporarily_unavailable');
  });
  return {app, shield};
}

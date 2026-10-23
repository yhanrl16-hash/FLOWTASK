import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { transformSync } from 'esbuild';
import { createRequire } from 'node:module';

const source = transformSync(readFileSync('src/services/onlinePresence.ts', 'utf8'), {loader: 'ts', format: 'cjs'}).code;
const tick = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function setup() {
  const slots = [], effects = [], scheduled = [];
  let cursor = 0, snapshot, snapshotError, subscribeCount = 0, unsubscribeCount = 0;
  let blockNext = false, blockedResolve;
  const writes = [], deletions = [], events = new Map(), timers = new Map();
  const auth = {currentUser: {uid: 'a'}};
  const docState = {visibilityState: 'visible'};
  const add = (name, fn) => events.set(name, fn);
  const remove = name => events.delete(name);
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = initial;
      return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }];
    },
    useRef(initial) { const i = cursor++; return slots[i] ||= {current: initial}; },
    useMemo(fn) { cursor++; return fn(); },
    useEffect(fn, deps) {
      const i = cursor++, previous = effects[i];
      if (!previous || deps.some((value, index) => value !== previous.deps[index])) {
        scheduled.push(() => { previous?.cleanup?.(); effects[i] = {deps, cleanup: fn()}; });
      }
    },
  };
  const firestore = {
    collection: (_, path) => path, doc: (path, id) => `${path}/${id}`,
    query: (...args) => args, where: (...args) => args,
    Timestamp: {fromMillis: ms => ms}, serverTimestamp: () => 'SERVER_TIME',
    onSnapshot: (_, next, error) => { snapshot = next; snapshotError = error; subscribeCount++; return () => { unsubscribeCount++; }; },
    setDoc: async (path, data) => {
      writes.push({path, data});
      if (blockNext) { blockNext = false; await new Promise(resolve => { blockedResolve = resolve; }); }
    },
    deleteDoc: async path => { deletions.push(path); },
  };
  const module = {exports: {}};
  runInNewContext(source, {
    module, exports: module.exports, Date, Promise,
    console: {warn() {}}, crypto: {randomUUID: () => 'tab-id'},
    navigator: {onLine: true},
    document: Object.assign(docState, {addEventListener: add, removeEventListener: remove}),
    window: {
      setInterval: (fn, interval) => {timers.set(interval, fn); return interval;},
      clearInterval: id => timers.delete(id), addEventListener: add, removeEventListener: remove,
    },
    require: name => {
      if (name === 'react') return react;
      if (name === 'firebase/firestore') return firestore;
      if (name === './accountAccess') return {accessDb: {}};
      if (name === './googleAuth') return {auth};
      if (name === '../utils/presenceStatus') return {activePresence: records => records};
      throw Error(`Unexpected dependency: ${name}`);
    },
  });
  const user = {id: 'a', name: 'Ana', department: 'Gestão', role: 'Responsável'};
  return {
    writes, deletions, docState, events, timers, auth,
    render(location) {
      cursor = 0;
      const value = module.exports.useOnlinePresence(user, location);
      scheduled.splice(0).forEach(fn => fn());
      return value;
    },
    block() { blockNext = true; }, release() { blockedResolve(); },
    failRead() { snapshotError(Error('permission-denied')); },
    snapshot() { snapshot({docs: [{data: () => ({uid: 'b', location: 'reports'})}]}); },
    cleanup() { effects.forEach(effect => effect?.cleanup?.()); },
    get subscriptions() {return subscribeCount;}, get unsubscriptions() {return unsubscribeCount;},
  };
}

const s = setup();
s.render('dashboard'); await tick();
assert.equal(s.writes[0].data.location, 'dashboard');
const session = s.writes[0].path;
s.render('reports'); await tick();
assert.equal(s.writes.at(-1).data.location, 'reports', 'navigation is sent without waiting for the interval');
assert.equal(s.subscriptions, 1, 'navigation must not recreate the Firestore listener');
assert.ok(s.writes.every(write => write.path === session), 'one session document per tab');

s.block(); s.render('task_view');
s.render('task_edit'); s.render('task_transfer');
s.release(); await tick();
assert.equal(s.writes.at(-1).data.location, 'task_transfer', 'navigation during an in-flight write must flush the latest screen');
assert.equal(s.writes.filter(write => write.data.location === 'task_edit').length, 0, 'intermediate queued state is coalesced');
s.docState.visibilityState = 'hidden'; s.events.get('visibilitychange')(); await tick();
assert.equal(s.writes.at(-1).data.isVisible, false);
s.docState.visibilityState = 'visible'; s.events.get('visibilitychange')(); await tick();
assert.equal(s.writes.at(-1).data.isVisible, true);
assert.deepEqual(Object.keys(s.writes.at(-1).data).sort(), ['uid','name','department','role','lastSeen','expiresAt','location','isVisible'].sort());

s.snapshot(); assert.equal(s.render('task_transfer').users[0].location, 'reports', 'remote snapshots update the panel state');
s.failRead(); s.timers.get(25_000)(); await tick();
assert.ok(s.render('task_transfer').error, 'successful writes must not hide listener permission errors');
const count = s.writes.length;
s.auth.currentUser = {uid: 'other'}; s.render('reports'); await tick();
assert.equal(s.writes.length, count, 'do not publish for a different authenticated user');
s.cleanup(); assert.equal(s.unsubscriptions, 1); assert.equal(s.timers.size, 0);

const late = setup(); late.block(); late.render('dashboard'); late.cleanup(); late.release(); await tick();
assert.equal(late.deletions.length, 2, 'cleanup removes the session again after an in-flight write settles');
console.log('Presença em tempo real: navegação imediata, fila de escrita, sessão estável, visibilidade, listener, erros e cleanup verificados com Firebase simulado.');

// Verify what the recipient sees when a remote user's location changes.
const require = createRequire(import.meta.url);
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
let remote = {uid: 'b', name: 'Bruno', department: 'Gestão', role: 'Responsável', location: 'reports', isVisible: true};
const panel = {exports: {}};
const panelSource = transformSync(readFileSync('src/components/OnlineUsersPanel.tsx', 'utf8'), {loader: 'tsx', format: 'cjs'}).code;
runInNewContext(panelSource, {
  module: panel, exports: panel.exports,
  require: name => {
    if (name === 'react') return {...React, useState: () => [true, () => {}]};
    if (name === '../services/onlinePresence') return {useOnlinePresence: () => ({users: [remote], ready: true, error: null})};
    if (name === '../utils/presenceLocation') return {presenceLocationLabel: code => ({reports: 'Relatórios', task_edit: 'Editando processo'}[code] || 'Localização não informada')};
    return require(name);
  },
});
const render = () => renderToStaticMarkup(React.createElement(panel.exports.OnlineUsersPanel, {currentUser: {id: 'a'}, location: 'dashboard'}));
assert.match(render(), /Relatórios/);
remote = {...remote, location: 'task_edit', isVisible: false};
assert.match(render(), /Editando processo/);
assert.match(render(), /em segundo plano/);
remote = {...remote, location: undefined};
assert.match(render(), /Localização não informada/);
console.log('Painel Online: seção remota, edição, segundo plano e cliente legado renderizados corretamente.');

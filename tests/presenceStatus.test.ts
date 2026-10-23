import assert from 'node:assert/strict';
import { activePresence, ONLINE_WINDOW_MS } from '../src/utils/presenceStatus';

const now = 1_800_000_000_000;
const stamp = (ms: number) => ({ toMillis: () => ms });
const entry = (uid: string, lastSeen: number, expiresAt = now + 120_000) => ({
  uid, name: uid === 'a' ? 'Ana' : 'Bruno', department: 'Gestão Geral',
  role: 'Responsável', lastSeen: stamp(lastSeen), expiresAt: stamp(expiresAt),
});

const online = activePresence([
  entry('a', now - 50_000),
  entry('a', now - 2_000), // Two tabs: only freshest is counted
  entry('b', now - 35_000),
  entry('old', now - ONLINE_WINDOW_MS - 1),
  entry('expired', now - 1_000, now - 1),
  entry('future', now + 31_000),
  { uid: 'unknown' },
], now);

assert.equal(online.length, 2);
assert.deepEqual(online.map(user => user.uid), ['a', 'b']);
assert.equal(online[0].lastSeen, now - 2_000);
assert.equal(activePresence([entry('a', now - ONLINE_WINDOW_MS)], now).length, 1);
assert.equal(activePresence([entry('a', now - ONLINE_WINDOW_MS - 1)], now).length, 0);
assert.equal(activePresence([], now).length, 0);
const tabs = activePresence([
  {...entry('a', now - 2_000), location: 'reports', isVisible: true},
  {...entry('a', now - 1_000), location: 'dashboard', isVisible: false},
], now);
assert.equal(tabs[0].location, 'reports', 'background heartbeat must not hide the visible tab');
assert.equal(tabs[0].isVisible, true);
assert.equal(activePresence([
  {...entry('a', now - 2_000), location: 'reports', isVisible: true},
  {...entry('a', now - 1_000), location: 'task_edit', isVisible: true},
], now)[0].location, 'task_edit', 'most recent visible tab wins');
assert.equal(activePresence([
  {...entry('a', now - ONLINE_WINDOW_MS - 1), location: 'reports', isVisible: true},
  {...entry('a', now - 1_000), location: 'dashboard', isVisible: false},
], now)[0].location, 'dashboard', 'expired visible tab must not mask a live background tab');
assert.equal(activePresence([entry('a', now)], now)[0].location, undefined, 'old clients remain online');
assert.equal(activePresence([{...entry('a', now), location: '<script>', isVisible: 'true'}], now)[0].location, undefined);
console.log('Presença: sessões duplicadas, expiração, offline e dados incompletos verificados.');


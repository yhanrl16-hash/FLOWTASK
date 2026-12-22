import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync('index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?flowtask-intro[\s\S]*?)<\/script>/)[1];

for (const mode of ['ended', 'blocked', 'reduced', 'error', 'stalled']) {
  test('Flowtask intro: ' + mode, () => {
    let now = 0, due, action, modal = false, inert = true;
    const logo = {hidden: true};
    const events = {};
    const video = {
      addEventListener(name, fn) { events[name] = fn; },
      pause() {},
      play() { if (mode === 'blocked') return {catch(fn) { fn(); }}; }
    };
    const intro = {
      showModal() { modal = true; },
      remove() { modal = false; },
      addEventListener() {},
      querySelector(name) { return name === 'video' ? video : logo; }
    };
    const root = {removeAttribute(name) { if (name === 'inert') inert = false; }};
    runInNewContext(script, {
      document: {getElementById: id => id === 'root' ? root : intro},
      matchMedia: () => ({matches: mode === 'reduced'}),
      setTimeout(fn, delay) { action = fn; due = now + delay; return 1; },
      clearTimeout() { action = null; }
    });
    if (mode === 'ended') {
      now = 4000;
      events.timeupdate();
      assert.ok(due > 5400);
      now = 5400;
      events.ended();
      events.error();
    } else if (mode === 'error') events.error();
    else if (mode === 'stalled') { now = due; action(); }
    assert.ok(modal && inert);
    assert.equal(logo.hidden, mode === 'ended');
    assert.equal(due - now, 2000);
    now = due;
    action();
    assert.ok(!modal && !inert);
  });
}

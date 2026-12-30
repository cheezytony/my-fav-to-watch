// Run with: npm run test:scripts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { renderServiceWorker } from './build-service-worker.mjs';

/** Runs the built service worker with a fake browser around it and gives back its listeners. */
const loadWorker = ({ windows = [] } = {}) => {
  const listeners = {};
  const shown = [];
  const opened = [];
  const self = {
    location: { origin: 'https://app.example.test' },
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
    registration: {
      showNotification: async (title, options) => {
        shown.push({ title, options });
      },
    },
    clients: {
      matchAll: async () => windows,
      openWindow: async (url) => {
        opened.push(url);
      },
      claim: async () => undefined,
    },
    skipWaiting: async () => undefined,
  };
  const source = renderServiceWorker(readFileSync(join(import.meta.dirname, 'service-worker.js'), 'utf8'), 'test', ['/']);

  vm.runInNewContext(source, { self, URL, caches: {}, fetch: async () => undefined, setTimeout, clearTimeout });

  return { listeners, shown, opened };
};

const fire = async (listener, event) => {
  let work = Promise.resolve();

  listener({ ...event, waitUntil: (promise) => (work = promise) });
  await work;
};

test('shows a pushed ask with its route, and refuses routes off the app', async () => {
  const { listeners, shown } = loadWorker();

  await fire(listeners.push, {
    data: { json: () => ({ title: 'Did you watch Severance?', body: 'Season 1, episode 3.', url: '/schedule/event/abc', tag: 'watch-abc' }) },
  });
  await fire(listeners.push, { data: { json: () => ({ title: 'Hi', url: '//evil.example/x' }) } });

  assert.equal(shown[0].title, 'Did you watch Severance?');
  assert.equal(shown[0].options.tag, 'watch-abc');
  assert.equal(shown[0].options.data.url, '/schedule/event/abc');
  assert.equal(shown[1].options.data.url, '/');
});

test('a tap opens the ask in an open window, or a new one', async () => {
  const visits = [];
  const open = { url: 'https://app.example.test/library', focus: async () => undefined, navigate: async (url) => visits.push(url) };
  const withWindow = loadWorker({ windows: [open] });
  const without = loadWorker();
  const notification = { close: () => undefined, data: { url: '/schedule/event/abc' } };

  await fire(withWindow.listeners.notificationclick, { notification });
  await fire(without.listeners.notificationclick, { notification });

  assert.deepEqual(visits, ['https://app.example.test/schedule/event/abc']);
  assert.deepEqual(without.opened, ['https://app.example.test/schedule/event/abc']);
});

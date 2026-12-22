// Run with: npm run test:scripts
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildVersion, listFiles, precacheUrls, renderServiceWorker } from './build-service-worker.mjs';

const makeDist = (files) => {
  const dir = mkdtempSync(join(tmpdir(), 'pwa-dist-'));

  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), contents);
  }

  return dir;
};

test('lists nested files with forward slashes', () => {
  const dist = makeDist({ 'index.html': '<html>', '_expo/static/js/web/entry-1.js': 'a', 'icons/icon-192.png': 'b' });

  assert.deepEqual(listFiles(dist).sort(), ['_expo/static/js/web/entry-1.js', 'icons/icon-192.png', 'index.html']);
});

test('saves the page at / and leaves out index.html, metadata.json, sw.js and dotfiles', () => {
  const urls = precacheUrls(['index.html', 'metadata.json', 'sw.js', '.DS_Store', 'favicon.ico', '_expo/static/a.js']);

  assert.deepEqual(urls, ['/', '/_expo/static/a.js', '/favicon.ico']);
});

test('the version changes only when a file changes', () => {
  const first = makeDist({ 'index.html': 'one', 'a.js': 'a' });
  const same = makeDist({ 'index.html': 'one', 'a.js': 'a' });
  const changed = makeDist({ 'index.html': 'two', 'a.js': 'a' });
  const files = ['index.html', 'a.js'];

  assert.equal(buildVersion(first, files), buildVersion(same, files));
  assert.notEqual(buildVersion(first, files), buildVersion(changed, files));
});

test('fills the version and file list into the worker', () => {
  const output = renderServiceWorker("const VERSION = '__VERSION__';\nconst PRECACHE = __PRECACHE__;", 'abc', ['/']);

  assert.equal(output, 'const VERSION = "abc";\nconst PRECACHE = [\n  "/"\n];');
});

// Turns the web export in dist/ into a self-contained preview folder (preview/) that works when it
// is served from a sub-path, such as an artifact viewer or a static host's sub-folder.
//   1. Every /_expo/ and /assets/ URL becomes relative to the folder the page was opened from, and
//      _expo/ is renamed bundle/, because some static hosts reserve names that start with _.
//   2. A <base> tag pins that folder, so lazy chunks still load after the router changes the path.
//   3. history.pushState/replaceState are wrapped, since sandboxed frames may refuse them.
// Usage: npm run build:web && node scripts/build-preview.mjs
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const out = join(root, 'preview');

if (!existsSync(join(dist, 'index.html'))) {
  throw new Error('No dist/index.html: run `npm run build:web` first.');
}

rmSync(out, { recursive: true, force: true });
cpSync(dist, out, { recursive: true });
renameSync(join(out, '_expo'), join(out, 'bundle'));

const HEAD_SCRIPT = `<script>
(function () {
  var dir = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
  var base = document.createElement('base');
  base.href = dir;
  document.head.appendChild(base);
  ['pushState', 'replaceState'].forEach(function (name) {
    var original = history[name].bind(history);
    history[name] = function () {
      try { return original.apply(null, arguments); } catch (error) { return undefined; }
    };
  });
})();
</script>`;

const SEARCH_META =
  '<meta name="claude:search" content="A preview of My Fav to Watch, a mobile app for keeping a library of the films, shows, albums and tracks you have watched or listened to. You go through a colourful onboarding, log titles, build shared playlists and groups, and join friends with invite codes. Flat floral gradients, mesh backgrounds and glassy bottom sheets. Runs on demo data." />';

const relativize = (text) =>
  text
    .replaceAll('"/_expo/static/', '"./bundle/static/')
    .replaceAll("'/_expo/static/", "'./bundle/static/")
    .replaceAll('"./_expo/static/', '"./bundle/static/')
    .replaceAll('"/assets/', '"./assets/')
    .replaceAll('href="/favicon.ico"', 'href="./favicon.ico"');

const html = relativize(readFileSync(join(out, 'index.html'), 'utf8'))
  .replace('<head>', `<head>\n    ${HEAD_SCRIPT}`)
  .replace('<title>My Fav to Watch</title>', `<title>My Fav to Watch preview</title>\n    ${SEARCH_META}`)
  .replace(/<script src="([^"]+)" defer><\/script>/, '<script src="$1" defer></script>');

writeFileSync(join(out, 'index.html'), html);

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);

    return statSync(path).isDirectory() ? walk(path) : [path];
  });

walk(join(out, 'bundle')).filter((path) => path.endsWith('.js')).forEach((path) => {
  writeFileSync(path, relativize(readFileSync(path, 'utf8')));
});

rmSync(join(out, 'metadata.json'), { force: true });
// The service worker's file list assumes the site root, so a preview in a sub-folder goes without it.
rmSync(join(out, 'sw.js'), { force: true });
console.log(`Preview written to ${out}`);

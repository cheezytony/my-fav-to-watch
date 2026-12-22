// Writes dist/sw.js after `expo export -p web`: the service worker in scripts/pwa/service-worker.js with this
// build's version and the list of files to keep offline. Run by `npm run build:web`.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Files in dist/ that the app never needs offline. */
const SKIPPED = new Set(['index.html', 'metadata.json', 'sw.js']);

/** Every file under a folder, as paths relative to it with forward slashes. */
export const listFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);

    if (statSync(full).isDirectory()) {
      return listFiles(full).map((child) => `${name}/${child}`);
    }

    return [name];
  });

/** The URLs to save on install: the app page itself at '/', then every other file, sorted. */
export const precacheUrls = (files) => [
  '/',
  ...files
    .filter((file) => !SKIPPED.has(file) && !file.split('/').some((part) => part.startsWith('.')))
    .sort()
    .map((file) => `/${file.split(sep).join('/')}`),
];

/**
 * The build's version: a hash of every file's name and contents. A deploy that changes nothing writes the same
 * sw.js, so phones don't download the app again for it.
 */
export const buildVersion = (dist, files) => {
  const hash = createHash('sha256');

  for (const file of [...files].sort()) {
    hash.update(file);
    hash.update(readFileSync(join(dist, file)));
  }

  return hash.digest('hex').slice(0, 16);
};

export const renderServiceWorker = (template, version, urls) =>
  template.replace("'__VERSION__'", JSON.stringify(version)).replace('__PRECACHE__', JSON.stringify(urls, null, 2));

const main = () => {
  const root = resolve(import.meta.dirname, '..', '..');
  // Another export folder can be passed as the first argument.
  const dist = resolve(process.argv[2] ?? join(root, 'dist'));
  const files = listFiles(dist).filter((file) => file !== 'sw.js');
  const urls = precacheUrls(files);
  const version = buildVersion(dist, files);
  const template = readFileSync(join(import.meta.dirname, 'service-worker.js'), 'utf8');
  const bytes = files
    .filter((file) => urls.includes(`/${file}`) || file === 'index.html')
    .reduce((total, file) => total + statSync(join(dist, file)).size, 0);

  writeFileSync(join(dist, 'sw.js'), renderServiceWorker(template, version, urls));
  console.log(`sw.js: version ${version}, ${urls.length} files to keep offline (${(bytes / 1e6).toFixed(1)} MB)`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}

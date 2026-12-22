// Makes the web app's install icons in public/icons/ from the app icon (app.json's expo.icon).
// Run it again whenever the app icon changes: node scripts/pwa/make-icons.mjs
// The icon art fills the whole square and keeps its mark in the middle, so the same picture also works as
// a maskable icon (Android crops those to a circle or squircle that keeps the central 80%).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..', '..');
const require = createRequire(join(root, 'package.json'));
// @expo/image-utils ships with the Expo CLI, so no extra image library is needed.
const cliPath = require.resolve('@expo/cli/package.json', { paths: [require.resolve('expo/package.json')] });
const { generateImageAsync } = createRequire(cliPath)('@expo/image-utils');

const appJson = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
const src = join(root, appJson.expo.icon);
const outDir = join(root, 'public', 'icons');
const BACKGROUND = '#FFF7F1';

const ICONS = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'maskable-192.png', size: 192 },
  { name: 'maskable-512.png', size: 512 },
  // iOS rounds the corners itself and shows black behind any transparency.
  { name: 'apple-touch-icon.png', size: 180 },
];

mkdirSync(outDir, { recursive: true });

for (const { name, size } of ICONS) {
  const { source } = await generateImageAsync(
    { projectRoot: root, cacheType: 'pwa-icons' },
    { src, name, width: size, height: size, resizeMode: 'cover', backgroundColor: BACKGROUND, removeTransparency: true },
  );

  writeFileSync(join(outDir, name), source);
  console.log(`public/icons/${name} (${size}x${size})`);
}

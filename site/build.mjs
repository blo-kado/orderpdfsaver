import { readFile, writeFile } from 'node:fs/promises';

const output = process.argv[2];
if (!output) {
  throw new Error('Usage: node site/build.mjs <worker-output-file>');
}

const files = [
  ['/', './index.html', 'text/html; charset=utf-8'],
  ['/privacy', '../privacy.html', 'text/html; charset=utf-8'],
  ['/style.css', './style.css', 'text/css; charset=utf-8'],
  ['/icon.png', '../icons/icon128.png', 'image/png'],
  ['/progress.png', '../release/progress.png', 'image/png'],
];
const assets = [];
for (const [route, file, type] of files) {
  const bytes = await readFile(new URL(file, import.meta.url));
  const content = type === 'image/png'
    ? `Uint8Array.from(atob(${JSON.stringify(bytes.toString('base64'))}), c => c.charCodeAt(0))`
    : JSON.stringify(bytes.toString('utf8'));
  assets.push(`  ${JSON.stringify(route)}: [${JSON.stringify(type)}, ${content}]`);
}
const worker = await readFile(new URL('./worker.mjs', import.meta.url), 'utf8');
await writeFile(output, `${worker}\nexport default createSite({\n${assets.join(',\n')}\n});\n`);

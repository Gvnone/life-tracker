// Runs after `expo export`: tells dist/sw.js which files to keep on the phone. Any change gives the build a new name, so phones fetch it again.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const dist = new URL('dist/', import.meta.url), at = f => new URL(f, dist), hash = createHash('sha256');
const files = readdirSync(dist, { recursive: true }).sort().filter(f => statSync(at(f)).isFile() && !['sw.js', 'metadata.json', 'preview.png'].includes(f));
files.forEach(f => hash.update(f).update(readFileSync(at(f))));
const code = readFileSync(new URL('public/sw.js', import.meta.url), 'utf8'), empty = "const BUILD = '', FILES = [];";
assert(files.includes('index.html') && code.includes(empty));
const build = hash.update(code).digest('hex').slice(0, 12), list = files.map(f => (f === 'index.html' ? '/' : `/${f}`));
writeFileSync(at('sw.js'), code.replace(empty, () => `const BUILD = '${build}', FILES = ${JSON.stringify(list)};`));
console.log(`offline: ${files.length} files, build ${build}`);

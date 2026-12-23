// Puts the parts in src/ together into the single index.html that is published.
// Usage: node tools/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

// All parts share one scope and run in the order of their numbers.
const app = readdirSync(new URL('src/js/', root))
  .filter(name => name.endsWith('.js'))
  .sort()
  .map(name => read(`src/js/${name}`).trimEnd())
  .join('\n\n');

const version = app.match(/APP_VER = '([^']+)'/)?.[1];
const announced = JSON.parse(read('version.json')).v;
if (version !== announced) throw new Error(`APP_VER (${version}) and version.json (${announced}) differ`);

// Apps up to 2026.12.24-3 wait for exactly the version they were told about, even when a newer one has replaced it meanwhile.
// So the comment at the top names this version first and then the earlier ones it stands in for.
const past = [version, ...JSON.parse(read('tools/versions.json')).filter(v => v !== version)].slice(0, 40);
writeFileSync(new URL('tools/versions.json', root), JSON.stringify(past, null, 1) + '\n');

const page = read('src/index.html')
  .replace('{{VERSION}}', () => past.map(v => `APP_VER='${v}'`).join(' '))
  .replace('/*{{STYLE}}*/', () => read('src/style.css').trimEnd())
  .replace('/*{{VENDOR}}*/', () => read('src/vendor/trystero.js').trimEnd())
  .replace('/*{{APP}}*/', () => app);

writeFileSync(new URL('index.html', root), page);
console.log(`index.html built, version ${version}`);

// Puts the parts in src/ together into the single index.html that is published.
// Usage: node tools/build.mjs
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
// always the line ends that are published: the hashes below are taken from this text, and with others the browser refuses every script
const read = path => readFileSync(new URL(path, root), 'utf8').replaceAll('\r\n', '\n');

// All parts share one scope and run in the order of their numbers.
/* A connection that does not come about is given up after 12 seconds instead of 23, and an offer nobody answered after 20 instead of 57:
   when the relay was away for a moment, the next try would otherwise have to wait for the dead one. */
const quick = t =>
  [
    [',Kf=23333', ',Kf=12e3'],
    [',If=23333', ',If=12e3'],
    [',qf=57333', ',qf=2e4'],
  ].reduce((t, [a, b]) => {
    if (t.split(a).length !== 2) throw new Error('trystero changed: ' + a);
    return t.replace(a, b);
  }, t);
const app = readdirSync(new URL('src/js/', root))
  .filter(name => name.endsWith('.js'))
  .sort()
  .map(name => read(`src/js/${name}`).trimEnd())
  .join('\n\n');

const version = app.match(/APP_VER = '([^']+)'/)?.[1];
const news = JSON.parse(read('version.json')),
  announced = news.v;
// the page tells what changed while it was closed from this list, so the newest version has to be in it
if (news.log?.[0]?.v !== announced || String(news.log[0].notes) !== String(news.notes))
  throw new Error('version.json: log[0] must be this version with the same notes');
if (version !== announced) throw new Error(`APP_VER (${version}) and version.json (${announced}) differ`);

// Apps up to 2026.12.24-3 wait for exactly the version they were told about, even when a newer one has replaced it meanwhile.
// So the comment at the top names this version first and then the earlier ones it stands in for.
const past = [version, ...JSON.parse(read('tools/versions.json')).filter(v => v !== version)].slice(0, 40);
writeFileSync(new URL('tools/versions.json', root), JSON.stringify(past, null, 1) + '\n');

const page = read('src/index.html')
  .replace('{{VERSION}}', () => past.map(v => `APP_VER='${v}'`).join(' '))
  .replace('/*{{STYLE}}*/', () => read('src/style.css').trimEnd())
  .replace('/*{{VENDOR}}*/', () => quick(read('src/vendor/trystero.js').trimEnd()))
  .replace('/*{{APP}}*/', () => app);

// Only the scripts that are built in may run, and the page may talk only to the addresses it needs. Should a message ever get
// past the cleaning as code, the browser refuses to run it.
const scripts = page
  .split('<script>')
  .slice(1)
  .map(
    t =>
      `'sha256-${createHash('sha256')
        .update(t.slice(0, t.indexOf('</script>')))
        .digest('base64')}'`,
  );
const relays = [...new Set(read('src/vendor/trystero.js').match(/wss:\/\/[a-z0-9./-]+/g))];
const csp = [
  "default-src 'none'",
  `script-src ${scripts.join(' ')} https://corn-yu.github.io/tamariba/voice.js`,
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:",
  "media-src 'self' data: blob: mediastream:",
  `connect-src 'self' ${app.match(/PUSH_URL = '([^']+)'/)[1]} http://127.0.0.1:47821 ${app.match(/VOICE_URL = '(wss:\/\/[^/']+)/)[1]} ${relays.join(' ')}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
if (scripts.length !== 4) throw new Error(`expected 4 scripts, found ${scripts.length}`);
writeFileSync(
  new URL('index.html', root),
  page.replace('{{CSP}}', () => csp),
);
console.log(`index.html built, version ${version}`);

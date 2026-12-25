const test = require('node:test'),
  assert = require('node:assert'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const { Timer, whatGame, dayOf } = require('./timer');

test('ゲームかどうか', () => {
  const g = (p, title, more, off) => whatGame({ path: p, title, desc: '' }, more, off);
  assert.deepEqual(g('D:\\SteamLibrary\\steamapps\\common\\Hollow Knight\\hollow_knight.exe'), { id: 'hollow_knight', n: 'Hollow Knight' });
  assert.equal(g('C:\\Program Files (x86)\\Steam\\steam.exe'), null);
  assert.equal(g('C:\\x\\Lossless.exe'), null);
  assert.equal(g('C:\\Program Files\\Java\\bin\\javaw.exe', 'Minecraft 1.21').id, 'minecraft');
  assert.equal(g('C:\\Program Files\\Java\\bin\\javaw.exe', 'IntelliJ'), null);
  assert.equal(g('C:\\a\\VALORANT-Win64-Shipping.exe').id, 'valorant-win64-shipping');
  assert.equal(g('C:\\a\\League of Legends.exe').id, 'league of legends');
  assert.equal(g('C:\\a\\mygame.exe', '', ['mygame']).id, 'mygame');
  assert.equal(g('C:\\a\\cs2.exe', '', [], ['cs2']), null);
});
test('時間・保存・受け渡し', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-'));
  let f = { path: 'C:\\a\\cs2.exe', title: '', desc: 'Counter-Strike 2' };
  const site = 'https://corn-yu.github.io',
    t = new Timer({ dir, site, front: () => f });
  const t0 = Date.now();
  t.tick(t0);
  t.tick(t0 + 5000);
  t.tick(t0 + 10000);
  t.tick(t0 + 9e6); // スリープのあと
  f = { path: 'C:\\a\\notepad.exe', title: '', desc: 'メモ帳' };
  t.tick(t0 + 9e6 + 5000);
  const a = t.answer('/play');
  assert.equal(a.g[0].t, 10);
  assert.equal(a.g[0].n, 'Counter-Strike 2');
  assert.equal(a.now, null);
  assert.deepEqual(a.recent, [{ id: 'notepad', n: 'メモ帳' }]);
  assert.equal(await t.listen(47999), true);
  const ask = (o, u = '/play') => fetch('http://127.0.0.1:47999' + u, { headers: o ? { Origin: o } : {} });
  assert.equal((await ask('https://evil.example')).status, 403);
  assert.equal((await ask()).status, 403);
  assert.equal((await (await ask(site, '/off?x=cs2')).json()).off[0], 'cs2');
  assert.equal((await ask(site, '/x')).status, 404);
  t.save();
  t.stop();
  const b = new Timer({ dir, site, front: () => null });
  assert.equal(b.data.h, t.data.h);
  assert.equal(Math.floor(b.data.g.cs2.t), 10);
  assert.ok(b.data.g.cs2.d[dayOf(t0 + 5000)] > 0);
  fs.writeFileSync(b.file, '{broken');
  assert.notEqual(new Timer({ dir, site, front: () => null }).data.h, '');
  assert.ok(fs.existsSync(b.file + '.broken'));
});

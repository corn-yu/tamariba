/* ---------- letter box: messages for people who are not here ----------
   When someone is away, the latest messages are left sealed in the same storage as the backups. The key comes from the
   hangout's (or the friendship's) own secret, so only its members can open it. Writes are limited, so they are bundled. */
const CLOUD = { gap: 180e3 };
const awayIn = s => {
  const t = Date.now() - 30 * 864e5,
    o = Object.entries(s.D.people).filter(([u, p]) => u !== me && (+p.seen || 0) > t);
  return !o.length || o.some(([u]) => !s.online.has(u));
};
const boxOf = (x, uid) => {
  if (!x.dm) return 'hang:' + x.info.code + ':' + x.info.secret;
  const f = P.friends.find(f => f.uid === x.uid);
  return f ? 'dmq:' + f.code + ':' + f.secret + ':' + uid : null;
};
function leave(x) {
  if (!x || x.home || x.fun || x.pair || location.protocol === 'file:') return;
  x.cDirty = true;
  clearTimeout(x.cT);
  x.cT = setTimeout(() => cloudPut(x), Math.max(8000, (x.cAt || 0) + CLOUD.gap - Date.now()));
}
async function cloudPut(x) {
  if (!x.cDirty || x.cBusy || x.gone || bye || !me) return;
  if (x.dm ? routes(x.uid).length || P.block.includes(x.uid) : !awayIn(x)) {
    x.cDirty = false;
    return;
  }
  const code = boxOf(x, me);
  if (!code) return;
  x.cBusy = true;
  x.cDirty = false;
  try {
    const k = (x.cK = x.cK || (await bkKeys(code)));
    let d;
    if (x.dm) {
      const msgs = {},
        mine = newest(x, 300);
      for (const m of mine)
        if (m.by === me) msgs[m.id] = m;
        else if (m.react?.[me]) msgs[m.id] = { id: m.id, by: m.by, react: { [me]: m.react[me] } };
      d = { v: 1, msgs, read: x.D.reads[me] || null, pins: x.D.pins };
    } else {
      await cloudGet(x, true);
      d = { v: 1, ...payload(x) };
      const m = {};
      newest(x, 400).forEach(i => (m[i.id] = i));
      d.msgs = m;
    }
    const iv = crypto.getRandomValues(new Uint8Array(12)),
      z = await pipe(utf(JSON.stringify(d)), new CompressionStream('gzip'));
    const r = await bkCall(
      'PUT',
      k,
      cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, z))),
      true,
    );
    if (!r.ok) throw 0;
    x.cAt = Date.now();
  } catch (e) {
    x.cDirty = true;
    x.cAt = Date.now();
    clearTimeout(x.cT);
    x.cT = setTimeout(() => cloudPut(x), 300e3);
  } finally {
    x.cBusy = false;
  }
}
async function cloudGet(x, force) {
  if (
    !x ||
    x.home ||
    x.fun ||
    x.gone ||
    bye ||
    !me ||
    location.protocol === 'file:' ||
    (!force && Date.now() - (x.gAt || 0) < 55e3)
  )
    return;
  x.gAt = Date.now();
  const code = boxOf(x, x.dm ? x.uid : '');
  if (!code || (x.dm && P.block.includes(x.uid))) return;
  try {
    const k = x.dm ? (x.cR = x.cR || (await bkKeys(code))) : (x.cK = x.cK || (await bkKeys(code))),
      r = await bkCall('GET', k);
    if (!r.ok) return;
    const b = new Uint8Array(await r.arrayBuffer()),
      h = b.slice(0, 12).join();
    if (x.gH === h) return;
    const d = await unpack(k, b);
    x.gH = h;
    if (!d || d.v !== 1 || x.gone) return;
    if (x.dm) {
      for (const i of Object.values(d.msgs || {})) dmTake(x, 'msgs', i);
      dmTake(x, 'reads', d.read);
      for (const i of Object.values(d.pins || {})) dmTake(x, 'pins', i);
      trim(x);
      save(x);
      refresh(x);
    } else mergeAll(x, d);
  } catch (e) {
    if (force) throw e;
  }
}
function cloudAll() {
  if (document.hidden) return;
  let i = 0;
  for (const x of [...S.values(), ...DM.values()])
    if (x.dm ? !routes(x.uid).length : awayIn(x)) {
      setTimeout(() => cloudGet(x), i);
      i += 250;
    }
}
setInterval(cloudAll, 120e3);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) cloudAll();
  else
    for (const x of [...S.values(), ...DM.values()])
      if (x.cDirty && Date.now() - (x.cAt || 0) > 20e3) {
        clearTimeout(x.cT);
        cloudPut(x);
      }
});

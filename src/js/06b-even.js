/* ---------- do both sides hold the same messages? ----------
   A message is sent once, without an answer. When a line breaks and comes back at that very moment it was simply gone, until the
   friend opened the app anew. So connected devices keep telling each other, in a few letters, what their newest messages add up to.
   Where that differs they compare lists and hand over what the other lacks. */
const EVEN = { n: 100, beat: 15e3, wait: 1200 };
const evSig = m => (m.deleted ? 'x' : (+m.ed || 0) + '.' + Object.values(m.react || {}).reduce((a, r) => a + (+r?.t || 0), 0));
const evList = x => Object.fromEntries(newest(x, EVEN.n).map(m => [m.id, evSig(m)]));
function evSum(x) {
  const l = evList(x),
    t = Object.keys(l)
      .sort()
      .map(k => k + l[k])
      .join();
  let a = 5381,
    b = 52711;
  for (let i = 0; i < t.length; i++) {
    a = (a * 33) ^ t.charCodeAt(i);
    b = (b * 31) ^ t.charCodeAt(i);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
/* what is shared with that person over this line: s the hangout, d the two of us */
const evCtx = (s, u, k) =>
  k === 's'
    ? s.pair || isBan(s, u)
      ? null
      : s
    : k === 'd' && !P.block.includes(u) && routes(u)[0] === s
      ? DM.get(u) || null
      : null;
const evPeers = s => Object.entries(s.room?.getPeers?.() || {}).filter(([, i]) => i.userId && i.userId !== me);
function evenTell() {
  if (!me) return;
  const sums = new Map(),
    sum = x => {
      if (!sums.has(x)) sums.set(x, evSum(x));
      return sums.get(x);
    };
  for (const s of links()) {
    if (!s.A.chk) continue;
    const now = (s.evT = s.evT || new Map()),
      ps = evPeers(s);
    for (const p of now.keys()) if (!ps.some(e => e[0] === p)) now.delete(p);
    for (const [p, i] of ps) {
      const d = {};
      for (const k of ['s', 'd']) {
        const x = evCtx(s, i.userId, k);
        if (x) d[k] = sum(x);
      }
      if (d.s || d.d) d.f = 1; // files can come over the near relay
      const t = JSON.stringify(d),
        o = now.get(p);
      if (t === '{}' || (o && o.t === t && Date.now() - o.at < EVEN.beat)) continue;
      now.set(p, { ...o, t, at: Date.now() });
      s.A.chk.send(d, { target: p }).catch(() => {});
    }
  }
}
setInterval(evenTell, 2000);
function onEven(s, d, c) {
  const u = c.userId,
    p = c.peerId;
  if (!d || typeof d !== 'object' || !me || u === me) return;
  markHeard(s, p); // a sign of life on this line
  if (d.f) (s.nf = s.nf || new Set()).add(p);
  if (d.l && typeof d.l === 'object') return evGive(s, u, p, d.k, d.l);
  s.evH = s.evH || new Map();
  for (const k of ['s', 'd']) {
    if (typeof d[k] !== 'string' || d[k].length > 20) continue;
    const key = p + k,
      o = s.evH.get(key) || { n: 0, last: '' };
    if (s.evH.size > 400) s.evH.clear();
    s.evH.set(key, o);
    o.h = d[k];
    clearTimeout(o.w);
    // something may just be on its way
    o.w = setTimeout(() => {
      const x = evCtx(s, u, k);
      if (!x) return;
      const mine = evSum(x);
      if (mine === o.h) {
        o.n = 0;
        return;
      }
      const pair = mine + o.h;
      if (o.last !== pair) o.n = 0;
      o.last = pair;
      if (++o.n > 2) return; // some differences stay, such as what one side has thrown away
      s.A.chk.send({ k, l: evList(x) }, { target: p }).catch(() => {});
    }, EVEN.wait);
  }
}
/* something must be missing here: hand our list to everybody, they answer with what is not on it */
function evAsk() {
  for (const s of links()) {
    if (!s.A.chk) continue;
    for (const [p, i] of evPeers(s))
      for (const k of ['s', 'd']) {
        const x = evCtx(s, i.userId, k);
        if (x) s.A.chk.send({ k, l: evList(x) }, { target: p }).catch(() => {});
      }
  }
}
function evGive(s, u, p, k, l) {
  const x = evCtx(s, u, k);
  if (!x) return;
  const give = newest(x, EVEN.n)
    .filter(m => l[m.id] !== evSig(m) && l[m.id] !== 'x')
    .slice(0, 60);
  if (!give.length) return;
  const all = a => Object.fromEntries(a.map(m => [m.id, m]));
  if (k === 'd') return void s.A.dm.send({ t: 'sync', msgs: all(give) }, { target: p }).catch(() => {});
  // our own go the usual way, so that a late one still makes itself known
  const own = give
      .filter(m => m.by === me)
      .slice(0, 10)
      .reverse(),
    rest = give.filter(m => !own.includes(m));
  for (const item of own) s.A.put.send({ col: 'msgs', item }, { target: p }).catch(() => {});
  if (rest.length) s.A.sync.send({ msgs: all(rest) }, { target: p }).catch(() => {});
}

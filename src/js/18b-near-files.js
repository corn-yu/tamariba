/* ---------- near files ----------
   The free relay is far away: a photo took minutes there, and when the line broke it stayed at 0% for good. So files go over our own
   relay close by (voice-relay/). Whoever wants a file opens a room there with a random name and a new key, tells only the owner,
   and gets it sealed, piece by piece. Every wish is watched: when nothing moves it is asked for again, the old way too. */
const NEAR = { piece: 60000, ahead: 16, busy: 0 };
const PULL = new Map(); // fid -> what we are waiting for
const LEND = new Map(); // peer+fid -> when that slow sending last moved
const nearUrl = r => VOICE_URL.replace(/v\/$/, 'f/') + r;
const nearKey = k => crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);
const pieceIv = n => {
  const v = new Uint8Array(12);
  new DataView(v.buffer).setUint32(8, n);
  return v;
};
/* who could have it: whoever sent it first */
function holders(x, m) {
  if (x.dm) return routes(x.uid).flatMap(s => [].concat(peersOf(s, x.uid) || []).map(p => [s, p]));
  const l = Object.entries(x.room?.getPeers?.() || {}).filter(([, i]) => i.userId && i.userId !== me);
  return l.sort((a, b) => (b[1].userId === m.by) - (a[1].userId === m.by)).map(([p]) => [x, p]);
}
function fetchFile(x, m) {
  if (F.urls[m.fid] || PULL.has(m.fid)) return;
  const o = { x, m, fid: m.fid, at: Date.now(), tries: 0, bad: 0, ws: null };
  PULL.set(m.fid, o);
  F.prog[m.fid] = 0;
  pullStep(o);
}
function pullEnd(o, again) {
  if (o.ws) {
    o.ws.onclose = o.ws.onmessage = null;
    o.ws.close();
    o.ws = null;
  }
  if (PULL.get(o.fid) === o) PULL.delete(o.fid);
  if (F.urls[o.fid]) return;
  delete F.prog[o.fid];
  if (again) {
    F.asked.delete(o.fid);
    F.checked.delete(o.fid);
  }
  renderChatList();
}
function pullStep(o) {
  if (PULL.get(o.fid) !== o) return;
  if (o.ws) {
    o.ws.onclose = o.ws.onmessage = null;
    o.ws.close();
    o.ws = null;
  }
  const l = holders(o.x, o.m);
  if (!l.length) return pullEnd(o, true); // asked again as soon as somebody is there
  if (o.tries > 7) return pullEnd(o); // the button comes back
  const [s, p] = l[(o.tries >> 1) % l.length];
  o.at = Date.now();
  o.some = false;
  // just (re)connected: which ways it knows is told within a moment
  if (!s.nf?.has(p) && !(o.wait > 3)) {
    o.wait = (o.wait || 0) + 1;
    o.near = false;
    return void setTimeout(() => pullStep(o), 1500);
  }
  o.near = !!s.nf?.has(p) && o.bad < 2;
  if (o.near) pullNear(o, s, p).catch(() => pullFail(o));
  else s.A.freq.send({ fid: o.fid }, { target: p }).catch(() => {});
}
function pullFail(o) {
  if (PULL.get(o.fid) !== o) return;
  o.tries++;
  if (o.near && !o.some) o.bad++; // a line that broke half way is no reason to leave it
  o.wait = 0;
  pullStep(o);
}
async function pullNear(o, s, p) {
  const r = hex(crypto.getRandomValues(new Uint8Array(20))),
    k = crypto.getRandomValues(new Uint8Array(32)),
    key = await nearKey(k),
    w = (o.ws = new WebSocket(nearUrl(r))),
    got = [];
  let info = null,
    chain = Promise.resolve();
  w.binaryType = 'arraybuffer';
  w.onopen = () => {
    o.at = Date.now();
    s.A.freq.send({ fid: o.fid, near: { r, k: b64(k) } }, { target: p }).catch(() => {});
  };
  w.onclose = () => chain.then(() => o.ws === w && pullFail(o));
  w.onmessage = e => {
    if (!(e.data instanceof ArrayBuffer) || e.data.byteLength < 20) return;
    chain = chain
      .then(async () => {
        if (o.ws !== w) return;
        const n = new DataView(e.data).getUint32(0),
          b = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: pieceIv(n) }, key, new Uint8Array(e.data, 4));
        if (o.ws !== w) return;
        o.at = Date.now();
        if (n === 0xffffffff) {
          const i = JSON.parse(new TextDecoder().decode(b));
          if (info || !(i.size >= 0 && i.size <= FLIM)) throw 0;
          info = { size: i.size, n: Math.ceil(i.size / NEAR.piece), type: str(i.type, 80) };
        } else {
          if (!info || n !== got.length || n >= info.n) throw 0;
          got.push(b);
          o.some = true;
        }
        if (got.length % 4 === 0 || got.length === info.n) w.send(new Uint32Array([got.length]));
        const v = info.n ? Math.round((got.length / info.n) * 100) : 100;
        if (v !== F.prog[o.fid]) {
          F.prog[o.fid] = v;
          updProg(o.fid);
        }
        if (got.length < info.n) return;
        const f = new Blob(got, { type: info.type });
        if (f.size !== info.size) throw 0;
        idb.put(o.fid, f).catch(() => {});
        haveFile(o.fid, f);
        pullEnd(o);
      })
      .catch(() => o.ws === w && pullFail(o));
  };
}
async function lendNear(b, d) {
  if (typeof d.near.r !== 'string' || !/^[0-9a-f]{40}$/.test(d.near.r) || typeof d.near.k !== 'string' || NEAR.busy >= 12) return;
  const k = unb(d.near.k.slice(0, 60));
  if (k.length !== 32) return;
  const key = await nearKey(k),
    n = Math.ceil(b.size / NEAR.piece),
    w = new WebSocket(nearUrl(d.near.r));
  let acked = 0,
    wake = () => {};
  w.binaryType = 'arraybuffer';
  w.onmessage = e => {
    if (e.data instanceof ArrayBuffer && e.data.byteLength === 4) acked = Math.max(acked, new Uint32Array(e.data)[0]);
    wake();
  };
  w.onopen = w.onclose = w.onerror = () => wake();
  const until = async f => {
    const end = Date.now() + 12e3;
    while (!f()) {
      if (w.readyState > 1 || Date.now() > end) throw 0;
      await new Promise(r => {
        wake = r;
        setTimeout(r, 1000);
      });
    }
  };
  const say = async (i, data) => {
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: pieceIv(i) }, key, data)),
      o = new Uint8Array(4 + c.length);
    new DataView(o.buffer).setUint32(0, i);
    o.set(c, 4);
    w.send(o);
  };
  NEAR.busy++;
  try {
    await until(() => w.readyState === 1);
    await say(0xffffffff, utf(JSON.stringify({ size: b.size, type: b.type || '' })));
    for (let i = 0; i < n; i++) {
      await until(() => i - acked < NEAR.ahead);
      await say(i, await b.slice(i * NEAR.piece, (i + 1) * NEAR.piece).arrayBuffer());
      lendProg(d.fid, acked / n);
    }
    await until(() => acked >= n);
  } catch (e) {
  } finally {
    NEAR.busy--;
    w.close();
    lendProg(d.fid, 1);
  }
}
function lendProg(f, p) {
  if (F.prog[f] === undefined || PULL.has(f)) return;
  if (p >= 1) {
    delete F.prog[f];
    return renderChatList();
  }
  const v = Math.round(p * 100);
  if (v > F.prog[f]) {
    F.prog[f] = v;
    updProg(f);
  }
}
/* the far way, for older versions and when the near one is down; asked twice, it is not sent twice at once */
function lendFar(s, b, p, fid) {
  const k = p + fid;
  if (Date.now() - (LEND.get(k) || 0) < 15e3) return;
  LEND.set(k, Date.now());
  s.A.file
    .send(b, { target: p, metadata: { fid, type: b.type || '' }, onProgress: () => LEND.set(k, Date.now()) })
    .catch(() => {})
    .finally(() => LEND.delete(k));
}
setInterval(() => {
  const now = Date.now();
  for (const o of [...PULL.values()])
    if (F.urls[o.fid]) pullEnd(o);
    else if (now - o.at > (o.near ? 9e3 : 25e3)) pullFail(o);
}, 2000);

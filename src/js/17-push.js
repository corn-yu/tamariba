/* ---------- push: notifications while the app is closed ----------
   Each person makes their own push address and key and hands them to friends over the peer connection.
   The sender encrypts for that person's browser; the relay only passes the sealed message on. */
const PUSH_URL = 'https://push.tamariba-app.workers.dev/';
let swReg = null,
  mySub = null,
  pushErr = '';
const direct = lsGet('tamariba:subs') || {};
if (!P.tk) P.tk = {};
const saveSubs = () => lsSet('tamariba:subs', direct);
const b64 = u =>
  btoa(String.fromCharCode(...new Uint8Array(u)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const unb = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const utf = s => new TextEncoder().encode(s);
const cat = (...a) => {
  const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of a) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};
const B = /^[A-Za-z0-9_-]{20,100}$/;
function cleanSub(d) {
  const c = cleanSub1(d);
  if (c?.e && Array.isArray(d.more)) {
    const m = d.more
      .slice(0, 3)
      .map(cleanSub1)
      .filter(q => q?.e);
    if (m.length) c.more = m;
  }
  return c;
}
function cleanSub1(d) {
  if (!d || typeof d !== 'object' || !(+d.u > 0)) return null;
  if (d.off === true) return { off: true, u: +d.u };
  const k = d.k;
  return typeof d.e === 'string' &&
    /^https:\/\//.test(d.e) &&
    d.e.length < 1200 &&
    B.test(d.p) &&
    B.test(d.a) &&
    k &&
    B.test(k.x) &&
    B.test(k.y) &&
    B.test(k.d)
    ? { e: d.e, p: d.p, a: d.a, k: { x: k.x, y: k.y, d: k.d }, u: +d.u }
    : null;
}
/* what we heard from the person themself wins; what others pass on is used only inside that hangout, never for DMs */
function takeDirect(d, uid) {
  if (uid === me || !idOk(uid)) return;
  const c = cleanSub(d);
  if (!c) return;
  direct[uid] = { ...c, tk: typeof d.tk === 'string' ? d.tk.slice(0, 60) : '' };
  saveSubs();
  dmStatus();
}
function takeRelayed(x, m) {
  if (!m || typeof m !== 'object') return;
  for (const k in m) {
    const c = cleanSub(m[k]);
    if (c && idOk(k) && k !== me && !(+x.D.subs[k]?.u >= c.u)) x.D.subs[k] = c;
  }
}
function subOf(uid, x) {
  const a = direct[uid],
    b = x.dm ? null : x.D.subs[uid];
  const r = a && !(a.dead && b && b.u > a.u) ? a : b;
  return r && !r.off && !r.dead ? r : null;
}
function subsFor(x) {
  const o = {};
  for (const id in x.D.people) {
    const r = id === me ? mySub : direct[id] || x.D.subs[id];
    if (r && !r.dead) {
      const { tk, ...c } = r;
      o[id] = c;
    }
  }
  return o;
}
function sendSub(s, uid, peerId) {
  if (!mySub || P.block.includes(uid)) return;
  if (!P.tk[uid]) {
    P.tk[uid] = rnd(24);
    saveP();
    pushState();
  }
  s.A.psub.send({ ...mySub, tk: P.tk[uid] }, { target: peerId }).catch(() => {});
}
function shareSub() {
  for (const s of links()) if (s.room) for (const u of s.online) for (const p of peersOf(s, u)) sendSub(s, u, p);
}
const pdb = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open('tamariba-push', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('kv');
      r.result.createObjectStore('inbox', { autoIncrement: true });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
async function pushState(again) {
  try {
    const db = await pdb(),
      t = db.transaction('kv', 'readwrite');
    t.objectStore('kv').put(
      {
        tk: P.tk,
        nobell: !!P.nobell,
        rooms: Object.fromEntries(P.rooms.map(r => [r.code, { title: r.title, secret: r.secret }])),
      },
      'state',
    );
    t.oncomplete = () => db.close();
  } catch (e) {
    if (!again) setTimeout(() => pushState(true), 1500);
  }
}
/* A notification came whose sender could not be checked while it was shown (sw.js). Put right what may be the reason, and ask
   everybody connected for the messages that are missing here. */
function pushBad(why) {
  clog('push not readable: ' + why);
  pushState();
  if (why === 'dm') shareSub(); // they use an old token of ours
  if (Date.now() - UL.ask < 4000) return;
  UL.ask = Date.now();
  askLines(3500);
  evAsk();
}
/* A fresh message came as a notification although the app is open: its writer is there right now, but the line between us is not,
   or is dead without anybody having noticed. Look after it at once instead of waiting; if it happens again, start anew once. */
const UL = { at: 0, n: 0, ask: 0, from: Date.now() };
async function unlinked(u, m, ls) {
  const t = Date.now();
  if (document.hidden || Math.abs(t - m.at) > 60e3 || t - UL.from < 20e3 || t - UL.at < 15e3) return;
  UL.at = t;
  const on = ls.filter(s => s.online.has(u));
  clog('came by push, ' + (on.length ? 'line there' : 'no line'));
  let dead = !on.length;
  for (const s of on) for (const p of peersOf(s, u)) if (!(await askLine(s, p, 8000))) dead = true;
  if (!dead) return;
  LK.kick = 0;
  kick();
  if (++UL.n < 2 || C.local || C.joining) return;
  UL.n = 0;
  // not again right after having done so
  let last = 0;
  try {
    last = +sessionStorage['tamariba-ul'] || 0;
  } catch (e) {}
  if (t - last < 600e3 || document.activeElement?.closest('input,textarea')?.value || document.querySelector('dialog[open]'))
    return;
  setTimeout(() => {
    if (ls.some(s => s.online.has(u)) || C.local || document.hidden) return;
    try {
      sessionStorage['tamariba-ul'] = Date.now();
    } catch (e) {}
    clog('still no line: start anew');
    reloadApp();
  }, 20e3);
}
/* iPhones do not always tell the open page that something came, so it looks for itself */
setInterval(() => {
  if (!document.hidden && !PC && me && P.notif) drainInbox();
}, 2500);
/* messages that arrived by push while we were closed */
async function drainInbox(more) {
  let a = [];
  try {
    const db = await pdb();
    a = await new Promise((ok, no) => {
      const t = db.transaction('inbox', 'readwrite'),
        s = t.objectStore('inbox'),
        q = s.getAll();
      q.onsuccess = () => s.clear();
      t.oncomplete = () => ok(q.result);
      t.onerror = () => no(t.error);
    });
    db.close();
  } catch (e) {
    if (!more) return;
  }
  if (more) a.push(more);
  for (const i of a) {
    const m = i && i.m;
    if (i?.raw) {
      pushBad(str(i.raw, 10));
      const key = i.dm ? P.tk[i.from] : S.get(i.s)?.info.secret;
      if (!key || key !== i.k) continue;
    }
    if (!m || typeof m !== 'object' || m.by !== i.from || typeof m.at !== 'number') continue;
    if (i.dm) {
      if (P.block.includes(i.from)) continue;
      const x = getDM(i.from, true);
      if (x && !x.D.msgs[m.id] && dmTake(x, 'msgs', m)) {
        save(x);
        refresh(x);
        unlinked(i.from, m, routes(i.from));
      }
    } else {
      const s = S.get(i.s);
      if (s && !s.D.msgs[m.id] && mergeItem(s, 'msgs', m)) {
        save(s);
        refresh(s);
        unlinked(i.from, m, [s]);
      }
    }
  }
}
const canPush = () =>
  !PC && location.protocol === 'https:' && 'serviceWorker' in navigator && 'PushManager' in window && canNotif();
async function ensurePush() {
  if (!canPush()) {
    // the Windows app shows notifications by itself and stays running, so nothing has to come through the relay
    if (PC)
      swReg = {
        showNotification: async (t, o) => PC.notify(t, { body: o.body, tag: o.tag, data: o.data }),
        getNotifications: async () => [],
      };
    postBox();
    return;
  }
  try {
    swReg = await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    pushState();
    let sub = await swReg.pushManager.getSubscription();
    if (!P.notif || Notification.permission !== 'granted') {
      if (sub) await sub.unsubscribe();
      if (P.pushU) {
        P.pushU = 0;
        saveP();
        ownSub = { off: true, u: Date.now() };
        setMySub();
      }
      redrawNt();
      postBox();
      return;
    }
    if (!P.vapid) {
      const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']),
        j = await crypto.subtle.exportKey('jwk', k.privateKey);
      P.vapid = { x: j.x, y: j.y, d: j.d };
      saveP();
    }
    const pub = cat(new Uint8Array([4]), unb(P.vapid.x), unb(P.vapid.y));
    if (sub && b64(sub.options.applicationServerKey || new Uint8Array()) !== b64(pub)) {
      await sub.unsubscribe();
      sub = null;
    }
    if (!sub) sub = await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pub });
    if (P.pushE !== sub.endpoint || !P.pushU) {
      P.pushE = sub.endpoint;
      P.pushU = Date.now();
      saveP();
    }
    ownSub = { e: sub.endpoint, p: b64(sub.getKey('p256dh')), a: b64(sub.getKey('auth')), k: P.vapid, u: P.pushU };
    pushErr = '';
    setMySub();
    shareSub();
  } catch (e) {
    pushErr = String((e && e.message) || e).slice(0, 120);
  }
  redrawNt();
  postBox();
  readLast();
}
let lastPush = 0;
async function readLast() {
  try {
    const db = await pdb(),
      t = db.transaction('kv', 'readonly'),
      q = t.objectStore('kv').get('last');
    t.oncomplete = () => {
      db.close();
      const v = +q.result || 0;
      if (v !== lastPush) {
        lastPush = v;
        redrawNt();
      }
    };
  } catch (e) {}
}
async function resetPush() {
  try {
    const s = await swReg?.pushManager.getSubscription();
    if (s) await s.unsubscribe();
  } catch (e) {}
  P.pushU = 0;
  P.pushE = '';
  saveP();
  await ensurePush();
}
async function hk(salt, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8));
}
async function sealPush(r, obj) {
  const ua = unb(r.p),
    kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']),
    as = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const sh = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []) },
      kp.privateKey,
      256,
    ),
  );
  const ikm = await hk(unb(r.a), sh, cat(utf('WebPush: info\0'), ua, as), 32),
    salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
      'raw',
      await hk(salt, ikm, utf('Content-Encoding: aes128gcm\0'), 16),
      'AES-GCM',
      false,
      ['encrypt'],
    ),
    iv = await hk(salt, ikm, utf('Content-Encoding: nonce\0'), 12);
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, cat(utf(JSON.stringify(obj)), new Uint8Array([2]))),
  );
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), as, ct);
}
async function vapid(r) {
  const h =
    b64(utf('{"typ":"JWT","alg":"ES256"}')) +
    '.' +
    b64(
      utf(
        JSON.stringify({
          aud: new URL(r.e).origin,
          exp: Math.floor(Date.now() / 1000) + 36000,
          sub: 'https://corn-yu.github.io/tamariba/',
        }),
      ),
    );
  const k = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', ...r.k },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  return `vapid t=${h}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, utf(h)))}, k=${b64(cat(new Uint8Array([4]), unb(r.k.x), unb(r.k.y)))}`;
}
async function pushTo(uid, r, obj) {
  try {
    const res = await fetch(PUSH_URL, {
      method: 'POST',
      headers: { 'x-e': r.e, 'x-a': await vapid(r) },
      body: await sealPush(r, obj),
    });
    if ((res.status === 404 || res.status === 410) && uid !== me) {
      const d = direct[uid];
      if (d?.more?.length) {
        const l = [d, ...d.more].filter(q => q.e !== r.e).map(({ more, tk, ...q }) => q);
        if (l.length) direct[uid] = { ...l[0], u: d.u, tk: d.tk, more: l.slice(1) };
        saveSubs();
        return res.status;
      }
      r.dead = true;
      saveSubs();
      for (const s of S.values())
        if (s.D.subs[uid]?.e === r.e) {
          s.D.subs[uid].dead = true;
          save(s);
        }
    }
    return res.status;
  } catch (e) {
    return 0;
  }
}
/* Being connected does not mean someone is looking: a locked phone or a forgotten tab stays connected for a while. Every device says
   whether it is on screen, and confirms each message it shows. No confirmation, no doubt: the notification is sent. */
const ACK = new Set();
const sayVis = () => {
  for (const s of links()) s.A?.vis?.send({ v: document.hidden ? 0 : 1 }).catch(() => {});
};
document.addEventListener('visibilitychange', sayVis);
window.addEventListener('pagehide', () => {
  for (const s of links()) s.A?.vis?.send({ v: 0 }).catch(() => {});
});
const ackMsg = m => {
  if (document.hidden || !m.id) return;
  for (const s of routes(m.by)) s.A.vis?.send({ a: m.id }, { target: peersOf(s, m.by) }).catch(() => {});
};
/* 2: on screen, 1: connected with an older version that cannot tell, 0: not looking */
function looking(u, x) {
  let r = 0;
  for (const s of x.dm ? routes(u) : x.online.has(u) ? [x] : [])
    for (const p of peersOf(s, u)) {
      const v = s.vis?.get(p);
      if (v === 1) return 2;
      if (v === undefined) r = 1;
    }
  return r;
}
function pushOut(m, x) {
  if (location.protocol !== 'https:' || m.quiet) return;
  const base = { f: me, n: P.name, i: m.id, b: m.kind === 'system' ? str(m.text, 160) : msgPreview(m) };
  const small = utf(JSON.stringify(m)).length < 2600 ? m : null;
  const one = async u => {
    if (x.dm && !subOf(u, x)?.tk) await readBox(u);
    const r = subOf(u, x);
    if (!r || (x.dm && !r.tk)) return;
    const call = meant(m, u);
    if (!call && cleanMu(x.D.people[u]?.mu).includes(m.ch)) return;
    const bs = call ? { ...base, n: base.n + ' があなたを呼んでいます' } : base;
    const msg = x.dm
      ? { ...bs, dm: true, tk: r.tk, m: small }
      : { ...bs, s: x.info.code, k: x.info.secret, ch: m.ch, c: chans(x).find(c => c.id === m.ch)?.name, m: small };
    const all = await Promise.all([r, ...(r.more || [])].map(q => pushTo(u, q, msg)));
    const st = all.find(c => c >= 200 && c < 300) || all[0];
    if (x.dm) {
      x.pst =
        st >= 200 && st < 300
          ? '通知を送りました（' + fmt(Date.now()).split(' ')[1] + '）'
          : st === 404 || st === 410
            ? '相手の通知の登録が切れています。次に相手が開くと直ります'
            : '通知を送れませんでした（' + (st || 'ネット') + '）';
      if (X === x) dmStatus();
    }
  };
  const all = x.dm
      ? [x.uid]
      : Object.keys(x.D.people)
          .filter(u => u !== me && !isBan(x, u))
          .slice(0, 100),
    sent = new Set(),
    go = u => {
      if (!sent.has(u) && !ACK.has(u + '|' + m.id)) {
        sent.add(u);
        one(u);
      }
    };
  const st = {};
  for (const u of all) {
    st[u] = looking(u, x);
    if (!st[u]) go(u);
  }
  setTimeout(() => {
    for (const u of all) if (st[u] === 2) go(u);
  }, 5000);
  setTimeout(() => {
    for (const u of all) if (!looking(u, x)) go(u);
  }, 25000);
}
function openKey(key, ch) {
  const x = [...S.values(), ...DM.values()].find(c => keyOf(c) === key);
  if (x) open(x, 'chat', ch);
}
if ('serviceWorker' in navigator && location.protocol === 'https:')
  navigator.serviceWorker.addEventListener('message', async e => {
    const d = e.data || {};
    await drainInbox(d.raw);
    readLast();
    if (d.bell) bellDrop(d.bell);
    if (d.t === 'open') openKey(d.key, d.ch);
  });

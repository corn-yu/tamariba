/* ---------- the same account on several devices ----------
   Signing in needs the number and a password. Together they make the address and key of a tiny sealed record that holds
   the transfer code; the number alone opens nothing. Every device then shares one backup, merging instead of overwriting,
   and devices that are open at the same time also talk to each other directly. */
const cleanPw = s => String(s).normalize('NFKC').trim();
const pwBad = p =>
  [...p].length < 8
    ? 'あいことばは8文字以上にしてね'
    : /^\d+$/.test(p)
      ? '数字だけだと当てられやすいので、文字もまぜてね'
      : new Set(p).size < 4
        ? '同じ文字ばかりだと当てられやすいです'
        : P.num && p.includes(P.num)
          ? '番号は入れないでね'
          : '';
async function lgKeys(num, pw) {
  const k = await crypto.subtle.importKey('raw', utf(cleanPw(pw)), 'PBKDF2', false, ['deriveBits']);
  return bkKeys(
    'login:' +
      hex(
        new Uint8Array(
          await crypto.subtle.deriveBits(
            { name: 'PBKDF2', hash: 'SHA-256', salt: utf('tamariba-login:' + num), iterations: 600000 },
            k,
            256,
          ),
        ),
      ),
  );
}
const seal = async (key, o) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, utf(JSON.stringify(o)))));
};
const unseal = async (key, b) =>
  JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12))));
async function setLogin(pw) {
  const bad = pwBad(cleanPw(pw));
  if (bad) {
    toast(bad);
    return false;
  }
  if (!P.num) {
    toast('接続の準備中…');
    return false;
  }
  toast('設定しています…');
  if (!P.bk) {
    P.bk = { code: rnd(24), at: 0 };
    saveP();
  }
  if (!(await backup(true))) {
    toast(bkErr || '保存できませんでした。もう一度試してね');
    return false;
  }
  try {
    const k = await lgKeys(P.num, pw),
      old = P.lg;
    const r = await bkCall('PUT', k, await seal(k.key, { code: P.bk.code }), true);
    if (!r.ok) throw 0;
    P.lg = { id: k.id, w: k.w, u: Date.now() };
    saveP();
    if (old && old.id !== k.id) await bkCall('DELETE', old).catch(() => {});
    await backup(true);
    redrawBk();
    return true;
  } catch (e) {
    toast('設定できませんでした。ネットを確認して、もう一度試してね');
    return false;
  }
}
async function login(num, pw) {
  num = String(num).normalize('NFKC').replace(/\D/g, '');
  if (num.length !== 10) {
    toast('番号は10けたの数字です');
    return;
  }
  if (!cleanPw(pw)) {
    toast('あいことばを入れてね');
    return;
  }
  toast('さがしています…');
  try {
    const k = await lgKeys(num, pw),
      r = await bkCall('GET', k);
    if (r.status === 404 || r.status === 403) {
      toast('番号かあいことばが違います');
      return;
    }
    if (!r.ok) throw 0;
    const d = await unseal(k.key, new Uint8Array(await r.arrayBuffer()));
    if (typeof d.code !== 'string') throw 0;
    await restore(d.code);
  } catch (e) {
    toast('ログインできませんでした。ネットを確認して、もう一度試してね');
  }
}
async function logout() {
  if (!P.bk || !P.lg) {
    toast('また入れるように、先にあいことばを決めてください');
    const i = $('#lgPw');
    if (i) {
      i.scrollIntoView({ block: 'center' });
      i.focus();
    }
    return;
  }
  if (
    !confirm(
      `ログアウトしますか？\n\nまた入るときは、番号 ${numFmt(P.num)} とあいことばが必要です。\nこの機種だけにある画像などのファイルは消えます。`,
    )
  )
    return;
  if (C.local) leaveCall();
  toast('保存しています…');
  if (!(await backup(true))) {
    toast('保存できなかったので、ログアウトをやめました。ネットを確認してね');
    return;
  }
  try {
    const s = await swReg?.pushManager.getSubscription();
    if (s) await s.unsubscribe();
  } catch (e) {}
  P.subsD = P.subsD || {};
  P.subsD[P.dev] = { off: true, u: Date.now() };
  await backup(true);
  for (const x of [...S.values(), ...DM.values()]) {
    clearTimeout(x.saveT);
    x.dirty = false;
    x.gone = true;
  }
  bye = true;
  for (const k of Object.keys(localStorage))
    if (k.startsWith('tamariba:') && k !== 'tamariba:hide' && k !== 'tamariba:turn') localStorage.removeItem(k);
  for (const n of ['tamariba-push', 'tamariba-files', 'tamariba-music'])
    try {
      indexedDB.deleteDatabase(n);
    } catch (e) {}
  clearHash();
  location.reload();
}
let bye = false,
  applying = false,
  dl = null,
  dlT = 0,
  dlN = 0;
/* wallet: each device keeps its own running total, and the balance is their sum, so nothing earned apart is lost */
function settle(g) {
  if (!g) return;
  const L = (g.led = g.led || {}),
    sum = Object.values(L).reduce((a, e) => a + (+e.v || 0), 0),
    n = (+g.bal || 0) - sum;
  if (n) {
    const o = L[P.dev] || { v: 0, u: 0 };
    L[P.dev] = { v: o.v + n, u: o.u + 1 };
  }
}
/* The same points spent on two devices before they heard of each other would leave less than nothing. The missing part is forgiven,
   as an entry of its own that both devices work out alike (the larger one wins, as u grows with v). */
function noDebt(g) {
  if (!(g.bal < 0)) return false;
  settle(g);
  const v = (+g.led.fix?.v || 0) - g.bal;
  g.led = { ...g.led, fix: { v, u: v } };
  g.bal = 0;
  return true;
}
const maxMap = (a = {}, b = {}) => {
  const o = { ...a };
  for (const k in b) if (typeof b[k] !== 'number' || !(o[k] >= b[k])) o[k] = b[k];
  return o;
};
function mergeG(a, b) {
  if (!b) return a;
  settle(a);
  if (!b.led) {
    return a;
  }
  const o = { ...a },
    L = { ...a.led };
  for (const k in b.led) if (!L[k] || b.led[k].u > L[k].u) L[k] = b.led[k];
  o.led = L;
  o.bal = Object.values(L).reduce((s, e) => s + (+e.v || 0), 0);
  noDebt(o);
  /* one-use effects are counted, the rest are simply owned */
  o.items = maxMap(a.items, b.items);
  for (const k in FX) if ((b.fxu || 0) > (a.fxu || 0)) o.items[k] = b.items?.[k] || 0;
  mergeBag(o, a, b);
  mergeLog(o, a, b);
  if (a.gs || b.gs) o.gs = maxMap(a.gs || {}, b.gs || {});
  o.fxu = Math.max(a.fxu || 0, b.fxu || 0);
  o.c = maxMap(a.c, b.c);
  o.ach = maxMap(a.ach, b.ach);
  o.wk = maxMap(a.wk, b.wk);
  o.hi = maxMap(a.hi, b.hi);
  o.gf = maxMap(a.gf, b.gf);
  o.bf = maxMap(a.bf, b.bf);
  o.mo = { ...a.mo };
  for (const k in b.mo || {}) o.mo[k] = maxMap(o.mo[k], b.mo[k]);
  o.lv = Math.max(a.lv || 1, b.lv || 1);
  o.seeded = a.seeded || b.seeded;
  if (b.day > a.day || !a.day) {
    o.day = b.day;
    o.d = b.d;
    o.got = b.got;
    o.dl = b.dl;
    o.streak = b.streak;
  } else if (b.day === a.day) {
    o.d = maxMap(a.d, b.d);
    o.got = maxMap(a.got, b.got);
    o.dl = Math.max(a.dl || 1, b.dl || 1);
    o.streak = Math.max(a.streak || 0, b.streak || 0);
  }
  if (b.best && (!a.best || b.best.w > a.best.w || (b.best.w === a.best.w && b.best.s > a.best.s))) o.best = b.best;
  if ((b.equ || 0) > (a.equ || 0)) {
    o.eq = b.eq;
    o.deco = b.deco;
    o.bd = b.bd;
    o.equ = b.equ;
  }
  return o;
}
const drop = k => {
  (P.gone = P.gone || {})[k] = Date.now();
};
/* take in another device's copy: d is a snapshot */
function mergeDev(d) {
  if (!d || d.v !== 1 || !d.prof || !P.me || d.prof.me !== P.me) return;
  const q = d.prof,
    add = [];
  applying = true;
  try {
    for (const k in q.gone || {}) if (!(P.gone?.[k] >= q.gone[k])) (P.gone = P.gone || {})[k] = q.gone[k];
    const G0 = P.gone || {};
    if ((+q.nu || 0) > (+P.nu || 0) && str(q.name, 24)) {
      P.name = str(q.name, 24);
      P.nu = q.nu;
      for (const s of links()) {
        s.D.people[me] = { ...s.D.people[me], name: P.name, seen: Date.now() };
        s.prof?.set(p => ({ ...p, name: P.name })).catch(() => {});
      }
    }
    if ((+q.blu || 0) > (+P.blu || 0) && Array.isArray(q.block)) {
      P.block = q.block;
      P.blu = q.blu;
    }
    if ((+q.icU || 0) > (+P.icU || 0) && (!q.icon || icOk(q.icon))) {
      P.icon = q.icon;
      P.icU = q.icU;
      icSheet();
    }
    for (const [f, u] of [
      ['st', 'stU'],
      ['mute', 'muU'],
    ])
      if ((+q[u] || 0) > (+P[u] || 0)) {
        P[f] = q[f];
        P[u] = q[u];
      }
    if ((+q.slU || 0) > (+P.slU || 0) && slOk(q.stl)) {
      P.stl = q.stl;
      P.slU = q.slU;
    }
    P.g = mergeG(G(), q.g);
    if ((+q.lg?.u || 0) > (+P.lg?.u || 0)) P.lg = q.lg;
    for (const u in q.tk || {})
      if (!P.tk[u] || q.tk[u] < P.tk[u]) {
        P.tk[u] = q.tk[u];
        setTimeout(shareSub, 1000); // friends have to hear of the new one, or their notifications cannot be read
      }
    P.subsD = P.subsD || {};
    for (const i in q.subsD || {}) if (i !== P.dev && !((+P.subsD[i]?.u || 0) >= q.subsD[i].u)) P.subsD[i] = q.subsD[i];
    for (const u in d.subs || {}) if (!((+direct[u]?.u || 0) >= d.subs[u].u)) direct[u] = d.subs[u];
    saveSubs();
    for (const r of P.rooms) if (G0[r.code] >= (r.at || 0)) add.push(() => dropRoom(r.code));
    for (const f of P.friends) if (G0['f' + f.uid] >= (f.at || 0)) add.push(() => dropFriend(f.uid));
    for (const f of add.splice(0)) f();
    for (const r of q.rooms || [])
      if (r && r.code && r.secret && !S.has(r.code) && !(G0[r.code] >= (r.at || 0)) && S.size < MAXROOMS) {
        P.rooms.push(r);
        const s = makeSrv(r);
        connect(s);
      }
    for (const f of q.friends || [])
      if (f && idOk(f.uid) && f.code && !(G0['f' + f.uid] >= (f.at || 0))) {
        const h = P.friends.find(e => e.uid === f.uid);
        if (!h || f.code < h.code) addFriend(f.uid, f.name || '', f.code, f.secret, f.at);
      }
    for (const u of q.dms || []) getDM(u, true);
    for (const k in d.st || {}) mergeStore(k, d.st[k]);
    saveP();
    pushState();
  } finally {
    applying = false;
  }
  setMySub();
  applyTheme();
  if (X) {
    renderRail();
    if (!document.activeElement?.closest('#main form')) renderAll();
  }
}
const ctxOf = k => [...S.values(), ...DM.values()].find(x => keyOf(x) === k);
function mergeStore(k, d) {
  const x = ctxOf(k);
  if (!x || !d || typeof d !== 'object') return;
  for (const c of COLS) for (const i in d[c] || {}) mergeItem(x, c, d[c][i]);
  for (const c in d.lastRead || {}) if (d.lastRead[c] > (x.D.lastRead[c] || 0)) x.D.lastRead[c] = d.lastRead[c];
  for (const u in d.people || {})
    if (u !== me && idOk(u) && (+d.people[u]?.seen || 0) > (+x.D.people[u]?.seen || 0)) x.D.people[u] = d.people[u];
  if (!x.dm) takeGames(x, d.games);
  trim(x);
  save(x);
  refresh(x);
}
function dropRoom(code) {
  const s = S.get(code);
  P.rooms = P.rooms.filter(r => r.code !== code);
  if (!s) return;
  if (C.srv === s) leaveCall();
  clearTimeout(s.saveT);
  s.dirty = false;
  s.gone = true;
  S.delete(code);
  s.room?.leave().catch(() => {});
  try {
    localStorage.removeItem('tamariba:' + code);
  } catch (e) {}
  if (X === s) open(S.values().next().value || HOME);
}
function dropFriend(uid) {
  if (C.srv && C.srv === FR.get(uid)) leaveCall();
  FR.get(uid)
    ?.room?.leave()
    .catch(() => {});
  FR.delete(uid);
  P.friends = P.friends.filter(f => f.uid !== uid);
}
/* live link between our own devices */
async function devLink() {
  const code = P.bk?.code;
  if (!code || !window.Trystero || dl?.code === code) return;
  dl?.room?.leave().catch(() => {});
  dl = { code, peers: new Set() };
  const L = dl;
  try {
    const h = hex(await hk(new Uint8Array(16), utf(code), utf('tamariba devices'), 32));
    if (dl !== L) return;
    const T = window.Trystero,
      r = (L.room = T.joinRoom(
        { appId: 'tamariba-gamers-hangout-v1', password: h.slice(24), identity: 'none', ...ONCE, use: [T.scale()] },
        'v' + h.slice(0, 24),
      ));
    L.snap = r.makeAction('snap');
    L.op = r.makeAction('op');
    L.snap.onMessage(d => mergeDev(d));
    L.op.onMessage(d => {
      if (!d || typeof d !== 'object') return;
      applying = true;
      try {
        const x = ctxOf(d.k) || (typeof d.k === 'string' && d.k.startsWith('tamariba:dm:') ? getDM(d.k.slice(12), true) : null);
        if (!x) return;
        if (d.col && COLS.includes(d.col)) mergeItem(x, d.col, d.item);
        if (d.lr) for (const c in d.lr) if (d.lr[c] > (x.D.lastRead[c] || 0)) x.D.lastRead[c] = d.lr[c];
        trim(x);
        save(x);
        refresh(x);
      } finally {
        applying = false;
      }
    });
    r.onPeerJoin(p => {
      const id = p?.peerId || p;
      L.peers.add(id);
      L.snap.send(snapshot(300), { target: id }).catch(() => {});
      redrawBk();
    });
    r.onPeerLeave(p => {
      L.peers.delete(p?.peerId || p);
      /* the device that left may have been in a call; one that still is says so again */ for (const s of S.values())
        if (C.srv !== s) s.prof?.set(q => ({ ...q, inCall: false })).catch(() => {});
      redrawBk();
    });
  } catch (e) {
    if (dl === L) dl = null;
  }
}
const devOp = o => {
  if (!applying && dl?.peers.size) dl.op.send(o).catch(() => {});
};
/* the profile changes in small steps, so wait for a pause and send it without the messages */
function devProf() {
  if (applying || !dl?.peers.size) return;
  clearTimeout(dlT);
  dlT = setTimeout(() => {
    if (dl?.peers.size) {
      const d = snapshot(0);
      d.st = {};
      dl.snap.send(d).catch(() => {});
    }
  }, 900);
}
/* push addresses of all our devices travel as one: the first in front, the others in "more" */
let ownSub = null;
function setMySub() {
  if (ownSub) {
    P.subsD = P.subsD || {};
    const c = P.subsD[P.dev];
    if (!c || c.u !== ownSub.u || c.e !== ownSub.e) P.subsD[P.dev] = ownSub;
  }
  const on = Object.entries(P.subsD || {})
    .filter(([i, s]) => i !== P.dev && s && s.e)
    .map(([, s]) => s)
    .sort((a, b) => b.u - a.u);
  if (ownSub?.e) on.unshift(ownSub);
  const u = Math.max(0, ...Object.values(P.subsD || {}).map(s => +s?.u || 0)),
    n = on.length ? { ...on[0], u, more: on.slice(1, 4) } : ownSub?.off ? { ...ownSub, u } : ownSub;
  const same = JSON.stringify(n) === JSON.stringify(mySub);
  mySub = n;
  if (!same && n) {
    shareSub();
    postBox();
  }
}

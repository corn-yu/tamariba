/* ---------- stalls: members of a hangout sell items and files to each other for points ----------
   No server keeps the books, so the seller's app is the only one that hands things out: it answers orders one by one, which keeps
   the stock right even when two people buy at once. The buyer's points are set aside on ordering and come back if the answer is no.
   shop: {id, by, at, name, note, pt, left (null = no limit), sold, k (item) or f (file: name, size, type), dv}
   buys: an order {id, by, to, l, pt, at, n, dv, x} and its answer {id: 'a_' + order, by: seller, ok, why, at}
   An item on sale leaves the seller's bag; g.sh remembers how many are out there so they can come home. */
const PTMAX = 3000,
  DAY = 864e5,
  ORDER_OK = 2 * DAY,
  ORDER_END = 3 * DAY,
  KEEP = 45 * DAY;
const KINDS = [
  ['相棒', PT],
  ['動く文字', TX],
  ['名前の飾り', NM],
  ['アイコンの輪', FR_],
  ['吹き出し', BB],
  ['便箋', LT],
  ['ペットの帽子', HT],
  ['スタンプ', ST],
  ['デザイン', TH],
  ['演出（使い切り）', FX],
];
const realItem = k => typeof k === 'string' && KINDS.some(([, o]) => Object.hasOwn(o, k));
const myDv = () => hash(P.dev || '').toString(36);
const touchIt = k => {
  const g = G();
  if (g.iu?.[k]) g.iu[k] = Date.now();
};
function setItem(k, n) {
  const g = G();
  g.items[k] = n;
  if (FX[k]) g.fxu = Date.now();
  else (g.iu = g.iu || {})[k] = Date.now();
  if (!n) for (const s in g.eq) if (g.eq[s] === k) ((g.eq[s] = ''), (g.equ = Date.now()));
}
/* the merge of two devices' bags: the later change of an item wins */
function mergeBag(o, a, b) {
  o.iu = { ...a.iu };
  for (const k in b.iu || {}) if (!(o.iu[k] >= b.iu[k])) o.iu[k] = b.iu[k];
  for (const k in o.iu) o.items[k] = ((b.iu?.[k] || 0) > (a.iu?.[k] || 0) ? b : a).items?.[k] || 0;
  o.sh = { ...a.sh };
  for (const k in b.sh || {}) if (!((o.sh[k]?.u || 0) >= (b.sh[k].u || 0))) o.sh[k] = b.sh[k];
  o.ord = { ...b.ord, ...a.ord };
  o.tk = { ...a.tk };
  for (const k in b.tk || {}) if (!o.tk[k] || (b.tk[k].u && !o.tk[k].u)) o.tk[k] = b.tk[k];
}
const once = k => {
  const g = G();
  if (g.gf?.[k]) return false;
  (g.gf = g.gf || {})[k] = 1;
  return true;
};
const listOk = l =>
  l &&
  !l.deleted &&
  idOk(l.by) &&
  Number.isInteger(l.pt) &&
  l.pt > 0 &&
  l.pt <= PTMAX &&
  (l.left === null || (Number.isInteger(l.left) && l.left >= 0)) &&
  (l.k ? realItem(l.k) : !!l.f && typeof l.f === 'object' && +l.f.size >= 0 && +l.f.size <= WARE_MAX);
const wares = x =>
  Object.values(x.D.shop)
    .filter(l => listOk(l) && !isBan(x, l.by))
    .sort((a, b) => (b.at || 0) - (a.at || 0));
/* 'for LEVEL a to b only'; both ends are optional */
const lvLim = l => [Math.max(1, Math.floor(+l.la || 1)), +l.lb >= 1 ? Math.floor(+l.lb) : Infinity];
const lvIn = (l, n) => n >= lvLim(l)[0] && n <= lvLim(l)[1];
const lvTxt = l => {
  const [a, b] = lvLim(l);
  return a === 1 && b === Infinity ? '' : b === Infinity ? `LEVEL.${a}以上` : a === b ? `LEVEL.${a}だけ` : `LEVEL.${a}〜${b}`;
};
const lvForm = l =>
  `<div class="row"><label class="fl2" style="flex:1 1 120px">買える人：LEVEL<input id="stLa" type="number" inputmode="numeric" min="1" max="9999" placeholder="1" value="${l && lvLim(l)[0] > 1 ? lvLim(l)[0] : ''}"></label><label class="fl2" style="flex:1 1 120px">〜 LEVEL<input id="stLb" type="number" inputmode="numeric" min="1" max="9999" placeholder="上限なし" value="${l && lvLim(l)[1] < Infinity ? lvLim(l)[1] : ''}"></label></div><p class="mute" style="margin-top:0">空っぽなら、だれでも買えます。例：1〜5で初心者限定。</p>`;
/* null when the two ends do not fit together */
const lvRead = () => {
  const a = Math.floor(+$('#stLa')?.value || 0),
    b = Math.floor(+$('#stLb')?.value || 0);
  if (a < 0 || b < 0 || a > 9999 || b > 9999 || (b && a > b)) return null;
  return { la: a > 1 ? a : 0, lb: b || 0 };
};
const wareName = l => (l.k ? itemName(l.k) : str(l.f.name, 100) || 'ファイル');
const answerTo = (x, o) => {
  const a = x.D.buys['a_' + o.id];
  return a && a.by === o.to ? a : null;
};
const orders = x => Object.values(x.D.buys).filter(o => o && o.l && idOk(o.id) && idOk(o.by) && idOk(o.to));
const myOrder = (x, l) => orders(x).find(o => o.by === me && o.l === l && !answerTo(x, o) && !G().gf?.['sb' + o.id]);
/* the other person's phone is told when they are not looking */
async function stallNote(x, u, text) {
  const r = subOf(u, x);
  if (!r || looking(u, x) === 2) return;
  const msg = {
    f: me,
    n: P.name,
    i: nid(),
    b: text,
    s: x.info.code,
    k: x.info.secret,
    ch: homeCh(x),
    c: chans(x)[0]?.name,
  };
  for (const q of [r, ...(r.more || [])]) pushTo(u, q, msg);
}

/* --- taking care of orders --- */
const seenAt = new Map(),
  SF = lsGet('tamariba:sf') || {}; // listing -> the file kept on this very device
/* another device of the same person may be busy with it already */
const myTurn = (key, dv) => {
  const t = seenAt.get(key) || (seenAt.set(key, Date.now()), Date.now());
  return Date.now() - t > (dv === myDv() ? -1 : 45e3);
};
function answer(x, o, l, ok, why) {
  put('buys', { id: 'a_' + o.id, by: me, at: Date.now(), ok: ok ? 1 : 0, ...(why ? { why } : {}) }, x);
  if (ok) {
    const left = l.left === null ? null : Math.max(0, l.left - 1);
    if (listOk(l)) put('shop', { ...l, left, sold: (+l.sold || 0) + 1 }, x);
    const g = G();
    if (once('ss' + o.id)) {
      g.bal += o.pt;
      cnt('shop');
    }
    if (l.k && g.sh?.[l.id]) g.sh[l.id] = { ...g.sh[l.id], n: left, u: Date.now() };
    saveP();
    beep(784, 3);
    toast(`${nameOf(o.by)} が「${l.deleted ? str(o.n, 60) : wareName(l)}」を買いました。+${o.pt}pt`);
    if (!o.done) stallNote(x, o.by, `「${wareName(l)}」が届きました`);
    renderSide();
  }
}
function sellTick(x) {
  for (const o of orders(x).sort((a, b) => (+a.at || 0) - (+b.at || 0))) {
    if (o.to !== me || x.D.buys['a_' + o.id]) continue;
    const l = x.D.shop[o.l];
    if (!myTurn('o' + o.id, l?.dv)) continue;
    if (o.self && !o.x) {
      // taken while we were away: the goods are gone already, so only the points and the stock are left to settle
      if (o.done && l) {
        answer(x, o, l, true);
        return;
      }
      if (Date.now() - (+o.sat || 0) < 60e3) continue;
    }
    if (!l || (l.f && !SF[l.id]) || (l.k && !l.deleted && !G().sh?.[l.id])) continue; // the file is on another device
    const why =
      !listOk(l) || l.by !== me
        ? 'end'
        : o.x
          ? 'cancel'
          : Date.now() - o.at > ORDER_OK
            ? 'late'
            : P.block.includes(o.by) || isBan(x, o.by)
              ? 'end'
              : o.pt !== l.pt
                ? 'price'
                : !lvIn(l, Math.floor(+o.lv || 1))
                  ? 'lv'
                  : l.left !== null && l.left < 1
                    ? 'sold'
                    : '';
    answer(x, o, l, !why, why);
    return; // one at a time, so the next one sees the new stock
  }
}
const WHY = {
  end: 'もう売っていませんでした',
  cancel: '取り消しました',
  late: '時間切れでした',
  price: '値段が変わっていました',
  sold: '売り切れでした',
  lv: 'レベルが合いませんでした',
};
/* --- nobody at the stall: the buyer's app serves itself ---
   Items need no handing over, and small files wait in storage. Orders placed in the same moment are ranked by time, so the last
   piece goes to one person; buyers who cannot reach each other at all might still both get it, which friends will survive. */
const canSelf = l => listOk(l) && (!!l.k || (typeof l.f?.dk === 'string' && Date.now() - (+l.f.da || 0) < 29 * DAY));
const selfOrders = (x, l) =>
  orders(x)
    .filter(o => o.l === l.id && o.self && !o.x && !answerTo(x, o))
    .sort((a, b) => a.sat - b.sat || (a.id < b.id ? -1 : 1));
const leftOf = (x, l) => (l.left === null ? null : Math.max(0, l.left - selfOrders(x, l).length));
function selfTick(x, o) {
  if (o.done || o.x) return;
  const l = x.D.shop[o.l],
    age = Date.now() - (+o.sat || o.at);
  if (!o.self) {
    // the seller seemed to be there but gives no answer
    if (canSelf(l) && (!x.online.has(o.to) || age > 20e3)) put('buys', { ...o, self: 1, sat: Date.now() }, x);
    return;
  }
  if (age < 4000) return;
  const i = selfOrders(x, l || { id: o.l }).findIndex(e => e.id === o.id),
    ok = canSelf(l) && l.pt === o.pt && lvIn(l, Math.floor(+o.lv || 1)) && (l.left === null || (i >= 0 && i < l.left));
  put('buys', { ...o, ...(ok ? { done: 1 } : { x: 1 }) }, x);
}
function buyTick(x) {
  const g = G();
  for (const o of orders(x)) {
    if (o.by !== me || g.gf?.['sb' + o.id]) continue;
    const a = answerTo(x, o),
      over = !a && Date.now() - o.at > ORDER_END;
    if (!a && !over && o.dv === myDv()) selfTick(x, o);
    if ((!a && !over && !o.done && !(o.self && o.x)) || !myTurn('b' + o.id, o.dv)) continue;
    once('sb' + o.id);
    const l = x.D.shop[o.l],
      n = str(o.n, 100);
    if (a?.ok || o.done) {
      const k = realItem(o.k) ? o.k : l && !l.deleted && realItem(l.k) ? l.k : '';
      if (k && !FX[k] && has(k)) {
        const b = Math.round(o.pt / 2);
        g.bal += b;
        toast(`もう持っていたので、${b}pt 戻りました`);
      } else {
        if (k) setItem(k, (g.items[k] || 0) + 1);
        toast(k ? `${n} を手に入れた！` : `「${n}」を買いました`);
        playFx('fx_conf');
      }
      beep(784, 4);
      cnt('shop');
    } else {
      g.bal += o.pt;
      toast(
        `「${n}」は買えませんでした（${o.self && o.x ? WHY.sold : over ? '返事がありませんでした' : WHY[a?.why] || WHY.end}）。${o.pt}pt 戻りました`,
      );
    }
    saveP();
    renderSide();
    if (V.view === 'stall') renderMain();
  }
}
/* things still on sale come home when the stall is closed, by anyone, or when the hangout itself is gone */
function homeTick() {
  const g = G();
  let ch = false;
  for (const id in g.sh || {}) {
    const e = g.sh[id];
    if (g.gf?.['sr' + id] || !realItem(e.k)) continue;
    const s = S.get(e.r),
      l = s?.D.shop[id];
    if (P.rooms.some(r => r.code === e.r) && !(l && l.deleted)) continue;
    if (!myTurn('h' + id, e.dv)) continue;
    once('sr' + id);
    ch = true;
    if (e.n > 0) {
      setItem(e.k, FX[e.k] ? (g.items[e.k] || 0) + e.n : 1);
      toast(`${itemName(e.k)} が手元に戻りました`);
    }
    delete g.sh[id];
  }
  for (const id in g.ord || {}) {
    const e = g.ord[id];
    if (g.gf?.['sb' + id]) {
      if (Date.now() - e.at > KEEP) delete g.ord[id];
      continue;
    }
    if (P.rooms.some(r => r.code === e.r) || !myTurn('r' + id, e.dv)) continue;
    once('sb' + id);
    g.bal += e.pt;
    ch = true;
  }
  if (ch) saveP();
}
setInterval(() => {
  if (!me || bye) return;
  for (const x of S.values()) {
    if (!x.D.buys) continue;
    sellTick(x);
    buyTick(x);
    fileTick(x);
  }
  homeTick();
}, 1500);

/* --- bought files: only the seller has them, and hands them only to someone whose order was accepted --- */
const boughtFiles = x =>
  orders(x)
    .filter(o => o.by === me && o.f && (answerTo(x, o)?.ok || o.done))
    .sort((a, b) => b.at - a.at);
/* A file travels in pieces that the buyer asks for one after another. Each is stored as it arrives, so even a very large file
   never sits in memory whole, and a broken connection goes on from the last piece. */
const PIECE = 8 * 1024 * 1024,
  WARE_MAX = 2 * 1024 * 1024 * 1024,
  AUTO_MAX = 20 * 1024 * 1024;
const GET = new Map(), // order -> {i: next piece, n: pieces, at: last sign of life, pct, on}
  WANT = lsGet('tamariba:want') || {}; // order -> 1 fetch it here, 0 removed from this device
const want = (id, v) => {
  WANT[id] = v;
  lsSet('tamariba:want', WANT);
};
const wareSize = o => Math.max(0, Math.floor(+o.f?.size || 0)),
  pieces = o => Math.max(1, Math.ceil(wareSize(o) / PIECE)),
  wants = o => WANT[o.id] ?? (o.dv === myDv() || wareSize(o) <= AUTO_MAX ? 1 : 0);
/* the pieces already here */
async function lookWare(o) {
  const g = { i: 0, n: pieces(o), at: 0, pct: 0, busy: 'look' };
  GET.set(o.id, g);
  try {
    const old = await idb.get(o.id); // from before files came in pieces
    if (old) gotWare(o.id, old);
    else {
      while (g.i < g.n && (await idb.count(o.id + ':' + g.i))) g.i++;
      if (g.i === g.n) await joinWare(o);
    }
  } catch (e) {}
  g.busy = false;
  if (V.view === 'stall') renderMain();
}
async function joinWare(o) {
  const a = [];
  for (let i = 0; i < pieces(o); i++) a.push(await idb.get(o.id + ':' + i));
  if (a.every(Boolean)) gotWare(o.id, new Blob(a, { type: str(o.f.type, 80) }));
}
function askPiece(x, o, g) {
  g.at = Date.now();
  awake();
  // one device of the seller is enough, but only the one that has the file answers
  for (const p of peersOf(x, o.to)) x.A.freq?.send({ ord: o.id, i: g.i }, { target: p }).catch(() => {});
}
function fileTick(x) {
  for (const o of boughtFiles(x)) {
    if (F.urls[o.id]) continue;
    const g = GET.get(o.id);
    if (!g) lookWare(o);
    else if (!g.busy && !g.full && wants(o) && o.f.dk && !g.i && Date.now() - (g.dep || 0) > 60e3) fetchDep(o, g);
    else if (!g.busy && !g.full && g.i < g.n && wants(o) && x.online.has(o.to) && Date.now() - g.at > 20e3) askPiece(x, o, g);
  }
}
function partProg(md, pct) {
  const g = GET.get(md.fid);
  if (!g || md.part !== g.i) return;
  g.at = Date.now();
  g.pct = pct;
  drawProg(md.fid);
}
const progOf = id => {
  const g = GET.get(id);
  return g ? Math.min(99, Math.floor((g.dp || (g.i + g.pct) / g.n) * 100)) : 0;
};
function drawProg(id) {
  const e = document.querySelector(`[data-ware="${id}"]`);
  if (e) e.textContent = progOf(id) + '%';
}
async function takePart(x, bytes, md, uid) {
  if (!fidOk(md.fid)) return;
  const o = x.D.buys[md.fid],
    g = GET.get(md.fid);
  if (!o || !g || g.busy || o.by !== me || o.to !== uid || !(answerTo(x, o)?.ok || o.done) || !wants(o) || md.part !== g.i)
    return;
  const need = g.i < g.n - 1 ? PIECE : wareSize(o) - PIECE * (g.n - 1);
  if (bytes.byteLength !== need) return;
  g.busy = true;
  try {
    await idb.put(o.id + ':' + g.i, new Blob([bytes]));
  } catch (e) {
    g.busy = false;
    g.full = true;
    toast('空き容量が足りなくて、受け取れませんでした');
    if (V.view === 'stall') renderMain();
    return;
  }
  g.busy = false;
  if (!wants(o)) return dropWare(o);
  g.i++;
  g.pct = 0;
  if (g.i < g.n) {
    drawProg(o.id);
    askPiece(x, o, g);
    return;
  }
  await joinWare(o);
  toast(`「${str(o.f.name, 60)}」を受け取りました`);
}
function gotWare(id, b) {
  if (!F.urls[id]) F.urls[id] = URL.createObjectURL(plainFile(b));
  if (V.view === 'stall') renderMain();
}
/* frees the space on this device; it can be fetched again while the seller has it */
async function dropWare(o) {
  if (F.urls[o.id]) URL.revokeObjectURL(F.urls[o.id]);
  delete F.urls[o.id];
  const g = { i: 0, n: pieces(o), at: 0, pct: 0, busy: true };
  GET.set(o.id, g);
  for (let i = 0; i < g.n; i++) await idb.del(o.id + ':' + i).catch(() => {});
  await idb.del(o.id).catch(() => {});
  g.busy = false;
  if (V.view === 'stall') renderMain();
}
/* --- small files left in storage, sealed; the key travels with the listing, inside the hangout --- */
const DEP_MAX = 20 * 1024 * 1024,
  DEP_ALL = 60 * 1024 * 1024,
  DEP_PART = 1900000,
  DEP_LIFE = 30 * DAY;
const DEP = lsGet('tamariba:dep') || {}; // listing -> {dk, n, at, size}: what this person has left there
const saveDep = () => lsSet('tamariba:dep', DEP);
async function putDep(id, blob) {
  if (blob.size > DEP_MAX || Object.values(DEP).reduce((a, d) => a + (+d.size || 0), 0) + blob.size > DEP_ALL) return null;
  const dk = rnd(24),
    n = Math.ceil(blob.size / DEP_PART);
  DEP[id] = { dk, n, at: Date.now(), size: blob.size };
  saveDep();
  try {
    for (let i = 0; i < n; i++) {
      const k = await bkKeys('ware:' + dk + ':' + i),
        iv = crypto.getRandomValues(new Uint8Array(12)),
        b = await blob.slice(i * DEP_PART, (i + 1) * DEP_PART).arrayBuffer(),
        r = await bkCall('PUT', k, cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, b))), true);
      if (!r.ok) throw 0;
    }
    return { dk, dn: n, da: Date.now() };
  } catch (e) {
    dropDep(id);
    return null;
  }
}
async function dropDep(id) {
  const d = DEP[id];
  if (!d) return;
  try {
    for (let i = 0; i < d.n; i++) {
      const r = await bkCall('DELETE', await bkKeys('ware:' + d.dk + ':' + i));
      if (!r.ok && r.status !== 404) return; // tried again another day
    }
    delete DEP[id];
    saveDep();
  } catch (e) {}
}
async function fetchDep(o, g) {
  const f = o.f;
  g.dep = Date.now();
  if (!Number.isInteger(f.dn) || f.dn < 1 || f.dn > 12 || typeof f.dk !== 'string') return;
  g.busy = true;
  const a = [];
  try {
    for (let i = 0; i < f.dn; i++) {
      const k = await bkKeys('ware:' + f.dk.slice(0, 40) + ':' + i),
        r = await bkCall('GET', k);
      if (!r.ok) throw 0;
      const b = new Uint8Array(await r.arrayBuffer());
      a.push(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k.key, b.slice(12)));
      g.dp = (i + 1) / f.dn;
      drawProg(o.id);
    }
    const b = new Blob(a, { type: str(f.type, 80) });
    if (b.size !== wareSize(o)) throw 0;
    if (!wants(o)) return;
    await idb.put(o.id, b);
    gotWare(o.id, b);
    toast(`「${str(f.name, 60)}」を受け取りました`);
  } catch (e) {
    // gone or out of reach: the seller's own device is asked when it is there
  } finally {
    g.busy = false;
    g.dp = 0;
    if (V.view === 'stall') renderMain();
  }
}
/* emptied three days after the last sale, or after a month */
function tidyDep() {
  for (const id in DEP) {
    let l = null;
    for (const x of S.values()) l = l || x.D.shop[id];
    if (Date.now() - DEP[id].at > DEP_LIFE || (l && (l.deleted || l.left === 0) && Date.now() - (+l.u || 0) > 3 * DAY))
      dropDep(id);
  }
}
setTimeout(tidyDep, 40e3);
const HELD = new Map(); // the seller's files, opened once
async function giveWare(s, d, c) {
  if (!idOk(d.ord)) return;
  const o = s.D.buys[d.ord];
  if (!o || o.by !== c.userId || o.to !== me || !fidOk(o.id) || !(answerTo(s, o)?.ok || o.done)) return;
  const fid = SF[o.l];
  if (!fidOk(fid)) return;
  try {
    const b = HELD.get(fid) || (await idb.get(fid));
    if (!b) return;
    HELD.set(fid, b);
    const md = { fid: o.id, type: b.type || '' };
    if (d.i === undefined) {
      // an app from before files came in pieces
      if (b.size <= FLIM) await s.A.file.send(b, { target: c.peerId, metadata: md });
      return;
    }
    if (!Number.isInteger(d.i) || d.i < 0 || (d.i && d.i * PIECE >= b.size)) return;
    awake();
    await s.A.file.send(b.slice(d.i * PIECE, (d.i + 1) * PIECE), { target: c.peerId, metadata: { ...md, part: d.i } });
  } catch (e) {}
}
/* a phone that falls asleep would stop the transfer */
let wake1 = null,
  wakeT = 0;
async function awake() {
  clearTimeout(wakeT);
  wakeT = setTimeout(() => {
    wake1?.release?.().catch(() => {});
    wake1 = null;
  }, 40e3);
  if (wake1 || document.hidden || !navigator.wakeLock) return;
  try {
    wake1 = await navigator.wakeLock.request('screen');
    wake1.addEventListener('release', () => (wake1 = null));
  } catch (e) {}
}
/* a file no longer on sale is cleared from the seller's device two weeks later, when buyers have had time to fetch it */
function tidyFiles() {
  for (const x of S.values())
    for (const id in SF) {
      const l = x.D.shop[id];
      if (!l?.deleted || Date.now() - (+l.u || 0) < 14 * DAY) continue;
      idb.del(SF[id]).catch(() => {});
      HELD.delete(SF[id]);
      delete SF[id];
      lsSet('tamariba:sf', SF);
    }
}
setTimeout(tidyFiles, 30e3);
/* who may change what; the same rule for live changes from the others */
function okStall(s, uid, col, it) {
  if (!it || typeof it !== 'object' || !idOk(it.id)) return false;
  const cur = s.D[col][it.id];
  if (col === 'shop') return cur ? (cur.by === uid && it.by === uid) || (!!it.deleted && isAdm(s, uid)) : it.by === uid;
  if (it.by !== uid || (cur && cur.by !== uid)) return false;
  return !it.id.startsWith('a_') || s.D.buys[it.id.slice(2)]?.to === uid;
}

/* a copy passed on by somebody else never replaces what this device knows about its own stall and answers */
const minePast = (x, col, it) =>
  ['shop', 'buys', 'cups', 'plays'].includes(col) && !!it && it.by === me && !!x.D[col][it.id] && !(col !== 'buys' && it.deleted);

/* --- screens --- */
const pic = l =>
  l.k
    ? thumb(l.k)
    : `<span class="wext">${esc((str(l.f.name, 100).split('.').pop() || '').slice(0, 5).toUpperCase() || 'FILE')}</span>`;
const leftTxt = l => (l.left === null ? '数に限りなし' : l.left ? `のこり ${l.left}` : '売り切れ');
function wareCard(l0) {
  const l = { ...l0, left: leftOf(X, l0) };
  const mine = l.by === me,
    od = !mine && myOrder(X, l.id),
    out = l.left === 0;
  let foot;
  if (mine)
    foot = `<span class="mute">売れた数 ${+l.sold || 0}</span><button data-act="stEdit" data-id="${esc(l.id)}">値段・在庫</button><button class="x" data-act="stEnd" data-id="${esc(l.id)}">売るのをやめる</button>`;
  else if (od)
    foot = `<span class="mute">${od.x ? '取り消し中…' : isOn(l.by) || canSelf(l) ? '受け取っています…' : '注文済み。お店の人がアプリを開くと届きます'}</span>${od.x || od.self ? '' : `<button data-act="stUndo" data-id="${esc(od.id)}">取り消す</button>`}`;
  else if (l.f && boughtFiles(X).some(o => o.l === l.id)) foot = '<span class="mute">買いました。下から保存できます</span>';
  else if (l.k && !FX[l.k] && has(l.k)) foot = `<span class="mute">持っています（${l.pt}pt）</span>`;
  else if (!lvIn(l, levelNow())) foot = `<span class="mute">${l.pt}pt・あなたは LEVEL.${levelNow()} なので買えません</span>`;
  else
    foot = `<button class="${!out && G().bal >= l.pt ? 'go' : ''}" data-act="stBuy" data-id="${esc(l.id)}" ${out ? 'disabled' : ''}>${out ? '売り切れ' : l.pt + 'pt で買う'}</button>`;
  return `<div class="it ${out ? 'sold' : ''}"><div class="pic">${pic(l)}</div><b style="overflow-wrap:anywhere">${esc(wareName(l))}</b>${l.f ? `<span class="mute">ファイル・${fsize(+l.f.size || 0)}</span>` : ''}${l.note ? `<span class="wnote">${esc(str(l.note, 100))}</span>` : ''}<span class="mute">${mine ? `<b>${l.pt}pt</b>` : esc(nameOf(l.by)) + ' のお店'}・${leftTxt(l)}</span>${lvTxt(l) ? `<span class="lvt lv1">${lvTxt(l)} 限定</span>` : ''}${canSelf(l) ? '<span class="cd">いつでも受け取れる</span>' : l.f && !mine && !isOn(l.by) ? '<span class="mute">お店の人がいるときに届きます</span>' : ''}${mine && l.f && !l.f.dk && +l.f.size <= DEP_MAX && SF[l.id] ? `<button data-act="stDep" data-id="${esc(l.id)}">いない間も渡せるようにする</button>` : ''}${foot}${!mine && isAdm(X) ? `<button class="x" data-act="stEnd" data-id="${esc(l.id)}">取り下げる（管理者）</button>` : ''}</div>`;
}
function stallHTML() {
  const w = wares(X),
    a = w.filter(l => l.by !== me),
    b = w.filter(l => l.by === me),
    f = boughtFiles(X);
  return `<div class="lead row" style="justify-content:space-between"><span>使えるpt<br>${coin(G().bal)}</span><button class="go" data-act="stNew">お店に出す</button></div>
  <div class="card"><h3>売っているもの</h3>${a.length ? `<div class="its">${a.map(wareCard).join('')}</div>` : '<p class="mute" style="margin:0">まだ何も売っていません。持っているアイテムやファイルを、好きなptで売ってみよう。</p>'}</div>
  ${b.length ? `<div class="card"><h3>自分のお店</h3><div class="its">${b.map(wareCard).join('')}</div></div>` : ''}
  ${
    f.length
      ? `<div class="card"><h3>買ったファイル</h3>${f
          .map(o => {
            const u = F.urls[o.id],
              n = fileName(o.f.name);
            return `<div class="gl"><div style="flex:1 1 180px;overflow-wrap:anywhere"><b>${esc(n)}</b><br><span class="mute">${fsize(+o.f.size || 0)}・${esc(nameOf(o.to))} から</span>${runsNote(n)}</div>${u ? `<a class="abtn" href="${esc(u)}" download="${esc(n)}">保存する</a><button class="x" data-act="stDrop" data-id="${esc(o.id)}">この機種から消す</button>` : wareState(o)}</div>`;
          })
          .join('')}</div>`
      : ''
  }`;
}
const wareState = o => {
  const g = GET.get(o.id);
  if (!g) lookWare(o);
  if (!g || g.busy === 'look') return '<span class="mute">確認中…</span>';
  if (!wants(o) || g?.full)
    return `<button class="go" data-act="stGet" data-id="${esc(o.id)}">受け取る（${fsize(wareSize(o))}）</button>`;
  const p = `<b data-ware="${esc(o.id)}">${progOf(o.id)}%</b>`;
  return `<span class="mute">${X.online.has(o.to) || g.busy ? '受け取り中 ' + p : `${p}・${esc(nameOf(o.to))} がオンラインのときに続きが届きます`}</span><button class="x" data-act="stDrop" data-id="${esc(o.id)}">やめる</button>`;
};
function stallForm() {
  const g = G(),
    opts = KINDS.map(([n, o]) => {
      const ks = Object.keys(o).filter(k => has(k) && seaOf(k) !== 'level');
      return ks.length
        ? `<optgroup label="${n}">${ks.map(k => `<option value="${k}">${esc(itemName(k))}${FX[k] ? '（' + g.items[k] + '個）' : ''}</option>`).join('')}</optgroup>`
        : '';
    }).join('');
  pop(
    'お店に出す',
    `<form id="stForm"><div class="row" style="margin-bottom:12px"><button type="button" class="${V.stF ? '' : 'go'}" data-act="stKind" data-v="">アイテム</button><button type="button" class="${V.stF ? 'go' : ''}" data-act="stKind" data-v="1">ファイル</button></div>
    ${
      V.stF
        ? '<label class="fl2">ファイル（2GBまで）<input type="file" id="stFile" required></label>'
        : opts
          ? `<label class="fl2">売るアイテム<select id="stItem">${opts}</select></label><div class="it" style="margin-bottom:10px"><div class="pic" id="stPic"></div></div>`
          : '<p>売れるアイテムがありません。</p>'
    }
    <label class="fl2">ひとこと（なくてもOK）<input id="stNote" maxlength="100" autocomplete="off"></label>
    <div class="row"><label class="fl2" style="flex:1 1 120px">値段（pt）<input id="stPt" type="number" inputmode="numeric" min="1" max="${PTMAX}" required value="50"></label>
    <label class="fl2" style="flex:1 1 120px">在庫<input id="stN" type="number" inputmode="numeric" min="1" max="999" required value="1"></label></div>
    ${lvForm()}
    ${V.stF ? '<label class="belc" style="margin:0 0 12px"><input type="checkbox" id="stInf"> 数に限りなし</label><label class="belc" style="margin:0 0 12px"><input type="checkbox" id="stDep" checked> 自分がいない間も渡せるようにする（20MBまで）</label>' : '<p class="mute" id="stHint" style="margin-top:0"></p>'}
    <button class="go wide">この内容で売る</button>
    <p class="mute" style="margin-bottom:0">${V.stF ? 'ファイルは、買った人にだけ送られます。買う前の人には、名前と大きさだけ見えます。20MBまでなら、暗号化して30日間あずけておけます。それより大きいと、渡すときにあなたがこの機種でアプリを開いている必要があります（途中で切れても続きから送れます）。' : '売っている間は、持ち物から外れます。やめると戻ってきます。'}</p></form>`,
    'stall',
  );
  // what was typed before stays, also after closing the panel or changing between item and file
  for (const id of ST_KEEP) {
    const e = $('#' + id),
      v = V.stD?.[id];
    if (e && v !== undefined && (e.tagName !== 'SELECT' || [...e.options].some(o => o.value === v))) e.value = v;
  }
  stallPick();
}
const ST_KEEP = ['stItem', 'stNote', 'stPt', 'stN', 'stLa', 'stLb'];
document.addEventListener('input', e => {
  if (ST_KEEP.includes(e.target.id) && e.target.closest('#stForm')) (V.stD = V.stD || {})[e.target.id] = e.target.value;
});
// the item itself out of our own bag, not the text the page holds
const itemPicked = () => KINDS.flatMap(([, o]) => Object.keys(o)).find(k => k === $('#stItem')?.value);
function stallPick() {
  const k = itemPicked();
  if (!k) return;
  $('#stPic').innerHTML = thumb(k);
  const n = $('#stN');
  n.max = FX[k] ? G().items[k] : 1;
  if (+n.value > +n.max) n.value = n.max;
  n.readOnly = !FX[k];
  $('#stHint').textContent = FX[k] ? `持っている ${G().items[k]}個 まで出せます。` : 'このアイテムは1人1つなので、在庫は1です。';
}
document.addEventListener('change', e => {
  if (e.target.id === 'stItem') stallPick();
  else if (e.target.id === 'stInf') $('#stN').disabled = e.target.checked;
});
const numIn = (id, max) => {
  const n = Math.floor(+$(id)?.value);
  return n >= 1 && n <= max ? n : 0;
};
let stBusy = false;
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id !== 'stForm' && f.id !== 'stEditForm') return;
  e.preventDefault();
  if (stBusy || !me || X.dm) return;
  stBusy = true;
  try {
    if (f.id === 'stForm') await openStall();
    else editStall(f.dataset.id);
  } finally {
    stBusy = false;
  }
});
async function openStall() {
  const x = X,
    g = G(),
    pt = numIn('#stPt', PTMAX),
    id = nid(),
    base = { id, by: me, at: Date.now(), pt, note: $('#stNote').value.trim().slice(0, 100), sold: 0, dv: myDv() };
  if (!pt) return toast(`値段は 1〜${PTMAX}pt で決めてください`);
  const lim = lvRead();
  if (!lim) return toast('LEVELの範囲を確かめてください');
  Object.assign(base, lim);
  if (wares(x).filter(l => l.by === me).length >= 30) return toast('出せるのは30個までです');
  let l;
  if (V.stF) {
    const file = $('#stFile').files[0],
      inf = $('#stInf').checked,
      n = inf ? null : numIn('#stN', 999);
    if (!file) return toast('ファイルを選んでください');
    if (!file.size) return toast('このファイルは空です');
    if (file.size > WARE_MAX) return toast('2GBまでのファイルを選んでください');
    const room = await navigator.storage?.estimate?.().catch(() => null);
    if (room?.quota && room.quota - room.usage < file.size * 1.1) return toast('この機種の空き容量が足りません');
    if (file.size > FLIM) {
      toast('準備しています。このまま待ってね…');
      navigator.storage?.persist?.().catch(() => {});
    }
    if (n === 0) return toast('在庫は 1〜999 で決めてください');
    const fid = nid();
    try {
      await idb.put(fid, file);
    } catch (err) {
      return toast('ファイルを保存できませんでした');
    }
    let dep = null;
    if ($('#stDep')?.checked && file.size <= DEP_MAX) {
      toast('あずけています…');
      dep = await putDep(id, file);
      if (!dep) setTimeout(() => toast('あずけられなかったので、あなたがアプリを開いている間だけ渡せます'), 2700);
    }
    SF[id] = fid;
    lsSet('tamariba:sf', SF);
    l = { ...base, left: n, f: { name: str(file.name, 100), size: file.size, type: str(file.type, 80), ...(dep || {}) } };
  } else {
    const k = itemPicked();
    if (!realItem(k) || !has(k)) return toast('そのアイテムは持っていません');
    const n = FX[k] ? numIn('#stN', g.items[k]) : 1;
    if (!n) return toast('在庫は、持っている数までです');
    setItem(k, FX[k] ? g.items[k] - n : 0);
    (g.sh = g.sh || {})[id] = { r: x.info.code, k, n, u: Date.now(), dv: myDv() };
    l = { ...base, left: n, k };
  }
  saveP();
  put('shop', l, x);
  post({ kind: 'system', text: `${P.name} がお店に「${wareName(l)}」を出しました（${pt}pt）`, ch: homeCh(x), quiet: true }, x);
  V.stD = null;
  popX();
  for (const s of links()) s.prof?.set(p => ({ ...p, eq: cleanEq(g.eq) })).catch(() => {});
  toast('お店に出しました');
  if (V.view === 'stall') renderMain();
}
function stallEdit(l) {
  const extra = l.k ? (FX[l.k] ? G().items[l.k] || 0 : 0) : 999;
  pop(
    '値段・在庫',
    `<form id="stEditForm" data-id="${esc(l.id)}"><p style="margin-top:0"><b>${esc(wareName(l))}</b>・${leftTxt(l)}</p><label class="fl2">値段（pt）<input id="stPt" type="number" inputmode="numeric" min="1" max="${PTMAX}" required value="${l.pt}"></label>
    ${l.left === null || !extra ? '' : `<label class="fl2">在庫を足す<input id="stAdd" type="number" inputmode="numeric" min="0" max="${extra}" value="0"></label>${l.k ? `<p class="mute" style="margin-top:0">手元にある ${extra}個 まで足せます。</p>` : ''}`}
    ${lvForm(l)}<button class="go wide">保存</button></form>`,
    'stall',
  );
}
function editStall(id) {
  const l = X.D.shop[id],
    pt = numIn('#stPt', PTMAX),
    add = Math.max(0, Math.floor(+$('#stAdd')?.value || 0));
  if (!listOk(l) || l.by !== me) return popX();
  if (!pt) return toast(`値段は 1〜${PTMAX}pt で決めてください`);
  const lim = lvRead();
  if (!lim) return toast('LEVELの範囲を確かめてください');
  const g = G();
  if (add && l.k) {
    if (!FX[l.k] || add > (g.items[l.k] || 0)) return toast('手元にある数までです');
    setItem(l.k, g.items[l.k] - add);
    const e = g.sh?.[id] || { r: X.info.code, k: l.k, n: l.left, dv: myDv() };
    (g.sh = g.sh || {})[id] = { ...e, n: l.left + add, u: Date.now() };
    saveP();
  }
  put('shop', { ...l, ...lim, pt, left: l.left === null ? null : Math.min(9999, l.left + add) });
  popX();
  toast('変えました');
}
function stallAct(a, id) {
  const l = id && X.D.shop?.[id],
    g = G();
  if (a === 'stDep') {
    if (stBusy || !listOk(l) || l.by !== me || !SF[id]) return;
    stBusy = true;
    toast('あずけています…');
    const x = X;
    idb
      .get(SF[id])
      .then(b => b && putDep(id, b))
      .then(d => {
        const n = x.D.shop[id];
        if (d && listOk(n)) put('shop', { ...n, f: { ...n.f, ...d } }, x);
        toast(d ? 'これで、いない間も渡せます' : 'あずけられませんでした');
      })
      .catch(() => toast('あずけられませんでした'))
      .finally(() => (stBusy = false));
    return;
  }
  if (a === 'stNew') {
    V.stF = false;
    stallForm();
  } else if (a === 'stEdit') {
    if (listOk(l) && l.by === me) stallEdit(l);
  } else if (a === 'stEnd') {
    if (!l || l.deleted || (l.by !== me && !isAdm(X))) return;
    pop(
      l.by === me ? '売るのをやめる' : '取り下げる',
      `<p style="margin-top:0">「${esc(wareName(l))}」をお店から下げますか？${l.k ? '残っているものは、出した人の手元に戻ります。' : ''}</p><button class="go wide" data-act="stEndOk" data-id="${esc(id)}">下げる</button>`,
      'stall',
    );
  } else if (a === 'stEndOk') {
    popX();
    if (l && !l.deleted) put('shop', { id, by: l.by, at: l.at, deleted: true });
  } else if (a === 'stBuy') {
    if (!listOk(l) || l.by === me || !lvIn(l, levelNow()) || l.left === 0 || myOrder(X, id)) return;
    if (g.bal < l.pt) return toast(`あと${l.pt - g.bal}pt 足りません`);
    pop(
      '買う',
      `<p style="margin-top:0"><b>${esc(wareName(l))}</b> を <b>${l.pt}pt</b> で買いますか？</p>${l.f && +l.f.size > FLIM ? `<p class="mute">大きいファイルです（${fsize(+l.f.size)}）。受け取り終わるまで、2人ともアプリを開いておいてください。Wi-Fiがおすすめです。</p>` : ''}<p class="mute">買ったあとの残り ${g.bal - l.pt}pt${isOn(l.by) || canSelf(l) ? '' : '。お店の人はいまオフラインです。アプリを開いたときに届きます。3日以内に返事がなければ、ptは戻ります'}</p><button class="go wide" data-act="stBuyOk" data-id="${esc(id)}" data-pt="${l.pt}">買う</button>`,
      'stall',
    );
  } else if (a === 'stGet' || a === 'stDrop') {
    const o = X.D.buys[id];
    if (!o || o.by !== me || !o.f) return;
    want(id, a === 'stGet' ? 1 : 0);
    const g = GET.get(id);
    if (a === 'stDrop') dropWare(o);
    else if (g) {
      g.full = false;
      g.at = 0;
      fileTick(X);
    }
    renderMain();
  } else if (a === 'stUndo') {
    const o = X.D.buys[id];
    if (o && o.by === me && !answerTo(X, o)) {
      put('buys', { ...o, x: 1 });
      toast('取り消しをお願いしました。お店の人のアプリが受け取ると、ptが戻ります');
    }
  }
}
async function stallBuy(id, pt) {
  const x0 = X;
  if (!x0.online.has(x0.D.shop[id]?.by) && !stBusy) {
    // the seller may have changed something since: look into the letter box first
    stBusy = true;
    await cloudGet(x0, true).catch(() => {});
    stBusy = false;
    if (X !== x0) return;
  }
  const l = X.D.shop[id],
    g = G();
  popX();
  if (!me || !listOk(l) || l.by === me || myOrder(X, id)) return;
  if (leftOf(X, l) === 0) return toast('売り切れました');
  if (l.pt !== pt) return toast('値段が変わりました。もう一度見てください');
  if (g.bal < l.pt) return toast(`あと${l.pt - g.bal}pt 足りません`);
  if (l.k && !FX[l.k] && has(l.k)) return;
  if (!lvIn(l, levelNow())) return toast(`${lvTxt(l)} の人だけが買えます`);
  const o = {
    ...(canSelf(l) && !X.online.has(l.by) ? { self: 1, sat: Date.now() } : {}),
    id: nid(),
    by: me,
    to: l.by,
    l: id,
    pt,
    at: Date.now(),
    n: wareName(l),
    lv: levelNow(),
    dv: myDv(),
    ...(l.k ? { k: l.k } : { f: l.f }),
  };
  g.bal -= pt;
  (g.ord = g.ord || {})[o.id] = { r: X.info.code, pt, at: o.at, dv: o.dv };
  saveP();
  put('buys', o);
  stallNote(X, l.by, `「${wareName(l)}」が売れました。アプリを開くと${canSelf(l) ? 'ptが入ります' : '渡せます'}`);
  toast(canSelf(l) ? '受け取っています…' : '注文しました');
}

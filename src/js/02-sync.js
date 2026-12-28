/* ---------- data sync ---------- */
function mergeMap(a, b) {
  const o = {};
  for (const m of [a, b])
    if (m && typeof m === 'object')
      for (const k in m) {
        const e = m[k];
        if (e && typeof e === 'object' && typeof e.t === 'number' && (!o[k] || e.t > o[k].t)) o[k] = e;
      }
  return o;
}
const idOk = i => typeof i === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(i) && i !== '__proto__';
/* What others send may be broken or made to break things. Objects lose the names that decide how they turn into text, and the fields
   every screen relies on are dropped unless they are of the right kind, so that one bad item cannot stop the whole app. */
const TXT_F = ['id', 'by', 'ch', 'kind', 'text', 'name', 'title', 'q', 'fx', 'sid', 'mid', 'to', 'own'],
  NUM_F = ['at', 'o', 'u', 'ts', 'od'],
  ODD_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'toJSON', 'toLocaleString', 'hasOwnProperty'];
/* Writes under a name that came from outside: never one of the names above. */
const setKey = (o, k, v) => {
  if (!ODD_KEYS.includes(k)) Object.assign(o, Object.fromEntries([[k, v]]));
};
function tame(v, deep = 0) {
  if (v === null || typeof v !== 'object') return typeof v === 'number' && !Number.isFinite(v) ? 0 : v;
  if (deep > 8) return null;
  if (Array.isArray(v)) return v.slice(0, 3000).map(e => tame(e, deep + 1));
  const o = {};
  for (const k of Object.keys(v)) if (!ODD_KEYS.includes(k)) o[k] = tame(v[k], deep + 1);
  return o;
}
function tameItem(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = tame(v);
  for (const k of TXT_F) if (k in o && typeof o[k] !== 'string') delete o[k];
  for (const k of NUM_F) if (k in o && typeof o[k] !== 'number') delete o[k];
  return typeof o.id === 'string' && !ODD_KEYS.includes(o.id) ? o : null;
}
function mergeItem(x, col, inc) {
  inc = tameItem(inc);
  if (!inc) return false;
  if (!inc || typeof inc !== 'object' || !idOk(inc.id)) return false;
  const T = x.D[col],
    cur = T[inc.id];
  if (!cur) {
    T[inc.id] = inc;
    return true;
  }
  if (cur.deleted || inc.deleted) {
    T[inc.id] = cur.deleted ? cur : inc;
    return true;
  }
  const base = (+inc.u || 0) > (+cur.u || 0) ? inc : cur;
  const res = { ...base };
  for (const f of OWN) if (cur[f] || inc[f]) res[f] = mergeMap(cur[f], inc[f]);
  if (col === 'msgs') lateEdit(res, cur, inc);
  T[inc.id] = res;
  return true;
}
const lateEdit = (res, a, b) => {
  const e = (+b.ed || 0) > (+a.ed || 0) ? b : a;
  if (+e.ed) {
    res.text = e.text;
    res.ed = +e.ed;
  }
  return res;
};
/* Order: clocks on different devices disagree, so each message also carries o, which is always later than
   everything its sender could already see in that channel. A reply therefore never sorts above what it answers. */
const ord = m => {
  const a = +m.at || 0,
    o = +m.o || 0;
  return o > a && o - a < 864e5 ? o : a;
};
const byOrd = (p, q) => ord(p) - ord(q) || (p.id < q.id ? -1 : p.id > q.id ? 1 : 0);
const nextOrd = (x, ch) => {
  const now = Date.now();
  let o = now;
  for (const m of Object.values(x.D.msgs))
    if (m && m.ch === ch) {
      const k = ord(m);
      if (k >= o && k < now + 864e5) o = k + 1;
    }
  return o;
};
const newest = (x, n) =>
  Object.values(x.D.msgs)
    .sort((p, q) => ord(q) - ord(p))
    .slice(0, n);
function trim(x) {
  const a = Object.values(x.D.msgs);
  if (a.length > 1500) {
    a.sort((p, q) => ord(q) - ord(p));
    a.slice(1500).forEach(m => delete x.D.msgs[m.id]);
  }
}
function payload(x) {
  const msgs = {};
  newest(x, 800).forEach(m => (msgs[m.id] = m));
  const d = x.D;
  return {
    meta: d.meta,
    pet: d.pet,
    pins: d.pins,
    chans: d.chans,
    msgs,
    reads: d.reads,
    plans: d.plans,
    polls: d.polls,
    scores: d.scores,
    raid: d.raid,
    shop: d.shop,
    buys: d.buys,
    cups: d.cups,
    plays: d.plays,
    games: d.games,
    people: d.people,
    subs: subsFor(x),
  };
}
function mergeAll(x, d) {
  if (!d || typeof d !== 'object') return;
  takeRelayed(x, d.subs);
  for (const col of COLS)
    if (d[col] && typeof d[col] === 'object')
      for (const k in d[col]) if (!minePast(x, col, d[col][k])) mergeItem(x, col, d[col][k]);
  takeGames(x, d.games);
  if (d.people && typeof d.people === 'object')
    for (const k in d.people) {
      const p = d.people[k];
      if (idOk(k) && k !== me && p && typeof p.name === 'string' && (+p.seen || 0) > (+x.D.people[k]?.seen || 0))
        x.D.people[k] = {
          name: str(p.name, 24),
          seen: +p.seen,
          ...(p.eq ? { eq: cleanEq(p.eq) } : {}),
          ...(cleanMu(p.mu).length ? { mu: cleanMu(p.mu) } : {}),
        };
    }
  trim(x);
  save(x);
  refresh(x);
}
function takeGames(x, g) {
  if (g && Array.isArray(g.list) && (+g.u || 0) > (+x.D.games.u || 0)) {
    x.D.games = { list: g.list.filter(i => typeof i === 'string').slice(0, 60), u: +g.u };
    return true;
  }
}
function put(col, item, x = X) {
  if (!me) {
    toast('接続の準備中…');
    return;
  }
  if (x.dm && P.block.includes(x.uid)) {
    toast('ブロック中の相手には送れません');
    return;
  }
  item.u = Date.now();
  x.D[col][item.id] = item;
  if (col === 'msgs') trim(x);
  save(x);
  devOp({ k: keyOf(x), col, item });
  if (x.dm) dmSend(x.uid, { t: 'put', col, item });
  else x.A.put?.send({ col, item }).catch(() => {});
  if (col !== 'reads') leave(x);
  refresh(x);
}
function setOwn(col, id, f, v, x = X) {
  const cur = x.D[col][id];
  if (!cur || !me) return;
  put(col, { ...cur, [f]: { ...(cur[f] || {}), [me]: { v, t: Date.now() } } }, x);
  if (f === 'react') {
    if (v.length) track('react');
  } else if (f === 'votes') track('vote');
  else if (f === 'rsvp' || f === 'done') track('plan');
}
function post(o, x = X) {
  if (!me) {
    toast('接続の準備中…');
    return;
  }
  const id = nid(),
    m = { id, by: me, at: Date.now(), ch: x.dm ? 'dm' : x === X && V.view === 'chat' ? V.ch : homeCh(x), kind: 'text', ...o };
  m.o = nextOrd(x, m.ch);
  put('msgs', m, x);
  if (x.D.msgs[id]) {
    pushOut(m, x);
    if (m.kind !== 'system' && !x.dm) petGive(x, 1);
    if (m.kind === 'file') cnt('file');
    if (['text', 'file'].includes(m.kind)) track('msg');
    else if (m.kind === 'stamp') track('stamp');
    if (['text', 'file', 'stamp'].includes(m.kind)) {
      bfAdd(1);
      bdHop();
    } else if (m.kind === 'dice') {
      if ((G().d.dice || 0) < 10) pay(2);
      track('dice');
    }
  }
}
function del(col, id) {
  const c = D[col][id];
  if (c) put(col, { id, by: c.by, at: c.at, ...(c.o ? { o: c.o } : {}), ch: c.ch, deleted: true });
}
function setGames(list) {
  if (!me) return;
  D.games = { list: list.slice(0, 60), u: Date.now() };
  save();
  A.put?.send({ col: 'games', item: D.games }).catch(() => {});
  renderAll();
}
/* redraw after a change in context x, which may not be the one on screen */
function refresh(x) {
  if (!x.dm && !x.pair && x.info) checkBan(x);
  if (!X) return;
  if (x === X) renderAll();
  else {
    renderRail();
    updateTitle();
    if (X.dm) {
      renderSide();
      dmStatus();
      if (V.view === 'home' || (X.fun && ['games', 'cups', 'log'].includes(V.view))) renderMain();
    } else renderInbar();
  }
}

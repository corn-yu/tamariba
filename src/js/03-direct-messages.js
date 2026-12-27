/* ---------- direct messages ----------
   One DM per person: contexts are keyed by the other person's verified id, which is the same in every hangout.
   Traffic goes only to that person's own connections, never to the rest of the hangout. */
function getDM(uid, create) {
  if (!idOk(uid) || uid === me) return null;
  let x = DM.get(uid);
  if (x || !create) return x || null;
  x = {
    dm: true,
    uid,
    D: loadD('tamariba:dm:' + uid),
    A: {},
    prof: null,
    online: new Set(),
    last: { view: 'chat', ch: 'dm' },
    drafts: {},
    typ: 0,
  };
  const n = nameOf(uid, x);
  if (n !== '名無し' && !x.D.people[uid]) x.D.people[uid] = { name: n, seen: Date.now() };
  DM.set(uid, x);
  if (!P.dms.includes(uid)) {
    P.dms.push(uid);
    saveP();
    save(x);
  }
  return x;
}
function dmSend(uid, msg) {
  const s = routes(uid)[0];
  if (!s || P.block.includes(uid)) return false;
  // a message goes over every line we share: one of them may be dead without knowing it yet
  for (const r of msg.t === 'put' ? routes(uid) : [s]) r.A.dm.send(msg, { target: peersOf(r, uid) }).catch(() => {});
  return true;
}
function dmSyncTo(s, uid, peerId) {
  const x = DM.get(uid);
  if (!x || P.block.includes(uid)) return;
  const msgs = {};
  newest(x, 400).forEach(m => (msgs[m.id] = m));
  if (!Object.keys(msgs).length) return;
  s.A.dm.send({ t: 'sync', msgs, read: x.D.reads[me] || null, pins: x.D.pins }, { target: peerId }).catch(() => {});
}
/* The other side may only add or delete its own messages, react as itself, and report its own read mark. */
function dmTake(x, col, it) {
  const uid = x.uid;
  if (!it || typeof it !== 'object' || !idOk(it.id)) return false;
  const cur = x.D[col]?.[it.id];
  const r = it.react && typeof it.react === 'object' && it.react[uid] ? { [uid]: it.react[uid] } : {};
  if (col === 'reads') {
    if (it.id === uid && it.by === uid && (+it.u || 0) > (+cur?.u || 0)) x.D.reads[uid] = it;
    return false;
  }
  if (col === 'pins') {
    if (typeof it.mid === 'string' && it.id === pinId(it.mid) && it.ch === 'dm' && (+it.u || 0) > (+cur?.u || 0))
      x.D.pins[it.id] = { id: it.id, mid: it.mid, ch: 'dm', by: uid, on: !!it.on, u: +it.u };
    return false;
  }
  if (col !== 'msgs') return false;
  if (it.by === uid && typeof it.at === 'number') {
    if (cur && (cur.by !== uid || cur.deleted)) return false;
    const base = !cur || it.deleted || (+it.u || 0) > (+cur.u || 0) ? it : cur;
    x.D.msgs[it.id] = { ...base, ch: 'dm', react: mergeMap(cur?.react, r) };
    if (cur && !it.deleted) lateEdit(x.D.msgs[it.id], cur, it);
    return !cur && !it.deleted;
  }
  if (cur && cur.by === me && !cur.deleted) x.D.msgs[it.id] = { ...cur, react: mergeMap(cur.react, r) };
  return false;
}
function onDM(d, uid) {
  if (!d || typeof d !== 'object' || P.block.includes(uid) || uid === me) return;
  if (d.t === 'fr') {
    onFriend(d.d, uid, m => dmSend(uid, { t: 'fr', d: m }));
    return;
  }
  if (d.t === 'typing') {
    const x = DM.get(uid);
    if (x) {
      x.typ = d.on ? Date.now() : 0;
      if (X === x) renderTyping();
    }
    return;
  }
  const items =
    d.t === 'put' && d.col === 'msgs'
      ? [d.item]
      : d.t === 'sync' && d.msgs && typeof d.msgs === 'object'
        ? Object.values(d.msgs)
        : [];
  const x = getDM(
    uid,
    items.some(i => i && i.by === uid && !i.deleted),
  );
  if (!x) return;
  const fresh = items.filter(i => dmTake(x, 'msgs', i));
  dmTake(x, 'reads', d.t === 'sync' ? d.read : d.col === 'reads' ? d.item : null);
  if (d.t === 'put' && d.col === 'pins') dmTake(x, 'pins', d.item);
  else if (d.t === 'sync' && d.pins && typeof d.pins === 'object') for (const i of Object.values(d.pins)) dmTake(x, 'pins', i);
  trim(x);
  save(x);
  refresh(x);
  if (fresh.length) {
    fresh.forEach(ackMsg);
    const m = fresh.sort((p, q) => byOrd(q, p))[0];
    if (ord(m) > (x.D.lastRead.dm || 0)) notify(m, x);
    if (m.kind === 'fx' && X === x && d.t === 'put') playFx(m.fx);
  }
}

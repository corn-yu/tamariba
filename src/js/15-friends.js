/* ---------- friends ----------
   Everyone has a 10-digit number worked out from their own verified id, and waits in a small room named after it.
   To add someone you visit that room; the number is recomputed from whoever answers, so nobody can pose as its owner. */
let lobby = null;
const visits = {};
async function numOf(uid) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', utf('tamariba-number:' + uid)));
  let n = 0n;
  for (let i = 0; i < 8; i++) n = n * 256n + BigInt(h[i]);
  return String(1000000000n + (n % 9000000000n));
}
const numFmt = n => String(n).replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
const friendCode = () =>
  P.num && P.fcode
    ? (location.protocol === 'file:' ? '' : location.origin + location.pathname + '#f=') + P.num + '.' + P.fcode
    : '';
function parseFriend(s) {
  s = String(s).normalize('NFKC').trim();
  let m = s.match(/(?:#f=|^)(\d{10})\.([a-z0-9]{8,40})$/i);
  if (m) return { num: m[1], tk: m[2] };
  m = s.replace(/[\s-]/g, '').match(/^(\d{10})$/);
  return m ? { num: m[1], tk: '' } : null;
}
async function startLobby() {
  if (lobby || !P.name || !window.Trystero) return;
  lobby = {};
  try {
    await getId();
    if (!P.fcode) P.fcode = rnd(16);
    saveP();
    const r = (lobby.room = joinP2P('f' + P.num, 'lobby-' + P.num)),
      fr = r.makeAction('fr');
    fr.onMessage((d, c) => onFriend(d, c.userId, m => fr.send(m, { target: c.peerId }).catch(() => {})));
    await r.getSelf();
  } catch (e) {
    lobby = null;
  }
  if (X) {
    renderSide();
    if (X.home) renderMain();
  }
  for (const n in P.out) visit(n);
}
/* someone asked to be friends (or answered us) */
async function onFriend(d, uid, reply) {
  if (!d || typeof d !== 'object' || uid === me || !idOk(uid) || P.block.includes(uid)) return;
  const n = str(d.n, 24) || '名無し';
  if (d.t === 'ok') {
    const num = await numOf(uid);
    if (!P.out[num] && !FR.has(uid)) return;
    if (!/^[a-z0-9]{8,20}$/.test(d.code) || !/^[a-z0-9]{12,40}$/.test(d.secret)) return;
    const had = FR.has(uid);
    addFriend(uid, n, d.code, d.secret);
    endVisit(num);
    if (!had) {
      toast(n + ' と友達になりました！');
      beep(660, 3);
    }
    return;
  }
  if (d.t === 'wait') {
    const o = P.out[await numOf(uid)];
    if (o) {
      o.n = n;
      o.st = 'wait';
      saveP();
      redrawHome();
    }
    return;
  }
  if (d.t === 'no') {
    const num = await numOf(uid);
    if (P.out[num]) {
      endVisit(num);
      toast('申請は承認されませんでした');
    }
    return;
  }
  if (d.t !== 'req') return;
  const ok = () => {
    const f = P.friends.find(f => f.uid === uid);
    reply({ t: 'ok', n: P.name, code: f.code, secret: f.secret });
  };
  if (FR.has(uid)) return ok();
  const num = await numOf(uid);
  if ((d.tk && d.tk === P.fcode) || P.out[num]) {
    addFriend(uid, n, rnd(12), rnd(20));
    endVisit(num);
    ok();
    toast(n + ' と友達になりました！');
    beep(660, 3);
    return;
  }
  const isNew = !P.reqs[uid];
  if (isNew && Object.keys(P.reqs).length >= 50) return;
  P.reqs[uid] = { n, at: Date.now(), num };
  saveP();
  replies[uid] = reply;
  reply({ t: 'wait', n: P.name });
  if (isNew) {
    ping();
    toast(n + ' から友達申請が届きました');
    if (P.notif && document.hidden && swReg)
      swReg
        .showNotification('友達申請', { body: n + ' から友達申請が届きました', icon: 'icon-192.png', tag: 'tamariba-fr' })
        .catch(() => {});
  }
  redrawHome();
}
const replies = {};
function redrawHome() {
  renderSide();
  if (X?.home && !document.activeElement?.closest('#main form')) renderMain();
}
function addFriend(uid, name, code, secret, at) {
  const f = P.friends.find(f => f.uid === uid);
  delete P.reqs[uid];
  if (f && f.code <= code) {
    saveP();
    return;
  }
  if (f) {
    FR.get(uid)
      ?.room?.leave()
      .catch(() => {});
    FR.delete(uid);
    f.code = code;
    f.secret = secret;
  } else P.friends.push({ uid, name, code, secret, at: at || Date.now() });
  saveP();
  setTimeout(postBox, 500);
  const x = getDM(uid, true);
  x.D.people[uid] = { name, seen: Date.now() };
  save(x);
  makePair({ uid, code, secret });
  redrawHome();
}
function makePair(f) {
  const s = {
    info: { code: f.code, secret: f.secret, title: '' },
    pair: f.uid,
    D: blank(),
    room: null,
    prof: null,
    A: {},
    online: new Set(),
    cv: new Map(),
    net: '',
    last: {},
    drafts: {},
  };
  FR.set(f.uid, s);
  connect(s);
}
function visit(num) {
  const o = P.out[num];
  if (!o || visits[num] || !IDN) return;
  let r;
  try {
    r = joinP2P('f' + num, 'lobby-' + num);
  } catch (e) {
    return;
  }
  setKey(visits, num, r);
  const fr = r.makeAction('fr');
  fr.onMessage(async (d, c) => {
    if ((await numOf(c.userId)) === num) onFriend(d, c.userId, () => {});
  });
  r.onUserJoin(
    async c => {
      if ((await numOf(c.userId)) === num && !P.block.includes(c.userId))
        fr.send({ t: 'req', n: P.name, tk: o.tk || '' }, { target: c.peerId }).catch(() => {});
    },
    { replay: true },
  );
}
function endVisit(num) {
  const r = visits[num];
  delete visits[num];
  if (P.out[num]) {
    delete P.out[num];
    saveP();
  }
  /* let the last answer go out first */ if (r) setTimeout(() => r.leave().catch(() => {}), 1500);
  redrawHome();
}
function askFriend(q) {
  if (!q) {
    toast('番号は10けたの数字です。招待コードはそのまま貼り付けてください');
    return false;
  }
  if (q.num === P.num) {
    toast('それはあなたの番号です');
    return false;
  }
  if (P.friends.some(f => f.num === q.num)) {
    toast('もう友達です');
    return false;
  }
  if (!P.out[q.num] && Object.keys(P.out).length >= 8) {
    toast('返事待ちが多すぎます。どれか取り消してね');
    return false;
  }
  setKey(P.out, q.num, { at: Date.now(), tk: q.tk, st: '' });
  saveP();
  visit(q.num);
  redrawHome();
  toast(q.tk ? '相手がアプリを開いたら友達になります' : '申請しました。相手がアプリを開くと届きます');
  return true;
}

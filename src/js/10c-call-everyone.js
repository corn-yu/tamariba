/* ---------- calling a whole hangout ----------
   The same two ways as for one friend, but for every member: directly when they have the app open, by notification when they do not.
   Each member stops it for themselves; the caller can stop it for all. */
const EV_MAX = 60e3,
  EV_REST = 30e3;
let evOut = null; // {id, s, vc, loop, x, t, u: {member: {got, stop, push, at}}}
const evLast = new Map(); // hangout -> when we last called

/* everyone who may be called: not removed, has not muted this hangout, is not in that call already */
function evWho(s, vc) {
  const ch = homeCh(s),
    inn = vc ? inCallUsers(s, vc) : [];
  return Object.keys(s.D.people)
    .filter(u => u !== me && !isBan(s, u) && !P.block.includes(u) && !cleanMu(s.D.people[u]?.mu).includes(ch) && !inn.includes(u))
    .slice(0, 100);
}
function evPop(s = X, vc = '') {
  if (!s || s.dm || s.pair || s.fun || s.home) return;
  V.evs = s.info.code;
  pop(
    'みんなを呼ぶ',
    `<p class="mute" style="margin-top:0">「${esc(s.info.title)}」の全員に知らせます。${vc ? `「${esc(vcName(s, vc))}」に入るボタンも出ます。` : ''}アプリを閉じている人には、スマホやパソコンの通知で届きます。</p>
    <label class="fl2">ひとこと（なくてもOK）<input id="belTx" maxlength="40" placeholder="例：いまからゲームやろ！" autocomplete="off"></label>
    <button class="wb go" data-act="evGo" data-id="${esc(vc)}">でっかい通知を1回</button><p class="mute" style="margin:4px 2px 14px">みんなの画面いっぱいに出ます。</p>
    <button class="wb" data-act="evGo" data-v="1" data-id="${esc(vc)}">止めるまで鳴らす</button><p class="mute" style="margin:4px 2px 0">一人ずつ、自分で止めるまで鳴ります（最長1分）。</p>`,
    'bell',
  );
}
function evGo(loop, vc) {
  const s = S.get(V.evs);
  if (!s) return;
  const text = str($('#belTx')?.value || '', 40).trim(),
    wait = EV_REST - (Date.now() - (evLast.get(s.info.code) || 0));
  if (wait > 0) {
    toast(`さっき呼んだばかりです。あと${Math.ceil(wait / 1000)}秒待ってね`);
    return;
  }
  const l = evWho(s, vc);
  if (!l.length) {
    toast('いま呼べる人がいません');
    return;
  }
  popX();
  bellStop();
  evStop();
  evLast.set(s.info.code, Date.now());
  evOut = { id: rnd(10), s, vc, loop, x: text, t: Date.now(), u: Object.fromEntries(l.map(u => [u, {}])) };
  post(
    {
      kind: 'system',
      text: `${P.name} がみんなを呼びました${vc ? `（♪${vcName(s, vc)}）` : ''}${text ? '：' + text : ''}`,
      ch: homeCh(s),
      quiet: true,
    },
    s,
  );
  evTick();
}
const evTell = (s, d, uid) => {
  const target = uid && peersOf(s, uid);
  if (uid && !target.length) return;
  s.A?.bell?.send(d, target ? { target } : undefined).catch(() => {});
};
async function evPush(o, u) {
  const r = subOf(u, o.s);
  if (!r) return;
  const msg = {
    f: me,
    n: P.name,
    s: o.s.info.code,
    k: o.s.info.secret,
    ch: homeCh(o.s),
    i: o.id + '-' + Date.now().toString(36),
    b: (o.x || (o.vc ? '通話に集合！' : '集合！')) + (o.vc ? `（♪${vcName(o.s, o.vc)}）` : ''),
    bell: 1,
    o: o.id,
    loop: o.loop ? 1 : 0,
    at: Date.now(),
  };
  const all = await Promise.all([r, ...(r.more || [])].map(q => pushTo(u, q, msg)));
  if (all.some(c => c >= 200 && c < 300)) o.u[u].push = true;
  if (evOut === o) evShow();
}
function evTick() {
  const o = evOut;
  if (!o) return;
  const now = Date.now(),
    l = Object.entries(o.u),
    // the more people, the longer the pause between notifications
    gap = Math.max(8e3, l.length * 1e3);
  if (!S.has(o.s.info.code) || now - o.t > (o.loop ? EV_MAX : 12e3) || l.every(([, v]) => v.stop || (!o.loop && v.got))) {
    evStop(true);
    return;
  }
  for (const [u, v] of l) {
    if (v.stop) continue;
    const on = looking(u, o.s);
    if (on && !v.got) evTell(o.s, { k: 'start', id: o.id, loop: o.loop ? 1 : 0, x: o.x, vc: o.vc || '' }, u);
    if ((o.loop ? now - (v.at || 0) > gap : !v.at) && !(v.got && on === 2) && (on !== 2 || now - o.t > 3e3)) {
      v.at = now;
      evPush(o, u);
    }
  }
  evShow();
}
setInterval(evTick, 1000);
function evStop(say) {
  const o = evOut;
  if (!o) return;
  evOut = null;
  if (o.loop) evTell(o.s, { k: 'stop', id: o.id });
  $('#bellOut').hidden = true;
  if (!say) return;
  const l = Object.values(o.u),
    n = l.filter(v => v.got || v.stop).length,
    p = l.filter(v => v.push && !v.got && !v.stop).length;
  toast(
    n || p
      ? [n ? `${n}人が気づきました` : '', p ? `${p}人に通知を送りました` : ''].filter(Boolean).join('、')
      : 'だれにも届きませんでした。みんなアプリを閉じていて、通知もオフのようです',
  );
}
function evShow() {
  const o = evOut,
    e = $('#bellOut');
  if (!o) return;
  const l = Object.values(o.u),
    n = l.filter(v => v.got || v.stop).length,
    h = `<b>みんな</b><span>${l.length}人を呼んでいます${n ? `・${n}人が気づきました` : ''}</span>${o.loop ? '<button data-act="bellStop">止める</button>' : ''}`;
  if (e.__h !== h) {
    e.innerHTML = h;
    e.__h = h;
  }
  e.hidden = false;
}

/* --- the ones who are called --- */
function onBellAll(s, d, c) {
  const u = c.userId;
  if (!d || typeof d !== 'object' || !idOk(d.id)) return;
  if (u === me || u === P.me) {
    // stopped on another device of ours
    if (d.k === 'stop' && bellIn?.id === d.id) {
      bellDone.set(d.id, Date.now());
      bellHide();
    }
    return;
  }
  if (isBan(s, u)) return;
  if (d.k === 'start') {
    if (P.block.includes(u)) return;
    const vc = idOk(d.vc) && vchans(s).some(v => v.id === d.vc) ? d.vc : '';
    if (bellIn?.id === d.id) {
      if (!document.hidden) evTell(s, { k: 'got', id: d.id }, u);
      return;
    }
    if (
      bellDone.has(d.id) ||
      P.nobell ||
      isMu(s, homeCh(s)) ||
      (vc && C.srv === s && C.vc === vc) ||
      Date.now() - (bellDone.get('ev' + u) || 0) < BELL_REST
    ) {
      evTell(s, { k: 'stop', id: d.id }, u);
      return;
    }
    if (bellIn) return; // one at a time; it is sent again
    bellShow(u, d.id, d.loop === 1, str(d.x, 40), s, vc);
    if (!document.hidden) evTell(s, { k: 'got', id: d.id }, u);
  } else if (d.k === 'stop') {
    if (bellIn?.id === d.id && bellIn.u === u) {
      bellDone.set(d.id, Date.now());
      bellHide();
    } else if (evOut?.id === d.id && evOut.u[u]) {
      evOut.u[u].stop = true;
      evShow();
    }
  } else if (d.k === 'got' && evOut?.id === d.id && evOut.u[u]) {
    evOut.u[u].got = true;
    evShow();
  }
}

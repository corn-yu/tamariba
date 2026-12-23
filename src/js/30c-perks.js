/* ---------- perks for the thirty titles, room in the shop by level, and time spent playing ---------- */
/* the shop starts with a dozen things a day and has everything on its shelves once the thirty titles are complete */
const shelf = () => {
  const n = COLL.filter(k => !seaOf(k)).length;
  return Math.min(n, 12 + Math.round(((n - 12) * (Math.min(30, levelNow()) - 1)) / 29));
};

/* --- one special power for each complete round of thirty --- */
const AB = {
  crack: ['いつでもクラッカー', 'チャットで、クラッカーや花火をいつでも無料で鳴らせる（20秒に1回）'],
  big: ['でっか文字', 'メッセージを大きな文字で送れる'],
  shop: ['お得意さま', 'ショップとガチャの値段がいつでも2割引き'],
  luck: ['二倍もどし', 'ガチャで同じものが出たとき、戻るptが2倍'],
  gold: ['いつでもゴールデン', 'メッセージのptが、いつでも2倍'],
};
const abMax = () => Math.min(Object.keys(AB).length, Math.floor(levelNow() / 30));
const abOn = k => abMax() > 0 && (G().ab || []).slice(0, abMax()).includes(k);
function abSet(k) {
  const g = G(),
    m = abMax();
  if (!Object.hasOwn(AB, k) || !m) return;
  g.ab = (g.ab || []).filter(e => Object.hasOwn(AB, e)).slice(0, m);
  if (g.ab.includes(k)) g.ab = g.ab.filter(e => e !== k);
  else g.ab = [...g.ab, k].slice(-m);
  g.abu = Date.now();
  saveP();
  toast(g.ab.includes(k) ? `固有能力「${AB[k][0]}」を身につけた！` : '固有能力を外しました');
  renderMain();
}
function abCard() {
  const m = abMax(),
    n = (G().ab || []).slice(0, m).length;
  return `<div class="card abc"><h3>固有能力${m ? `（${n} / ${m}）` : ''}</h3><p class="mute" style="margin-top:0">${m ? `LEVEL.30までの称号を全部そろえた証です。${m}つまで選べて、いつでも変えられます。30レベル進むごとに、もう1つ増えます。` : `LEVEL.1〜30の称号を全部そろえると、1つ手に入ります。あと${30 - levelNow()}レベル！`}</p>${Object.entries(
    AB,
  )
    .map(([k, [t, d]]) => {
      const on = abOn(k);
      return `<div class="gl ${m ? '' : 'off'}"><div style="flex:1 1 190px"><b>${t}</b><br><span class="mute">${d}</span></div>${m ? `<button class="${on ? '' : 'go'}" data-act="abSet" data-id="${k}">${on ? '✓ 使用中' : '身につける'}</button>` : ''}</div>`;
    })
    .join('')}</div>`;
}
let crackAt = 0;
function crack() {
  const w = Math.ceil((crackAt + 20e3 - Date.now()) / 1000);
  if (!abOn('crack')) return;
  if (w > 0) return toast(`あと${w}秒で、また鳴らせます`);
  crackAt = Date.now();
  const k = ['fx_conf', 'fx_fire', 'fx_star', 'fx_heart'].filter(k => FX[k])[Math.floor(Math.random() * 4)] || 'fx_conf';
  post({ kind: 'fx', fx: k, text: FX[k][2] });
  playFx(k);
}
/* buttons above the message box for the powers one uses there */
const abTray = () =>
  `${abOn('crack') ? '<button data-act="crack">★ クラッカー</button>' : ''}${abOn('big') ? `<button data-act="bigTx" id="bigB">${V.big ? 'でっか文字：ON' : 'でっか文字'}</button>` : ''}`;

/* --- time spent playing ---
   No web app can see which programs are running. What it can see: the status "ゲーム中", also while the app is closed; being in a call
   with somebody while another window is in front, on a computer; and the games in here. */
const PL_CAP = 240, // minutes a day that give points
  PL_PER = 5; // minutes for two points
let plAt = 0;
const gaming = () => {
  const s = staOf(me);
  return s && s.k === 'game' ? s : null;
};
function plAdd(ms, byHand) {
  if (!(ms > 0)) return;
  P.plms = (P.plms || 0) + ms;
  const n = Math.floor(P.plms / 6e4);
  if (!n) return;
  P.plms -= n * 6e4;
  const g = G();
  rollDay();
  const was = g.d.pl || 0;
  g.d.pl = was + n;
  const pt = 2 * (Math.floor(Math.min(PL_CAP, was + n) / PL_PER) - Math.floor(Math.min(PL_CAP, was) / PL_PER));
  if (pt) pay(pt);
  g.c.play = (g.c.play || 0) + n;
  if (!byHand) P.plq = (P.plq || 0) + n;
  if (P.plq >= 5 && !byHand) {
    // the same minutes count in the cups for playing time, unless one is being timed by hand
    const q = P.plq;
    P.plq = 0;
    for (const x of S.values())
      for (const c of cupsOf(x)) {
        const e = c.k === 'play' && cupOn(c) ? entOf(x, c, me) : null;
        if (c.k === 'play' && cupOn(c) && !e?.on) cupPut(x, c, { v: (+e?.v || 0) + q });
      }
  }
  saveP();
}
function plTick() {
  if (!me || !P.name || bye) return;
  const now = Date.now(),
    last = plAt;
  plAt = now;
  if (P.pl0 && P.pld === P.dev) {
    // the status keeps the time by the clock, so it goes on while the app is closed; only on the device where it was set
    const end = Math.min(now, P.pl1 || now);
    plAdd(Math.min(3 * 36e5, end - P.pl0));
    P.pl0 = now < (P.pl1 || 0) && gaming() ? now : 0;
    if (!P.pl0) saveP();
    return;
  }
  if (!last || now - last > 9e4) return;
  const call = !TOUCH && C.local && callPeers().length && (document.hidden || !document.hasFocus()),
    inner = X === FUN && V.view === 'games' && !document.hidden && !!document.querySelector('#solo canvas, #main canvas');
  // a cup timed by hand is settled when it is stopped
  const hand = [...S.values()].some(x => cupsOf(x).some(c => c.k === 'play' && entOf(x, c, me)?.on));
  if ((call || inner) && !hand) plAdd(now - last);
}
setInterval(plTick, 15e3);
document.addEventListener('visibilitychange', () => !document.hidden && setTimeout(plTick, 500));
/* called when the status changes: settles what has run so far */
function plSta(k) {
  plTick();
  P.pl0 = k === 'game' ? Date.now() : 0;
  P.pld = P.dev;
  P.pl1 = k === 'game' ? Date.now() + 3 * 36e5 : 0;
}
function playCard() {
  const g = G(),
    n = g.d?.pl || 0,
    on = (!!P.pl0 && P.pld === P.dev) || (!TOUCH && C.local && callPeers().length);
  return `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">ゲームのプレイ時間</h3>${on ? '<span class="cd">計測中</span>' : ''}</div><p style="margin:8px 0 4px"><b style="font-size:22px">きょう ${mins(n)}</b>　<span class="mute">合計 ${mins(g.c.play || 0)}</span></p><div class="meter"><i style="width:${Math.min(100, (n / PL_CAP) * 100)}%"></i></div><p class="mute" style="margin:4px 0 10px">${PL_PER}分ごとに2pt。1日${PL_CAP / 60}時間まで（${(PL_CAP / PL_PER) * 2}pt）。</p>${
    gaming()
      ? '<button class="end2" data-act="plGo" data-v="">ゲーム中をやめる</button>'
      : '<button class="go" data-act="plGo" data-v="game">「ゲーム中」にして測る</button>'
  }<p class="mute" style="margin-bottom:0">自動で測るのは、①「ゲーム中」にしている間（アプリを閉じていても、3時間まで）、②パソコンで、だれかと通話しながら別の画面を出している間、③ここのミニゲーム です。どのゲームを開いたかまでは、アプリからは見えません。</p></div>`;
}

/* --- one kind of points: what used to count only for the ranking is paid out like everything else --- */
function payOnce(key, n, what) {
  const g = G(),
    d = key.slice(0, 2);
  rollDay();
  if (g.gf?.[key] || (g.d[d] || 0) >= 3) return; // three a day
  once(key);
  g.d[d] = (g.d[d] || 0) + 1;
  pay(n);
  saveP();
  toast(`${what} +${n}pt`);
}
setTimeout(function old() {
  if (!me || !P.name) return void setTimeout(old, 5000);
  const g = G();
  if (g.gf?.oldpts) return;
  let n = 0;
  for (const s of S.values()) {
    const p = liveIn(s, 'plans');
    n += p.filter(q => own(q.done, me)).length * 30 + p.filter(q => q.by === me).length * 10;
    n += liveIn(s, 'msgs').filter(m => m.by === me && m.kind === 'dice').length * 2;
    for (const q of p) {
      // these are settled now
      if (own(q.done, me)) once('pd' + q.id);
      if (q.by === me) once('pm' + q.id);
    }
  }
  once('oldpts');
  if (n) {
    pay(n);
    toast(`称号用だったポイントを、普通のポイントに変えました。+${n}pt`);
  }
  saveP();
}, 12e3);

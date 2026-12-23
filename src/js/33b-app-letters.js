/* ---------- vouchers: one thing from the shop for free ----------
   g.tk: {id: {n: where it came from, at, u: when it was used}} */
const tickets = () => Object.entries(G().tk || {}).filter(([, t]) => t && !t.u);
function giveTicket(id, n) {
  const g = G();
  g.tk = g.tk || {};
  if (!g.tk[id]) g.tk[id] = { n, at: Date.now(), u: 0 };
}
const tkCard = () => {
  const t = tickets();
  return t.length
    ? `<div class="card tkc"><h3>商品券 ${t.length}枚</h3><p style="margin:0">下の好きなものを、1枚で1つ無料でもらえます。「商品券で」を押してね。</p><p class="mute" style="margin:6px 0 0">${esc(t.map(([, e]) => str(e.n, 40)).join('、'))}</p></div>`
    : '';
};
function tkAsk(k) {
  if (!tickets().length || !inSeason(k) || (!FX[k] && has(k))) return;
  pop(
    '商品券を使う',
    `<div class="it" style="max-width:220px;margin:0 auto 12px"><div class="pic">${thumb(k)}</div><b>${esc(itemName(k))}</b></div><p class="mute" style="text-align:center">残り ${tickets().length}枚のうち、1枚を使います。</p><button class="go wide" data-act="tkOk" data-id="${esc(k)}">商品券でもらう</button>`,
    'tk',
  );
}
function tkUse(k) {
  const t = tickets().sort((a, b) => a[1].at - b[1].at)[0];
  popX();
  if (!t || !inSeason(k) || (!FX[k] && has(k))) return;
  G().tk[t[0]].u = Date.now();
  setItem(k, (G().items[k] || 0) + 1);
  saveP();
  beep(784, 4);
  playFx('fx_conf');
  toast(itemName(k) + ' を手に入れた！');
  renderSide();
  renderMain();
}

/* ---------- letters from the app itself ----------
   On the day of an event the app appears among the DMs with a letter and a present, and leaves again two days later.
   [month and day, title, the letter] */
const MOON = { 2026: 925, 2027: 915, 2028: 1003, 2029: 922, 2030: 912 };
const EV = {
  newyear: [
    101,
    'お正月',
    n =>
      `${n}さん、あけましておめでとう！\n\n去年も、たまり場に遊びに来てくれてありがとう。\nここがにぎやかなのは、あなたがいるからです。\n\n今年も、たくさん笑って、たくさん遊ぼうね。`,
  ],
  valentine: [
    214,
    'バレンタイン',
    n =>
      `${n}さんへ\n\nいつもありがとうの気持ちを、チョコのかわりに手紙で送ります。\n\n友達の話を聞いてくれるところ、いっしょに笑ってくれるところ、とてもすてきです。\n今日は、あなたにもいいことがありますように。`,
  ],
  hina: [
    303,
    'ひなまつり',
    n =>
      `${n}さんへ\n\n今日はひなまつり。桃の花が、もうすぐ春だよと言っています。\n\nいつも遊びに来てくれてありがとう。\nこれからも元気で、楽しい毎日になりますように。`,
  ],
  sakura: [
    401,
    'お花見',
    n =>
      `${n}さんへ\n\n桜がきれいな季節になりました。\n新しいことが始まる人も、いつもどおりの人も、ここではいつでも集まれます。\n\nいつもありがとう。今日はのんびり、お花見気分でどうぞ。`,
  ],
  kodomo: [
    505,
    'こどもの日',
    n =>
      `${n}さんへ\n\n空を泳ぐこいのぼりみたいに、のびのび遊ぶ日です！\n\n大人も子どもも、夢中で遊んでいるときの顔はみんな最高。\nいつも楽しい時間をありがとう。`,
  ],
  rain: [
    611,
    '梅雨',
    n =>
      `${n}さんへ\n\n雨の日が増えてきましたね。\n外に行けない日は、たまり場の出番です。\n\nいつも来てくれてありがとう。雨の音を聞きながら、ゆっくり話そう。`,
  ],
  tanabata: [
    707,
    '七夕',
    n =>
      `${n}さんへ\n\n今夜、短冊に何を書きますか？\nこちらの願いごとは「${n}さんが、友達と楽しくすごせますように」です。\n\nいつもありがとう。星が見えるといいね。`,
  ],
  summer: [
    801,
    '夏まつり',
    n =>
      `${n}さんへ\n\n夏まつりの始まりです！\n花火に、かき氷に、夜ふかしのゲーム。\n\nいつもたまり場を盛り上げてくれてありがとう。\n水分をとって、元気に夏を楽しもうね。`,
  ],
  moon: [
    0,
    'お月見',
    n =>
      `${n}さんへ\n\n今夜は月がきれいです。\nはなれた場所にいても、見上げる月は同じ。通話しながらのお月見もいいですよ。\n\nいつもありがとう。おだんごのかわりに、プレゼントをどうぞ。`,
  ],
  halloween: [
    1031,
    'ハロウィン',
    n =>
      `${n}さんへ\n\nトリック・オア・トリート！\n……と言われる前に、こちらからお菓子がわりのプレゼントです。\n\nいつも遊んでくれてありがとう。今夜はちょっとだけ、いたずらしてもいいかも。`,
  ],
  autumn: [
    1103,
    '紅葉',
    n =>
      `${n}さんへ\n\n葉っぱが赤や黄色になってきました。\n食べものもおいしいし、ゲームもはかどる季節です。\n\nいつもありがとう。あたたかくして、秋を楽しんでね。`,
  ],
  xmas: [
    1224,
    'クリスマス',
    n =>
      `${n}さんへ\n\nメリークリスマス！\n\n今年、あなたが送ったメッセージや笑い声で、たまり場はとてもあたたかい場所になりました。\n本当にありがとう。\n\nプレゼントを用意しました。すてきな夜になりますように。`,
  ],
};
const EV_DAYS = 3,
  EV_PT = 150;
/* the event going on now, if any: {id, y, at} */
function evNow(t = Date.now()) {
  const y0 = new Date(t).getFullYear();
  for (const id in EV) {
    const d = id === 'moon' ? MOON[y0] || 920 : EV[id][0],
      a = new Date(y0, ((d / 100) | 0) - 1, d % 100).getTime();
    if (t >= a && t < a + EV_DAYS * 864e5) return { id, y: y0, at: a };
  }
  return null;
}
function evNext() {
  const now = Date.now();
  let b = null;
  for (const y of [new Date().getFullYear(), new Date().getFullYear() + 1])
    for (const id in EV) {
      const d = id === 'moon' ? MOON[y] || 920 : EV[id][0],
        a = new Date(y, ((d / 100) | 0) - 1, d % 100).getTime();
      if (a > now && (!b || a < b.at)) b = { id, at: a, d };
    }
  return b;
}
/* what the app has to say today */
function appMail() {
  const o = [],
    e = evNow(),
    g = G(),
    w = wkKey(-1);
  if (e && P.name) {
    const id = 'ev_' + e.id + e.y;
    o.push({
      id,
      t: EV[e.id][1] + 'の手紙',
      at: e.at,
      lt: 'lt_s_' + e.id,
      s: e.id,
      text: EV[e.id][2](P.name),
      done: !!g.gf?.[id],
      ev: true,
    });
  }
  const c = lastPrizes().find(q => q.first && q.big),
    id = 'cupw' + w;
  if (c || g.gf?.[id])
    o.push({
      id,
      t: '優勝おめでとう！',
      at: weekStart(),
      lt: 'lt_plain',
      s: '',
      text: `${P.name}さんへ\n\n先週の大会「${SOLO[cupOf(w)].n}」、優勝おめでとう！！\n\nいちばんになるまで挑戦したこと、ちゃんと見ていました。\n賞金と商品券を用意したので、受け取ってください。\n\nまた次の大会で会いましょう。`,
      done: !c || !!g.wk[c.id],
      cup: c?.id,
    });
  return o;
}
const mailN = () => appMail().filter(m => !m.done).length;
const APPA = '<span class="ava appa"><img src="icon-192.png" alt=""></span>';
const appNav = () => {
  const m = appMail();
  return m.length
    ? `<button class="nav ${V.view === 'app' ? 'on' : ''}" data-act="appDM" style="min-height:46px">${APPA}<span>たまり場</span>${badge(mailN())}</button>`
    : '';
};
const appCard = () =>
  mailN()
    ? `<button class="card appc" data-act="appDM">${APPA}<span><b>たまり場から手紙が届いています</b><small>プレゼント付き</small></span></button>`
    : '';
function appHTML() {
  const m = appMail();
  if (!m.length) return '<p class="empty">いまは手紙がありません。イベントの日にまた来ます！</p>';
  return m
    .map(
      e =>
        `<div class="day"><span>${esc(fmt(e.at).split(' ')[0])}</span></div><div class="m"><div class="who">たまり場</div><div class="mrow"><div class="mbody"><span class="bub">${esc(P.name)}さん、${esc(e.t)}です。</span></div></div></div><div class="m"><div class="mrow"><div class="mbody"><button class="env ${e.done ? 'opd' : ''}" data-act="mailOpen" data-id="${esc(e.id)}"><span class="ev">${ENVL}</span><span><b>${e.done ? 'もう一度読む' : '手紙が届いています'}</b><small>${e.done ? '受け取り済み' : 'プレゼント付き'}</small></span></button></div></div></div>`,
    )
    .join('');
}
function mailOpen(id, won) {
  const e = appMail().find(m => m.id === id);
  if (!e) return;
  const n = won?.length || 0,
    box = won
      ? `<div class="its" style="margin-top:14px">${won.map((w, i) => `<div class="pop" style="animation-delay:${0.15 + i * 0.25}s"><div class="it">${w}</div></div>`).join('')}</div>${n && tickets().length ? '<button class="go wide" data-act="tkShop" style="margin-top:12px">ショップで商品券を使う</button>' : ''}`
      : e.done
        ? '<p class="mute" style="text-align:center">プレゼントは受け取り済みです。</p>'
        : `<button class="gbox2" data-act="mailGet" data-id="${esc(id)}">${GIFTBOX}<b>プレゼントを開ける</b></button>`;
  pop(
    'たまり場からの手紙',
    `<div class="paper ${LT[e.lt] ? e.lt : 'lt_plain'}"><div class="ptx">${esc(e.text)}</div><p style="text-align:end;margin:14px 0 0">たまり場より</p></div>${box}`,
    'mail',
  );
}
const GIFTBOX =
  '<svg viewBox="0 0 120 110" aria-hidden="true"><path d="M60 34C40 4 14 14 26 30c6 8 22 6 34 4zM60 34c20-30 46-20 34-4-6 8-22 6-34 4z" fill="#ffc93c" stroke="#2a1730" stroke-width="4" stroke-linejoin="round"/><rect x="14" y="50" width="92" height="54" rx="6" fill="#ff5c72" stroke="#2a1730" stroke-width="4"/><rect x="8" y="34" width="104" height="22" rx="6" fill="#ff7f91" stroke="#2a1730" stroke-width="4"/><path d="M52 34h16v70H52z" fill="#ffc93c" stroke="#2a1730" stroke-width="4"/></svg>';
const TKSVG =
  '<svg class="tksv" viewBox="0 0 120 70" aria-hidden="true"><path d="M6 8h108v16a11 11 0 0 0 0 22v16H6V46a11 11 0 0 0 0-22z" fill="#ffe27a" stroke="#2a1730" stroke-width="4" stroke-linejoin="round"/><path d="M84 12v46" stroke="#2a1730" stroke-width="3" stroke-dasharray="5 5"/><text x="45" y="42" text-anchor="middle" font-size="17" font-weight="800" fill="#2a1730">商品券</text></svg>';
const wonPt = n =>
    `<div class="pic"><b class="coin" style="color:var(--acc);font-size:40px">${n}<small>pt</small></b></div><b>${n}pt</b>`,
  wonTk = () => `<div class="pic">${TKSVG}</div><b>商品券</b><span class="mute">ショップから1つ無料</span>`,
  wonIt = k => `<div class="pic">${thumb(k)}</div><b>${esc(itemName(k))}</b>`;
function mailGet(id) {
  const e = appMail().find(m => m.id === id),
    g = G();
  if (!e || e.done) return;
  const won = [];
  if (e.ev) {
    if (!once(id)) return;
    let pt = EV_PT;
    const a = setOf(e.s).filter(i => !has(i) && !ST[i]);
    if (a.length) {
      const k = a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
      setItem(k, 1);
      won.push(wonIt(k));
    } else pt += 100;
    g.bal += pt;
    giveTicket(id, `${EV[e.s][1]} ${new Date(e.at).getFullYear()}`);
    won.push(wonPt(pt), wonTk());
  } else {
    const q = lastPrizes().find(q => q.id === e.cup);
    if (!q) return;
    const before = tickets().length;
    claim('w:' + q.id);
    won.push(wonPt(q.pt));
    if (tickets().length > before) won.push(wonTk());
  }
  saveP();
  playFx(e.s && FX['fx_s_' + e.s] ? 'fx_s_' + e.s : 'fx_conf');
  beep(784, 4);
  renderSide();
  if (X.home) renderMain();
  mailOpen(id, won);
}
/* noticed while the app stays open over midnight, and once after it is opened */
let mailSeen = -1;
setInterval(() => {
  if (!P.name || !me || bye) return;
  const n = mailN();
  if (n === mailSeen) return;
  const up = n > mailSeen && n > 0;
  mailSeen = n;
  if (X) renderSide();
  if (up) {
    toast('たまり場から手紙が届いています。DMを見てね');
    beep(659, 3);
    if (X?.home && !document.activeElement?.closest('#main form')) renderMain();
  }
}, 4000);

/* ---------- cups of a hangout: many kinds, started by anyone, plus one that begins by itself every week ----------
   cups: a cup {id, by, at, k, t, goal, lo, g, s, e} and entries {id: cup + '_' + person, by, c, v, ...}.
   Everyone works out the ranking from the same records, so it needs no referee. Prizes come from the app, once a week for each kind. */
const CK = {
  play: ['ゲームプレイ時間', '好きなゲームを遊んだ時間で競う。遊ぶ前に「プレイ開始」、終わったら「終了」を押す', '▶'],
  bokin: ['ポイント募金', 'ptを募金箱に入れる。終わったら、募金した順位に合わせて全員に分けて配る', '¥'],
  num: ['記録くらべ', 'キル数やタイムなど、本物のゲームの記録を自分で入力して競う', '#'],
  vote: ['みんなの投票', '「一番うまかった人」などのお題で、メンバーに投票する', '✓'],
  msg: ['おしゃべり王', '期間中、いちばん話した人の勝ち（1分に1回まで数える）', '…'],
  react: ['人気者', '自分のメッセージにもらったリアクションの多さで競う', '♥'],
  call: ['通話マラソン', 'たまり場で、だれかと通話した時間で競う', '♪'],
  luck: ['運だめし', '1日1回、1〜100のくじを引く。合計が多い人の勝ち', '⚄'],
  solo: ['ミニゲーム王', '選んだミニゲームの最高点で競う', '◉'],
};
const CPZ = [200, 100, 50],
  CJOIN = 20,
  CGOAL = 100,
  POT_BONUS = 0.1,
  POT_BMAX = 200,
  PLAY_MAX = 180,
  AUTO = ['play', 'luck', 'react', 'bokin', 'call', 'msg'];
const cupOk = c =>
  c && !c.deleted && !c.c && Object.hasOwn(CK, c.k) && idOk(c.id) && +c.s > 0 && +c.e > +c.s && c.e - c.s <= 15 * 864e5;
/* every hangout has the same cup of the week for all its members, without anybody starting it */
function autoCup(x, o = 0) {
  const w = wkKey(o),
    s = new Date(w + 'T00:00').getTime(),
    e = new Date(wkKey(o + 1) + 'T00:00').getTime(),
    n = Math.round(s / 6048e5) + (hash(x.info.code) % AUTO.length);
  const k = AUTO[n % AUTO.length];
  return { id: 'w' + w.replace(/-/g, ''), k, t: '', auto: true, by: '', at: s, s, e, goal: k === 'play' ? 5 : 0 };
}
const cupsOf = x => [
  autoCup(x),
  autoCup(x, -1),
  ...Object.values(x.D.cups)
    .filter(c => cupOk(c) && !isBan(x, c.by))
    .sort((a, b) => b.s - a.s),
];
const cupGet = (x, id) => cupsOf(x).find(c => c.id === id);
const cupX = r => S.get(r);
const entOf = (x, c, u) => {
  const e = x.D.cups[c.id + '_' + u];
  return e && !e.deleted && e.by === u && e.c === c.id ? e : null;
};
const entsOf = (x, c) =>
  Object.values(x.D.cups).filter(e => e && !e.deleted && e.c === c.id && e.id === c.id + '_' + e.by && !isBan(x, e.by));
const cupName = c => (c.t ? str(c.t, 40) : CK[c.k][0]);
const mins = n => (n >= 60 ? Math.floor(n / 60) + '時間' : '') + (n % 60 || n < 60 ? Math.floor(n % 60) + '分' : '');
const cupVal = (c, v) =>
  c.k === 'play' || c.k === 'call'
    ? mins(v)
    : c.k === 'bokin'
      ? v + 'pt'
      : c.k === 'vote'
        ? v + '票'
        : c.k === 'msg' || c.k === 'react'
          ? v + '回'
          : c.k === 'num'
            ? v + str(c.u, 6)
            : v + '点';
/* [{u, v, at}] from first to last */
function cupRank(x, c) {
  const o = new Map(),
    add = (u, v, at) => o.set(u, { u, v: (o.get(u)?.v || 0) + v, at: Math.max(o.get(u)?.at || 0, at) });
  if (c.k === 'msg' || c.k === 'react') {
    const seen = new Set();
    for (const m of liveIn(x, 'msgs')) {
      if (m.kind === 'system' || !(m.at >= c.s && m.at < c.e) || isBan(x, m.by)) continue;
      if (c.k === 'msg') {
        const k = m.by + ((m.at / 6e4) | 0);
        if (!seen.has(k)) (seen.add(k), add(m.by, 1, m.at));
      } else {
        const n = Object.entries(m.react || {}).filter(
          ([u, r]) => u !== m.by && Array.isArray(r?.v) && r.v.some(e => RX.includes(e)),
        ).length;
        if (n) add(m.by, n, m.at);
      }
    }
  } else if (c.k === 'vote') {
    for (const e of entsOf(x, c)) if (idOk(e.to) && e.to !== e.by) add(e.to, 1, +e.at || 0);
  } else for (const e of entsOf(x, c)) if (Number.isFinite(e.v) && (e.v > 0 || c.k === 'num')) add(e.by, e.v, +e.at || 0);
  return [...o.values()].sort((a, b) => (c.lo ? a.v - b.v : b.v - a.v) || a.at - b.at);
}
/* the collection box: everyone gets a share by rank, and the app adds a little */
function potOf(r) {
  const sum = r.reduce((a, e) => a + e.v, 0),
    n = r.length,
    tot = n > 1 ? sum + Math.min(POT_BMAX, Math.floor(sum * POT_BONUS)) : sum;
  return { sum, tot, get: i => (n ? Math.floor((tot * (n - i)) / ((n * (n + 1)) / 2)) : 0) };
}
const cupWk = c => 'ck' + c.k + wkKey();
/* what I can take from a finished cup: {pt, tk, i} */
function cupPrize(x, c) {
  const g = G(),
    id = 'cx' + x.info.code + c.id;
  if (Date.now() < c.e + 60e3 || g.gf?.[id]) return null;
  const r = cupRank(x, c),
    i = r.findIndex(e => e.u === me);
  if (c.k === 'bokin') return i < 0 ? null : { id, pt: potOf(r).get(i), i, n: r.length };
  if (r.length < 2 || i < 0 || Date.now() - c.e > 14 * 864e5) return null;
  let pt = CPZ[i] || CJOIN;
  if (c.k === 'play' && c.goal && r[i].v >= c.goal * 60) pt += CGOAL;
  return { id, pt, i, n: r.length, tk: i === 0, hold: !!g.gf?.[cupWk(c)] };
}
const cupTodo = () => {
  let n = 0;
  for (const x of S.values()) for (const c of cupsOf(x)) if (cupPrize(x, c) && !cupPrize(x, c).hold) n++;
  return n;
};
function cupTake(x, c) {
  const p = cupPrize(x, c),
    g = G();
  if (!p || p.hold || !once(p.id)) return;
  cnt('cup');
  if (p.i === 0 && p.n > 1) cnt('cupw');
  let tk = false;
  if (c.k !== 'bokin') {
    once(cupWk(c));
    if (p.tk && once('cuph' + wkKey())) {
      giveTicket(p.id, cupName(c) + ' 優勝');
      tk = true;
    }
  }
  g.bal += p.pt;
  saveP();
  playFx('fx_conf');
  beep(784, 4);
  pop(
    p.i === 0 ? '優勝おめでとう！' : '結果発表',
    `<p style="margin-top:0">「${esc(cupName(c))}」 <b>${p.i + 1}位</b>（${p.n}人中）</p><div class="its"><div class="pop"><div class="it">${wonPt(p.pt)}</div></div>${tk ? `<div class="pop" style="animation-delay:.25s"><div class="it">${wonTk()}</div></div>` : ''}</div>${tk ? '<button class="go wide" data-act="tkShop" style="margin-top:12px">ショップで商品券を使う</button>' : ''}`,
    'cup',
  );
  renderSide();
  renderMain();
}
/* --- my own entry --- */
function cupPut(x, c, o) {
  const e = entOf(x, c, me);
  put('cups', { ...(e || {}), id: c.id + '_' + me, by: me, c: c.id, at: Date.now(), v: 0, ...(e ? { v: e.v } : {}), ...o }, x);
}
const cupOn = c => Date.now() >= c.s && Date.now() < c.e;
const playMin = e => (e?.on ? Math.min(PLAY_MAX, Math.floor((Date.now() - e.on) / 6e4)) : 0);
function playEnd(x, c) {
  const e = entOf(x, c, me);
  if (!e?.on) return 0;
  const n = Math.min(PLAY_MAX, Math.max(0, Math.floor((Math.min(Date.now(), c.e) - e.on) / 6e4)));
  cupPut(x, c, { on: 0, v: (+e.v || 0) + n });
  if (n) {
    // minutes timed by hand are worth the same as measured ones, but are not counted twice
    if (!P.pl0) plAdd(n * 6e4, true);
  }
  return n;
}
/* minutes of talking count for every call cup of that hangout; sent in fives to keep it light */
let callMin = 0;
function cupCall() {
  const x = C.srv;
  if (!x || x.pair) return;
  callMin++;
  if (callMin < 5) return;
  const n = callMin;
  callMin = 0;
  for (const c of cupsOf(x)) if (c.k === 'call' && cupOn(c)) cupPut(x, c, { v: (+entOf(x, c, me)?.v || 0) + n });
}
function cupSolo(kind, sc) {
  for (const x of S.values())
    for (const c of cupsOf(x))
      if (c.k === 'solo' && c.g === kind && cupOn(c) && sc > (+entOf(x, c, me)?.v || 0)) cupPut(x, c, { v: sc });
}
setInterval(() => {
  if (!me || bye) return;
  for (const x of S.values())
    for (const c of cupsOf(x)) {
      if (c.k !== 'play') continue;
      const e = entOf(x, c, me);
      if (e?.on && (Date.now() - e.on >= PLAY_MAX * 6e4 || Date.now() >= c.e)) {
        playEnd(x, c);
        toast(
          Date.now() >= c.e
            ? '大会が終わったので、プレイ時間を記録しました'
            : '3時間たったので止めました。続けるときは、もう一度「プレイ開始」を押してね',
        );
      }
    }
}, 20e3);
/* the same rule as for stalls: people change only what is theirs */
function okCups(s, uid, it) {
  if (!it || typeof it !== 'object' || !idOk(it.id)) return false;
  const cur = s.D.cups[it.id];
  if (it.c || cur?.c) return it.by === uid && it.id === it.c + '_' + uid;
  return cur ? (cur.by === uid && it.by === uid) || (!!it.deleted && isAdm(s, uid)) : it.by === uid && !/^w\d/.test(it.id);
}

/* --- screens --- */
const cupLeft = c => {
  const h = Math.ceil((c.e - Date.now()) / 36e5);
  return h > 48
    ? `あと${Math.ceil(h / 24)}日`
    : h > 1
      ? `あと${h}時間`
      : `あと${Math.max(1, Math.ceil((c.e - Date.now()) / 6e4))}分`;
};
function cupDo(x, c) {
  const e = entOf(x, c, me),
    at = `data-r="${esc(x.info.code)}" data-id="${esc(c.id)}"`;
  if (c.k === 'play') {
    const t = (+e?.v || 0) + playMin(e);
    return `${c.goal ? `<div class="meter"><i style="width:${Math.min(100, (t / (c.goal * 60)) * 100)}%"></i></div><p class="mute" style="margin:4px 0 8px">目標 ${c.goal}時間・いま ${mins(t)}${t >= c.goal * 60 ? '（達成！）' : ''}</p>` : ''}${e?.on ? `<button class="end2" data-act="cpEnd" ${at}>終了（${mins(playMin(e))}プレイ中）</button>` : `<button class="go" data-act="cpStart" ${at}>プレイ開始</button>`}`;
  }
  if (c.k === 'bokin') {
    const r = cupRank(x, c),
      p = potOf(r);
    return `<p style="margin:0 0 8px">募金箱 <b style="font-size:22px">${p.sum}pt</b><span class="mute">（あなた ${+e?.v || 0}pt）</span></p><button class="go" data-act="cpGive" ${at}>募金する</button>`;
  }
  if (c.k === 'num') return `<button class="go" data-act="cpNum" ${at}>${e ? '記録を更新する' : '記録を入れる'}</button>`;
  if (c.k === 'vote')
    return `<button class="go" data-act="cpVote" ${at}>${e?.to ? `${esc(nameOf(e.to))} に投票中・変える` : '投票する'}</button>`;
  if (c.k === 'luck')
    return e?.d === dayKey()
      ? `<p class="mute" style="margin:0">きょうは ${+e.l || 0} が出ました。また明日！</p>`
      : `<button class="go" data-act="cpLuck" ${at}>きょうのくじを引く</button>`;
  if (c.k === 'solo') return `<button class="go" data-act="solo" data-id="${esc(c.g)}">挑戦する</button>`;
  if (c.k === 'call') return '<p class="mute" style="margin:0">音声チャンネルで、だれかと通話すると増えます（5分ごと）。</p>';
  return `<p class="mute" style="margin:0">${c.k === 'msg' ? 'チャットで話すと増えます。' : 'メッセージにリアクションをもらうと増えます。'}</p>`;
}
function cupCard(x, c) {
  const on = cupOn(c),
    r = cupRank(x, c),
    p = on ? null : cupPrize(x, c),
    pot = c.k === 'bokin' ? potOf(r) : null,
    got = G().gf?.['cx' + x.info.code + c.id];
  return `<div class="card cup"><div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start"><div><h3 style="margin:0"><span class="cki">${CK[c.k][2]}</span> ${esc(cupName(c))}</h3><span class="mute">${esc(x.info.title)}・${c.auto ? (on ? '今週の大会' : '先週の大会') : esc(nameOf(c.by)) + ' が開催'}</span></div><span class="cd" style="white-space:nowrap">${on ? cupLeft(c) : '終了'}</span></div>
  <p class="mute" style="margin:8px 0">${c.t ? CK[c.k][0] + '：' : ''}${c.k === 'solo' ? esc(SOLO[c.g]?.n || '') + 'の最高点で競う' : CK[c.k][1]}${c.lo ? '。小さい数字の勝ち' : ''}</p>
  ${on ? cupDo(x, c) : ''}
  ${
    p
      ? p.hold
        ? '<p class="mute">この種類のごほうびは今週もう受け取りました。来週受け取れます。</p>'
        : `<button class="go wide" data-act="cpTake" data-r="${esc(x.info.code)}" data-id="${esc(c.id)}">${p.i + 1}位！ ${p.pt}pt${p.tk && !G().gf?.['cuph' + wkKey()] ? '＋商品券' : ''} を受け取る</button>`
      : got
        ? '<p class="mute" style="margin:0">受け取り済み</p>'
        : ''
  }
  ${
    r.length
      ? `<div class="cr">${r
          .slice(0, 8)
          .map(
            (e, i) =>
              `<div class="lb"><span class="n">${i + 1}</span><span class="row" style="gap:8px;flex-wrap:nowrap">${ava(e.u)}<b>${esc(nameOf(e.u))}${e.u === me ? '（あなた）' : ''}</b>${on && c.k === 'play' && entOf(x, c, e.u)?.on ? '<span class="cd">プレイ中</span>' : ''}</span><span class="p">${esc(cupVal(c, e.v))}${pot && r.length > 1 ? `<small class="mute"> → ${pot.get(i)}pt</small>` : ''}</span></div>`,
          )
          .join('')}</div>`
      : `<p class="mute" style="margin:10px 0 0">${on ? 'まだだれも参加していません。' : '参加した人はいませんでした。'}</p>`
  }
  ${!c.auto && (c.by === me || isAdm(x)) && on && !(c.k === 'bokin' && r.length) ? `<button class="x" data-act="cpDel" data-r="${esc(x.info.code)}" data-id="${esc(c.id)}">この大会をやめる</button>` : ''}</div>`;
}
function cupsHTML() {
  const a = [];
  for (const x of S.values()) for (const c of cupsOf(x)) a.push([x, c]);
  const on = a.filter(([, c]) => cupOn(c)),
    off = a.filter(
      ([x, c]) => !cupOn(c) && c.e < Date.now() && Date.now() - c.e < 14 * 864e5 && (cupPrize(x, c) || cupRank(x, c).length),
    ),
    todo = off.filter(([x, c]) => cupPrize(x, c)),
    old = off.filter(([x, c]) => !cupPrize(x, c));
  const show = l => l.map(([x, c]) => cupCard(x, c)).join('');
  return `<div class="lead"><div class="row" style="justify-content:space-between"><b style="font-size:20px">みんなの大会</b>${S.size ? '<button class="go" data-act="cpNew">大会をひらく</button>' : ''}</div><p style="margin:10px 0 0;font-size:14px">2人以上参加すると、1位 ${CPZ[0]}pt＋商品券、2位 ${CPZ[1]}pt、3位 ${CPZ[2]}pt、ほかの人も ${CJOIN}pt。ごほうびは種類ごとに週1回、商品券は週1枚までです。毎週月曜に、新しい大会が自動で始まります。</p></div>
  ${S.size ? '' : '<div class="card"><p style="margin:0">大会は、たまり場のメンバーで競います。まず「チャット」の＋から、たまり場を作ってね。</p></div>'}
  ${show(todo)}${show(on)}${old.length ? `<details><summary>終わった大会（${old.length}）</summary>${show(old)}</details>` : ''}`;
}
function cupForm() {
  const k = V.ck || 'play';
  pop(
    '大会をひらく',
    `<form id="cpForm"><div class="ckl">${Object.entries(CK)
      .map(([i, [n]]) => `<button type="button" class="${i === k ? 'go' : ''}" data-act="cpKind" data-id="${i}">${n}</button>`)
      .join('')}</div><p class="mute" style="margin:10px 0">${CK[k][1]}。</p>
    <label class="fl2">場所<select id="cpR">${[...S.values()].map(x => `<option value="${esc(x.info.code)}" ${chatX === x ? 'selected' : ''}>${esc(x.info.title)}</option>`).join('')}</select></label>
    <label class="fl2">${k === 'vote' ? 'お題' : '名前'}${k === 'vote' || k === 'num' ? '' : '（なくてもOK）'}<input id="cpT" maxlength="40" autocomplete="off" ${k === 'vote' || k === 'num' ? 'required' : ''} placeholder="${{ vote: '例：きょう一番うまかった人', num: '例：スプラのキル数', play: '例：マイクラ耐久' }[k] || '例：年末大会'}"></label>
    ${k === 'play' ? '<label class="fl2">目標の時間（達成すると +' + CGOAL + 'pt）<input id="cpG" type="number" inputmode="numeric" min="1" max="50" value="5"></label>' : ''}
    ${k === 'num' ? '<div class="row"><label class="fl2" style="flex:1 1 140px">勝ちかた<select id="cpL"><option value="">大きい数字の勝ち</option><option value="1">小さい数字の勝ち（タイムなど）</option></select></label><label class="fl2" style="flex:1 1 90px">単位（なくてもOK）<input id="cpU" maxlength="6" placeholder="キル、秒" autocomplete="off"></label></div>' : ''}
    ${
      k === 'solo'
        ? `<label class="fl2">ゲーム<select id="cpS">${Object.entries(SOLO)
            .map(([i, o]) => `<option value="${i}">${o.n}</option>`)
            .join('')}</select></label>`
        : ''
    }
    <label class="fl2">いつまで？<select id="cpE"><option value="h1">1時間</option><option value="h3">3時間</option><option value="d1" selected>きょうの終わりまで</option><option value="d3">3日間</option><option value="d7">1週間</option></select></label>
    <button class="go wide">ひらく</button></form>`,
    'cup',
  );
}
function cupStart() {
  const k = V.ck || 'play',
    x = cupX($('#cpR').value),
    t = $('#cpT').value.trim().slice(0, 40),
    w = $('#cpE').value;
  if (!x || !me) return;
  if (cupsOf(x).filter(c => !c.auto && cupOn(c)).length >= 6) return toast('同時にひらけるのは6つまでです');
  const s = Date.now(),
    d = new Date();
  d.setHours(24, 0, 0, 0);
  if (w[0] === 'd') d.setDate(d.getDate() + (+w.slice(1) - 1));
  const c = {
    id: nid(),
    by: me,
    at: s,
    k,
    t,
    s,
    e: w[0] === 'h' ? s + +w.slice(1) * 36e5 : d.getTime(),
    ...(k === 'play' ? { goal: Math.min(50, Math.max(0, Math.floor(+$('#cpG').value || 0))) } : {}),
    ...(k === 'num' ? { lo: $('#cpL').value ? 1 : 0, u: $('#cpU').value.trim().slice(0, 6) } : {}),
    ...(k === 'solo' ? { g: Object.hasOwn(SOLO, $('#cpS').value) ? $('#cpS').value : 'run' } : {}),
  };
  put('cups', c, x);
  post(
    {
      kind: 'system',
      text: `${P.name} が大会「${cupName(c)}」をひらきました。あそび場の「大会」から参加できます`,
      ch: homeCh(x),
    },
    x,
  );
  popX();
  toast('大会をひらきました！');
  renderMain();
}
function cupAct(a, b) {
  const id = b.dataset.id,
    x = cupX(b.dataset.r);
  if (a === 'cpNew') return cupForm();
  if (a === 'cpKind') {
    if (Object.hasOwn(CK, id)) V.ck = id;
    return cupForm();
  }
  const c = x && cupGet(x, id);
  if (!c || !me) return;
  const e = entOf(x, c, me);
  if (a === 'cpTake') return cupTake(x, c);
  if (!cupOn(c)) {
    toast('この大会は終わりました');
    return renderMain();
  }
  const f = (t, h) =>
    pop(t, `<form id="cpDo" data-k="${c.k}" data-r="${esc(x.info.code)}" data-id="${esc(id)}">${h}</form>`, 'cup');
  if (a === 'cpStart') {
    if (!e?.on) cupPut(x, c, { on: Date.now() });
    toast('プレイ開始！終わったら「終了」を押してね。アプリは閉じても大丈夫です');
    renderMain();
  } else if (a === 'cpEnd') {
    toast(`${mins(playEnd(x, c))} 記録しました`);
    renderMain();
  } else if (a === 'cpLuck') {
    if (e?.d === dayKey()) return;
    const n = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 100);
    cupPut(x, c, { v: (+e?.v || 0) + n, d: dayKey(), l: n });
    beep(784, n > 80 ? 4 : 2);
    if (n > 80) playFx('fx_star');
    toast(`${n} が出た！`);
    renderMain();
  } else if (a === 'cpGive')
    f(
      '募金する',
      `<p style="margin-top:0">持っているpt：<b>${G().bal}</b></p><label class="fl2">いくら入れる？<input id="cpV" type="number" inputmode="numeric" min="1" max="${Math.min(3000, G().bal)}" required value="${Math.min(50, G().bal)}"></label><p class="mute">終わったら、たまったptを募金の順位で分けて全員に配ります。1位がいちばん多くもらえます。順位が低いと、入れたより少なくなることもあります。途中で取り戻すことはできません。</p><button class="go wide">募金する</button>`,
    );
  else if (a === 'cpNum')
    f(
      '記録を入れる',
      `<p style="margin-top:0"><b>${esc(cupName(c))}</b>${e ? `・いまの記録 ${esc(cupVal(c, e.v))}` : ''}</p><label class="fl2">記録${c.u ? `（${esc(str(c.u, 6))}）` : ''}<input id="cpV" type="number" inputmode="decimal" step="any" min="0" max="999999999" required></label><p class="mute">正直に入れてね。スクショをチャットに送ると、みんなに見せられます。</p><button class="go wide">記録する</button>`,
    );
  else if (a === 'cpVote')
    f(
      '投票する',
      `<p style="margin-top:0"><b>${esc(cupName(c))}</b></p>${
        Object.keys(x.D.people)
          .filter(u => u !== me && !isBan(x, u))
          .map(
            u =>
              `<label class="row vt"><input type="radio" name="cpV" value="${esc(u)}" ${e?.to === u ? 'checked' : ''} required>${ava(u)}<b>${esc(nameOf(u))}</b></label>`,
          )
          .join('') || '<p>まだほかのメンバーがいません。</p>'
      }<p class="mute">だれがだれに入れたかは表示しません。終わるまで変えられます。</p><button class="go wide">投票する</button>`,
    );
  else if (a === 'cpDel') put('cups', { id, by: c.by, at: c.at, deleted: true }, x);
}
document.addEventListener('submit', ev => {
  const f = ev.target;
  if (f.id !== 'cpForm' && f.id !== 'cpDo') return;
  ev.preventDefault();
  if (f.id === 'cpForm') return cupStart();
  const x = cupX(f.dataset.r),
    c = x && cupGet(x, f.dataset.id),
    g = G();
  popX();
  if (!c || !me) return;
  if (!cupOn(c)) return toast('この大会は終わりました');
  const e = entOf(x, c, me);
  if (c.k === 'bokin') {
    const n = Math.floor(+f.querySelector('#cpV').value);
    if (!(n > 0) || n > 3000) return;
    if (n > g.bal) return toast(`あと${n - g.bal}pt 足りません`);
    g.bal -= n;
    saveP();
    cupPut(x, c, { v: (+e?.v || 0) + n });
    cnt('give', n);
    toast(`${n}pt 募金しました。ありがとう！`);
    renderSide();
  } else if (c.k === 'num') {
    const n = Math.round(+f.querySelector('#cpV').value * 1000) / 1000;
    if (!Number.isFinite(n) || n < 0 || n > 999999999) return;
    cupPut(x, c, { v: n });
    toast('記録しました');
  } else if (c.k === 'vote') {
    const u = f.querySelector('[name=cpV]:checked')?.value;
    if (!u || u === me) return;
    cupPut(x, c, { to: u });
    toast('投票しました');
  }
  renderMain();
});

/* ---------- LEVEL: titles, goals and rewards without an end ----------
   Clearing goals raises the level, and every level is a title one can wear. Goals carry a level themselves: all those up to one's
   own level are open, whatever title is worn. After the thirty names a new round begins (真・…), and goals go on by formula. */
const LV = [
  '見習いプレイヤー',
  'ルーキー',
  'かけだし冒険者',
  'たまり場の新星',
  'いつものメンバー',
  'ムードメーカー',
  'お調子もの',
  '頼れる仲間',
  '寄り道の達人',
  '一人前のゲーマー',
  '連携の名手',
  '笑いの司令塔',
  '歴戦の勇者',
  '作戦隊長',
  'たまり場の顔',
  '幸運の持ち主',
  '不屈の挑戦者',
  '神プレイ量産機',
  '伝説のプレイヤー',
  '殿堂入り',
  '黄金のコントローラー',
  '竜を従える者',
  '時を忘れし者',
  '星をわたる者',
  '無敗の帝王',
  '奇跡を起こす者',
  'ゲームの神に愛された者',
  '世界の主人公',
  '創世の伝説',
  'たまり場の神',
];
const LVP = ['', '真・', '極・', '超・', '天・', '幻・', '覇・', '聖・', '龍・', '零・'];
const lvName = n => {
  const r = Math.floor((n - 1) / LV.length);
  return (LVP[r] ?? `∞${r - LVP.length + 1}・`) + LV[(n - 1) % LV.length];
};
/* kind: [goal in words, [ten steps], value when it is not a plain counter, true if it has an end] */
const hrs = n => (n >= 60 ? ((n / 60) % 1 ? mins(n) : n / 60 + '時間') : n + '分');
const ACH = {
  msg: [n => `メッセージを${n}回送る`, [10, 50, 150, 400, 1000, 2000, 4000, 7000, 12000, 20000]],
  file: [n => `写真やファイルを${n}回送る`, [1, 3, 10, 25, 50, 100, 200, 350, 500, 800]],
  call: [n => `通話に${n}回入る`, [1, 3, 10, 25, 50, 100, 200, 350, 500, 800]],
  days: [n => `${n}日ひらく`, [1, 3, 7, 14, 30, 60, 100, 180, 270, 365]],
  react: [n => `リアクションを${n}回つける`, [3, 10, 30, 80, 200, 400, 800, 1500, 2500, 4000]],
  stp: [n => `スタンプを${n}回送る`, [3, 10, 30, 80, 150, 300, 500, 800, 1200, 2000]],
  gacha: [n => `ガチャを${n}回まわす`, [1, 10, 30, 80, 150, 300, 500, 800, 1200, 2000]],
  mg: [n => `ミニゲームを${n}回あそぶ`, [1, 5, 20, 50, 120, 250, 450, 700, 1000, 1500]],
  let: [n => `手紙を${n}通送る`, [1, 3, 8, 15, 30, 50, 80, 120, 180, 250]],
  vote: [n => `投票を${n}回する`, [1, 3, 10, 20, 40, 70, 110, 160, 220, 300]],
  dice: [n => `サイコロを${n}回ふる`, [1, 5, 20, 50, 100, 200, 350, 500, 750, 1000]],
  plan: [n => `約束に${n}回かかわる`, [1, 3, 8, 15, 30, 50, 80, 120, 180, 250]],
  coll: [n => `アイテムを${n}種類あつめる`, [3, 8, 15, 30, 50, 75, 100, 130, 160, 190], () => COLL.filter(has).length, true],
  win: [n => `対戦で${n}回勝つ`, [1, 3, 10, 25, 50, 100, 180, 300, 450, 600]],
  smax: [n => `${n}日続けてひらく`, [2, 3, 5, 7, 14, 21, 30, 60, 100, 180], g => Math.max(g.c.smax || 0, g.streak || 0)],
  earn: [n => `ptを合計${n}かせぐ`, [100, 300, 800, 2000, 4000, 7000, 12000, 18000, 28000, 40000]],
  cmin: [n => `合計${hrs(n)}通話する`, [10, 60, 300, 600, 1500, 3000, 6000, 12000, 20000, 30000]],
  run: [n => `カートリッジ・ランで${n}点`, [100, 300, 600, 1000, 1500, 2000, 3000, 4000, 5500, 7000], g => g.hi?.run || 0],
  shop: [n => `みんなのお店で${n}回売り買いする`, [1, 3, 6, 10, 18, 30, 45, 65, 90, 120]],
  bud: [
    n => `相棒と合計${n}なかよくなる`,
    [5, 20, 60, 150, 300, 600, 1000, 1600, 2400, 3500],
    g => Object.values(g.bf || {}).reduce((a, n) => a + (+n || 0), 0),
  ],
  friends: [n => `友達が${n}人になる`, [1, 2, 3, 4, 5, 6, 8, 10, 12, 15], () => P.friends.length, true],
  cup: [n => `大会のごほうびを${n}回受け取る`, [1, 2, 4, 7, 12, 18, 26, 36, 50, 70]],
  play: [n => `ゲームを合計${hrs(n)}プレイする`, [30, 60, 180, 360, 600, 1200, 2400, 3600, 6000, 9000]],
  stack: [n => `カプセルタワーで${n}点`, [3, 6, 10, 15, 20, 26, 33, 40, 50, 60], g => g.hi?.stack || 0],
  give: [n => `合計${n}pt募金する`, [10, 50, 150, 300, 600, 1000, 2000, 3500, 6000, 10000]],
  cupw: [n => `大会で${n}回優勝する`, [1, 2, 3, 5, 8, 12, 17, 23, 30, 40]],
  morn: [n => `朝5〜9時に${n}回メッセージを送る`, [1, 5, 15, 40, 80, 150, 300, 500, 800, 1200]],
};
const AK = Object.keys(ACH),
  APT = [10, 15, 25, 40, 60, 90, 130, 180, 250, 350];
/* the size of step i, going on past the tenth */
function achNeed(k, i) {
  const [, t, , end] = ACH[k];
  if (k === 'coll' && t[i] > COLL.length) return i && t[i - 1] >= COLL.length ? 0 : COLL.length;
  if (i < t.length) return t[i];
  if (end) return 0;
  const n = t[t.length - 1] * 1.5 ** (i - t.length + 1),
    p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
}
const achLv = (k, i) => 1 + 3 * i + (AK.indexOf(k) % 3),
  achPt = i => APT[i] || Math.min(1000, 350 + 50 * (i - 9));
const achVal = k => {
  const g = G();
  return ACH[k][2] ? ACH[k][2](g) : g.c[k] || 0;
};
const achNext = k => {
  const i = G().ach[k] || 0,
    need = achNeed(k, i);
  return need ? { i, need, pt: achPt(i), lv: achLv(k, i) } : null;
};
const cleared = () => AK.reduce((n, k) => n + (G().ach[k] || 0), 0);
const lvNeed = n => (n === 2 ? 3 : 5 * (n - 1)); // goals cleared to be level n; the first step is short
const levelNow = () => {
  const c = cleared();
  return c < 3 ? 1 : Math.max(2, 1 + Math.floor(c / 5));
};
const achDone = k => {
  const a = achNext(k);
  return !!a && a.lv <= levelNow() && achVal(k) >= a.need;
};
/* counted deeds that are not announced through track() */
function cnt(ev, n = 1) {
  const g = G();
  rollDay();
  g.c[ev] = (g.c[ev] || 0) + n;
  g.d[ev] = (g.d[ev] || 0) + n;
  saveP();
}

/* --- today's goals: more of them, and bigger, at a higher level; fixed for the day --- */
const DAILY = {
  msg: [n => `メッセージを${n}回送る`, 5, 10],
  react: [n => `リアクションを${n}回つける`, 3, 10],
  stamp: [n => `スタンプを${n}回送る`, 3, 10],
  dice: [n => `サイコロを${n}回ふる`, 1, 5],
  call: [n => `通話に${n}回入る`, 1, 15],
  plan: [n => `約束を立てるか、返事をする（${n}回）`, 1, 15],
  vote: [n => `投票するか、投票をつくる（${n}回）`, 1, 10],
  gacha: [n => `ガチャを${n}回まわす`, 1, 10],
  mg: [n => `ミニゲームを${n}回あそぶ`, 1, 10],
  let: [n => `手紙を${n}通送る`, 1, 15],
  file: [n => `写真やファイルを${n}回送る`, 1, 10],
  pat: [n => `相棒を${n}回なでる`, 3, 10],
};
const dayLv = () => G().dl || 1;
const dayNeed = k => {
    const l = Math.min(60, dayLv()),
      b = DAILY[k][1];
    if (k === 'call' || k === 'plan' || k === 'let' || k === 'vote') return b;
    return b > 1 ? Math.min(k === 'pat' ? 10 : 999, Math.ceil(b * (1 + l / 15))) : 1 + Math.floor(l / 20);
  },
  dayPt = k => Math.round((DAILY[k][2] * (1 + Math.min(60, dayLv()) / 12)) / 5) * 5;
const todays = () => {
  const ks = Object.keys(DAILY).filter(k => k !== 'pat' || cleanEq(P.g?.eq).p || (G().d.pat || 0) > 0);
  return pickN(ks, Math.min(8, 3 + Math.floor(dayLv() / 6)), dayKey());
};

/* --- rewards for a new title; the special ones are found nowhere else --- */
const LVI = {
  5: ['bb_lv5', BB, '冒険者の吹き出し', 'R'],
  10: ['fr_lv10', FR_, '白銀の輪', 'R'],
  15: ['nm_lv15', NM, '夜明けの名前', 'R'],
  20: ['fr_lv20', FR_, '王者の輪', 'S'],
  25: ['bb_lv25', BB, '竜の吹き出し', 'S'],
  30: ['fr_lv30', FR_, '神の輪', 'S'],
  45: ['nm_lv45', NM, '真・神の名前', 'S'],
  60: ['bb_lv60', BB, '極・星空の吹き出し', 'S'],
};
for (const [k, o, n, q] of Object.values(LVI)) {
  o[k] = [q, n];
  if (o === NM) EX[k] = o[k];
  COLL.push(k);
  Object.defineProperty(SE, k, { value: 'level' }); // never in the shop, the capsules or the season sets
}
const lvReward = n => ({
  pt: Math.min(500, n * 10),
  tk: n % 5 === 0,
  k: LVI[n]?.[0] || '',
  fx: n % 3 === 0 && !LVI[n] ? Object.keys(FX).filter(k => !seaOf(k))[hash('lv' + n) % 8] : '',
});
/* new levels hand out their rewards once each, also those reached on another device */
function lvUp(won) {
  const g = G(),
    now = levelNow(),
    from = g.lv || 1;
  for (let n = from + 1; n <= now; n++) {
    const r = lvReward(n);
    g.lv = n;
    g.bal += r.pt;
    won.pt += r.pt;
    if (r.tk) {
      giveTicket('lv' + n, 'LEVEL.' + n);
      won.tk++;
    }
    if (r.k && !has(r.k)) {
      setItem(r.k, 1);
      won.it.push(r.k);
    }
    if (r.fx) {
      setItem(r.fx, (g.items[r.fx] || 0) + 2);
      won.it.push(r.fx);
    }
    won.lv = n;
    if (n % 30 === 0 && n / 30 <= Object.keys(AB).length) won.ab = 1;
  }
  if (won.lv && !g.eq.tm) {
    g.eq.ti = now;
    g.equ = Date.now();
    sayEq();
  }
}
const sayEq = () => {
  for (const s of links()) s.prof?.set(p => ({ ...p, eq: cleanEq(G().eq) })).catch(() => {});
};
/* k: one goal, or 'all' for everything that is ready */
function achTake(k) {
  const g = G(),
    won = { pt: 0, tk: 0, it: [], lv: 0, n: 0 };
  for (let go = true, z = 0; go && z < 500; z++) {
    go = false;
    for (const i of k === 'all' ? AK : Object.hasOwn(ACH, k) ? [k] : []) {
      if (!achDone(i)) continue;
      const a = achNext(i);
      g.ach[i] = a.i + 1;
      pay(a.pt);
      won.pt += a.pt;
      won.n++;
      lvUp(won);
      go = k === 'all';
    }
  }
  if (!won.n) return;
  saveP();
  beep(784, won.lv ? 5 : 3);
  if (won.lv) lvPop(won);
  else toast(`+${won.pt}pt もらった！`);
  renderSide();
  renderMain();
}
function lvPop(w) {
  playFx('fx_fire');
  const c = [wonPt(w.pt)];
  if (w.ab)
    c.push(
      `<div class="pic"><b class="lvn">★</b></div><b>固有能力「${AB[abMine().at(-1)][0]}」</b><span class="mute">${AB[abMine().at(-1)][1]}</span>`,
    );
  if (w.tk) c.push(wonTk() + (w.tk > 1 ? `<b>×${w.tk}</b>` : ''));
  for (const k of w.it.slice(0, 8))
    c.push(wonIt(k) + (FX[k] ? '<span class="mute">2個</span>' : '<span class="mute">称号の限定アイテム</span>'));
  pop(
    'LEVEL UP！',
    `<div class="lvb"><div class="lvn">LEVEL.${w.lv}</div><b>${esc(lvName(w.lv))}</b><p style="margin:6px 0 0">新しい称号と、新しい目標が手に入りました！</p></div><div class="its" style="margin-top:14px">${c.map((h, i) => `<div class="pop" style="animation-delay:${0.15 + i * 0.12}s"><div class="it">${h}</div></div>`).join('')}</div><button class="go wide" data-act="lvGo" style="margin-top:12px">称号をえらぶ</button>`,
    'lv',
  );
}

/* --- screens --- */
const lvBand = n => Math.min(6, Math.floor((n - 1) / 5));
const lvHTML = n => `<span class="lvt lv${n > 30 ? 6 : lvBand(n)}"><i>LEVEL.${n}</i> ${esc(lvName(n))}</span>`;
const lvTag = id => {
  const n = eqOf(id).ti;
  return n ? lvHTML(n) : '';
};
function levelCard() {
  const n = levelNow(),
    c = cleared() - lvNeed(n),
    all = lvNeed(n + 1) - lvNeed(n),
    r = lvReward(n + 1);
  return `<div class="card lvc"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div><div class="lvn">LEVEL.${n}</div><b>${esc(lvName(n))}</b></div><button data-act="lvGo">称号をえらぶ</button></div><div class="meter"><i style="width:${(c / all) * 100}%"></i></div><p class="mute" style="margin:0">あと${all - c}個 目標をクリアすると LEVEL.${n + 1}「${esc(lvName(n + 1))}」<br>ごほうび：${r.pt}pt${r.tk ? '・商品券' : ''}${r.k ? '・<b>' + esc(itemName(r.k)) + '（限定）</b>' : ''}${(n + 1) % 30 === 0 ? '・<b>固有能力</b>' : ''}${r.fx ? '・' + esc(itemName(r.fx)) + ' 2個' : ''}</p></div>`;
}
function goalCard() {
  const n = levelNow(),
    a = AK.map(k => ({ k, a: achNext(k), v: achVal(k) })).filter(e => e.a),
    on = a.filter(e => e.a.lv <= n).sort((x, y) => Math.min(1, y.v / y.a.need) - Math.min(1, x.v / x.a.need)),
    off = a.filter(e => e.a.lv > n).sort((x, y) => x.a.lv - y.a.lv),
    ready = on.filter(e => e.v >= e.a.need).length;
  return `<div class="card"><h3>LEVEL.${n} までの目標（${on.length}）</h3><p class="mute" style="margin-top:0">持っている中で、いちばん強い称号のレベルまでの目標が出ます。クリアした数 ${cleared()}個。</p>${ready > 1 ? `<button class="go wide" data-act="lvAll" style="margin-bottom:8px">${ready}個まとめて受け取る</button>` : ''}${on
    .map(e =>
      meterRow(`<span class="glv">LEVEL.${e.a.lv}</span> ${ACH[e.k][0](e.a.need)}`, e.v, e.a.need, e.a.pt, 'a:' + e.k, false),
    )
    .join('')}
  ${off.length ? `<details><summary>レベルが上がると出る目標（${off.length}）</summary>${off.map(e => `<div class="gl off"><b style="flex:1"><span class="glv">LEVEL.${e.a.lv}</span> ${ACH[e.k][0](e.a.need)}</b><span class="mute">${e.a.pt}pt</span></div>`).join('')}</details>` : ''}</div>`;
}
function titlesHTML() {
  const g = G(),
    n = levelNow(),
    cur = cleanEq(g.eq).ti || 0,
    top = Math.max(30, Math.ceil((n + 1) / 30) * 30);
  const row = i => {
    const own = i <= n,
      r = lvReward(i);
    return `<div class="gl ${own ? '' : 'off'}"><div style="flex:1 1 190px">${own || i === n + 1 ? lvHTML(i) : `<span class="lvt"><i>LEVEL.${i}</i> ？？？</span>`}<br><span class="mute">${i === 1 ? 'はじめから' : `ごほうび ${r.pt}pt${r.tk ? '・商品券' : ''}${r.k ? '・' + esc(itemName(r.k)) + '（限定）' : ''}${r.fx ? '・演出2個' : ''}`}</span></div>${own ? `<button class="${cur === i ? '' : 'go'}" data-act="lvSet" data-n="${i}">${cur === i ? '✓ 使用中' : '付ける'}</button>` : `<span class="mute">目標 ${lvNeed(i)}個</span>`}</div>`;
  };
  const ids = Array.from({ length: top }, (_, i) => i + 1);
  return `${levelCard()}${abCard()}<div class="card"><h3>名前の横に付ける称号</h3><div style="margin-bottom:10px">${cur ? lvHTML(cur) : '<span class="mute">付けていません</span>'}</div><div class="row"><button class="${g.eq.tm ? '' : 'go'}" data-act="lvSet" data-n="auto">${g.eq.tm ? '' : '✓ '}いちばん強いのを自動で</button><button data-act="lvSet" data-n="0">付けない</button></div><p class="mute" style="margin-bottom:0">弱い称号を付けても、目標は減りません。</p></div>
  <div class="card"><h3>手に入れた称号（${n}）</h3>${ids
    .filter(i => i <= n)
    .reverse()
    .map(row)
    .join('')}</div>
  <div class="card"><h3>これからの称号</h3>${ids
    .filter(i => i > n)
    .map(row)
    .join('')}<p class="mute" style="margin-bottom:0">LEVEL.${top} の先も、ずっと続きます。</p></div>`;
}
function lvSet(v) {
  const g = G(),
    n = v === 'auto' ? levelNow() : Math.floor(+v);
  if (!(n >= 0) || n > levelNow()) return;
  g.eq.ti = n;
  g.eq.tm = v === 'auto' ? 0 : 1;
  g.equ = Date.now();
  saveP();
  sayEq();
  toast(n ? `「LEVEL.${n} ${lvName(n)}」を付けました` : '称号を外しました');
  renderSide();
  renderMain();
}
let erAt = 0;
/* someone from before levels existed, or a newcomer, wears the first title from the start */
setInterval(() => {
  if (!me || !P.name || bye) return;
  const g = G();
  /* what one has earned so far is shown in the ranking; told to the others now and then */
  if ((g.c.earn || 0) !== (g.eq.er || 0) && (Date.now() - erAt > 60e3 || !g.eq.er)) {
    erAt = Date.now();
    g.eq.er = Math.floor(g.c.earn || 0);
    sayEq();
  }
  if (g.eq.ti === undefined && !g.eq.tm) {
    g.eq.ti = levelNow();
    g.lv = g.lv || 1;
    g.equ = Date.now();
    saveP();
    sayEq();
    if (X && V.view === 'chat') renderAll();
  }
}, 5000);

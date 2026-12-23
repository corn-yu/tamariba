/* ---------- letters and presents ---------- */
const GPT = [10, 30, 50, 100],
  giftOk = g =>
    g && typeof g === 'object' && (GPT.includes(g.pt) || (typeof g.k === 'string' && (FX[g.k] || COLL.includes(g.k))));
const giftName = g => (g.pt ? g.pt + 'pt' : itemName(g.k));
const letSt = m => {
  const r = own(m.react, m.to);
  return Array.isArray(r) ? r : [];
};
const letMine = m => (X.dm ? m.by !== me : !m.to || m.to === me);
function letPop() {
  const to = X.dm
      ? `<p><b>${esc(nameOf(X.uid))}</b> への手紙</p>`
      : `<label class="fl2">だれに？<select id="leTo"><option value="">みんなへ（プレゼントなし）</option>${members()
          .filter(u => u !== me)
          .map(u => `<option value="${esc(u)}">${esc(nameOf(u))}（DMで届きます）</option>`)
          .join('')}</select></label>`,
    b = G().bal;
  const lts = ['', ...Object.keys(LT).filter(has)],
    it = [...Object.keys(FX), ...COLL].filter(inSeason);
  const grp = (n, f) => {
    const a = it.filter(f);
    a.sort((x, y) => !!seaOf(y) - !!seaOf(x));
    return a.length
      ? `<optgroup label="${n}">${a.map(k => `<option value="k:${k}" ${price(k) > b ? 'disabled' : ''}>${esc(itemName(k))}（${price(k)}pt）</option>`).join('')}</optgroup>`
      : '';
  };
  pop(
    '手紙を書く',
    `<form id="letForm">${to}<div class="row" style="gap:6px;margin-bottom:10px">${lts.map((k, i) => `<label class="ltp ${k || 'lt_plain'}"><input type="radio" name="lt" value="${k}" ${i ? '' : 'checked'}><span>${k ? LT[k][1].replace('の便箋', '') : 'ふつう'}</span></label>`).join('')}</div>
  <textarea id="leTx" rows="6" maxlength="600" placeholder="ここに書く" aria-label="手紙の本文" required></textarea>
  <label class="fl2">プレゼント<select id="leGi"><option value="">なし</option><optgroup label="ptを贈る">${GPT.map(n => `<option value="p:${n}" ${n > b ? 'disabled' : ''}>${n}pt</option>`).join('')}</optgroup>${grp('相棒', k => PT[k])}${grp('動く文字', k => TX[k])}${grp('名前・輪・吹き出し', k => NM[k] || FR_[k] || BB[k])}${grp('便箋・帽子', k => LT[k] || HT[k])}${grp('スタンプ', k => ST[k])}${grp('演出', k => FX[k])}</select></label><p class="mute" style="margin:2px 0 8px">いま ${b}pt。アイテムは、その場で買って贈ります。相手が持っていたら、かわりにptが届きます。</p>
  <label class="fl2">いつ開けられる？<select id="leOd"><option value="0">すぐ</option><option value="1">あした</option><option value="7">1週間後</option><option value="30">30日後</option><option value="365">1年後</option></select></label>
  <button class="go wide" style="margin-top:12px">封をして送る</button></form>`,
    'let',
  );
  $('#leTx').focus();
}
function letSend() {
  const x0 = X,
    text = $('#leTx').value.trim().slice(0, 600),
    lt = document.querySelector('[name=lt]:checked')?.value || '',
    gi = $('#leGi').value,
    od = +$('#leOd').value,
    to = x0.dm ? x0.uid : $('#leTo').value;
  if (!text) return;
  const g = G();
  let gift = null,
    c = 0;
  if (gi) {
    if (!to) {
      toast('プレゼントは、送る相手を選んでください');
      return;
    }
    if (gi[0] === 'p') {
      c = +gi.slice(2);
      gift = { pt: c };
    } else {
      const k = gi.slice(2);
      c = price(k);
      gift = { k };
    }
    if (!giftOk(gift)) return;
    if (g.bal < c) {
      toast(`あと${c - g.bal}pt 足りません`);
      return;
    }
  }
  const x = to ? getDM(to, true) : x0;
  if (!x) return;
  if (x.dm && P.block.includes(x.uid)) {
    toast('ブロック中の相手には送れません');
    return;
  }
  if (!me) {
    toast('接続の準備中…');
    return;
  }
  let at = 0;
  if (od) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + od);
    at = d.getTime();
  }
  g.bal -= c;
  saveP();
  popX();
  post(
    { kind: 'letter', text, ...(lt ? { lt } : {}), ...(to ? { to } : {}), ...(gift ? { gift } : {}), ...(at ? { od: at } : {}) },
    x,
  );
  track('let');
  beep(660, 3);
  if (x !== x0) open(x, 'chat', 'dm');
  toast('手紙を送りました');
}
const ENVL = `<svg viewBox="0 0 120 84" aria-hidden="true"><rect x="4" y="8" width="112" height="72" rx="8" fill="#fff6e3" stroke="#2a1730" stroke-width="4"/><path d="M6 14l54 40 54-40" fill="#ffe9c2" stroke="#2a1730" stroke-width="4" stroke-linejoin="round"/><path d="M60 62Q42 48 48 40q6-6 12 3q6-9 12-3q6 8-12 22z" fill="#ff4f6d" stroke="#2a1730" stroke-width="3"/></svg>`;
function letHTML(m) {
  const st = letSt(m),
    mine = m.by === me,
    op = st.includes('open'),
    lock = +m.od > Date.now(),
    g = giftOk(m.gift);
  return `<button class="env ${op ? 'opd' : ''}" data-act="letOpen" data-id="${esc(m.id)}"><span class="ev">${ENVL}</span><span><b>${lock ? `${esc(fmt(+m.od).split(' ')[0])} に開けられる手紙` : mine ? '送った手紙' : op || (!m.to && V.letR?.has(m.id)) ? 'もう一度読む' : '手紙が届いています'}</b>${g ? `<small>プレゼント付き${st.includes('got') ? '（受け取り済み）' : ''}</small>` : ''}${mine && m.to ? `<small>${op ? '読まれました' : 'まだ開けられていません'}</small>` : ''}</span></button>`;
}
function letOpen(id) {
  const m = D.msgs[id];
  if (!m || m.kind !== 'letter') return;
  const mine = m.by === me;
  if (!mine && !letMine(m)) return;
  if (!mine && +m.od > Date.now()) {
    toast('まだ開けられません。' + until(+m.od) + 'です');
    return;
  }
  (V.letR = V.letR || new Set()).add(id);
  const st = letSt(m);
  if (!mine && m.to && !st.includes('open')) {
    setOwn('msgs', id, 'react', [...st, 'open']);
    beep(523, 3);
  }
  letShow(D.msgs[id]);
}
function letShow(m) {
  const mine = m.by === me,
    g = giftOk(m.gift) ? m.gift : null,
    got = !!G().gf?.[m.id] || letSt(m).includes('got');
  pop(
    '手紙',
    `<div class="paper ${LT[m.lt] ? m.lt : 'lt_plain'}"><div class="ptx">${richText({ text: m.text })}</div><p style="text-align:end;margin:14px 0 0">${esc(nameOf(m.by))}より</p></div>${g ? `<div class="gbx ${got || mine ? 'opn' : ''}"><div class="it r${rar(g.k) || ''}" style="max-width:200px;margin:0 auto"><div class="pic">${g.pt ? `<b class="coin" style="color:var(--acc);font-size:40px">${g.pt}<small>pt</small></b>` : thumb(g.k)}</div><b>${esc(giftName(g))}</b>${mine ? `<span class="mute">${got ? '受け取ってくれました' : 'まだ受け取られていません'}</span>` : got ? '<span class="mute">受け取り済み</span>' : `<button class="go" data-act="letGet" data-id="${esc(m.id)}">受け取る</button>`}</div></div>` : ''}`,
    'let1',
  );
}
function letGet(id) {
  const m = D.msgs[id],
    g = G();
  if (
    !m ||
    m.by === me ||
    !letMine(m) ||
    m.to !== me ||
    !giftOk(m.gift) ||
    +m.od > Date.now() ||
    g.gf?.[id] ||
    letSt(m).includes('got')
  )
    return;
  rollDay();
  const v = m.gift.pt || price(m.gift.k);
  if ((g.d.gin || 0) + v > 1500) {
    toast('きょう受け取れる量の上限です。あした受け取ってください');
    return;
  }
  g.d.gin = (g.d.gin || 0) + v;
  g.gf = g.gf || {};
  g.gf[id] = 1;
  const k = m.gift.k;
  let t;
  if (m.gift.pt) {
    g.bal += m.gift.pt;
    t = m.gift.pt + 'pt を受け取った！';
  } else if (FX[k]) {
    g.items[k] = (g.items[k] || 0) + 1;
    g.fxu = Date.now();
    t = itemName(k) + ' を受け取った！';
  } else if (has(k)) {
    const b = Math.round(price(k) / 2);
    g.bal += b;
    t = `もう持っていたので、${b}pt を受け取った！`;
  } else {
    g.items[k] = 1;
    touchIt(k);
    t = itemName(k) + ' を受け取った！';
  }
  saveP();
  setOwn('msgs', id, 'react', [...new Set([...letSt(m), 'open', 'got'])]);
  playFx('fx_conf');
  beep(784, 4);
  toast(t);
  letShow(D.msgs[id]);
  renderTray();
}

const rar = k => (ST[k] || FR_[k] || BB[k] || EX[k] || [])[0];
const price = k => (TH[k] ? TH[k][1] : FX[k] ? FX[k][1] : RP[rar(k)] * (ST[k] || LT[k] ? 1 : PT[k] ? 2 : 1.5));
const itemName = k => (ST[k] ? '「' + ST[k][1] + '」' : (FR_[k] || BB[k] || EX[k] || [])[1] || (TH[k] || FX[k] || [''])[0]);
const COLL = [...Object.keys(ST), ...Object.keys(FR_), ...Object.keys(BB), ...Object.keys(EX)];
const inSeason = seaNow;

/* the stamp character: a little game cartridge with a joystick on its head */
function art(k, cap = true) {
  const d = Array.isArray(k) ? k : ST[k];
  if (!d) return '';
  const [, t, c, f, p] = d,
    o = '#2a1730',
    S = `stroke="${o}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  const eye = {
    smile: `<path d="M66 78q5-7 10 0M88 78q5-7 10 0" fill="none" ${S}/>`,
    joy: `<path d="M65 80q6-10 12 0M87 80q6-10 12 0" fill="none" ${S}/>`,
    sad: `<circle cx="71" cy="78" r="4" fill="${o}"/><circle cx="93" cy="78" r="4" fill="${o}"/><path d="M63 69l10-3M101 69l-10-3" ${S}/>`,
    flat: `<path d="M65 77h11M88 77h11" ${S}/>`,
    sleep: `<path d="M65 77q6 6 12 0M87 77q6 6 12 0" fill="none" ${S}/>`,
    angry: `<circle cx="71" cy="79" r="4" fill="${o}"/><circle cx="93" cy="79" r="4" fill="${o}"/><path d="M63 68l12 5M101 68l-12 5" ${S}/>`,
    wow: `<circle cx="71" cy="76" r="6" fill="${o}"/><circle cx="93" cy="76" r="6" fill="${o}"/><circle cx="73" cy="74" r="2" fill="#fff"/><circle cx="95" cy="74" r="2" fill="#fff"/>`,
    cry: `<path d="M65 76h12M87 76h12" ${S}/><path d="M69 80v14M95 80v14" stroke="#5bb8ff" stroke-width="5" stroke-linecap="round"/>`,
    dizzy: `<path d="M66 73l9 9M75 73l-9 9M89 73l9 9M98 73l-9 9" ${S}/>`,
    star: `<path d="M71 69l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1zM93 69l3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z" fill="${o}"/>`,
  }[f];
  const mouth =
    {
      joy: `<path d="M74 87h16q-2 11-8 11t-8-11z" fill="#ff6b7d" ${S}/>`,
      star: `<path d="M74 89h16q-2 10-8 10t-8-10z" fill="#ff6b7d" ${S}/>`,
      wow: `<ellipse cx="82" cy="93" rx="5" ry="6" fill="${o}"/>`,
      sad: `<path d="M76 95q6-6 12 0" fill="none" ${S}/>`,
      cry: `<path d="M76 95q6-6 12 0" fill="none" ${S}/>`,
      angry: `<path d="M75 93q7-5 14 0" fill="none" ${S}/>`,
      dizzy: `<path d="M74 93q4-5 8 0t8 0" fill="none" ${S}/>`,
      flat: `<path d="M77 92h10" ${S}/>`,
      sleep: `<ellipse cx="82" cy="92" rx="4" ry="3" fill="${o}"/>`,
    }[f] || `<path d="M75 88q7 8 14 0" fill="none" ${S}/>`;
  const back =
    {
      rays: `<g fill="#ffe27a">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path d="M82 78l-9-76h18z" transform="rotate(${a} 82 78)"/>`).join('')}</g>`,
      sun: '<circle cx="132" cy="30" r="17" fill="#ffd23f"/><path d="M132 4v-4M132 60v-4M106 30h-5M163 30h-5M113 11l-4-4M151 49l4 4" stroke="#ffb400" stroke-width="5"/>',
      moon: '<circle cx="126" cy="32" r="22" fill="#ffe9a3"/>',
      umbrella: `<path d="M26 40q56-60 112 0q-10-8-19 0q-9-8-18 0q-9-8-19 0q-9-8-18 0q-9-8-19 0q-9-8-19 0z" fill="#ff8fab" ${S}/>`,
    }[p] || '';
  const top =
    {
      crown: `<path d="M62 32l-3-22 12 10 11-15 11 15 12-10-3 22z" fill="#ffd23f" ${S}/>`,
      horns: `<path d="M54 46q-20-10-16-32q8 16 28 18zM110 46q20-10 16-32q-8 16-28 18z" fill="#f4e9d2" ${S}/>`,
      santa: `<path d="M52 42q8-40 48-32q14 4 18 20q-12-8-18-4l6 16z" fill="#e0303f" ${S}/><rect x="46" y="38" width="72" height="13" rx="6" fill="#fff" ${S}/><circle cx="120" cy="32" r="8" fill="#fff" ${S}/>`,
      pumpkin: `<path d="M82 14q-34-4-32 18q2 14 32 14t32-14q2-22-32-18z" fill="#ff9330" ${S}/><path d="M82 14v30M66 17q-6 14 2 27M98 17q6 14-2 27" fill="none" stroke="#c96412" stroke-width="3"/><path d="M82 14q0-10 8-11" fill="none" stroke="#3f7a3a" stroke-width="6" stroke-linecap="round"/>`,
      flower: `<g transform="translate(110 40)">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-9" rx="6" ry="9" fill="#ffd0e0" stroke="${o}" stroke-width="2.5" transform="rotate(${a})"/>`).join('')}<circle r="4" fill="#ffc93c"/></g>`,
      leaf: `<path d="M112 44q-4-24 18-30q8 22-10 32z" fill="#e8622c" ${S}/><path d="M112 48l14-26" ${S}/>`,
    }[p] || '';
  const side =
    {
      heart: '<path d="M134 62q-16-12-10-22q6-7 10 2q4-9 10-2q6 10-10 22z" fill="#ff4f6d"/>',
      sweat: '<path d="M124 48q-10 14 0 18q10-4 0-18z" fill="#6cc4ff"/>',
      zzz: `<g fill="none" stroke="#8aa0ff" stroke-width="4" stroke-linejoin="round"><path d="M118 44h13l-13 14h13"/><path d="M136 22h15l-15 16h15"/></g>`,
      wave: `<path d="M134 60q8 8 0 18M143 54q13 14 0 30" fill="none" stroke="#ffc93c" stroke-width="4" stroke-linecap="round"/>`,
      clock: `<circle cx="138" cy="46" r="14" fill="#fff" ${S}/><path d="M138 38v8l6 4" fill="none" ${S}/>`,
      bowl: `<path d="M116 100h38q-2 20-19 20t-19-20z" fill="#e0303f" ${S}/><path d="M118 99q17-18 34 0" fill="#fff" ${S}/>`,
      fire: '<path d="M20 112q-14-20 4-40q0 10 6 12q0-20 12-30q-2 18 6 28q6 18-6 30z" fill="#ff8a1f"/><path d="M144 112q14-20-4-40q0 10-6 12q0-20-12-30q2 18-6 28q-6 18 6 30z" fill="#ff8a1f"/>',
      rain: '<path d="M30 16v14M52 4v14M76 6v12M104 4v14M128 14v14M146 30v12M18 40v12" stroke="#6cc4ff" stroke-width="5" stroke-linecap="round"/>',
      bolt: '<path d="M138 26l-14 24h10l-6 20 20-26h-11l7-18z" fill="#ffd23f"/>',
      spark: '<path d="M136 26l4 11 11 4-11 4-4 11-4-11-11-4 11-4zM24 44l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffc93c"/>',
      confetti:
        '<g>' +
        [
          [18, 20, '#ffc93c'],
          [40, 8, '#5be37d'],
          [120, 10, '#5b7cff'],
          [146, 28, '#ff8fab'],
          [14, 58, '#5b7cff'],
          [150, 66, '#ffc93c'],
          [24, 96, '#ff8fab'],
          [146, 102, '#5be37d'],
        ]
          .map(
            ([x, y, c], i) =>
              `<rect x="${x}" y="${y}" width="9" height="13" rx="2" fill="${c}" transform="rotate(${i * 37} ${x} ${y})"/>`,
          )
          .join('') +
        '</g>',
      fan: `<path d="M136 96l-24-28q24-20 48 0z" fill="#ffd23f" ${S}/><path d="M136 96l-9-37M136 96l9-37" ${S}/>`,
    }[p] || '';
  const stick = ['crown', 'santa', 'pumpkin'].includes(p)
    ? ''
    : `<path d="M82 46V32" ${S}/><circle cx="82" cy="26" r="9" fill="#ff4f6d" ${S}/>`;
  const fs = Math.min(30, 150 / t.length);
  return `<svg viewBox="0 0 164 ${cap ? 164 : 136}" role="img" aria-label="${esc(t)}">${back}<path d="M58 118v12M106 118v12" stroke="${o}" stroke-width="10" stroke-linecap="round"/><path d="M36 84q-14 4-12 ${f === 'joy' || f === 'star' ? '-14' : '14'}M128 84q14 4 12 ${f === 'joy' || f === 'star' ? '-14' : '14'}" fill="none" ${S}/>${stick}<path d="M52 46h60q16 0 16 16v44q0 14-14 14h-8l-4-7H62l-4 7h-8q-14 0-14-14V62q0-16 16-16z" fill="${c}" ${S}/><rect x="52" y="60" width="60" height="44" rx="11" fill="#fffaf0" ${S}/><circle cx="60" cy="88" r="4.500" fill="#ffb3bf"/><circle cx="104" cy="88" r="4.500" fill="#ffb3bf"/>${eye}${mouth}${top}${side}${cap ? `<text x="82" y="${148 + fs * 0.3}" text-anchor="middle" font-family="'DotGothic16',sans-serif" font-size="${fs}" fill="${c}" stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${esc(t)}</text>` : ''}</svg>`;
}

/* wallet: lives only in this person's profile */
const G = () => {
  const g = (P.g = P.g || {
    bal: 0,
    items: {},
    eq: {},
    day: '',
    streak: 0,
    d: {},
    got: {},
    c: {},
    ach: {},
    wk: {},
    pity: 0,
    deco: true,
  });
  return g;
};
const dayKey = (d = new Date()) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const weekStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
};
const hash = s => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};
const pickN = (a, n, seed) => [...a].sort((x, y) => hash(seed + x) - hash(seed + y)).slice(0, n);
const has = k => (G().items[k] || 0) > 0;
function pay(n) {
  const g = G();
  g.bal += n;
  g.c.earn = (g.c.earn || 0) + n;
}
const DAILY = {
  msg: ['メッセージを5回送る', 5, 10],
  react: ['リアクションを3回つける', 3, 10],
  stamp: ['スタンプを3回送る', 3, 10],
  dice: ['サイコロをふる', 1, 5],
  call: ['通話に入る', 1, 15],
  plan: ['約束を立てるか、返事をする', 1, 15],
  vote: ['投票するか、投票をつくる', 1, 10],
  gacha: ['アイテムガチャを1回まわす', 1, 10],
  mg: ['ミニゲームを1回あそぶ', 1, 10],
};
const todays = () => pickN(Object.keys(DAILY), 3, dayKey());
const ACH = {
  msg: [
    'メッセージの達人',
    [
      [50, 30],
      [300, 80],
      [1000, 200],
    ],
    '回送った',
  ],
  friends: [
    '友達の輪',
    [
      [1, 20],
      [3, 50],
      [10, 150],
    ],
    '人と友達',
  ],
  days: [
    '毎日の習慣',
    [
      [3, 20],
      [14, 80],
      [60, 250],
    ],
    '日ひらいた',
  ],
  plan: [
    '約束の人',
    [
      [3, 40],
      [15, 120],
    ],
    '回参加',
  ],
  call: [
    'おしゃべり好き',
    [
      [3, 30],
      [30, 120],
    ],
    '回通話',
  ],
  coll: [
    'コレクター',
    [
      [5, 40],
      [15, 100],
      [100, 500],
    ],
    '種類あつめた',
  ],
  gacha: [
    'ガチャ名人',
    [
      [10, 40],
      [100, 150],
    ],
    '回まわした',
  ],
  mg: [
    'ゲーム好き',
    [
      [5, 30],
      [30, 100],
      [100, 250],
    ],
    '回あそんだ',
  ],
  let: [
    '手紙の人',
    [
      [1, 20],
      [10, 80],
      [50, 200],
    ],
    '通送った',
  ],
  win: [
    '対戦の王者',
    [
      [1, 20],
      [10, 100],
      [50, 300],
    ],
    '勝した',
  ],
};
const achVal = k => {
  const c = G().c;
  return k === 'friends' ? P.friends.length : k === 'coll' ? COLL.filter(has).length : c[k] || 0;
};
const achNext = k => {
  const i = G().ach[k] || 0;
  return ACH[k][1][i] ? { i, need: ACH[k][1][i][0], pt: ACH[k][1][i][1] } : null;
};
function rollDay() {
  const g = G(),
    t = dayKey();
  if (!P.name || g.day === t) return;
  if (!g.seeded) {
    g.seeded = true;
    const n = [...S.values()].reduce((a, s) => {
      const D0 = D;
      D = s.D;
      const v = me ? stats(me).pts : 0;
      D = D0;
      return a + v;
    }, 0);
    g.bal += 50 + Math.min(600, n);
    g.c.msg =
      (g.c.msg || 0) +
      Math.min(
        1000,
        [...S.values()].reduce((a, s) => a + liveIn(s, 'msgs').filter(m => m.by === me).length, 0),
      );
  }
  const y = new Date();
  y.setDate(y.getDate() - 1);
  g.streak = g.day === dayKey(y) ? g.streak + 1 : 1;
  g.day = t;
  g.d = {};
  g.got = {};
  g.c.days = (g.c.days || 0) + 1;
  const b = Math.min(30, 8 + g.streak * 2);
  pay(b);
  saveP();
  toast(`きょうのボーナス +${b}pt（${g.streak}日連続）`);
  if (X) renderRail();
}
function track(ev) {
  const g = G();
  rollDay();
  moAdd(ev === 'stamp' ? 'msg' : ev);
  g.d[ev] = (g.d[ev] || 0) + 1;
  if (ev === 'msg' || ev === 'stamp') {
    g.c.msg = (g.c.msg || 0) + 1;
    if ((g.d.msg || 0) + (g.d.stamp || 0) <= 30) pay(golden() ? 2 : 1);
  } else g.c[ev] = (g.c[ev] || 0) + 1;
  if (DAILY[ev] && todays().includes(ev) && g.d[ev] === DAILY[ev][1]) toast('目標クリア！「目標」で受け取ってね');
  saveP();
  if (X) renderRail();
}
/* the week's goal is shared: everyone in the hangout adds to the same bar */
function weekly(s) {
  const w = weekStart(),
    n = liveIn(s, 'msgs').filter(m => m.kind !== 'system' && m.at >= w).length,
    p = liveIn(s, 'plans').filter(p => p.ts >= w && Object.values(p.done || {}).filter(e => e && e.v).length >= 2).length;
  const mem = Math.max(2, Object.values(s.D.people).filter(p => p.seen >= w).length),
    need = Math.min(400, 40 * mem);
  return [
    { k: 'm', t: `みんなで${need}回メッセージを送る`, v: n, need, pt: 30 },
    { k: 'p', t: '2人以上が参加した約束を1回', v: p, need: 1, pt: 40 },
  ].map(q => ({ ...q, id: s.info.code + q.k + w }));
}
function claimable() {
  const g = G();
  let n = todays().filter(k => (g.d[k] || 0) >= DAILY[k][1] && !g.got[k]).length;
  for (const k in ACH) {
    const a = achNext(k);
    if (a && achVal(k) >= a.need) n++;
  }
  for (const s of S.values()) n += weekly(s).filter(q => q.v >= q.need && !g.wk[q.id]).length;
  return n + cupTodo() + prizes().filter(q => !g.wk[q.id]).length;
}
function claim(k) {
  const g = G();
  let pt = 0;
  if (k.startsWith('d:')) {
    const i = k.slice(2);
    if (todays().includes(i) && (g.d[i] || 0) >= DAILY[i][1] && !g.got[i]) {
      g.got[i] = 1;
      pt = DAILY[i][2];
    }
  } else if (k.startsWith('a:')) {
    const i = k.slice(2),
      a = ACH[i] && achNext(i);
    if (a && achVal(i) >= a.need) {
      g.ach[i] = a.i + 1;
      pt = a.pt;
    }
  } else
    for (const s of S.values()) {
      const q = weekly(s).find(q => 'w:' + q.id === k);
      if (q && q.v >= q.need && !g.wk[q.id]) {
        g.wk[q.id] = 1;
        const ks = Object.keys(g.wk);
        if (ks.length > 150) delete g.wk[ks[0]];
        pt = q.pt;
      }
    }
  for (const q of prizes())
    if ('w:' + q.id === k && !g.wk[q.id]) {
      g.wk[q.id] = 1;
      if (q.big) once('cupb' + q.w);
      if (q.big && q.first && once('cupw' + q.w)) giveTicket('cup' + q.w, '週の大会 優勝');
      pt = q.pt;
    }
  if (pt) {
    pay(pt);
    saveP();
    beep(784, 3);
    toast(`+${pt}pt もらった！`);
    renderSide();
    renderMain();
  }
}
const shopToday = () =>
  pickN(
    COLL.filter(k => !seaOf(k)),
    12,
    'shop' + dayKey(),
  );
function buy(k) {
  const g = G(),
    c = price(k);
  if (!inSeason(k)) return;
  if (!FX[k] && has(k)) return;
  if (g.bal < c) {
    toast(`あと${c - g.bal}pt 足りません`);
    return;
  }
  g.bal -= c;
  g.items[k] = (g.items[k] || 0) + 1;
  if (FX[k]) g.fxu = Date.now();
  touchIt(k);
  saveP();
  beep(660, 2);
  toast(itemName(k) + ' を手に入れた！');
  renderSide();
  renderMain();
}
/* odds are shown on screen; a duplicate gives points back, and the 50th try without an ultra rare is one */
const ODDS = { N: 70, R: 25, S: 5 };
let pulls = null,
  spinning = false;
function drawOne(min) {
  const g = G(),
    r = crypto.getRandomValues(new Uint32Array(2)),
    x = (r[0] / 4294967296) * 100;
  let q = x < ODDS.S ? 'S' : x < ODDS.S + ODDS.R ? 'R' : 'N';
  if (min && q === 'N') q = 'R';
  g.pity++;
  if (g.pity >= 50) q = 'S';
  if (q === 'S') g.pity = 0;
  const pool = COLL.flatMap(k => (rar(k) === q && inSeason(k) ? (seaOf(k) ? [k, k] : [k]) : [])),
    k = pool[r[1] % pool.length],
    dup = has(k);
  if (dup) g.bal += RB[q];
  else g.items[k] = 1;
  touchIt(k);
  return { k, q, dup };
}
function gacha(n) {
  const g = G(),
    c = n === 10 ? 270 : 30;
  if (spinning) return;
  if (g.bal < c) {
    toast(`あと${c - g.bal}pt 足りません`);
    return;
  }
  spinning = true;
  g.bal -= c;
  const out = [];
  for (let i = 0; i < n; i++) out.push(drawOne(n === 10 && i === 9 && !out.some(o => o.q !== 'N')));
  g.c.gacha = (g.c.gacha || 0) + n - 1;
  track('gacha');
  pulls = null;
  renderMain();
  $('.gm')?.classList.add('go');
  beep(440, 2);
  setTimeout(
    () => {
      spinning = false;
      pulls = out;
      beep(out.some(o => o.q === 'S') ? 988 : 784, out.some(o => o.q === 'S') ? 5 : 2);
      if (X === FUN) {
        renderSide();
        renderMain();
      }
      if (out.some(o => o.q === 'S')) playFx('fx_conf');
    },
    calm() ? 50 : 1100,
  );
}

/* what others can see: ring and bubble */
const cleanEq = e => ({
  f: e && FR_[e.f] ? e.f : '',
  b: e && BB[e.b] ? e.b : '',
  ...(e && PT[e.p] ? { p: e.p } : {}),
  ...(e && NM[e.n] ? { n: e.n } : {}),
});
function eqOf(id) {
  if (id === me) return cleanEq(P.g?.eq);
  let b = null;
  for (const c of links()) {
    const p = c.D.people[id];
    if (p && p.eq && (!b || p.seen > b.seen)) b = p;
  }
  return cleanEq(b?.eq);
}
const frCls = id => eqOf(id).f + icCls(id);
function equip(slot, k) {
  const g = G();
  g.eq[slot] = g.eq[slot] === k ? '' : k;
  g.equ = Date.now();
  saveP();
  for (const s of links()) s.prof?.set(p => ({ ...p, eq: cleanEq(g.eq) })).catch(() => {});
  applyTheme();
  renderSide();
  renderMain();
}
function applyTheme() {
  const g = P.g,
    t = g?.eq?.t,
    s = season(),
    r = document.documentElement;
  const v = t && TH[t] ? t : t === 'plain' ? '' : s ? s.id : '';
  if (r.dataset.season !== v) r.dataset.season = v;
  const w = $('#deco'),
    shape = TH[v]
      ? v === 'th_sea'
        ? 'bubble'
        : v === 'th_star'
          ? 'star'
          : v === 'th_candy'
            ? 'heart'
            : v === 'th_forest'
              ? 'leaf'
              : v === 'th_sunset'
                ? 'spark'
                : ''
      : v
        ? s.p
        : '';
  const on = shape && g?.deco !== false && !LITE && !SLOW && !C.local;
  if (w.dataset.k !== (on ? shape : '')) {
    w.dataset.k = on ? shape : '';
    w.innerHTML = on
      ? Array.from(
          { length: 7 },
          (_, i) =>
            `<i style="left:${(i * 14.3 + (hash('x' + i) % 5)) % 100}%;animation-duration:${11 + (hash('d' + i) % 12)}s;animation-delay:-${hash('e' + i) % 22}s;width:${12 + (hash('w' + i) % 12)}px">${SH[shape]}</i>`,
        ).join('')
      : '';
  }
}
const sv = (b, p) => `<svg viewBox="0 0 24 24"><path fill="${b}" d="${p}"/></svg>`;
const SH = {
  snow: sv('#fff', 'M12 5a7 7 0 1 0 0 14a7 7 0 0 0 0-14z'),
  petal: sv('#ffb3cc', 'M12 2q9 8 4 17l-4-3l-4 3q-5-9 4-17z'),
  plum: sv('#ffd700', 'M12 3a4 4 0 0 1 4 4a4 4 0 1 1 1 8a4 4 0 1 1-10 0a4 4 0 1 1 1-8a4 4 0 0 1 4-4z'),
  heart: sv('#ff7a95', 'M12 21Q0 12 4 6q4-5 8 1q4-6 8-1q4 6-8 15z'),
  star: sv('#ffe680', 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'),
  drop: sv('#9fd0ff', 'M12 2q9 12 0 19q-9-7 0-19z'),
  spark: sv('#ffd23f', 'M12 1l2 9 9 2-9 2-2 9-2-9-9-2 9-2z'),
  bat: sv('#b58be0', 'M12 9l2-3 1 4q5-4 8 0q-4 0-4 4q-3-1-5 1l-2 3-2-3q-2-2-5-1q0-4-4-4q3-4 8 0l1-4z'),
  leaf: sv('#f08a3c', 'M20 3Q4 3 4 15l-2 6 5-3Q19 19 20 3z'),
  bubble: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#9fe8ff" stroke-width="2"/></svg>',
};
function playFx(k) {
  if (!FX[k] || LITE || document.hidden || calm()) return;
  const l = document.createElement('div');
  l.className = 'fxl';
  const col = ['#ff4f6d', '#ffc93c', '#5be37d', '#5b7cff', '#ff8fab', '#fff'];
  let h = '';
  if (k === 'fx_fire')
    for (let b = 0; b < 5; b++) {
      const x = 15 + Math.random() * 70,
        y = 15 + Math.random() * 40,
        c = col[b % 5];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.283,
          d = 90 + Math.random() * 50;
        h += `<i class="p" style="left:${x}%;top:${y}%;background:${i % 3 ? c : '#fff'};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;animation-delay:${b * 0.4}s"></i>`;
      }
    }
  else if (k === 'fx_star')
    for (let i = 0; i < 16; i++)
      h += `<i class="mt" style="top:${Math.random() * 55}%;left:${35 + Math.random() * 75}%;animation-delay:${Math.random() * 2.2}s"></i>`;
  else if (k === 'fx_ball')
    for (let i = 0; i < 20; i++)
      h += `<i class="up" style="left:${Math.random() * 96}%;width:${38 + Math.random() * 26}px;animation-delay:${Math.random() * 1.4}s"><svg viewBox="0 0 40 70"><path d="M20 46q-6 12 0 22" fill="none" stroke="#8888" stroke-width="2"/><ellipse cx="20" cy="22" rx="18" ry="22" fill="${col[i % 5]}"/><ellipse cx="13" cy="14" rx="4" ry="7" fill="#fff8"/></svg></i>`;
  else if (k === 'fx_paw')
    for (let i = 0; i < 14; i++)
      h += `<i class="pw" style="left:${6 + i * 6.5}%;top:${i % 2 ? 52 : 62}%;animation-delay:${i * 0.16}s"><svg viewBox="0 0 40 40"><g fill="#d98a6a"><ellipse cx="20" cy="27" rx="10" ry="8"/><circle cx="8" cy="16" r="4.500"/><circle cx="16" cy="9" r="4.500"/><circle cx="25" cy="9" r="4.500"/><circle cx="33" cy="16" r="4.500"/></g></svg></i>`;
  else if (k === 'fx_note')
    for (let i = 0; i < 26; i++)
      h += `<i class="up" style="left:${Math.random() * 96}%;font:${26 + Math.random() * 24}px sans-serif;color:${col[i % 5]};animation-delay:${Math.random() * 1.6}s">${i % 2 ? '♪' : '♫'}</i>`;
  else if (seaOf(k))
    for (let i = 0; i < 34; i++)
      h += `<i class="f" style="left:${Math.random() * 98}%;width:${26 + Math.random() * 22}px;animation-delay:${Math.random() * 1.8}s">${moSv(seaOf(k))}</i>`;
  else
    for (let i = 0; i < 60; i++)
      h +=
        k === 'fx_petal'
          ? `<i class="f" style="left:${Math.random() * 100}%;width:${14 + Math.random() * 12}px;animation-delay:${Math.random() * 1.5}s">${SH.petal}</i>`
          : k === 'fx_heart'
            ? `<i class="f" style="left:${Math.random() * 100}%;width:${16 + Math.random() * 18}px;animation-delay:${Math.random() * 1.5}s">${SH.heart}</i>`
            : `<i class="f" style="left:${Math.random() * 100}%;width:9px;height:14px;background:${col[i % 6]};animation-delay:${Math.random() * 1.2}s"></i>`;
  l.innerHTML = h;
  document.body.append(l);
  setTimeout(() => l.remove(), 5000);
}
function startEdit(id) {
  const m = D.msgs[id],
    i = $('#msg');
  if (!m || m.by !== me || m.kind !== 'text' || !i) return;
  V.edit = id;
  V.openRx = null;
  i.value = m.text;
  $('#edbar').hidden = false;
  $('#sendForm .go').textContent = '保存';
  renderChatList();
  i.focus();
  i.setSelectionRange(i.value.length, i.value.length);
}
function endEdit() {
  if (!V.edit) return;
  V.edit = null;
  const i = $('#msg');
  if (i) {
    i.value = X.drafts[V.ch] || '';
    $('#edbar').hidden = true;
    $('#sendForm .go').textContent = '送る';
  }
  renderChatList();
}
function useFx(k) {
  const g = G();
  if (!has(k)) return;
  g.items[k]--;
  g.fxu = Date.now();
  saveP();
  post({ kind: 'fx', fx: k, text: FX[k][2] });
  playFx(k);
  renderTray();
}

/* screens */
const FUN = {
  dm: true,
  fun: true,
  uid: '',
  D: blank(),
  A: {},
  prof: null,
  online: new Set(),
  last: { view: 'goals', ch: 'dm' },
  drafts: {},
  typ: 0,
};
const TABS = [
  ['goals', '目標', '◎'],
  ['games', 'ミニゲーム', '▶'],
  ['cups', '大会', '★'],
  ['shop', 'ショップ', '¥'],
  ['gacha', 'ガチャ', '◉'],
  ['mine', '持ち物・着せかえ', '◆'],
  ['mem', '月の思い出', '✎'],
];
const coin = n => `<b class="coin">${n}<small>pt</small></b>`;
function renderFunSide() {
  const g = G(),
    s = season();
  $('#side').innerHTML =
    `<div class="wal">${coin(g.bal)}<span>${tickets().length ? `<b>商品券 ${tickets().length}枚</b>・` : ''}${g.streak}日連続</span></div>
  ${TABS.map(([k, n, h]) => `<button class="nav ${V.view === k ? 'on' : ''}" data-go="${k}" style="min-height:46px"><span class="h">${h}</span>${n}${k === 'goals' ? badge(claimable()) : ''}</button>`).join('')}
  <div class="sec"><span>いまの季節</span></div><p style="font-size:14px;margin:4px 10px;color:#e9dbe6">${s ? `<b style="color:var(--sun)">${s.n}</b><br>${Math.floor(s.z / 100)}月${s.z % 100}日まで。限定アイテムがショップとガチャに出ています。` : '次の季節イベントまで、通常のデザインです。'}${(e => (e ? `<br>次の手紙は${(e.d / 100) | 0}月${e.d % 100}日（${EV[e.id][1]}）。その日にDMを見てね。` : ''))(evNext())}</p>
  <div class="sec"><span>ゴールデンタイム</span></div><p style="font-size:14px;margin:4px 10px;color:#e9dbe6">${golden() ? `<b style="color:var(--sun)">いま開催中！</b> ${goldEnd()}までpt2倍` : '毎日どこかで2時間、ptが2倍。いつ始まるかはお楽しみ！'}</p><div class="fme">${meBtn()}<span>自分の設定</span></div>${inbar()}`;
}
const meterRow = (t, v, need, pt, id, done) =>
  `<div class="gl"><div style="flex:1 1 200px"><b>${t}</b><div class="meter"><i style="width:${Math.min(100, (v / need) * 100)}%"></i></div><span class="mute">${Math.min(v, need)} / ${need}</span></div>${done ? '<span class="cd">受け取り済み</span>' : v >= need ? `<button class="go" data-act="claim" data-id="${esc(id)}">${pt}pt 受け取る</button>` : `<span class="mute"><b>${pt}pt</b></span>`}</div>`;
const thumb = k =>
  ST[k]
    ? art(k)
    : PT[k]
      ? buddy(k)
      : TX[k]
        ? moveText({ text: 'うごくよ', tx: k })
        : NM[k]
          ? `<span class="nm pvn ${k}">${esc(P.name || 'なまえ')}</span>`
          : LT[k]
            ? `<span class="pvl ${k}"></span>`
            : HT[k]
              ? `<svg viewBox="10 -14 180 150">${hatArt(k)}</svg>`
              : FR_[k]
                ? `<span class="ava ${k}" style="width:64px;height:64px;font-size:26px;background:${colorOf(me)}">${esc([...P.name][0] || '?')}</span>`
                : BB[k]
                  ? `<span class="bub ${k}">こんな感じ</span>`
                  : TH[k]
                    ? `<span class="tht" data-season="${k}"><i></i><i></i><i></i></span>`
                    : `<span class="fxt">${seaOf(k) ? moSv(seaOf(k)) : k === 'fx_heart' ? SH.heart : k === 'fx_fire' ? SH.spark : k === 'fx_petal' ? SH.petal : k === 'fx_ball' ? '<svg viewBox="0 0 40 50"><ellipse cx="20" cy="22" rx="17" ry="21" fill="#ff6f91"/><path d="M20 43v7" stroke="#888" stroke-width="2"/></svg>' : k === 'fx_note' ? '<b style="font-size:46px;color:#5b7cff">♫</b>' : k === 'fx_paw' ? '<svg viewBox="0 0 40 40"><g fill="#d98a6a"><ellipse cx="20" cy="27" rx="10" ry="8"/><circle cx="8" cy="16" r="4.500"/><circle cx="16" cy="9" r="4.500"/><circle cx="25" cy="9" r="4.500"/><circle cx="33" cy="16" r="4.500"/></g></svg>' : SH.star}</span>`;
const itemCard = (k, foot) =>
  `<div class="it r${rar(k) || ''}"><div class="pic">${thumb(k)}</div><b>${esc(itemName(k))}</b>${foot}</div>`;
const buyBtn = k =>
  !FX[k] && has(k)
    ? '<span class="mute">持っています</span>'
    : `<button class="${G().bal >= price(k) ? 'go' : ''}" data-act="buy" data-id="${k}">${price(k)}pt</button>${tickets().length ? `<button class="tkb" data-act="tkAsk" data-id="${k}">商品券で</button>` : ''}`;
function funHTML(v) {
  const g = G(),
    s = season();
  if (v === 'games') return gamesHTML();
  if (v === 'cups') return cupsHTML();
  if (v === 'mem') return memHTML();
  if (v === 'shop')
    return `<div class="lead row" style="justify-content:space-between"><span>使えるpt</span>${coin(g.bal)}</div>
    ${tkCard()}${
      s
        ? `<div class="card"><h3>${s.n}限定（${(s.z / 100) | 0}月${s.z % 100}日まで）</h3><p class="mute" style="margin-top:0">次に手に入るのは来年です。ガチャでも、ほかのものより2倍出やすくなっています。</p>${g.gf?.[sgKey()] ? '' : `<div class="row" style="margin-bottom:12px"><button class="go" data-act="seaGift">季節のプレゼントを1つもらう</button></div>`}<div class="its">${setOf(
            s.id,
          )
            .map(k => itemCard(k, buyBtn(k)))
            .join('')}</div></div>`
        : ''
    }
    <div class="card"><h3>きょうの品ぞろえ</h3><p class="mute" style="margin-top:0">毎日0時に入れかわります。ガチャでは全部の種類が出ます。友達に贈りたいときは、チャットの「手紙」からどうぞ。たまり場の「みんなのお店」では、友達と売り買いできます。</p><div class="its">${shopToday()
      .map(k => itemCard(k, buyBtn(k)))
      .join('')}</div></div>
    <div class="card"><h3>みんなの画面に出る演出（使い切り）</h3><div class="its">${Object.keys(FX)
      .filter(k => has(k) || inSeason(k))
      .sort((a, b) => !!seaOf(b) - !!seaOf(a))
      .map(k =>
        itemCard(k, `${has(k) ? `<span class="mute">持っている数 ${g.items[k]}</span>` : ''}${inSeason(k) ? buyBtn(k) : ''}`),
      )
      .join('')}</div></div>
    <div class="card"><h3>テーマ</h3><div class="its">${Object.keys(TH)
      .map(k => itemCard(k, buyBtn(k)))
      .join('')}</div></div>`;
  if (v === 'gacha')
    return `<div class="lead" style="text-align:center"><div class="gm"><div class="dome">${Array.from({ length: 11 }, (_, i) => `<i style="background:${COLORS[i % 8]}"></i>`).join('')}</div><div class="base"><u></u></div></div><div class="row" style="justify-content:center"><button class="go" data-act="pull" data-n="1" ${spinning ? 'disabled' : ''}>1回 30pt</button><button class="go" data-act="pull" data-n="10" ${spinning ? 'disabled' : ''}>10回 270pt</button></div><p style="margin:10px 0 0">使えるpt ${coin(g.bal)}</p></div>
    ${pulls ? `<div class="card"><h3>結果</h3><div class="its">${pulls.map((o, i) => `<div class="pop" style="animation-delay:${i * 0.08}s">${itemCard(o.k, `<span class="mute">${RN[o.q]}${o.dup ? `・持っていたので +${RB[o.q]}pt` : '・<b style="color:var(--acc)">NEW</b>'}</span>`)}</div>`).join('')}</div></div>` : ''}
    <div class="card"><h3>出る確率</h3><p style="margin:0">ノーマル ${ODDS.N}%・レア ${ODDS.R}%・激レア ${ODDS.S}%</p><p class="mute">10回なら1つはレア以上。激レアが出ないまま50回目になると、必ず激レアです（あと${50 - g.pity}回）。同じものが出たらptが戻ります。ptは遊んでためるだけで、お金では買えません。</p></div>`;
  if (v === 'mine') {
    const own = COLL.filter(has),
      c = V.mt || 'pt',
      sel = (slot, k, l) =>
        `<button class="${(g.eq[slot] || '') === k ? 'go' : ''}" data-act="equip" data-slot="${slot}" data-id="${k}">${(g.eq[slot] || '') === k ? (l ? '✓ ' + l : '使用中') : l || '使う'}</button>`;
    const C2 = [
        ['se', '季節の図鑑', SE],
        ['pt', '相棒', PT],
        ['tx', '動く文字', TX],
        ['nm', '名前', NM],
        ['fr', 'アイコンの輪', FR_],
        ['bb', '吹き出し', BB],
        ['lt', '便箋', LT],
        ['ht', 'ペットの帽子', HT],
        ['st', 'スタンプ', ST],
        ['th', 'デザイン', TH],
      ],
      cur = C2.find(e => e[0] === c) || C2[1],
      feet = {
        pt: k => `<span class="mute">なつき度 ${'♥'.repeat(bfLv(k)) || '―'}</span>` + sel('p', k),
        tx: () => '<span class="mute">チャットの「動く文字」で使えます</span>',
        nm: k => sel('n', k),
        fr: k => sel('f', k),
        bb: k => sel('b', k),
        lt: () => '<span class="mute">「手紙」で使えます</span>',
        ht: () => '<span class="mute">「みんなのペット」で使えます</span>',
        st: k => `<span class="mute">${RN[rar(k)]}</span>`,
      },
      foot = k => feet[C2.find((e, i) => i && e[2][k])[0]](k),
      now = season()?.id;
    const txt = {
      pt: '使うと、チャット画面を歩きます。友達には、あなたの名前の横に見えます。タップしてなでたり、メッセージを送ったりすると、なつきます。',
      nm: '友達の画面でも、この飾りで表示されます。',
      fr: '友達の画面にも出ます。',
      bb: '友達の画面にも出ます。',
      st: 'チャットの入力欄の上に並びます。',
    }[cur[0]];
    const no = k =>
      `<div class="it no"><div class="pic">${ST[k] ? art(k, false) : PT[k] ? buddy(k) : '<b style="font-size:34px;opacity:.35">？</b>'}</div><b>${ST[k] || PT[k] ? '？？？' : esc(itemName(k))}</b><span class="mute">${RN[rar(k)]}${seaOf(k) ? '・' + SN(seaOf(k)) + '限定' : ''}</span></div>`;
    return `<div class="card"><h3>コレクション ${own.length} / ${COLL.length}</h3><div class="meter"><i style="width:${(own.length / COLL.length) * 100}%"></i></div></div>
    <div class="cats">${C2.map(([k, n, o]) => `<button class="${k === cur[0] ? 'go' : ''}" data-act="mt" data-id="${k}">${n}${k === 'th' ? '' : ` ${Object.keys(o).filter(has).length}/${Object.keys(o).filter(i => k === 'se' || has(i) || inSeason(i)).length}`}</button>`).join('')}</div>
    ${
      cur[0] === 'se'
        ? [...SK]
            .sort((a, b) => (b === now) - (a === now))
            .map(k => {
              const a = setOf(k),
                n = a.filter(has).length;
              return `<div class="card"><h3>${SN(k)} ${n}/${a.length}</h3><p class="mute" style="margin-top:0">${seaDays(k)}${k === now ? '・<b style="color:var(--acc)">いま開催中</b>' : ''}</p>${n === a.length ? (g.gf?.['sc_' + k] ? '<p class="mute">コンプリート！</p>' : `<button class="go" style="margin-bottom:12px" data-act="seaBonus" data-id="${k}">コンプリート！ 300pt 受け取る</button>`) : ''}<div class="its">${a.map(i => (has(i) ? itemCard(i, foot(i)) : no(i))).join('')}</div></div>`;
            })
            .join('')
        : cur[0] === 'th'
          ? `<div class="card"><h3>デザイン</h3><div class="row">${sel('t', '', '季節で自動')}${sel('t', 'plain', 'いつもの')}${Object.keys(
              TH,
            )
              .filter(has)
              .map(k => sel('t', k, TH[k][0]))
              .join(
                '',
              )}</div><label class="row" style="margin-top:12px;font-weight:500"><input type="checkbox" id="decoChk" ${g.deco !== false ? 'checked' : ''} style="width:22px;height:22px"> 雪や花びらを動かす</label></div>`
          : `<div class="card"><h3>${cur[1]}</h3>${txt ? `<p class="mute" style="margin-top:0">${txt}</p>` : ''}${cur[0] === 'pt' ? `<label class="row" style="margin-bottom:12px;font-weight:500"><input type="checkbox" id="bdChk" ${g.bd !== false ? 'checked' : ''} style="width:22px;height:22px"> チャット画面を歩かせる</label>` : ''}<div class="its">${Object.keys(
              cur[2],
            )
              .filter(k => has(k) || inSeason(k))
              .sort((a, b) => has(b) - has(a))
              .map(k => (has(k) ? itemCard(k, foot(k)) : no(k)))
              .join('')}</div></div>`
    }`;
  }
  return `<div class="lead row" style="justify-content:space-between"><span>使えるpt<br><span style="font-size:13px">使っても称号は下がりません</span></span>${coin(g.bal)}</div>
    <div class="card"><h3>きょうの目標</h3>${todays()
      .map(k => meterRow(DAILY[k][0], g.d[k] || 0, DAILY[k][1], DAILY[k][2], 'd:' + k, g.got[k]))
      .join('')}</div>
    <div class="card"><h3>今週のみんなの目標</h3>${
      [...S.values()]
        .map(
          s =>
            `<div class="mute" style="margin-top:8px">${esc(s.info.title)}</div>` +
            weekly(s)
              .map(q => meterRow(q.t, q.v, q.need, q.pt, 'w:' + q.id, g.wk[q.id]))
              .join(''),
        )
        .join('') || '<p class="mute">たまり場に入ると、仲間と一緒に達成する目標が出ます。</p>'
    }</div>
    <div class="card"><h3>ずっと続く目標</h3>${Object.keys(ACH)
      .map(k => {
        const a = achNext(k),
          v = achVal(k);
        return a
          ? meterRow(`${ACH[k][0]} <span class="mute">${a.need}${ACH[k][2]}</span>`, v, a.need, a.pt, 'a:' + k, false)
          : `<div class="gl"><b style="flex:1">${ACH[k][0]}</b><span class="cd">ぜんぶ達成！</span></div>`;
      })
      .join('')}</div>
    <p class="mute">ptのため方：毎日ひらく、メッセージ1回 +1（1日30まで）、目標の達成。</p>`;
}
const trayHTML = () =>
  `${Object.keys(ST)
    .filter(has)
    .map(k => `<button class="sb" data-act="stamp2" data-id="${k}" aria-label="${esc(ST[k][1])}">${art(k, false)}</button>`)
    .join('')}${Object.keys(FX)
    .filter(has)
    .map(k => `<button data-act="useFx" data-id="${k}">${FX[k][0]} ×${G().items[k]}</button>`)
    .join('')}${STAMPS.map(s => `<button data-act="stamp" data-s="${esc(s)}">${esc(s)}</button>`).join('')}`;
function renderTray() {
  const t = $('.stamps');
  if (t) t.innerHTML = t.firstElementChild.outerHTML + trayHTML();
}

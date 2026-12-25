/* ---------- the pet everyone in a hangout raises ----------
   Each member keeps a running count of what they gave; growth is the sum, so nothing has to be decided centrally. */
const PST = [
  [0, 'たまご'],
  [40, 'ちび'],
  [200, 'こども'],
  [600, 'おとな'],
  [1500, 'でんせつ'],
];
/* what the pet looks like: everyone in the hangout may choose, like its name and hat */
const PKD = {
  axo: [
    'ウーパールーパー',
    ['たまごの中で、くるん', 'ちょこちょこ泳いでいる', 'えらをふさふさ動かしている', 'ぷかぷかして、ごきげん', '水の主の風格'],
  ],
};
const petOf = s => {
  const it = liveIn(s, 'pet').filter(e => e.id === 'pt' + e.by && Number.isInteger(e.n) && e.n >= 0 && e.n <= 1e6),
    sum = it.reduce((a, e) => a + e.n, 0);
  let i = 0;
  PST.forEach((p, k) => {
    if (sum >= p[0]) i = k;
  });
  return {
    it,
    sum,
    i,
    name: str(s.D.pet?.name?.name, 12) || 'たまちゃん',
    kind: PKD[s.D.pet?.kind?.k] ? s.D.pet.kind.k : '',
    hat: HT[s.D.pet?.hat?.k] ? s.D.pet.hat.k : '',
    last: Math.max(0, ...it.map(e => +e.at || 0)),
    nx: PST[i + 1],
  };
};
const petQ = {};
function petGive(s, n, now) {
  if (!s || s.dm || s.pair || s.fun || !me || !s.info) return;
  const k = s.info.code,
    g = G();
  rollDay();
  const day = 'pt' + k;
  if (!now) {
    const left = 60 - (g.d[day] || 0);
    n = Math.min(n, left);
    if (n <= 0) return;
    g.d[day] = (g.d[day] || 0) + n;
  }
  petQ[k] = (petQ[k] || 0) + n;
  clearTimeout(petQ['t' + k]);
  if (now) petFlush(s);
  else petQ['t' + k] = setTimeout(() => petFlush(s), 20e3);
}
function petFlush(s) {
  const k = s.info.code,
    n = petQ[k];
  if (!n || s.gone) return;
  delete petQ[k];
  const id = 'pt' + me,
    cur = s.D.pet[id],
    a = petOf(s);
  put('pet', { id, by: me, n: (cur?.n || 0) + n, at: Date.now() }, s);
  const b = petOf(s);
  if (b.i > a.i) {
    post({ kind: 'system', text: `みんなのペット「${b.name}」が「${PST[b.i][1]}」に育った！`, ch: homeCh(s) }, s);
    if (X === s) playFx('fx_conf');
  }
}
function petArt(i, h, sad, hat, kind) {
  const axo = kind === 'axo';
  if (axo) h = 345;
  const o = '#2a1730',
    S = `stroke="${o}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`,
    c = axo ? '#ffb8ca' : `hsl(${h} 72% 62%)`,
    l = axo ? '#fff1f4' : `hsl(${h} 80% 82%)`,
    gill = `<path d="M58 62Q26 56 14 20Q50 24 72 50zM40 92Q14 94 0 70Q28 60 48 76zM40 120Q20 138 2 132Q14 106 38 102z" fill="#ff6f91" ${S}/>`;
  if (!i && axo)
    return `<svg viewBox="0 0 200 180" aria-hidden="true"><ellipse cx="100" cy="166" rx="56" ry="8" fill="#0002"/><circle cx="100" cy="94" r="66" fill="#d9f1ff" ${S}/><circle cx="100" cy="94" r="50" fill="#bfe6fb"/><path d="M74 104a28 28 0 1 1 40 22q-12 6-24 2" fill="none" stroke="${o}" stroke-width="26" stroke-linecap="round"/><path d="M74 104a28 28 0 1 1 40 22q-12 6-24 2" fill="none" stroke="${c}" stroke-width="18" stroke-linecap="round"/><circle cx="70" cy="100" r="3" fill="${o}"/><circle cx="80" cy="100" r="3" fill="${o}"/><path d="M60 58q10-16 28-20" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/></svg>`;
  if (!i)
    return `<svg viewBox="0 0 200 180" aria-hidden="true"><ellipse cx="100" cy="164" rx="52" ry="8" fill="#0002"/><path d="M100 22c34 0 56 52 56 86 0 32-24 52-56 52s-56-20-56-52c0-34 22-86 56-86z" fill="${l}" ${S}/><path d="M50 96l18-14 16 16 17-16 17 16 16-16 17 15" fill="none" stroke="${c}" stroke-width="9" stroke-linejoin="round"/><circle cx="78" cy="126" r="7" fill="${c}"/><circle cx="122" cy="132" r="9" fill="${c}"/></svg>`;
  const ex = axo ? 34 : 19,
    z = [0, 0.62, 0.8, 1, 1][i],
    e = sad
      ? `<path d="M${93 - ex} 92q7 6 14 0M${93 + ex} 92q7 6 14 0" fill="none" ${S}/>`
      : `<circle cx="${100 - ex}" cy="90" r="7" fill="${o}"/><circle cx="${100 + ex}" cy="90" r="7" fill="${o}"/><circle cx="${103 - ex}" cy="87" r="2.5" fill="#fff"/><circle cx="${103 + ex}" cy="87" r="2.5" fill="#fff"/>`;
  return `<svg viewBox="0 0 200 180" aria-hidden="true"><ellipse cx="100" cy="166" rx="${54 * z}" ry="8" fill="#0002"/><g transform="translate(${100 - 100 * z} ${164 - 164 * z}) scale(${z})">
  ${i >= 4 ? `<path d="M36 96Q-2 60 10 34q20 6 34 34zM164 96q38-36 26-62-20 6-34 34z" fill="#ffe08a" ${S}/>` : ''}${axo ? `<path d="M140 152Q194 158 194 104Q164 104 144 128z" fill="#ffdbe4" ${S}/>` : i >= 3 ? `<path d="M150 140q34 0 30-34" fill="none" stroke="${o}" stroke-width="15" stroke-linecap="round"/><path d="M150 140q34 0 30-34" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/>` : ''}
  ${axo ? `${gill}<g transform="translate(200 0) scale(-1 1)">${gill}</g>` : `<path d="M60 52Q50 14 30 22q-4 24 16 46M140 52q10-38 30-30 4 24-16 46" fill="${c}" ${S}/>`}<path d="M100 40c42 0 64 26 64 64 0 40-26 60-64 60s-64-20-64-60c0-38 22-64 64-64z" fill="${c}" ${S}/><ellipse cx="100" cy="126" rx="36" ry="28" fill="${l}"/>${e}
  <path d="${sad ? 'M92 114q8-7 16 0' : axo ? 'M78 106q22 16 44 0' : 'M90 108q10 10 20 0'}" fill="none" ${S}/>${axo ? '<ellipse cx="54" cy="104" rx="9" ry="5" fill="#ff8fa8"/><ellipse cx="146" cy="104" rx="9" ry="5" fill="#ff8fa8"/>' : '<path d="M56 106h12M62 100v12" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="136" cy="102" r="4" fill="#fff"/><circle cx="144" cy="110" r="4" fill="#fff"/>'}
  <ellipse cx="72" cy="162" rx="16" ry="9" fill="${c}" ${S}/><ellipse cx="128" cy="162" rx="16" ry="9" fill="${c}" ${S}/>${i >= 2 && !axo ? `<path d="M100 40V20" ${S}/><circle cx="100" cy="15" r="8" fill="#ffc93c" ${S}/>` : ''}${i >= 4 ? `<path d="M72 44l6-22 14 12 8-18 8 18 14-12 6 22z" fill="#ffc93c" ${S}/>` : ''}${hatArt(hat)}</g></svg>`;
}
function petKinds() {
  const p = petOf(X),
    h = hash(X.info.code) % 360;
  pop(
    'ペットの姿',
    `<p class="mute" style="margin-top:0">育ち具合や名前、帽子はそのままです。このたまり場のみんなに同じ姿で見えます。</p><div class="its">${[
      '',
      ...Object.keys(PKD),
    ]
      .map(
        k =>
          `<div class="it"><div class="pic" style="height:120px">${petArt(Math.max(1, p.i), h, false, '', k).replace('<svg ', '<svg style="height:112px;width:auto" ')}</div><b>${k ? PKD[k][0] : 'もとの姿'}</b><button class="${p.kind === k ? '' : 'go'}" data-act="petKdSet" data-id="${k}" ${p.kind === k ? 'disabled' : ''}>${p.kind === k ? 'いまの姿' : 'これにする'}</button></div>`,
      )
      .join('')}</div>`,
    'petk',
  );
}
let petMsg = '';
function petHTML() {
  const p = petOf(X),
    sad = p.last && Date.now() - p.last > 2 * 864e5,
    h = hash(X.info.code) % 360,
    top = [...p.it].sort((a, b) => b.n - a.n);
  return `<div class="card" style="text-align:center"><div class="pt ${sad ? '' : 'hap'}" id="petA">${petArt(p.i, h, sad, p.hat, p.kind)}</div><h2 style="margin:6px 0">${esc(p.name)} <span class="cd">${PST[p.i][1]}</span></h2><p style="min-height:1.6em;margin:4px 0"><b>${esc(petMsg || (sad ? 'さみしそう… ごはんをあげよう' : (PKD[p.kind]?.[1] || ['もぞもぞ動いている', 'お腹をすかせている', '元気いっぱい！', 'みんなを見守っている', 'ただものではない気配'])[p.i]))}</b></p>
  <div class="meter"><i style="width:${p.nx ? Math.round(((p.sum - PST[p.i][0]) / (p.nx[0] - PST[p.i][0])) * 100) : 100}%"></i></div><span class="mute">${p.nx ? `次の「${p.nx[1]}」まで あと ${p.nx[0] - p.sum}` : '最高まで育った！'}</span>
  <div class="row" style="justify-content:center;margin-top:12px"><button class="go" data-act="petFeed">ごはんをあげる（10pt）</button><button data-act="petPat">なでる</button><button data-act="petKd">姿を変える</button><button data-act="petName">名前をつける</button><button data-act="hat">帽子</button></div></div>
  <div class="card"><h3>お世話した人</h3>${top.map(e => `<div class="lb"><span class="n">${top.indexOf(e) + 1}</span><span class="row" style="gap:8px;flex-wrap:nowrap">${ava(e.by)}<b>${esc(nameOf(e.by))}</b></span><span class="p">${e.n}</span></div>`).join('') || '<p class="mute">まだだれもお世話していません。</p>'}</div><p class="mute">このたまり場でメッセージを送る（+1）、通話する（1分で+1）、ミニゲームで遊ぶ（+5）と育ちます。1人1日60まで。ごはんは +20 で、1日の上限とは別です。</p>`;
}
function petFeed() {
  const g = G();
  if (g.bal < 10) {
    toast(`あと${10 - g.bal}pt 足りません`);
    return;
  }
  g.bal -= 10;
  saveP();
  petMsg = 'もぐもぐ… おいしい！';
  petGive(X, 20, true);
  beep(660, 3);
  renderMain();
  petHop();
}
function petHop() {
  const e = $('#petA');
  if (e) {
    e.classList.remove('hop');
    void e.offsetWidth;
    e.classList.add('hop');
  }
}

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
    ['たまごの中で、すやすや', 'ちょこちょこ泳いでいる', 'えらをふさふさ動かしている', 'ぷかぷかして、ごきげん', '水の主の風格'],
  ],
  cat: ['みけねこ'],
  dog: ['まめしば'],
  rabbit: ['うさぎ'],
  ham: ['ハムスター'],
  peng: ['ペンギン'],
  fox: ['きつね'],
  bear: ['くま'],
  dragon: ['ちびドラゴン'],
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
/* the pet is drawn like the buddies, but grows: egg, hatchling in its shell, child with a sprout, grown-up with a scarf, legend with a small crown */
const soft = (h, l = 88) => {
  // a pastel as #rrggbb, so that it can be mixed
  const f = n => {
    const k = (n + h / 30) % 12;
    return Math.round((l / 100 - ((0.75 * Math.min(l, 100 - l)) / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
};
function petArt(i, h, sad, hat, kind) {
  const k = PKD[kind],
    c = k ? PT['pt_' + kind][3] : soft(h),
    o = mixC(c, INK, 0.62),
    S = `stroke="${o}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"`,
    svg = b => `<svg viewBox="0 0 200 180" aria-hidden="true">${b}</svg>`;
  if (!i) {
    const e = mixC(c, '#ffffff', 0.45),
      d = mixC(c, '#ff9fb5', 0.3);
    return svg(
      `<ellipse cx="100" cy="163" rx="44" ry="7" fill="${INK}" opacity=".1"/><path d="M100 36c30 0 50 42 50 74 0 30-21 50-50 50s-50-20-50-50c0-32 20-74 50-74z" fill="${e}" ${S}/><g fill="${d}"><circle cx="76" cy="92" r="9"/><circle cx="118" cy="74" r="7"/><circle cx="128" cy="112" r="10"/><circle cx="92" cy="130" r="8"/><circle cx="62" cy="122" r="5"/></g><path d="M72 66q6-12 15-17" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>`,
    );
  }
  const z = [0, 0.66, 0.82, 1, 1][i],
    top = hat ? hatArt(hat).replaceAll('#2a1730', '#7a525c') : '';
  const extra =
    i === 1
      ? `<path d="M52 128l12 9 12-10 12 10 12-10 12 10 12-10 12 10 12-9q1 32-48 32t-48-32z" fill="${mixC(c, '#ffffff', 0.55)}" ${S}/>`
      : (i >= 3
          ? `<path d="M66 122q34 13 68 0" fill="none" stroke="#c9606f" stroke-width="13" stroke-linecap="round"/><path d="M66 122q34 13 68 0" fill="none" stroke="#ff9aa8" stroke-width="8" stroke-linecap="round"/><path d="M118 127l4 20 11-3-5-19z" fill="#ff9aa8" stroke="#c9606f" stroke-width="2.600" stroke-linejoin="round"/>`
          : '') +
        (hat
          ? ''
          : i === 2
            ? '<path d="M100 41q0-8 1-13" fill="none" stroke="#6fa765" stroke-width="3.600" stroke-linecap="round"/><path d="M101 29q-15 2-17-10q14-3 17 10zM101 29q14 0 15-12q-13-1-15 12z" fill="#a8dc98" stroke="#6fa765" stroke-width="2.600" stroke-linejoin="round"/>'
            : i === 4
              ? '<path d="M82 41l-3-19 12 8 9-13 9 13 12-8-3 19q-18 5-36 0z" fill="#ffe08a" stroke="#d3a044" stroke-width="3" stroke-linejoin="round"/><circle cx="100" cy="32" r="3" fill="#ff9aa8"/>'
              : '');
  const star = (x, y, r) =>
    `<path d="M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}q${-r * 0.8} ${r * 0.2} ${-r} ${r}q${-r * 0.2} ${-r * 0.8} ${-r} ${-r}q${r * 0.8} ${-r * 0.2} ${r} ${-r}z" fill="#ffe08a"/>`;
  return svg(
    `<ellipse cx="100" cy="160" rx="${40 * z}" ry="6" fill="${INK}" opacity=".1"/>${i >= 4 ? star(24, 58, 10) + star(176, 44, 12) + star(168, 122, 7) + star(34, 116, 6) : ''}<g transform="translate(${100 - 100 * z} ${159 - 159 * z}) scale(${z})"><g transform="translate(22 18.300) scale(1.560)">${critter(k ? PT['pt_' + kind][2] : 'mochi', c, '', sad ? 'sad' : '')}</g>${extra}${top}</g>`,
  );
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
          `<div class="it"><div class="pic" style="height:120px">${petArt(Math.max(1, p.i), h, false, '', k).replace('<svg ', '<svg style="height:112px;width:auto" ')}</div><b>${k ? PKD[k][0] : 'もちっこ'}</b><button class="${p.kind === k ? '' : 'go'}" data-act="petKdSet" data-id="${k}" ${p.kind === k ? 'disabled' : ''}>${p.kind === k ? 'いまの姿' : 'これにする'}</button></div>`,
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

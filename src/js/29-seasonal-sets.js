/* ---------- seasonal sets: every season has its own buddy, ring, bubble, paper, hat, name style, stamps and effect ---------- */
const O_ = 'stroke="#2a1730" stroke-width="1.300" stroke-linejoin="round" stroke-linecap="round"';
const MO = {
  newyear: `<ellipse cx="12" cy="19" rx="9.500" ry="4" fill="#fffaf0" ${O_}/><ellipse cx="12" cy="13.500" rx="7" ry="3.500" fill="#fffaf0" ${O_}/><circle cx="12" cy="7" r="4" fill="#ff9a2e" ${O_}/><path d="M12 3q4-3 6 0q-3 2-6 0z" fill="#4fa35b" ${O_}/>`,
  valentine: `<path d="M12 21Q0 12 4 6q4-5 8 1q4-6 8-1q4 6-8 15z" fill="#7a4326" ${O_}/><path d="M6 9l4 3l3-4l3 4l3-3" fill="none" stroke="#ffb3c8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  hina: `<path d="M12 13l10 4.500-10 4.500L2 17.500z" fill="#8fce8a" ${O_}/><path d="M12 8l10 4.500-10 4.500L2 12.500z" fill="#fffaf5" ${O_}/><path d="M12 3l10 4.500-10 4.500L2 7.500z" fill="#ff9dbb" ${O_}/>`,
  sakura: `<g transform="translate(12 12)">${[0, 72, 144, 216, 288].map(a => `<path d="M0 0q-6-5-3-10l3 2 3-2q3 5-3 10z" fill="#ffb3cc" stroke="#c9557f" stroke-width="1.100" stroke-linejoin="round" transform="rotate(${a})"/>`).join('')}<circle r="2" fill="#ffd84d"/></g>`,
  kodomo: `<path d="M2 7q8-3 14 1l6-4-2 8 2 8-6-4q-6 4-14 1q-1-5 0-10z" fill="#3f86d8" ${O_}/><circle cx="6" cy="11" r="2.200" fill="#fff" ${O_}/><path d="M11 8q3 4 0 8M15 9q2 3 0 6" fill="none" stroke="#dff0ff" stroke-width="1.500"/>`,
  rain: `<path d="M12 11v8q0 3 3 3t2.500-3" fill="none" stroke="#2a1730" stroke-width="2" stroke-linecap="round"/><path d="M2 13Q3 3 12 3t10 10q-2.500-2.500-5 0q-2.500-2.500-5 0q-2.500-2.500-5 0q-2.500-2.500-5 0z" fill="#7f8ff0" ${O_}/>`,
  tanabata: `<path d="M5 12l5 1-1 10-5-1zM15 13l5-1 1 10-5 1z" fill="#ff8fab" ${O_}/><path d="M12 1l2.800 6 6.400.8-4.700 4.400 1.200 6.400L12 15.500l-5.700 3.100 1.200-6.400L2.800 7.800 9.200 7z" fill="#ffe14d" ${O_}/>`,
  summer: `<path d="M2 8h20q-1 12-10 12T2 8z" fill="#4fae5a" ${O_}/><path d="M4.500 8h15q-1 9-7.500 9T4.500 8z" fill="#ff5d6c"/><path d="M9 11v1.500M12 12.500V14M15 11v1.500" stroke="#2a1730" stroke-width="1.600" stroke-linecap="round"/>`,
  moon: `<circle cx="13" cy="10" r="8.500" fill="#ffe27a" ${O_}/><circle cx="6" cy="19" r="3.800" fill="#fffaf0" ${O_}/><circle cx="14" cy="19" r="3.800" fill="#fffaf0" ${O_}/><circle cx="10" cy="13" r="3.800" fill="#fffaf0" ${O_}/>`,
  halloween: `<path d="M12 7q-1-4 3-5" fill="none" stroke="#3f7a3a" stroke-width="2.500" stroke-linecap="round"/><path d="M12 7q9-3 10 6q0 8-10 8T2 13q1-9 10-6z" fill="#ff8c2e" ${O_}/><path d="M7 11l3 2.500H6zM17 11l-3 2.500h4z" fill="#2a1730"/><path d="M6.500 16q5.500 4 11 0l-2 .3-1 1.200-1.500-1h-2l-1.500 1-1-1.200z" fill="#2a1730"/>`,
  autumn: `<path d="M12 23v-7" stroke="#8a3a16" stroke-width="2" stroke-linecap="round"/><path d="M12 1l2.500 5 3-2-.5 5.500 5-.5-2.500 3.500 2 1.500-6 3.500h-7l-6-3.500 2-1.500L2 9l5 .5L6.500 4l3 2z" fill="#e8622a" ${O_}/>`,
  xmas: `<path d="M10.500 19h3v4h-3z" fill="#8a5a2b" ${O_}/><path d="M12 3l5 6h-2.500l4 5H16l4.500 5.500h-17L8 14H5.500l4-5H7z" fill="#3fa35b" ${O_}/><path d="M12 0l1.200 2.500 2.800.3-2 1.900.5 2.700L12 6l-2.500 1.400.5-2.700-2-1.900 2.800-.3z" fill="#ffd23f"/><circle cx="10" cy="12" r="1.300" fill="#ff5d6c"/><circle cx="14" cy="16" r="1.300" fill="#ffe14d"/><circle cx="9" cy="17" r="1.300" fill="#8fd0ff"/>`,
};
const moSv = (k, o) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -1 24 26"${o ? ` opacity="${o}"` : ''}>${MO[k]}</svg>`;
/* headwear, drawn for a head whose top is at 50,16; used on buddies and, enlarged, on the shared pet */
const HW = (() => {
  const S = 'stroke="#2a1730" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"',
    mo = (k, x, y, z) => `<g transform="translate(${x - 12 * z} ${y - 12 * z}) scale(${z})">${MO[k]}</g>`;
  return {
    newyear: `<circle cx="50" cy="8" r="11" fill="#ff9a2e" ${S}/><path d="M50-3q8-7 14-1q-6 6-14 1z" fill="#4fa35b" ${S}/><circle cx="46" cy="5" r="2.500" fill="#fff" opacity=".7"/>`,
    valentine: mo('valentine', 50, 5, 1.15),
    hina: `<path d="M32 18l-3-16 11 8 10-15 10 15 11-8-3 16z" fill="#ffd23f" ${S}/><circle cx="50" cy="10" r="3" fill="#ff6f91"/><path d="M31 18v10M69 18v10" stroke="#ff6f91" stroke-width="3" stroke-linecap="round"/>`,
    sakura: mo('sakura', 34, 15, 0.75) + mo('sakura', 67, 15, 0.75) + mo('sakura', 50, 9, 1),
    kodomo: `<path d="M20 20L50-8 80 20z" fill="#3f86d8" ${S}/><path d="M38 6Q22 6 20-8q16-2 20 12M62 6Q78 6 80-8q-16-2-20 12" fill="#ffd23f" ${S}/><path d="M17 20h66l-6 7H23z" fill="#dff0ff" ${S}/><circle cx="50" cy="8" r="4.500" fill="#ffd23f" ${S}/>`,
    rain: `<path d="M20 20Q22-6 50-7t30 27q-8-5-15 0q-8-5-15 0q-8-5-15 0q-7-5-15 0z" fill="#6fbf63" ${S}/><path d="M50-6v24M38-3q-5 9-4 20M62-3q5 9 4 20" fill="none" stroke="#3f8a45" stroke-width="2"/>`,
    tanabata: `<path d="M24 24Q50 6 76 24" fill="none" stroke="#2a1730" stroke-width="8" stroke-linecap="round"/><path d="M24 24Q50 6 76 24" fill="none" stroke="#5a50c8" stroke-width="4" stroke-linecap="round"/><path d="M50-7l4.500 9 10 1.300-7.300 7 1.800 10L50 15.500l-9 4.800 1.800-10-7.300-7L45.500 2z" fill="#ffe14d" ${S}/>`,
    summer: `<ellipse cx="50" cy="18" rx="38" ry="8" fill="#f2cf7a" ${S}/><path d="M30 17q0-22 20-22t20 22q-20 6-40 0z" fill="#f7dc94" ${S}/><path d="M30.500 11q19.500 7 39 0v6q-19.500 6-39.500 0z" fill="#ff5d6c"/>`,
    moon: `<path d="M30 20h40l-5 6H35z" fill="#c98a4a" ${S}/><circle cx="39" cy="14" r="7" fill="#fffaf0" ${S}/><circle cx="61" cy="14" r="7" fill="#fffaf0" ${S}/><circle cx="50" cy="14" r="7" fill="#fffaf0" ${S}/><circle cx="50" cy="3" r="7" fill="#ffe27a" ${S}/>`,
    halloween: `<path d="M32 18Q42 6 44-8q12 2 18 6q-6 2-6 4q8 6 12 16z" fill="#5a2f86" ${S}/><path d="M33 14q17 7 34 0l2 5q-19 7-38 0z" fill="#ff8c2e"/><ellipse cx="50" cy="20" rx="34" ry="6" fill="#5a2f86" ${S}/><rect x="46" y="11" width="8" height="7" rx="1.500" fill="#ffe14d" ${S}/>`,
    autumn: mo('autumn', 50, 5, 1.15),
    xmas: `<path d="M26 18Q28-8 54-8q20 2 24 20q-10-2-14-8q6 6 8 14z" fill="#d8343f" ${S}/><circle cx="79" cy="14" r="6" fill="#fff" ${S}/><rect x="21" y="14" width="56" height="10" rx="5" fill="#fff" ${S}/>`,
  };
})();
/* id: buddy [name, body, colour, lines], hat, ring colours, bubble [bg, text], paper, name [light a,b | dark a,b], second stamp, effect */
const SD = {
  newyear: [
    ['ころころだるま', 'daruma', '#e23b3b', ['ころん', '七転び八起き！', '今年もよろしく']],
    'みかん',
    ['#d8343f', '#ffd23f'],
    ['#fff3e0', '#7a1420'],
    '#fff6ea',
    ['#c8202f', '#a87400', '#ff9a8f', '#ffe27a'],
    ['お年玉ちょうだい', '#d98324', 'star', 'spark'],
    'みかんをばらまいた！',
  ],
  valentine: [
    ['チョコくま', 'bear', '#8a5230', ['あま〜い', 'とけちゃう…', 'ひとくちどうぞ']],
    'ハートチョコ',
    ['#7a4326', '#ffb3c8'],
    ['#5f3420', '#ffe6ee'],
    '#fff0f3',
    ['#8a3f22', '#d02f6b', '#ffc2a0', '#ff9cc4'],
    ['チョコちょうだい', '#c2407a', 'joy', 'heart'],
    'チョコをくばった！',
  ],
  hina: [
    ['ひなうさぎ', 'rabbit', '#ffe3ec', ['ほほほ', 'おひなさまじゃ', 'ひしもち食べる？']],
    '金のかんむり',
    ['#ff9dbb', '#8fce8a'],
    ['#ffe9f1', '#6b1f3e'],
    '#fff5f8',
    ['#d0386f', '#3a8a45', '#ffb0cb', '#a8eab0'],
    ['うれしいひなまつり', '#d9609a', 'joy', 'flower'],
    'ひしもちをふらせた！',
  ],
  sakura: [
    ['さくらハムスター', 'ham', '#ffc4d6', ['お花見だ〜', 'だんご派です', 'ひらひら〜']],
    'さくらの花かざり',
    ['#ffb3cc', '#fff'],
    ['#ffe3ed', '#6b2142'],
    '#fff7fa',
    ['#d6437a', '#b0508f', '#ffb3cc', '#ffd9e8'],
    ['満開！', '#e06a98', 'wow', 'flower'],
    'さくらをまいた！',
  ],
  kodomo: [
    ['かぶとまめしば', 'dog', '#d99a5b', ['いざ、勝負！', 'えいえいおー！', 'かしわもち！']],
    'かぶと',
    ['#3f86d8', '#ffd23f'],
    ['#e2f0ff', '#123a6b'],
    '#f1f8ff',
    ['#1f62b8', '#b07800', '#9cc8ff', '#ffe08a'],
    ['強くなるぞ！', '#2f74c0', 'angry', 'fire'],
    'こいのぼりを泳がせた！',
  ],
  rain: [
    ['てるてるぼうず', 'ghost', '#fbfbff', ['あした天気になあれ', 'ゆらゆら', 'はれるかな？']],
    'はっぱの傘',
    ['#7f8ff0', '#9be0c8'],
    ['#e4e9ff', '#28346b'],
    '#f2f5ff',
    ['#4a5ad0', '#2a8a78', '#b4c0ff', '#a8f0dc'],
    ['ずぶぬれ…', '#5a78b8', 'cry', 'rain'],
    'かさをとばした！',
  ],
  tanabata: [
    ['ほしのきつね', 'fox', '#7f8ee8', ['願いごと、なあに？', 'キラッ', '天の川わたるよ']],
    'おほしさま',
    ['#5a50c8', '#ffe14d'],
    ['#1f1d5a', '#fff3b0'],
    '#f4f2ff',
    ['#4b41c0', '#b0488a', '#b8b0ff', '#ffe98a'],
    ['かないますように', '#6a5ad8', 'smile', 'spark'],
    'たんざくをとばした！',
  ],
  summer: [
    ['なつやすみペンギン', 'peng', '#2f6f9a', ['かき氷！', 'あつい〜', '花火見よ']],
    'むぎわら帽子',
    ['#4fae5a', '#ff5d6c'],
    ['#ff6b78', '#2a0a10'],
    '#f3fff2',
    ['#d8343f', '#23803a', '#ff9f9f', '#9bf0a8'],
    ['あつい…', '#e8622a', 'dizzy', 'sun'],
    'スイカをころがした！',
  ],
  moon: [
    ['おつきみうさぎ', 'rabbit', '#fff0c4', ['ぺったん', 'まんまるだ〜', 'だんごたべた']],
    'おだんご',
    ['#ffe27a', '#3a3f7a'],
    ['#23264f', '#ffeeb0'],
    '#fffbe9',
    ['#8a6a00', '#4a4aa8', '#ffe88f', '#c0c4ff'],
    ['だんごおかわり', '#b88a2a', 'joy', 'bowl'],
    'おだんごをふらせた！',
  ],
  halloween: [
    ['まじょねこ', 'cat', '#8573b0', ['おかしくれにゃ', 'いたずらするにゃ', 'ひひひ…']],
    'まじょの帽子',
    ['#ff8c2e', '#5a2f86'],
    ['#3a1f5c', '#ffcf8f'],
    '#fff4e8',
    ['#c85a00', '#7a35b0', '#ffb870', '#d4a8ff'],
    ['おかしちょうだい', '#c85a1a', 'star', 'pumpkin'],
    'かぼちゃをふらせた！',
  ],
  autumn: [
    ['もみじハムスター', 'ham', '#d98a52', ['どんぐりみっけ', 'やきいも〜', 'ふかふか落ち葉']],
    'もみじ',
    ['#e8622a', '#ffc93c'],
    ['#ffe9d2', '#6b2a0a'],
    '#fff8ef',
    ['#c2410c', '#8a6a00', '#ffb08a', '#ffdf80'],
    ['やきいも！', '#a8482a', 'joy', 'fire'],
    'もみじをちらせた！',
  ],
  xmas: [
    ['ちびトナカイ', 'bear', '#b07a4a', ['シャンシャン♪', 'ソリひくよ！', 'はな、ひかってる']],
    'サンタの帽子',
    ['#d8343f', '#3fa35b'],
    ['#1f6b3c', '#fff'],
    '#f6fff8',
    ['#c8202f', '#1f7a3c', '#ff9a9a', '#98eba8'],
    ['プレゼント！', '#2f8a4a', 'star', 'heart'],
    'ツリーをふらせた！',
  ],
};
const SE = {},
  SK = Object.keys(SD),
  SN = k => SEASONS.find(s => s.id === k).n;
for (const k of SK) {
  const [p, h, , , , , st, fx] = SD[k],
    n = SN(k),
    add = (t, id, v) => {
      t[id] = v;
      SE[id] = k;
    };
  add(PT, 'pt_s_' + k, ['R', ...p]);
  add(FR_, 'fr_s_' + k, ['R', n + 'の輪']);
  add(BB, 'bb_s_' + k, ['R', n + 'の吹き出し']);
  add(NM, 'nm_s_' + k, ['R', n + 'の名前']);
  add(LT, 'lt_s_' + k, ['N', n + 'の便箋']);
  add(HT, 'ht_s_' + k, ['R', h]);
  add(ST, 'st_s_' + k, ['N', ...st, k]);
  SE[k] = k;
  FX['fx_s_' + k] = [n + 'の演出', 25, fx];
}
const setOf = k => Object.keys(SE).filter(i => SE[i] === k),
  seaOf = k => SE[k] || (k?.startsWith?.('fx_s_') ? k.slice(5) : ''),
  seaNow = k => !seaOf(k) || seaOf(k) === season()?.id;
const seaCss = () =>
  SK.map(k => {
    const [, , r, b, l, n] = SD[k],
      u = o => `url("data:image/svg+xml,${encodeURIComponent(moSv(k, o).replace('<svg ', '<svg width="48" height="52" '))}")`;
    return `.fr_s_${k}{box-shadow:0 0 0 3px ${r[0]},0 0 0 5px ${r[1]}}.fr_s_${k}::before{content:'';position:absolute;left:-22%;top:-26%;width:62%;height:62%;background:${u()} center/contain no-repeat}
.bub.bb_s_${k}{background:${u()} right 9px center/24px auto no-repeat,${b[0]}!important;color:${b[1]}!important;padding-right:42px;box-shadow:inset 0 0 0 2px ${r[0]}}.bub.bb_s_${k} a{color:inherit}
.lt_s_${k}{background:${u(0.15)} 8px 6px/38px auto space,${l}}
.nm_s_${k}{-webkit-background-clip:text;background-clip:text;color:transparent;background-image:linear-gradient(90deg,light-dark(${n[0]},${n[2]}),light-dark(${n[1]},${n[3]}))}aside .nm_s_${k}{background-image:linear-gradient(90deg,${n[2]},${n[3]})}.nm_s_${k}::after{content:'';display:inline-block;width:1.15em;height:1.15em;margin-inline-start:3px;vertical-align:-.2em;background:${u()} center/contain no-repeat}`;
  }).join('\n');
/* once per season everyone gets one item free; a finished set pays a bonus */
const sgKey = () => {
  const s = season();
  return s ? `sg_${s.id}${new Date(Date.now() + 10 * 864e5).getFullYear()}` : '';
};
function seaGift() {
  const g = G(),
    k = sgKey();
  if (!k || g.gf?.[k]) return;
  (g.gf = g.gf || {})[k] = 1;
  const a = setOf(season().id).filter(i => !has(i) && !ST[i]);
  if (a.length) {
    const i = a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
    g.items[i] = 1;
    touchIt(i);
    toast(`「${itemName(i)}」をもらった！`);
  } else {
    g.bal += 100;
    toast('全部持っているので、100pt もらった！');
  }
  saveP();
  playFx('fx_s_' + season().id);
  beep(784, 3);
  renderSide();
  renderMain();
}
function seaBonus(k) {
  const g = G();
  if (!SD[k] || g.gf?.['sc_' + k] || !setOf(k).every(has)) return;
  (g.gf = g.gf || {})['sc_' + k] = 1;
  g.bal += 300;
  saveP();
  playFx('fx_conf');
  beep(784, 4);
  toast(`${SN(k)}コンプリート！ 300pt もらった！`);
  renderSide();
  renderMain();
}
const seaDays = k =>
  SEASONS.filter(s => s.id === k)
    .map((s, i, a) =>
      a.length > 1
        ? i
          ? ''
          : `${(s.a / 100) | 0}/${s.a % 100}〜${(a[1].z / 100) | 0}/${a[1].z % 100}`
        : `${(s.a / 100) | 0}/${s.a % 100}〜${(s.z / 100) | 0}/${s.z % 100}`,
    )
    .join('');
const EX = { ...PT, ...TX, ...NM, ...LT, ...HT };
const TXI = new Set(Object.keys(TX));
const isTx = k => typeof k === 'string' && TXI.has(k);
function moveText(m) {
  const t = str(m.text, 2000),
    k = m.tx;
  if (['tx_glow', 'tx_big', 'tx_star'].includes(k) || [...t].length > 80 || URLRE.test(t) || m.men?.length)
    return `<span class="tx1 ${k}">${richText(m)}</span>`;
  return `<span class="txs ${k}" aria-label="${esc(t)}">${[...t].map((c, i) => `<i aria-hidden="true" style="--i:${i}">${c === ' ' || c === '　' ? '&nbsp;' : esc(c)}</i>`).join('')}</span>`;
}
function txPop() {
  const own = Object.keys(TX).filter(has);
  pop(
    '動く文字',
    `${stillWhy()}<p class="mute" style="margin-top:0">選ぶと、やめるまで送る文字が動きます。</p>${own.length ? `<button class="wb ${V.tx ? '' : 'go'}" data-act="txSet" data-id="">ふつうの文字</button>` + own.map(k => `<button class="wb ${V.tx === k ? 'go' : ''}" data-act="txSet" data-id="${k}">${moveText({ text: TX[k][1], tx: k })}</button>`).join('') : '<p>まだ持っていません。あそび場の「ショップ」か「ガチャ」で手に入ります。</p><button class="go" data-act="toShop">ショップへ</button>'}`,
    'tx',
  );
}
const hatArt = (k, z) => {
  const o = '#2a1730',
    S = `stroke="${o}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  return (
    {
      ht_ribbon: `<path d="M126 44l-20-12v24zM126 44l20-12v24z" fill="#ff4f6d" ${S}/><circle cx="126" cy="44" r="6" fill="#ff8fa0" ${S}/>`,
      ht_cap: `<path d="M62 52q4-34 38-34t38 34z" fill="#3b7bd6" ${S}/><path d="M132 52q26-2 30 8q-16 6-34 0z" fill="#2c5fa8" ${S}/><circle cx="100" cy="18" r="5" fill="#ffc93c" ${S}/>`,
      ht_flower: `<g transform="translate(66 46)">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-10" rx="7" ry="10" fill="#ffd0e0" stroke="${o}" stroke-width="3" transform="rotate(${a})"/>`).join('')}<circle r="5" fill="#ffc93c"/></g>`,
      ht_glass: `<circle cx="80" cy="90" r="16" fill="#fff5" ${S}/><circle cx="120" cy="90" r="16" fill="#fff5" ${S}/><path d="M96 90h8" ${S}/>`,
      ht_phones: `<path d="M38 92q0-58 62-58t62 58" fill="none" stroke="${o}" stroke-width="13"/><path d="M38 92q0-58 62-58t62 58" fill="none" stroke="#7a5cff" stroke-width="6"/><rect x="26" y="84" width="20" height="34" rx="9" fill="#7a5cff" ${S}/><rect x="154" y="84" width="20" height="34" rx="9" fill="#7a5cff" ${S}/>`,
      ht_halo: `<ellipse cx="100" cy="10" rx="34" ry="9" fill="none" stroke="${o}" stroke-width="12"/><ellipse cx="100" cy="10" rx="34" ry="9" fill="none" stroke="#ffe14d" stroke-width="6"/>`,
    }[k] || (SE[k] && HT[k] ? `<g transform="translate(20 20) scale(1.6)">${HW[SE[k]]}</g>` : '')
  );
};
function hatPop() {
  const own = Object.keys(HT).filter(has);
  pop(
    '帽子をかぶせる',
    own.length
      ? `<button class="wb" data-act="hatSet" data-id="">はずす</button>` +
          own
            .map(
              k =>
                `<button class="wb" data-act="hatSet" data-id="${k}"><span style="width:52px;display:inline-block"><svg viewBox="20 -6 150 130" style="display:block;width:100%">${hatArt(k)}</svg></span>${HT[k][1]}</button>`,
            )
            .join('')
      : '<p>まだ持っていません。あそび場の「ショップ」か「ガチャ」で手に入ります。</p><button class="go" data-act="toShop">ショップへ</button>',
    'hat',
  );
}

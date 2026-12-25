/* ---------- buddies: small animals that walk along the chat and sit next to your name ---------- */
const PT = {
  pt_cat: ['N', 'みけねこ', 'cat', '#f6b26b', ['にゃー', 'ゴロゴロ…', 'ねむいにゃ']],
  pt_dog: ['N', 'まめしば', 'dog', '#d99a5b', ['わん！', 'あそぼ！', 'しっぽフリフリ']],
  pt_chick: ['N', 'ひよこ', 'chick', '#ffd84d', ['ぴよ', 'ぴよぴよ！', 'ごはん？']],
  pt_frog: ['N', 'あまがえる', 'frog', '#7ccf5a', ['けろ', '雨すき', 'ぴょん']],
  pt_slime: ['N', 'ぷるスライム', 'slime', '#6cc7f2', ['ぷる…', 'ぷるぷる', 'のびーる']],
  pt_rabbit: ['R', 'しろうさぎ', 'rabbit', '#fff4f4', ['ぴょん！', 'もぐもぐ', 'さみしかった']],
  pt_ham: ['R', 'ハムスター', 'ham', '#f3c98b', ['ひまわりの種！', 'カラカラ…', 'ほっぺ満タン']],
  pt_peng: ['R', 'こペンギン', 'peng', '#3d4f78', ['ぺたぺた', 'つめたいの好き', 'すいーっ']],
  pt_fox: ['R', 'こぎつね', 'fox', '#f08a3c', ['こん！', 'ばけちゃうぞ', 'ふわふわ']],
  pt_bear: ['R', 'ねむねむくま', 'bear', '#a9744f', ['はちみつ…', 'すぴー', 'ぎゅー']],
  pt_axo: ['R', 'ウーパールーパー', 'axo', '#ffc2d1', ['うぱ？', 'ぷかぷか…', 'えら、ふさふさ']],
  pt_ghost: ['S', 'ひかるおばけ', 'ghost', '#dcd2ff', ['ばあ！', 'ふわ〜', 'こわくないよ']],
  pt_dragon: ['S', 'ちびドラゴン', 'dragon', '#5cc9a7', ['がおー（小声）', '火、出ちゃった', 'つよくなる！']],
};
function buddy(k) {
  const d = PT[k];
  if (!d) return '';
  const t = d[2],
    c = d[3],
    o = '#2a1730',
    S = `stroke="${o}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`,
    w = '#fffaf0',
    pink = '#ff9fb0',
    P2 = (a, f = c) => `<path d="${a}" fill="${f}" ${S}/>`;
  const eye = (x = 39, y = 42, r = 3.6) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${o}"/><circle cx="${100 - x}" cy="${y}" r="${r}" fill="${o}"/><circle cx="${x + 1.3}" cy="${y - 1.4}" r="1.2" fill="#fff"/><circle cx="${101.3 - x}" cy="${y - 1.4}" r="1.2" fill="#fff"/>`,
    ck = `<ellipse cx="31" cy="50" rx="4.500" ry="3" fill="${pink}"/><ellipse cx="69" cy="50" rx="4.500" ry="3" fill="${pink}"/>`,
    mo = `<path d="M45 49q2.500 4 5 0q2.500 4 5 0" fill="none" ${S}/>`;
  let b = '';
  const se = SE[k];
  if (t === 'daruma')
    b =
      P2('M50 8c26 0 38 18 38 42S74 88 50 88 12 74 12 50 24 8 50 8z') +
      `<path d="M50 24q-9-8-18-2q-10 8-7 22q4 18 25 18t25-18q3-14-7-22q-9-6-18 2z" fill="${w}" ${S}/><path d="M30 32q8-7 15-1M55 31q7-6 15 1" fill="none" stroke="${o}" stroke-width="5" stroke-linecap="round"/><path d="M34 72h32M50 66v14M22 66q4 8 10 12M78 66q-4 8-10 12" stroke="#ffd23f" stroke-width="4" stroke-linecap="round" fill="none"/>` +
      eye(38, 43) +
      `<path d="M43 52q7 5 14 0" fill="none" ${S}/>` +
      ck;
  else if (t === 'slime')
    b =
      P2('M50 14Q58 30 74 42q14 12 10 30q-3 12-34 12t-34-12q-4-18 10-30Q42 30 50 14z') +
      `<path d="M30 52q4-10 12-16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>` +
      eye(40, 58) +
      `<path d="M45 66q5 5 10 0" fill="none" ${S}/><ellipse cx="30" cy="66" rx="5" ry="3" fill="${pink}"/><ellipse cx="70" cy="66" rx="5" ry="3" fill="${pink}"/>`;
  else if (t === 'ghost')
    b =
      P2('M50 10c22 0 30 18 30 36v34q-6 8-10 0q-5 8-10 0q-5 8-10 0q-5 8-10 0q-5 8-10 0q-4 8-10 0V46c0-18 8-36 30-36z') +
      P2('M20 50q-10 2-10 12q8 0 12-4M80 50q10 2 10 12q-8 0-12-4') +
      eye(40, 40, 4.5) +
      `<ellipse cx="50" cy="53" rx="5" ry="6" fill="${o}"/><ellipse cx="32" cy="50" rx="5" ry="3" fill="${pink}"/><ellipse cx="68" cy="50" rx="5" ry="3" fill="${pink}"/>` +
      (se === 'rain'
        ? `<path d="M24 62q26 9 52 0" fill="none" stroke="${o}" stroke-width="9" stroke-linecap="round"/><path d="M24 62q26 9 52 0" fill="none" stroke="#7f8ff0" stroke-width="4.500" stroke-linecap="round"/>` +
          P2('M50 67l-10-6v12zM50 67l10-6v12z', '#7f8ff0')
        : '<path d="M84 14l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffd84d"/>');
  else if (t === 'axo') {
    // feathery gills, eyes far apart, a wide smile and a finned tail
    const gill = P2('M28 29Q13 25 8 8Q25 10 35 23zM21 42Q8 43 1 32Q14 27 25 34zM21 54Q11 62 2 59Q8 47 21 46z', '#ff6f91');
    b =
      P2('M60 82Q86 86 94 60Q76 58 62 70z', '#ffdbe4') +
      P2('M34 60Q28 84 38 87h24Q72 84 66 60z') +
      `<ellipse cx="50" cy="78" rx="11" ry="7" fill="${w}"/>` +
      P2('M34 72q-10 2-10 9q7 3 13-3M66 72q10 2 10 9q-7 3-13-3') +
      gill +
      `<g transform="translate(100 0) scale(-1 1)">${gill}</g>` +
      P2('M50 19c22 0 33 11 33 26S70 69 50 69 17 60 17 45s11-26 33-26z') +
      eye(30, 43, 3.6) +
      `<path d="M37 53q13 9 26 0" fill="none" ${S}/><ellipse cx="26" cy="53" rx="5" ry="3" fill="${pink}"/><ellipse cx="74" cy="53" rx="5" ry="3" fill="${pink}"/>`;
  } else if (t === 'frog')
    b =
      P2('M26 74q-14 2-12 10h20M74 74q14 2 12 10H66') +
      P2('M50 34c24 0 36 12 36 28s-14 24-36 24-36-8-36-24 12-28 36-28z') +
      `<ellipse cx="50" cy="74" rx="20" ry="10" fill="#e6f7c8"/>` +
      `<circle cx="32" cy="30" r="12" fill="${c}" ${S}/><circle cx="68" cy="30" r="12" fill="${c}" ${S}/><circle cx="32" cy="29" r="6" fill="${o}"/><circle cx="68" cy="29" r="6" fill="${o}"/><circle cx="34" cy="27" r="2" fill="#fff"/><circle cx="70" cy="27" r="2" fill="#fff"/><path d="M36 56q14 11 28 0" fill="none" ${S}/><ellipse cx="25" cy="56" rx="5" ry="3" fill="${pink}"/><ellipse cx="75" cy="56" rx="5" ry="3" fill="${pink}"/>`;
  else if (t === 'chick')
    b =
      P2('M40 82v6M60 82v6M36 88h8M56 88h8', 'none') +
      P2('M50 14c22 0 34 16 34 36S70 84 50 84 16 70 16 50s12-36 34-36z') +
      P2('M18 50q-12 6-6 18q10 0 12-8M82 50q12 6 6 18q-10 0-12-8') +
      P2('M50 14q-6-10 2-12q0 6 6 4q-4 6-8 8z') +
      eye(38, 44) +
      P2('M43 50h14l-7 9z', '#ff9a3c') +
      ck;
  else if (t === 'peng')
    b =
      P2('M34 82q-8 0-8 6h18M66 82q8 0 8 6H56', '#ff9a3c') +
      P2('M50 10c24 0 32 20 32 42S70 86 50 86 18 74 18 52s8-42 32-42z') +
      P2('M19 48q-14 8-10 24q8-2 12-10M81 48q14 8 10 24q-8-2-12-10') +
      `<path d="M50 32q-8-10-18-2q-8 10-4 28q4 22 22 22t22-22q4-18-4-28q-10-8-18 2z" fill="${w}"/>` +
      eye(38, 42) +
      P2('M44 48h12l-6 7z', '#ff9a3c') +
      ck;
  else {
    const ear = {
      cat: P2('M26 30L22 8l20 11zM74 30L78 8 58 19z') + '<path d="M29 23l-2-8 8 5zM71 23l2-8-8 5z" fill="#ffb3bf"/>',
      fox: P2('M25 32L18 4l24 15zM75 32L82 4 58 19z') + `<path d="M27 22l-3-11 10 7zM73 22l3-11-10 7z" fill="${o}"/>`,
      dog: P2('M28 20Q10 16 11 38q4 12 15 8zM72 20q18-4 17 18q-4 12-15 8z', '#a9744f'),
      rabbit:
        P2('M36 22Q24-6 34 0q12 2 12 22zM64 22Q76-6 66 0Q54 2 54 22z') +
        '<path d="M38 18q-5-12-2-13q5 3 5 13zM62 18q5-12 2-13q-5 3-5 13z" fill="#ffb3bf"/>',
      ham: `<circle cx="28" cy="20" r="9" fill="${c}" ${S}/><circle cx="72" cy="20" r="9" fill="${c}" ${S}/><circle cx="28" cy="20" r="4" fill="#ffb3bf"/><circle cx="72" cy="20" r="4" fill="#ffb3bf"/>`,
      bear: `<circle cx="27" cy="20" r="10" fill="${c}" ${S}/><circle cx="73" cy="20" r="10" fill="${c}" ${S}/><circle cx="27" cy="20" r="5" fill="#e0b48c"/><circle cx="73" cy="20" r="5" fill="#e0b48c"/>`,
      dragon:
        P2('M34 16Q28 2 22 4q-2 10 8 18zM66 16Q72 2 78 4q2 10-8 18z', '#ffe9a3') +
        P2('M22 66Q0 60 4 42q12 2 22 14zM78 66q22-6 18-24q-12 2-22 14z', '#ffd27a'),
    }[t];
    const tail = {
      cat: 'M70 78q18 0 16-20',
      fox: '',
      dog: 'M70 74q12-2 12-14',
      dragon: 'M70 80q18 2 20-12',
      bear: '',
      ham: '',
      rabbit: '',
    }[t];
    b =
      (tail
        ? `<path d="${tail}" fill="none" stroke="${o}" stroke-width="11" stroke-linecap="round"/><path d="${tail}" fill="none" stroke="${c}" stroke-width="5.500" stroke-linecap="round"/>`
        : t === 'fox'
          ? P2('M68 80q26 4 26-22q-14 0-24 10z') + `<path d="M94 58q-8 0-13 4q6 4 10 8q3-6 3-12z" fill="${w}"/>`
          : '') +
      ear +
      P2('M50 58c17 0 24 9 24 18s-9 11-24 11-24-2-24-11 7-18 24-18z') +
      `<ellipse cx="50" cy="77" rx="13" ry="8" fill="${t === 'rabbit' ? '#ffe3e3' : w}"/>` +
      P2('M50 13c22 0 33 12 33 28S70 66 50 66 17 57 17 41s11-28 33-28z');
    if (t === 'cat' && !se)
      b += `<path d="M50 14v9M42 16v6M58 16v6" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="M62 15q16 4 19 18q-10 2-16-4z" fill="#8a5a2b"/><path d="M12 44l10 1M12 52l10-2M88 44l-10 1M88 52l-10-2" ${S}/>`;
    if (t === 'fox') b += `<path d="M20 48q14 0 30 8q16-8 30-8q-6 17-30 17T20 48z" fill="${w}"/>`;
    if (t === 'dog') b += `<ellipse cx="50" cy="53" rx="15" ry="10" fill="${w}"/>`;
    if (t === 'ham')
      b += `<ellipse cx="33" cy="52" rx="13" ry="10" fill="${w}"/><ellipse cx="67" cy="52" rx="13" ry="10" fill="${w}"/>`;
    if (t === 'bear') b += `<ellipse cx="50" cy="51" rx="12" ry="9" fill="#e0b48c"/>`;
    if (t === 'dragon')
      b +=
        '<circle cx="45" cy="50" r="1.500" fill="#2a1730"/><circle cx="55" cy="50" r="1.500" fill="#2a1730"/><path d="M50 13l-5-7 5-4 5 4z" fill="#ffd27a" stroke="#2a1730" stroke-width="3"/>';
    b +=
      (t === 'bear' && !se ? `<path d="M34 41q5 4 10 0M56 41q5 4 10 0" fill="none" ${S}/>` : eye()) +
      (t === 'dragon'
        ? `<path d="M43 56q7 5 14 0" fill="none" ${S}/><path d="M46 58v4h4" fill="#fff" ${S}/>`
        : `<ellipse cx="50" cy="47.500" rx="3" ry="2.200" fill="${o}"/>` + mo) +
      ck +
      P2('M36 85v4M64 85v4', 'none');
  }
  if (se === 'xmas')
    b =
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M36 16Q30 4 20 4M30 7q0-8-5-13M64 16Q70 4 80 4M70 7q0-8 5-13" stroke="${o}" stroke-width="9"/><path d="M36 16Q30 4 20 4M30 7q0-8-5-13M64 16Q70 4 80 4M70 7q0-8 5-13" stroke="#8a5a2b" stroke-width="4"/></g>` +
      b +
      `<circle cx="50" cy="47" r="6.500" fill="#ff3b4a" ${S}/><circle cx="48" cy="45" r="1.800" fill="#fff"/><path d="M27 63q23 9 46 0" fill="none" stroke="${o}" stroke-width="10" stroke-linecap="round"/><path d="M27 63q23 9 46 0" fill="none" stroke="#3fa35b" stroke-width="5" stroke-linecap="round"/>`;
  else if (se && !['newyear', 'rain'].includes(se))
    b += t === 'rabbit' ? `<g transform="translate(21 16) scale(.58)">${HW[se]}</g>` : HW[se];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${se ? '-2 -12 104 104' : '0 -4 100 98'}" role="img" aria-label="${esc(d[1])}">${b}</svg>`;
}
const bdTag = id => {
  const k = eqOf(id).p;
  return k ? `<i class="bdi ${k}" title="${esc(PT[k][1])}"></i>` : '';
};
const nmH = (id, x) => {
  const k = eqOf(id).n,
    t = esc(nameOf(id, x));
  return k ? `<span class="nm ${k}">${t}</span>` : t;
};
const bfLv = k => {
  const n = G().bf?.[k] || 0;
  return n >= 300 ? 5 : n >= 120 ? 4 : n >= 50 ? 3 : n >= 15 ? 2 : n > 0 ? 1 : 0;
};
const buddyBar = () => {
  const k = cleanEq(P.g?.eq).p;
  return `<div class="bdw">${k && P.g?.bd !== false ? `<button type="button" class="bdy" data-act="bdPat" aria-label="${esc(PT[k][1])}をなでる">${buddy(k)}</button>` : ''}</div>`;
};
function bfAdd(n) {
  const g = G(),
    k = cleanEq(g.eq).p;
  if (!k) return;
  g.bf = g.bf || {};
  const a = bfLv(k);
  g.bf[k] = (g.bf[k] || 0) + n;
  if (bfLv(k) > a && a) toast(`${PT[k][1]} のなつき度が ${'♥'.repeat(bfLv(k))} に！`);
}
function bdHop(t) {
  const e = $('.bdy');
  if (!e) return;
  e.classList.remove('hop');
  void e.offsetWidth;
  e.classList.add('hop');
  if (t) {
    let b = e.querySelector('em');
    if (!b) {
      b = document.createElement('em');
      e.append(b);
    }
    b.textContent = t;
    keepInView(b);
  }
  // then walk on
  clearTimeout(e.t);
  e.t = setTimeout(() => {
    e.querySelector('em')?.remove();
    e.classList.remove('hop');
  }, 2200);
}
/* the words are centred over the buddy; near an edge of the chat they move inwards so that none are cut off */
function keepInView(b) {
  b.style.marginLeft = '0px';
  const area = $('#main').getBoundingClientRect(),
    r = b.getBoundingClientRect(),
    gap = 8;
  const dx = Math.max(0, area.left + gap - r.left) - Math.max(0, r.right - (area.right - gap));
  b.style.marginLeft = dx + 'px';
}
function bdPat() {
  const k = cleanEq(P.g?.eq).p;
  if (!k) return;
  const g = G();
  rollDay();
  if ((g.d.pat || 0) < 10) {
    g.d.pat = (g.d.pat || 0) + 1;
    bfAdd(1);
    saveP();
  }
  beep(880, 1);
  bdHop(PT[k][4][(Math.random() * 3) | 0]);
}

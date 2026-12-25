/* ---------- buddies: small animals that walk along the chat and sit next to your name ---------- */
const PT = {
  pt_cat: ['N', 'みけねこ', 'cat', '#fff3e2', ['にゃー', 'ゴロゴロ…', 'ねむいにゃ']],
  pt_dog: ['N', 'まめしば', 'dog', '#f0bd86', ['わん！', 'あそぼ！', 'しっぽフリフリ']],
  pt_chick: ['N', 'ひよこ', 'chick', '#ffe88f', ['ぴよ', 'ぴよぴよ！', 'ごはん？']],
  pt_frog: ['N', 'あまがえる', 'frog', '#b4e09a', ['けろ', '雨すき', 'ぴょん']],
  pt_slime: ['N', 'ぷるスライム', 'slime', '#aee0f7', ['ぷる…', 'ぷるぷる', 'のびーる']],
  pt_rabbit: ['R', 'しろうさぎ', 'rabbit', '#fffafa', ['ぴょん！', 'もぐもぐ', 'さみしかった']],
  pt_ham: ['R', 'ハムスター', 'ham', '#f8d9ac', ['ひまわりの種！', 'カラカラ…', 'ほっぺ満タン']],
  pt_peng: ['R', 'こペンギン', 'peng', '#8094c2', ['ぺたぺた', 'つめたいの好き', 'すいーっ']],
  pt_fox: ['R', 'こぎつね', 'fox', '#f8b57c', ['こん！', 'ばけちゃうぞ', 'ふわふわ']],
  pt_bear: ['R', 'ねむねむくま', 'bear', '#cfa683', ['はちみつ…', 'すぴー', 'ぎゅー']],
  pt_axo: ['R', 'ウーパールーパー', 'axo', '#ffd3de', ['うぱ？', 'ぷかぷか…', 'えら、ふさふさ']],
  pt_ghost: ['S', 'ひかるおばけ', 'ghost', '#f1ecff', ['ばあ！', 'ふわ〜', 'こわくないよ']],
  pt_dragon: ['S', 'ちびドラゴン', 'dragon', '#a9e0ca', ['がおー（小声）', '火、出ちゃった', 'つよくなる！']],
};
/* --- drawing: big head, low eyes, thin lines in the colour of the body itself, soft colours --- */
const hexOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
  mixC = (a, b, t) =>
    '#' +
    hexOf(a)
      .map((v, i) =>
        Math.round(v + (hexOf(b)[i] - v) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join(''),
  INK = '#5b3d46';
/* t: which animal, c: its colour, se: season, mood: '' / 'sad' / 'nap'. A picture 100 wide and 92 high, without the <svg> around it */
function critter(t, c, se, mood) {
  const o = mixC(c, INK, 0.62),
    S = `stroke="${o}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"`,
    w = '#fffdf8',
    pink = '#ffa9b8',
    F = (a, f = c) => `<path d="${a}" fill="${f}" ${S}/>`,
    two = a => a + `<g transform="translate(100 0) scale(-1 1)">${a}</g>`,
    line = (a, n = 2) =>
      `<path d="${a}" fill="none" stroke="${INK}" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round"/>`,
    rope = (a, f, n) =>
      `<path d="${a}" fill="none" stroke="${o}" stroke-width="${n + 4.6}" stroke-linecap="round"/><path d="${a}" fill="none" stroke="${f}" stroke-width="${n}" stroke-linecap="round"/>`;
  const eyes = (x = 36, y = 47) =>
      mood === 'sad'
        ? two(line(`M${x - 4} ${y}q4 3.500 8 0`)) + `<path d="M${x - 3} ${y + 5}q-3 5 0 6q3-1 0-6z" fill="#8fd0f5"/>`
        : mood === 'nap'
          ? two(line(`M${x - 4} ${y}q4 4 8 0`))
          : [x, 100 - x]
              .map(
                q =>
                  `<ellipse cx="${q}" cy="${y}" rx="3.700" ry="4.500" fill="${INK}"/><circle cx="${q - 1.2}" cy="${y - 1.7}" r="1.600" fill="#fff"/><circle cx="${q + 1.3}" cy="${y + 1.8}" r=".8" fill="#fff" opacity=".85"/>`,
              )
              .join(''),
    cheeks = (x = 27, y = 55) => two(`<ellipse cx="${x}" cy="${y}" rx="5" ry="3" fill="${pink}" opacity=".8"/>`),
    mouth = (y = 53) =>
      mood === 'sad' ? line(`M47 ${y + 2.5}q3-2.500 6 0`) : line(`M45.500 ${y}q2.200 2.800 4.500 0q2.300 2.800 4.500 0`, 1.8),
    smile = (y = 53, r = 4) =>
      mood === 'sad' ? line(`M${50 - r} ${y + 2}q${r}-3 ${2 * r} 0`) : line(`M${50 - r} ${y}q${r} 3.600 ${2 * r} 0`),
    nose = y => `<ellipse cx="50" cy="${y}" rx="2" ry="1.400" fill="${INK}"/>`,
    HEAD = 'M50 14c24 0 35 13 35 29S72 68 50 68 15 59 15 43s11-29 35-29z',
    feet = two(`<ellipse cx="41" cy="86.500" rx="6.500" ry="4" fill="${c}" ${S}/>`),
    body = feet + F('M50 58c13 0 20 8 20 17s-7 12-20 12-20-3-20-12 7-17 20-17z'),
    arms = two(F('M35 69q-7 3-6 8q5 2 9-3'));
  let b = '';
  if (t === 'daruma')
    b =
      F('M50 14c25 0 36 17 36 38S73 89 50 89 14 73 14 52s11-38 36-38z') +
      `<path d="M50 28q-8-7-17-2q-9 7-6 19q4 14 23 14t23-14q3-12-6-19q-9-5-17 2z" fill="${w}" ${S}/>` +
      line('M32 35q5-4 10-1M58 34q5-3 10 1', 2.6) +
      eyes(38, 44) +
      cheeks(31, 51) +
      smile(50, 3.5) +
      `<path d="M38 74h24M50 67v14M24 66q4 8 9 11M76 66q-4 8-9 11" stroke="#ffd86b" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  else if (t === 'slime')
    b =
      F('M50 20Q55 32 70 42q17 12 14 29q-3 16-34 16t-34-16q-3-17 14-29Q45 32 50 20z') +
      `<path d="M28 58q3-8 10-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".85"/>` +
      eyes(38, 64) +
      cheeks(29, 71) +
      smile(69, 3.5);
  else if (t === 'ghost')
    b =
      F('M50 14c20 0 30 15 30 32v34q-5 7-10 1q-5 7-10 0q-5 6-10 0q-5 6-10 0q-5 7-10 0q-5 6-10-1V46c0-17 10-32 30-32z') +
      two(F('M21 56q-9 1-9 9q7 1 10-3')) +
      eyes(39, 44) +
      cheeks(30, 52) +
      (mood === 'sad' ? smile(51, 3) : `<ellipse cx="50" cy="52" rx="2.600" ry="3" fill="${INK}"/>`) +
      (se === 'rain'
        ? rope('M26 64q24 8 48 0', '#9db0f5', 3.5) + F('M50 68l-9-5v11zM50 68l9-5v11z', '#9db0f5')
        : '<path d="M85 16l1.800 5.200 5.200 1.800-5.200 1.800-1.800 5.200-1.800-5.200-5.200-1.800 5.200-1.800z" fill="#ffe07a"/>');
  else if (t === 'frog')
    b =
      two(`<ellipse cx="33" cy="85" rx="11" ry="4.500" fill="${c}" ${S}/>`) +
      F('M50 60c17 0 24 8 24 16s-8 11-24 11-24-3-24-11 7-16 24-16z') +
      `<ellipse cx="50" cy="78" rx="13" ry="7" fill="${mixC(c, '#ffffff', 0.7)}"/>` +
      two(`<circle cx="31" cy="27" r="10" fill="${c}" ${S}/>`) +
      F('M50 22c24 0 35 10 35 23S72 67 50 67 15 58 15 45s11-23 35-23z') +
      two(`<circle cx="31" cy="28.500" r="8.400" fill="${c}"/>`) +
      eyes(31, 28) +
      cheeks(26, 50) +
      smile(46, 6);
  else if (t === 'chick')
    b =
      two(`<path d="M42 84v4M38.500 89h7" stroke="#f5a45a" stroke-width="2.600" stroke-linecap="round" fill="none"/>`) +
      F('M50 18c-2-5-1-9 3-10q-1 4 2 5q4-1 5 1q-3 4-8 4z') +
      F('M50 17c23 0 34 16 34 36S71 86 50 86 16 73 16 53s11-36 34-36z') +
      two(F('M19 55q-9 5-6 13q7 1 11-5')) +
      eyes(36, 47) +
      cheeks(27, 55) +
      `<path d="M45.500 51.500q4.500-3 9 0q-1.500 5-4.500 5t-4.500-5z" fill="#ffb566" stroke="#d98a45" stroke-width="1.600" stroke-linejoin="round"/>`;
  else if (t === 'peng')
    b =
      two(`<ellipse cx="41" cy="86.500" rx="7" ry="3.600" fill="#ffb566" stroke="#d98a45" stroke-width="2"/>`) +
      two(F('M20 55q-9 5-8 15q7 0 11-7')) +
      F('M50 14c23 0 33 17 33 38S70 86 50 86 17 73 17 52s10-38 33-38z') +
      `<path d="M50 34q-7-7-16-3q-9 6-8 18q2 9 6 13q-2 19 18 19t18-19q4-4 6-13q1-12-8-18q-9-4-16 3z" fill="${w}"/>` +
      eyes(37, 47) +
      cheeks(30, 55) +
      `<path d="M46 51.500q4-2.500 8 0q-1.500 4.500-4 4.500t-4-4.500z" fill="#ffb566" stroke="#d98a45" stroke-width="1.500" stroke-linejoin="round"/>`;
  else if (t === 'axo') {
    // one soft frill on each side, three round petals; eyes low, a tiny smile
    const g = mixC(c, '#ff8fab', 0.55),
      gill =
        F('M30 22C24 9 13 7 12 15C12 21 18 26 21 31C11 26 2 28 4 35C6 41 14 41 19 43C11 44 5 50 9 55C13 59 21 55 26 50z', g) +
        `<path d="M17 15q4 5 8 11M9 34q6 1 11 4M13 52q5-1 9-5" fill="none" stroke="#fff" stroke-width="1.800" stroke-linecap="round" opacity=".6"/>`;
    b =
      F('M66 80Q82 82 86 68Q76 64 66 71z', mixC(c, '#ffffff', 0.35)) +
      body +
      `<ellipse cx="50" cy="78" rx="10" ry="6" fill="${w}" opacity=".8"/>` +
      arms +
      two(gill) +
      F('M50 19c23 0 33 11 33 25S71 67 50 67 17 58 17 44s10-25 33-25z') +
      eyes(33, 46) +
      cheeks(27, 54) +
      smile(51, 4);
  } else {
    const inn = mixC(c, pink, 0.75),
      lite = mixC(c, '#ffffff', 0.72);
    const ear = {
      cat: two(F('M22 33Q19 15 25 11Q32 12 42 19z') + `<path d="M26 24q-1-6 1-8q4 1 7 4z" fill="${inn}"/>`),
      mochi: two(F('M23 31Q18 14 27 11Q36 11 41 18z') + `<path d="M27 24q-2-7 2-8q4 0 7 3z" fill="${inn}"/>`),
      fox: two(
        F('M21 35Q15 13 21 8Q31 10 43 19z') + `<path d="M20 15q-1-5 2-5q6 2 10 5q-7 0-12 0z" fill="${mixC(c, INK, 0.7)}"/>`,
      ),
      dog: two(F('M29 18Q14 14 11 27q-1 13 8 14q6-1 9-12z', mixC(c, '#8a5a3a', 0.35))),
      rabbit: two(F('M31 22Q24-2 33 1q10 2 11 19z') + `<path d="M35 17q-4-12-1-12q4 2 5 11z" fill="${inn}"/>`),
      ham: two(`<circle cx="27" cy="21" r="7.500" fill="${c}" ${S}/><circle cx="27.500" cy="21.500" r="3.800" fill="${inn}"/>`),
      bear: two(`<circle cx="26" cy="21" r="8.500" fill="${c}" ${S}/><circle cx="26.500" cy="21.500" r="4.200" fill="${lite}"/>`),
      dragon:
        two(F('M27 24Q21 19 21 11Q22 7 26 9Q33 13 37 18z', '#fff0c2')) +
        two(F('M33 72Q24 60 13 62Q12 67 17 69Q14 73 18 75Q20 79 32 78z', mixC(c, '#fff3b8', 0.7))),
    }[t];
    const tail =
      t === 'cat' || t === 'mochi'
        ? rope('M68 80q11 0 11-11', c, 5)
        : t === 'dog'
          ? rope('M68 78q10-1 8-9q-5-2-6 3', c, 5)
          : t === 'dragon'
            ? rope('M67 81q13 2 15-7', c, 5)
            : t === 'fox'
              ? F('M66 81q22 5 23-16q-13-1-23 8z') + `<path d="M88 66.500q-6 0-9 2.500q4 3 6 6.500q3-4 3-9z" fill="${w}"/>`
              : t === 'rabbit'
                ? `<circle cx="70" cy="80" r="5" fill="${w}" ${S}/>`
                : '';
    b =
      tail +
      body +
      `<ellipse cx="50" cy="78" rx="11" ry="6.500" fill="${t === 'rabbit' ? mixC(c, pink, 0.18) : w}" opacity=".85"/>` +
      arms +
      ear +
      F(HEAD);
    // markings lie inside the head and leave its line free
    if (t === 'cat' && !se)
      b +=
        '<path d="M54 15.300c15 .5 26 7 28.500 20q-9 3-18-3q-8-6-10.500-17z" fill="#e9a566" opacity=".9"/><path d="M46 15.300c-14 .5-25 6-28 18q7 3 15-2q8-5 13-16z" fill="#a98468" opacity=".75"/>';
    if (t === 'fox' || t === 'dog')
      b += `<path d="M17.500 48q10-2 17 3q8 5 15.500 0q7.500 5 15.500 0q7-5 17-3Q79 66.500 50 66.700T17.500 48z" fill="${w}"/>`;
    if (t === 'ham') b += `<path d="M17 47q12-4 20 4q6 6 13 2q7 4 13-2q8-8 20-4Q80 66.500 50 66.700T17 47z" fill="${w}"/>`;
    if (t === 'bear') b += `<ellipse cx="50" cy="54.500" rx="9" ry="6.500" fill="${lite}"/>`;
    if (t === 'dragon')
      b += `<ellipse cx="50" cy="55" rx="11" ry="7" fill="${lite}"/><circle cx="47" cy="52" r="1" fill="${INK}"/><circle cx="53" cy="52" r="1" fill="${INK}"/>`;
    b += eyes() + cheeks() + (t === 'dragon' ? smile(56, 3) : (t === 'mochi' ? '' : nose(51)) + mouth(t === 'mochi' ? 52 : 53));
  }
  if (se === 'xmas')
    b =
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${two('<path d="M36 17Q31 7 22 7M31 10q0-6-4-9" stroke="#6b4a35" stroke-width="7"/><path d="M36 17Q31 7 22 7M31 10q0-6-4-9" stroke="#b58a66" stroke-width="3.500"/>')}</g>` +
      b +
      `<circle cx="50" cy="51" r="4.500" fill="#ff6b76" stroke="#c23f4c" stroke-width="1.600"/><circle cx="48.500" cy="49.500" r="1.300" fill="#fff"/>` +
      rope('M31 67q19 7 38 0', '#7fc293', 4);
  else if (se && !['newyear', 'rain'].includes(se))
    b += (t === 'rabbit' ? `<g transform="translate(21 16) scale(.58)">${HW[se]}</g>` : HW[se]).replaceAll('#2a1730', '#7a525c');
  return b;
}
function buddy(k) {
  const d = PT[k];
  if (!d) return '';
  const se = SE[k];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${se ? '-2 -12 104 104' : '0 -3 100 97'}" role="img" aria-label="${esc(d[1])}">${critter(d[2], se ? mixC(d[3], '#ffffff', 0.18) : d[3], se, d[2] === 'bear' && !se ? 'nap' : '')}</svg>`;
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

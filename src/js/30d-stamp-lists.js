/* ---------- stamp lists ----------
   Above the stamps: everything, the ones used most (counted by itself), and lists one makes and names.
   A stamp is known by "i:" + its id, a line of text by "t:" + the text. */
const SL_MAX = 12, // lists
  SL_USE = 16; // shown under "used most"
const slAll = () => [
  ...Object.keys(ST)
    .filter(has)
    .map(k => 'i:' + k),
  ...STAMPS.map(t => 't:' + t),
];
const slOk = l =>
  Array.isArray(l) &&
  l.length <= SL_MAX &&
  l.every(x => idOk(x?.id) && str(x.n, 12) && Array.isArray(x.s) && x.s.length < 300 && x.s.every(k => /^[it]:/.test(k)));
const slNow = () => (P.stl || []).find(l => l.id === P.stv);
/* counts what was sent; the first time from the messages that are still here */
function slCount() {
  if (P.stc && typeof P.stc === 'object') return P.stc;
  const c = (P.stc = {});
  for (const x of [...S.values(), ...DM.values()])
    for (const m of liveIn(x, 'msgs'))
      if (m.by === me && m.kind === 'stamp') {
        const k = m.sid ? 'i:' + m.sid : 't:' + m.text;
        c[k] = (c[k] || 0) + 1;
      }
  return c;
}
function slUsed(k) {
  const c = slCount();
  c[k] = (c[k] || 0) + 1;
  saveP();
}
function slShown() {
  const all = slAll();
  if (V.stE || !P.stv) return all;
  if (P.stv === 'use') {
    const c = slCount();
    return all
      .filter(k => c[k])
      .sort((a, b) => c[b] - c[a])
      .slice(0, SL_USE);
  }
  const l = slNow();
  return l ? l.s.filter(k => all.includes(k)) : all;
}
const slOne = k => {
  const i = k.slice(2),
    on = V.stE && slNow()?.s.includes(k),
    at = V.stE ? `data-act="slPut" data-k="${esc(k)}" aria-pressed="${!!on}"` : '';
  return k[0] === 'i'
    ? `<button class="sb${on ? ' in' : ''}" ${at || `data-act="stamp2" data-id="${i}"`} aria-label="${esc(ST[i][1])}">${art(i, false)}<small class="stn">${esc(ST[i][1])}</small></button>`
    : `<button class="${on ? 'in' : ''}" ${at || `data-act="stamp" data-s="${esc(i)}"`}>${esc(i)}</button>`;
};
const slBar = () => {
  const l = slNow(),
    tab = (v, n) => `<button data-act="slTab" data-v="${v}" aria-pressed="${(P.stv || '') === v}">${esc(n)}</button>`;
  if (V.stE && l)
    return `<b>「${esc(l.n)}」に入れるスタンプを押してね</b><button class="go" data-act="slEnd">できた</button><button data-act="slName">名前</button><button data-act="slDel">リストを消す</button>`;
  return `${tab('', 'ぜんぶ')}${tab('use', 'よく使う')}${(P.stl || []).map(l => tab(l.id, l.n)).join('')}${l ? '<button data-act="slEdit">入れかえ</button>' : ''}<button data-act="slNew" aria-label="新しいリストを作る">＋ リスト</button>`;
};
const slEmpty = () =>
  V.stE || slShown().length
    ? ''
    : `<span class="mute">${P.stv === 'use' ? 'スタンプを送ると、よく使う順にここに並びます' : '「入れかえ」を押して、スタンプを入れてね'}</span>`;
function slDraw() {
  const b = $('.stl');
  if (b) b.innerHTML = slBar();
  renderTray();
}
function slAct(a, b) {
  const l = slNow();
  if (a === 'slTab') {
    P.stv = b.dataset.v;
    V.stE = false;
  } else if (a === 'slNew') {
    if ((P.stl || []).length >= SL_MAX) return toast(`リストは${SL_MAX}個までです`);
    return askText('スタンプのリスト', '名前を決めてね（例：あいさつ、ゲーム中）', '', 12, t => {
      const id = 'l' + rnd(6);
      P.stl = [...(P.stl || []), { id, n: t, s: [] }];
      P.stv = id;
      V.stE = true;
      P.slU = Date.now();
      saveP();
      slDraw();
    });
  } else if (!l) return;
  else if (a === 'slEdit') V.stE = true;
  else if (a === 'slEnd') V.stE = false;
  else if (a === 'slPut') {
    const k = b.dataset.k;
    P.slU = Date.now();
    l.s = l.s.includes(k) ? l.s.filter(x => x !== k) : [...l.s, k];
  } else if (a === 'slName')
    return askText('リストの名前', '新しい名前を決めてね', l.n, 12, t => {
      l.n = t;
      P.slU = Date.now();
      saveP();
      slDraw();
    });
  else if (a === 'slDel') {
    if (!confirm(`リスト「${l.n}」を消しますか？（スタンプそのものは消えません）`)) return;
    P.slU = Date.now();
    P.stl = P.stl.filter(x => x !== l);
    P.stv = '';
    V.stE = false;
  }
  saveP();
  const t = $('.stamps'),
    at = t?.scrollLeft;
  slDraw();
  if (t) t.scrollLeft = a === 'slPut' ? at : 0;
}

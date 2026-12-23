/* ---------- typing ---------- */
var typT;
function typing(on) {
  if (!X || !!X.typOn === !!on) return;
  X.typOn = !!on;
  if (X.dm) dmSend(X.uid, { t: 'typing', on: !!on });
  else X.prof?.set(p => ({ ...p, typing: on ? V.ch : null })).catch(() => {});
}
function renderTyping() {
  const e = $('#typing');
  if (!e) return;
  let t = [];
  if (X.dm) {
    if (Date.now() - X.typ < 8000) t = [X.uid];
  } else if (prof) {
    const all = prof.getAll();
    t = Object.keys(all).filter(u => u !== me && online.has(u) && all[u] && all[u].typing === V.ch);
  }
  e.textContent = t.length
    ? t
        .slice(0, 3)
        .map(u => nameOf(u))
        .join('、') + ' が入力中…'
    : '';
}

/* ---------- stats ---------- */
function stats(id) {
  const attended = live('plans').filter(p => own(p.done, id)).length,
    made = live('plans').filter(p => p.by === id).length,
    ms = live('msgs').filter(m => m.by === id);
  const said = ms.filter(m => m.kind === 'text' || m.kind === 'stamp').length,
    rolls = ms.filter(m => m.kind === 'dice').length;
  const pts = attended * 30 + made * 10 + Math.min(said, 500) + rolls * 2;
  let ti = 0;
  TITLES.forEach((t, i) => {
    if (pts >= t[0]) ti = i;
  });
  const nx = TITLES[ti + 1];
  return {
    attended,
    made,
    said,
    rolls,
    pts,
    title: TITLES[ti][1],
    next: nx,
    pr: nx ? Math.round(((pts - TITLES[ti][0]) / (nx[0] - TITLES[ti][0])) * 100) : 100,
  };
}
const members = () => {
  const ids = new Set(Object.keys(D.people));
  if (me) ids.add(me);
  online.forEach(i => ids.add(i));
  const b = X.dm ? [] : metaOf(X).ban;
  return [...ids].filter(i => !b.includes(i) || isAdm(X, i));
};

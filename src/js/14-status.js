/* ---------- what are you doing now ---------- */
const STA = [
  ['hima', 'ひま！誘って', '#2e9d52'],
  ['game', 'ゲーム中', '#7a5cff'],
  ['work', '作業中', '#c77700'],
  ['busy', '取り込み中', '#c0392b'],
];
const cleanSta = s =>
  s && typeof s === 'object' && STA.some(e => e[0] === s.k) && +s.u > Date.now() && +s.u < Date.now() + 2 * 864e5
    ? { k: s.k, t: str(s.t, 20), u: +s.u }
    : null;
const staBy = {};
const staOf = u => cleanSta(u === me ? P.st : staBy[u]);
const staTag = u => {
  const s = staOf(u);
  if (!s || !(u === me || isOn(u))) return '';
  const e = STA.find(e => e[0] === s.k);
  return `<span class="stt" style="background:${e[2]}">${esc(s.t || e[1])}</span>`;
};
function staPop() {
  const s = staOf(me);
  pop(
    'いま何してる？',
    `<p class="mute" style="margin-top:0">友達とたまり場の人に見えます。</p><div class="row">${STA.map(e => `<button data-act="staK" data-id="${e[0]}" style="background:${e[2]};color:#fff${s?.k === e[0] ? ';outline:3px solid var(--sun);outline-offset:2px' : ''}">${e[1]}</button>`).join('')}</div>
  <label style="display:block;margin-top:14px">ひとこと（なくてもOK）<input id="staT" maxlength="20" placeholder="例：スプラやってる" value="${esc(s?.t || '')}"></label><p class="mute">先にひとことを書いてから、上のボタンを押してください。3時間たつと自動で消えます。</p>${s ? '<button data-act="staK" data-id="">表示をやめる</button>' : ''}`,
    'sta',
  );
}
function setSta(k, text) {
  plSta(k);
  P.st = k ? { k, t: (text ?? $('#staT')?.value ?? '').trim().slice(0, 20), u: Date.now() + 3 * 3600e3 } : null;
  P.pln = k === 'game' ? P.st.t : '';
  P.stU = Date.now();
  saveP();
  shareProf(true);
  popX();
  renderAll();
  toast(k ? '「' + (P.st.t || STA.find(e => e[0] === k)[1]) + '」と表示します' : '表示を消しました');
}
function shareProf(st) {
  for (const s of links())
    s.prof?.set(p => ({ ...p, mu: muOf(s), ...(st || P.st ? { sta: cleanSta(P.st) } : {}) })).catch(() => {});
}
function takeProf(s, uid, v) {
  const mu = cleanMu(v?.mu),
    x = s.pair ? DM.get(uid) : s,
    p = x?.D.people[uid];
  if (p && JSON.stringify(p.mu || []) !== JSON.stringify(mu)) {
    if (mu.length) p.mu = mu;
    else delete p.mu;
    save(x);
  }
  const n = cleanSta(v?.sta),
    o = staBy[uid];
  if (n?.k === 'hima' && !(o && o.k === 'hima' && o.u >= n.u - 1) && n.u - Date.now() > 3 * 3600e3 - 60e3)
    toast(nameOf(uid) + ' がひまみたい！' + (n.t ? '「' + n.t + '」' : ''));
  if (n) staBy[uid] = n;
  else delete staBy[uid];
}

/* ---------- monthly memories ---------- */
const ymKey = (o = 0) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + o);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};
function moAdd(k, n = 1) {
  const g = G(),
    m = ymKey();
  g.mo = g.mo || {};
  const o = (g.mo[m] = g.mo[m] || {});
  o[k] = (o[k] || 0) + n;
  const ks = Object.keys(g.mo).sort();
  if (ks.length > 14) delete g.mo[ks[0]];
}
setInterval(() => {
  if (!C.local || !C.srv) return;
  const o = inCallUsers().filter(u => u !== me);
  if (!o.length) return;
  moAdd('call');
  cupCall();
  G().c.cmin = (G().c.cmin || 0) + 1;
  for (const u of o) moAdd('w_' + u);
  saveP();
  if (!C.srv.pair) petGive(C.srv, 1);
}, 60e3);
function memory(o) {
  const ym = ymKey(o),
    a = new Date(ym + '-01T00:00').getTime(),
    e = new Date(a);
  e.setMonth(e.getMonth() + 1);
  const b = e.getTime(),
    c = G().mo?.[ym] || {},
    all = [];
  for (const x of [...S.values(), ...DM.values()])
    for (const m of liveIn(x, 'msgs')) if (m.at >= a && m.at < b && m.kind !== 'system') all.push([m, x]);
  const mine = all.filter(([m]) => m.by === me),
    cnt = (l, f) => {
      const o = {};
      for (const i of l) {
        const k = f(i);
        if (k) o[k] = (o[k] || 0) + 1;
      }
      return Object.entries(o).sort((p, q) => q[1] - p[1])[0];
    };
  const st = cnt(mine, ([m]) => (m.kind === 'stamp' ? str(m.text, 20) : '')),
    day = cnt(all, ([m]) => new Date(m.at).getDate()),
    who = cnt(
      all.filter(([m]) => m.by !== me),
      ([m]) => m.by,
    ),
    cw = Object.entries(c)
      .filter(([k]) => k.startsWith('w_'))
      .sort((p, q) => q[1] - p[1])[0];
  let rx = null,
    rn = 0;
  for (const [m, x] of all) {
    const n = Object.values(m.react || {}).reduce(
      (s, v) => s + (Array.isArray(v?.v) ? v.v.filter(e => RX.includes(e)).length : 0),
      0,
    );
    if (n > rn) {
      rn = n;
      rx = [m, x];
    }
  }
  const pl = [...S.values()].reduce(
    (n, s) => n + liveIn(s, 'plans').filter(p => p.ts >= a && p.ts < b && own(p.done, me)).length,
    0,
  );
  return {
    ym,
    msg: Math.max(c.msg || 0, mine.length),
    call: c.call || 0,
    mg: c.mg || 0,
    st,
    day,
    who,
    cw: cw && [cw[0].slice(2), cw[1]],
    rx,
    rn,
    pl,
    pics: all.filter(([m]) => m.kind === 'file' && IMG.test(m.type || '') && F.urls[m.fid]).slice(-6),
  };
}
const hm = n => (n >= 60 ? Math.floor(n / 60) + '時間' + (n % 60 ? (n % 60) + '分' : '') : n + '分');
function memHTML() {
  const o = V.mo || 0,
    m = memory(o),
    t = m.ym.replace(/^(\d+)-0?(\d+)$/, '$1年$2月'),
    any = m.msg || m.call || m.mg || m.who;
  const row = (k, v) =>
    `<div class="gl"><span class="mute" style="flex:1 1 140px">${k}</span><b style="overflow-wrap:anywhere">${v}</b></div>`;
  return `<div class="row" style="justify-content:space-between;margin-bottom:10px"><button data-act="memMo" data-n="${o - 1}" ${o <= -11 ? 'disabled' : ''}>← 前の月</button><b style="font-size:20px">${t}</b><button data-act="memMo" data-n="${o + 1}" ${o >= 0 ? 'disabled' : ''}>次の月 →</button></div>
  ${
    any
      ? `<div class="lead" style="text-align:center"><div style="font-size:14px">${esc(P.name)} の思い出</div><div class="row" style="justify-content:space-around;margin-top:8px"><div><div class="lv">${m.msg}</div>メッセージ</div><div><div class="lv">${hm(m.call)}</div>通話</div><div><div class="lv">${m.mg}</div>ミニゲーム</div></div></div>
  <div class="card">${m.cw ? row('一番長く通話した相手', esc(nameOf(m.cw[0])) + '（' + hm(m.cw[1]) + '）') : ''}${m.who ? row('一番話しかけてくれた人', esc(nameOf(m.who[0])) + '（' + m.who[1] + '回）') : ''}${m.st ? row('一番使ったスタンプ', '「' + esc(m.st[0]) + '」（' + m.st[1] + '回）') : ''}${m.day ? row('一番にぎやかだった日', m.day[0] + '日（' + m.day[1] + '件）') : ''}${m.pl ? row('いっしょに遊んだ約束', m.pl + '回') : ''}</div>
  ${m.rx ? `<div class="card"><h3>一番盛り上がったひとこと</h3><p style="margin:4px 0">「${esc(msgPreview(m.rx[0]))}」</p><span class="mute">${esc(nameOf(m.rx[0].by))}・リアクション ${m.rn}個</span></div>` : ''}
  ${m.pics.length ? `<div class="card"><h3>写真</h3><div class="mpic">${m.pics.map(([p]) => `<img src="${esc(F.urls[p.fid])}" alt="${esc(str(p.name, 60))}">`).join('')}</div></div>` : ''}
  ${S.size ? `<div class="card"><h3>たまり場に投稿する</h3><div class="row">${[...S.values()].map(s => `<button data-act="memPost" data-id="${esc(s.info.code)}">${esc(s.info.title)}</button>`).join('')}</div><p class="mute" style="margin-bottom:0">メッセージ数、通話時間、ミニゲームの回数だけを送ります。</p></div>` : ''}`
      : '<p class="empty">この月の記録はまだありません。</p>'
  }<p class="mute">この端末にある記録から作っています。通話時間とミニゲームは、2026年12月22日の更新から数えています。</p>`;
}

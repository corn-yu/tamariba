/* ---------- raid: one big boss a week, shared by the hangout ---------- */
const BOSS = [
  ['S', 'カセット大王', '#4b2a78', 'angry', 'horns'],
  ['S', 'ねむり将軍', '#2f4b7c', 'sleep', 'crown'],
  ['S', 'バグ大魔王', '#2b6b3f', 'dizzy', 'horns'],
  ['S', 'メラメラ番長', '#a8321f', 'angry', 'fire'],
  ['S', 'キラキラ女帝', '#b0337a', 'star', 'crown'],
];
const bossOf = w => BOSS[Math.round(new Date(w + 'T00:00').getTime() / 6048e5) % BOSS.length];
function raid(s, w = wkKey()) {
  const r = liveIn(s, 'raid')
      .filter(
        r => r.w === w && r.id === 'b' + w.replace(/-/g, '') + r.by && Number.isInteger(r.dmg) && r.dmg > 0 && r.dmg <= 5000,
      )
      .sort((a, b) => b.dmg - a.dmg),
    ws = new Date(w + 'T00:00').getTime(),
    n = Math.max(2, Object.entries(s.D.people).filter(([, p]) => p.seen >= ws).length),
    hp = 600 * n,
    sum = r.reduce((a, x) => a + x.dmg, 0);
  return { r, hp, left: Math.max(0, hp - sum), b: bossOf(w) };
}
const raidLeft = s => Math.max(0, 3 - (G().d['r' + s.info.code] || 0));
function raidPrizes() {
  const o = [];
  for (const w of [wkKey(), wkKey(-1)])
    for (const s of S.values()) {
      const q = raid(s, w);
      if (!q.left && q.r.some(x => x.by === me))
        o.push({ id: 'b' + s.info.code + w, t: `${q.b[1]} 討伐成功（${s.info.title}）`, pt: 60 });
    }
  return o;
}
const prizes = () => [...lastPrizes(), ...raidPrizes()];
const raidCard = s => {
  const q = raid(s),
    t = dayKey(),
    team = q.r.filter(x => x.day === t && x.by !== me).length;
  return `<div class="card rd"><h3>レイドボス：${q.b[1]} <span class="mute">${esc(s.info.title)}</span></h3><div class="rdb"><div class="rda ${q.left ? '' : 'dead'}">${art(q.b, false)}</div><div style="flex:1 1 220px"><div class="meter hp"><i style="width:${(q.left / q.hp) * 100}%"></i></div><b>HP ${q.left} / ${q.hp}</b>${q.left ? `<p class="mute" style="margin:6px 0">1人1日3回まで攻撃できます。きょうほかの仲間も攻撃していると、ダメージ1.5倍。${team ? '<b style="color:var(--acc)">いま協力ボーナス中！</b>' : ''}倒すと、攻撃した全員に60pt。</p><button class="go" data-act="raid" data-id="${esc(s.info.code)}" ${raidLeft(s) ? '' : 'disabled'}>${raidLeft(s) ? `攻撃する（きょうあと${raidLeft(s)}回）` : 'きょうの攻撃は終わり'}</button>` : '<p><b>討伐成功！</b> 月曜に次のボスが来ます。</p>'}</div></div>${
    q.r.length
      ? `<div class="mute" style="margin-top:10px">${q.r
          .slice(0, 8)
          .map(x => `${esc(nameOf(x.by, s))} ${x.dmg}`)
          .join('　')}</div>`
      : ''
  }</div>`;
};
function raidPlay(code) {
  const s = S.get(code);
  if (!s || !raidLeft(s) || !raid(s).left) return;
  const el = $('#play'),
    q = raid(s);
  let go = true,
    t0 = performance.now(),
    pos = 0;
  el.hidden = false;
  el.innerHTML = `<div class="acbox" style="width:min(520px,100%);text-align:center"><div class="row" style="flex-wrap:nowrap"><b style="flex:1;text-align:start;font:22px 'DotGothic16',monospace">${q.b[1]}</b><button data-act="soloX">やめる</button></div><div class="rda big1" id="rda">${art(q.b, false)}</div><div class="gg"><u></u><i id="ggm"></i></div><p id="ggt"><b>まんなかで止めろ！</b></p><button class="go big" id="ggb">こうげき！</button></div>`;
  const step = t => {
    if (!go || !$('#ggm')) return;
    pos = Math.sin((t - t0) / 330);
    $('#ggm').style.left = 50 + pos * 48 + '%';
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  const hit = () => {
    if (!go) {
      $('#play').hidden = true;
      el.innerHTML = '';
      el.k = null;
      if (X === FUN) renderMain();
      if (raidLeft(s) && raid(s).left) raidPlay(code);
      return;
    }
    go = false;
    const g = G();
    rollDay();
    const a = Math.abs(pos),
      crit = a < 0.07,
      w = wkKey(),
      mine = s.D.raid['b' + w.replace(/-/g, '') + me],
      team = raid(s).r.some(x => x.day === dayKey() && x.by !== me),
      d = Math.round((crit ? 130 : 20 + 80 * (1 - a)) * (team ? 1.5 : 1));
    g.d['r' + code] = (g.d['r' + code] || 0) + 1;
    track('mg');
    put('raid', { id: 'b' + w.replace(/-/g, '') + me, by: me, w, dmg: (mine?.dmg || 0) + d, day: dayKey(), at: Date.now() }, s);
    $('#rda').classList.add('hit');
    beep(crit ? 988 : 300, crit ? 4 : 2);
    const dead = !raid(s).left;
    $('#ggt').innerHTML =
      `<b style="font-size:24px;color:var(--acc)">${crit ? 'かいしんの一撃！ ' : ''}${d} ダメージ${team ? '（協力ボーナス）' : ''}</b>`;
    if (dead) {
      $('#rda').classList.add('dead');
      playFx('fx_fire');
      post({ kind: 'system', text: `${P.name} がとどめを刺した！ みんなで ${q.b[1]} を倒した！`, ch: homeCh(s) }, s);
    }
    $('#ggb').textContent = raidLeft(s) && !dead ? `もう一度（あと${raidLeft(s)}回）` : 'もどる';
  };
  $('#ggb').onclick = hit;
  el.k = e => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) hit();
    }
  };
}

/* ---------- weekly cup: solo score games ---------- */
function solo(kind) {
  const el = $('#play');
  if (M && !leaveGame()) return;
  const W = 640,
    H = 360,
    g = G();
  el.hidden = false;
  el.innerHTML = `<div class="acbox gbox"><div class="row" style="margin-bottom:10px;flex-wrap:nowrap"><b style="flex:1;font:22px 'DotGothic16',monospace">${SOLO[kind].n}</b><b class="coin" id="ssc" style="color:var(--acc)">0</b><button data-act="soloX">やめる</button></div><div class="scv"><canvas id="scv" width="${W}" height="${H}"></canvas><div id="sov"></div></div><p class="mute" style="margin-bottom:0">${SOLO[kind].d}（スペースキーでもOK）</p></div>`;
  const c = $('#scv'),
    q = c.getContext('2d'),
    css = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim(),
    col = { bg: css('--band'), b2: css('--band2'), b3: css('--b3'), sun: css('--sun'), acc: css('--acc') };
  const im = new Image();
  im.src =
    'data:image/svg+xml,' +
    encodeURIComponent(
      art(season()?.s || 'go', false).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="164" height="136" '),
    );
  let on = false,
    raf = 0,
    last = 0,
    acc = 0,
    score = 0,
    st;
  const over = $('#sov'),
    setS = n => {
      score = n;
      $('#ssc').textContent = n;
    };
  const card = (t, b) => {
    over.innerHTML = `<div><b style="font:24px 'DotGothic16',monospace">${t}</b><button class="go" id="sgo">${b}</button></div>`;
    over.hidden = false;
  };
  const stars = Array.from({ length: 26 }, (_, i) => [hash('a' + i) % W, hash('b' + i) % 220, 1 + (hash('c' + i) % 3)]);
  const run = {
    init: () => ({ x: 0, v: 5, y: 0, vy: 0, j: 0, ob: [], nx: 500, cp: [], got: 0 }),
    tap() {
      if (st.j < 2) {
        st.vy = st.j ? -10.5 : -12;
        st.j++;
        beep(st.j > 1 ? 740 : 560, 1);
      }
    },
    step() {
      st.v = Math.min(13, 5 + st.x / 2600);
      st.x += st.v;
      st.vy += 0.62;
      st.y += st.vy;
      if (st.y >= 0) {
        st.y = 0;
        st.vy = 0;
        st.j = 0;
      }
      if (st.x + W > st.nx) {
        const r = Math.random(),
          far = st.x > 3500;
        if (far && r < 0.28) st.ob.push({ x: st.nx + W * 0.2, w: 44, h: 30, f: 70 + Math.random() * 50 });
        else {
          const h = 30 + Math.random() * (far ? 52 : 34);
          st.ob.push({ x: st.nx + W * 0.2, w: r > 0.75 ? 62 : 32, h, f: 0 });
        }
        if (Math.random() < 0.5) st.cp.push({ x: st.nx + W * 0.2 + 90 + Math.random() * 60, y: 60 + Math.random() * 90 });
        st.nx += 250 + st.v * 22 + Math.random() * 230;
      }
      const px = st.x + 100,
        top = -st.y;
      for (const o of st.ob) if (o.x < px + 22 && o.x + o.w > px - 20 && top < o.f + o.h - 5 && top + 44 > o.f + 3) return false;
      st.cp = st.cp.filter(k => {
        if (Math.abs(k.x - px) < 34 && Math.abs(k.y - (top + 24)) < 36) {
          st.got++;
          beep(880, 1);
          return false;
        }
        return k.x > st.x - 50;
      });
      st.ob = st.ob.filter(o => o.x + o.w > st.x - 60);
      setS(Math.floor(st.x / 10) + st.got * 20);
      return true;
    },
    draw() {
      q.fillStyle = col.bg;
      q.fillRect(0, 0, W, H);
      q.fillStyle = col.sun;
      for (const [a, b, r] of stars) {
        q.globalAlpha = 0.5;
        q.fillRect((a - ((st.x * 0.08) % W) + W * 2) % W, b, r, r);
      }
      q.globalAlpha = 1;
      for (const [k, cl, hh, wd] of [
        [0.25, col.b2, 110, 260],
        [0.5, col.b3, 60, 170],
      ]) {
        q.fillStyle = cl;
        const o = (st.x * k) % wd;
        for (let i = -1; i < W / wd + 1; i++) {
          q.beginPath();
          q.moveTo(i * wd - o, 290);
          q.quadraticCurveTo(i * wd - o + wd / 2, 290 - hh * 2, i * wd - o + wd, 290);
          q.fill();
        }
      }
      q.fillStyle = '#f4e9d2';
      q.fillRect(0, 290, W, 70);
      q.fillStyle = '#d9c7a6';
      for (let i = 0; i < 14; i++) q.fillRect(i * 50 - (st.x % 50), 312, 26, 8);
      for (const k of st.cp) {
        const X = k.x - st.x,
          Y = 290 - k.y;
        q.fillStyle = col.acc;
        q.beginPath();
        q.arc(X, Y, 12, Math.PI, 0);
        q.fill();
        q.fillStyle = '#fff';
        q.beginPath();
        q.arc(X, Y, 12, 0, Math.PI);
        q.fill();
        q.lineWidth = 2.5;
        q.strokeStyle = '#2a1730';
        q.beginPath();
        q.arc(X, Y, 12, 0, 7);
        q.moveTo(X - 12, Y);
        q.lineTo(X + 12, Y);
        q.stroke();
      }
      for (const o of st.ob) {
        const X = o.x - st.x,
          Y = 290 - o.f - o.h;
        q.fillStyle = o.f ? '#7a5cff' : col.acc;
        q.strokeStyle = '#2a1730';
        q.lineWidth = 3;
        q.beginPath();
        q.roundRect(X, Y, o.w, o.h, 7);
        q.fill();
        q.stroke();
        q.fillStyle = '#fff';
        if (o.f) {
          q.fillRect(X + 9, Y + 9, 8, 8);
          q.fillRect(X + 27, Y + 9, 8, 8);
        } else for (let i = 0; i < o.w / 16 - 1; i++) q.fillRect(X + 8 + i * 16, Y + 7, 6, 6);
      }
      if (im.complete && im.naturalWidth) {
        q.save();
        q.translate(100, 290 + st.y - 26);
        q.rotate(st.j ? st.vy * 0.018 : Math.sin(st.x / 26) * 0.05);
        q.drawImage(im, -41, -38, 82, 68);
        q.restore();
      }
    },
  };
  const stack = {
    init: () => ({ bl: [{ x: 220, w: 200 }], cur: { x: 0, w: 200, d: 1 }, v: 3.2, cam: 0, cut: [], cb: 0, fl: 0 }),
    tap() {
      const t = st.bl[st.bl.length - 1],
        k = st.cur;
      let d = k.x - t.x;
      if (Math.abs(d) <= 6) {
        k.x = t.x;
        st.cb++;
        st.fl = 14;
        if (st.cb % 4 === 0) k.w = Math.min(200, k.w + 16);
        beep(520 + st.cb * 60, 1);
      } else {
        st.cb = 0;
        const nw = k.w - Math.abs(d);
        if (nw <= 0) {
          st.dead = 1;
          return;
        }
        st.cut.push({ x: d > 0 ? t.x + t.w : k.x, w: Math.abs(d), y: 0, vy: 0, n: st.bl.length });
        if (d < 0) k.x = t.x;
        k.w = nw;
        beep(330, 1);
      }
      st.bl.push({ x: k.x, w: k.w });
      st.pt = (st.pt || 0) + (st.cb ? 2 : 1);
      setS(st.pt);
      const l = st.bl.length % 2;
      st.cur = { x: l ? -k.w : W, w: k.w, d: l ? 1 : -1 };
      st.v = Math.min(9, 3.2 + st.bl.length * 0.13);
    },
    step() {
      if (st.dead) return false;
      const k = st.cur;
      k.x += st.v * k.d;
      if (k.x > W - k.w * 0.4) k.d = -1;
      if (k.x < -k.w * 0.6) k.d = 1;
      const want = Math.max(0, (st.bl.length - 6) * 28);
      st.cam += (want - st.cam) * 0.1;
      st.cut.forEach(c => {
        c.vy += 0.5;
        c.y += c.vy;
      });
      st.cut = st.cut.filter(c => c.y < 500);
      if (st.fl) st.fl--;
      return true;
    },
    draw() {
      q.fillStyle = col.bg;
      q.fillRect(0, 0, W, H);
      q.fillStyle = col.sun;
      for (const [a, b, r] of stars) {
        q.globalAlpha = 0.5;
        q.fillRect(a, (b * 1.6 + st.cam * 0.3) % H, r, r);
      }
      q.globalAlpha = 1;
      const Y = n => 330 - n * 28 + st.cam;
      q.lineWidth = 3;
      q.strokeStyle = '#2a1730';
      const box = (x, y, w, n) => {
        q.fillStyle = COLORS[n % COLORS.length];
        q.beginPath();
        q.roundRect(x, y, w, 28, 6);
        q.fill();
        q.stroke();
        q.fillStyle = '#fff6';
        q.fillRect(x + 6, y + 5, Math.max(0, w - 12), 5);
      };
      st.bl.forEach((b, i) => {
        if (Y(i) < H + 30) box(b.x, Y(i), b.w, i);
      });
      st.cut.forEach(c => box(c.x, Y(c.n) + c.y, c.w, c.n));
      if (!st.dead) box(st.cur.x, Y(st.bl.length), st.cur.w, st.bl.length);
      const t = st.bl[st.bl.length - 1];
      if (im.complete && im.naturalWidth && st.bl.length > 1 && !st.dead) {
      }
      if (st.fl) {
        q.globalAlpha = st.fl / 14;
        q.strokeStyle = '#fff';
        q.lineWidth = 5;
        q.strokeRect(t.x - 6, Y(st.bl.length - 1) - 6, t.w + 12, 40);
        q.globalAlpha = 1;
      }
      if (st.cb > 1) {
        q.fillStyle = col.sun;
        q.font = "22px 'DotGothic16',monospace";
        q.fillText('ぴったり ×' + st.cb, 16, 34);
      }
    },
  };
  const E = { run, stack }[kind];
  const loop = t => {
    if (!on || !c.isConnected) return;
    raf = requestAnimationFrame(loop);
    acc += Math.min(60, t - (last || t));
    last = t;
    while (acc >= 16.667) {
      acc -= 16.667;
      if (!E.step()) {
        on = false;
        E.draw();
        done();
        return;
      }
    }
    E.draw();
  };
  const begin = () => {
    st = E.init();
    setS(0);
    over.hidden = true;
    last = acc = 0;
    on = true;
    raf = requestAnimationFrame(loop);
  };
  const done = () => {
    beep(196, 1);
    const r = submitScore(kind, score);
    card(`${score}点${r ? '<br><span style="font-size:16px">' + r + '</span>' : ''}`, 'もう1回');
  };
  const press = e => {
    if (e.target.id === 'sgo' || !on) return;
    e.preventDefault();
    E.tap();
  };
  c.parentNode.onpointerdown = press;
  over.onclick = e => {
    if (e.target.id === 'sgo') begin();
  };
  el.k = e => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (e.repeat) return;
    if (on) E.tap();
    else begin();
  };
  st = E.init();
  im.onload = () => {
    if (!on) E.draw();
  };
  E.draw();
  card(SOLO[kind].n, 'スタート');
}
function submitScore(kind, sc) {
  const g = G(),
    w = wkKey(),
    out = [];
  g.hi = g.hi || {};
  if (sc > (g.hi[kind] || 0)) {
    g.hi[kind] = sc;
    out.push('自己ベスト！');
  }
  track('mg');
  cupSolo(kind, sc);
  if (kind === cupOf(w)) {
    if (g.best?.w !== w || sc > g.best.s) {
      g.best = { w, g: kind, s: sc };
      for (const s of S.values())
        put('scores', { id: 's' + w.replace(/-/g, '') + me, by: me, w, g: kind, sc, at: Date.now() }, s);
      for (const s of links()) s.prof?.set(p => ({ ...p, sc: g.best })).catch(() => {});
      out.push('大会の記録を更新！');
    }
    SOLO[kind].m.forEach((n, i) => {
      const k = 'md' + w + i;
      if (sc >= n && !g.wk[k]) {
        g.wk[k] = 1;
        const p = MPT[i] * (golden() ? 2 : 1);
        pay(p);
        out.push(`${MEDAL[i]}メダル +${p}pt`);
      }
    });
  }
  saveP();
  if (out.length) beep(784, 3);
  if (X === FUN) renderSide();
  return out.join('・');
}
const cleanSc = v =>
  v && /^\d{4}-\d\d-\d\d$/.test(v.w) && SOLO[v.g] && Number.isInteger(v.s) && v.s >= 0 && v.s < 1e6
    ? { w: v.w, g: v.g, s: v.s }
    : null;
const rows = (s, w) =>
  liveIn(s, 'scores')
    .filter(r => r.w === w && r.id === 's' + w.replace(/-/g, '') + r.by && r.g === cupOf(w) && Number.isInteger(r.sc))
    .sort((a, b) => b.sc - a.sc || a.at - b.at);
function frRows(w) {
  const o = P.friends
    .map(f => [f.uid, P.fs?.[f.uid]])
    .filter(([, v]) => v && v.w === w && v.g === cupOf(w))
    .map(([by, v]) => ({ by, sc: v.s }));
  const b = G().best;
  if (b?.w === w) o.push({ by: me, sc: b.s });
  return o.sort((a, b) => b.sc - a.sc);
}
/* the best place of the week gets the full prize; other hangouts add a smaller one */
function lastPrizes() {
  const w = wkKey(-1),
    g = G(),
    o = [];
  for (const s of S.values()) {
    const r = rows(s, w),
      i = r.findIndex(x => x.by === me);
    if (r.length >= 2 && i >= 0 && i < 3) o.push({ id: 'r' + s.info.code + w, i, t: `先週の大会 ${i + 1}位（${s.info.title}）` });
  }
  o.sort((a, b) => a.i - b.i);
  let big = !g.gf?.['cupb' + w];
  for (const q of o) {
    q.first = q.i === 0;
    q.big = big && !g.wk[q.id];
    if (q.big) big = false;
    q.pt = (q.big ? PRIZE : PRIZE2)[q.i];
    q.w = w;
  }
  return o;
}
function gamesHTML() {
  const w = wkKey(),
    k = cupOf(w),
    g = G(),
    nk = cupOf(wkKey(1)),
    end = new Date(weekStart());
  end.setDate(end.getDate() + 7);
  const d = Math.ceil((end - Date.now()) / 864e5);
  const tbl = r =>
    r.length
      ? r
          .slice(0, 10)
          .map(
            (x, i) =>
              `<div class="lb"><span class="n">${i + 1}</span><span class="row" style="gap:8px;flex-wrap:nowrap">${ava(x.by)}<b>${esc(nameOf(x.by))}${x.by === me ? '（あなた）' : ''}</b></span><span class="p">${x.sc}</span></div>`,
          )
          .join('')
      : '<p class="mute" style="padding:0 12px">まだ記録がありません。一番のりのチャンス！</p>';
  const pz = prizes().filter(q => !g.wk[q.id]);
  return `${golden() ? `<div class="card" style="background:var(--sun);color:#2a1730"><b>ゴールデンタイム開催中！</b> ${goldEnd()}まで、メッセージ・ミニゲーム・メダルのptが2倍です。</div>` : ''}
  ${pz.length ? `<div class="card"><h3>ごほうび</h3>${pz.map(q => `<div class="gl"><b style="flex:1">${esc(q.t)}</b><button class="go" data-act="claim" data-id="w:${esc(q.id)}">${q.pt}pt${q.first && q.big ? '＋商品券' : ''} 受け取る</button></div>`).join('')}</div>` : ''}
  ${[...S.values()].map(raidCard).join('')}
  <div class="lead"><div style="font-size:14px">今週の大会（あと${d}日）</div><div class="lv" style="font-size:30px;margin:4px 0 8px">${SOLO[k].n}</div><p style="margin:0 0 12px">${SOLO[k].d}</p><button class="go" data-act="solo" data-id="${k}" style="min-height:52px;font-size:18px">挑戦する</button>
   <div class="row" style="margin-top:14px;font-size:14px">${SOLO[k].m.map((n, i) => `<span class="md${i} mdl ${g.wk['md' + w + i] ? 'on' : ''}">${MEDAL[i]} ${n}点 +${MPT[i]}pt</span>`).join('')}</div><p style="font-size:13px;margin:10px 0 0">月曜に結果発表。2人以上が参加したたまり場では、上位3人に ${PRIZE.join('・')}pt。優勝した人には商品券も！来週は「${SOLO[nk].n}」です。</p></div>
  ${[...S.values()].map(s => `<div class="card" style="padding:12px 0 0"><h3 style="padding:0 12px">${esc(s.info.title)} のランキング</h3>${tbl(rows(s, w))}</div>`).join('')}
  ${P.friends.length ? `<div class="card" style="padding:12px 0 0"><h3 style="padding:0 12px">友達ランキング</h3>${tbl(frRows(w))}</div>` : ''}
  <div class="card"><h3>みんなで協力・対戦</h3><p class="mute" style="margin-top:0">募集する場所を選ぶと、チャットに参加ボタンが出ます。勝つと+10pt、参加で+3pt（1日10回まで）。</p>${Object.entries(
    GM,
  )
    .map(
      ([id, m]) =>
        `<div class="gl"><div style="flex:1 1 200px"><b>${m.n}</b>${m.coop ? ' <span class="cd">協力</span>' : ''}<br><span class="mute">${m.d}（${m.min === m.max ? m.min : m.min + '〜' + m.max}人）</span></div><button data-act="gWhere" data-id="${id}">募集する</button></div>`,
    )
    .join('')}</div>
  <div class="card"><h3>れんしゅう</h3>${Object.entries(SOLO)
    .filter(([id]) => id !== k)
    .map(
      ([id, m]) =>
        `<div class="gl"><div style="flex:1 1 200px"><b>${m.n}</b><br><span class="mute">自己ベスト ${g.hi?.[id] || 0}点</span></div><button data-act="solo" data-id="${id}">あそぶ</button></div>`,
    )
    .join('')}</div>`;
}
function where(game) {
  const el = $('#play'),
    fr = [...DM.values()].filter(x => routes(x.uid).length && !P.block.includes(x.uid));
  el.hidden = false;
  el.innerHTML = `<div class="acbox" style="width:min(440px,100%)"><div class="row" style="margin-bottom:10px;flex-wrap:nowrap"><b style="flex:1">「${GM[game].n}」をどこで募集する？</b><button data-act="soloX">やめる</button></div>${[...S.values()].map(s => `<button class="wb" data-act="gAt" data-id="${esc(s.info.code)}" data-g="${game}">${esc(s.info.title)} <span class="mute">${s.online.size}人オンライン</span></button>`).join('')}${fr.map(x => `<button class="wb" data-act="gAt" data-id="${esc(x.uid)}" data-g="${game}">${ava(x.uid)} ${esc(nameOf(x.uid, x))} とDMで</button>`).join('')}${S.size || fr.length ? '' : '<p class="mute">友達がオンラインになるか、たまり場に入ると募集できます。</p>'}</div>`;
}
function pickGame() {
  const el = $('#play');
  el.hidden = false;
  el.innerHTML = `<div class="acbox" style="width:min(440px,100%)"><div class="row" style="margin-bottom:10px;flex-wrap:nowrap"><b style="flex:1">ここで遊ぶ</b><button data-act="soloX">閉じる</button></div>${Object.entries(
    GM,
  )
    .map(
      ([id, m]) => `<button class="wb" data-act="gHere" data-id="${id}"><b>${m.n}</b> <span class="mute">${m.d}</span></button>`,
    )
    .join('')}</div>`;
}
const gameMsg = m =>
  `<span class="gmc"><b>${esc(GM[m.game]?.n || 'ミニゲーム')}</b><span>${esc(str(m.text, 100))}</span>${M?.id === m.gid ? '<button class="go" data-act="gOpen">ゲームを開く</button>' : m.by === me ? '<span class="mute">終わりました</span>' : Date.now() - m.at < 36e5 ? `<button class="go" data-act="gJoin" data-id="${esc(m.id)}">参加する</button>` : '<span class="mute">終わりました</span>'}</span>`;

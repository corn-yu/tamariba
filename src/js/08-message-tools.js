/* ---------- reply, mention, pins, search, mute ---------- */
const URLRE = /(https?:\/\/[^\s<>"'「」（）]+)/;
function richText(m) {
  const t = str(m.text, 2000),
    men = (Array.isArray(m.men) ? m.men : [])
      .slice(0, 20)
      .map(u => (u === '*' ? '@みんな' : '@' + nameOf(u)))
      .filter(n => n.length > 1)
      .sort((a, b) => b.length - a.length);
  return t
    .split(URLRE)
    .map((p, i) => {
      if (i % 2) return `<a href="${esc(p)}" target="_blank" rel="noopener noreferrer">${esc(p)}</a>`;
      let h = esc(p);
      for (const n of men) h = h.split(esc(n)).join('\u0001' + esc(n) + '\u0002');
      return h.replace(/\u0001/g, '<b class="at">').replace(/\u0002/g, '</b>');
    })
    .join('');
}
const meant = (m, u = me) => Array.isArray(m.men) && (m.men.includes(u) || m.men.includes('*'));
const findMen = t => {
  if (X.dm) return [];
  const o = [];
  if (t.includes('@みんな')) o.push('*');
  for (const u of members()) if (u !== me && nameOf(u) !== '名無し' && t.includes('@' + nameOf(u))) o.push(u);
  return o.slice(0, 20);
};
const quote = m =>
  `<button class="qt" data-act="jump" data-id="${esc(m.re.id)}"><b>${esc(nameOf(m.re.by))}</b> ${esc(str(m.re.t, 80))}</button>`;
function showRe() {
  const e = $('#rebar'),
    m = V.re && D.msgs[V.re];
  if (!e) return;
  e.hidden = !m || m.deleted;
  if (m) e.querySelector('span').textContent = nameOf(m.by) + ' に返信：' + msgPreview(m);
}
function sug() {
  const e = $('#sug'),
    i = $('#msg');
  if (!e) return;
  const m = !X.dm && i && document.activeElement === i && i.value.slice(0, i.selectionStart).match(/@([^\s@]*)$/);
  if (!m) {
    e.hidden = true;
    return;
  }
  const q = nrm(m[1]),
    c = [
      ['*', 'みんな'],
      ...members()
        .filter(u => u !== me)
        .map(u => [u, nameOf(u)]),
    ]
      .filter(([, n]) => nrm(n).startsWith(q))
      .slice(0, 6);
  e.hidden = !c.length;
  e.innerHTML = c.map(([, n]) => `<button type="button" data-act="sug" data-n="${esc(n)}">@${esc(n)}</button>`).join('');
}
const pinsIn = (x, ch) =>
  Object.values(x.D.pins || {})
    .filter(p => p && p.on && p.ch === ch && x.D.msgs[p.mid] && !x.D.msgs[p.mid].deleted)
    .sort((a, b) => (+b.u || 0) - (+a.u || 0));
const pinId = id => ('p' + id).slice(0, 40);
function pinMsg(id) {
  const m = D.msgs[id];
  if (!m) return;
  const on = !D.pins[pinId(id)]?.on;
  if (on && pinsIn(X, m.ch).length >= 20) {
    toast('ピン留めは1つのチャンネルに20個までです');
    return;
  }
  put('pins', { id: pinId(id), mid: id, ch: m.ch, by: me, on, at: Date.now() });
  toast(on ? 'ピン留めしました' : 'ピン留めを外しました');
}
function renderPins() {
  const e = $('#pins');
  if (!e) return;
  const a = pinsIn(X, V.ch);
  e.hidden = !a.length;
  if (a.length) {
    const m = D.msgs[a[0].mid];
    e.innerHTML = `<button data-act="pinList"><b>ピン留め ${a.length}</b><span>${esc(msgPreview(m))}</span></button>`;
  }
  if (popIs('pins')) pinList();
}
function pinList() {
  const a = pinsIn(X, V.ch);
  pop(
    'ピン留め',
    a
      .map(p => {
        const m = D.msgs[p.mid];
        return `<div class="card"><button class="hit" data-act="jump" data-id="${esc(m.id)}"><span class="mute">${esc(nameOf(m.by))}・${esc(fmt(m.at))}</span><br>${esc(msgPreview(m))}</button><button class="x" data-act="pin" data-id="${esc(m.id)}">外す</button></div>`;
      })
      .join('') || '<p class="mute">まだありません。メッセージの「＋」や「⋯」から、ピン留めできます。</p>',
    'pins',
  );
}
function jump(id) {
  const m = D.msgs[id];
  if (!m || m.deleted) {
    toast('元のメッセージは消えています');
    return;
  }
  popX();
  go('chat', m.ch, id);
}
function searchPop() {
  pop(
    'メッセージを検索',
    `<input id="seaIn" placeholder="さがす言葉" autocomplete="off" aria-label="さがす言葉"><p class="mute">${X.dm ? 'このDM' : '「' + esc(X.info.title) + '」の全チャンネル'}から探します。</p><div id="seaOut"></div>`,
    'search',
  );
  $('#seaIn').focus();
}
function searchRun() {
  const q = nrm($('#seaIn').value),
    o = $('#seaOut');
  if (!q) {
    o.innerHTML = '';
    return;
  }
  const cs = new Map(chans().map(c => [c.id, c.name]));
  const a = live('msgs')
    .filter(
      m =>
        cs.has(m.ch) &&
        ['text', 'file', 'system', 'pick'].includes(m.kind) &&
        nrm(m.kind === 'file' ? m.name : m.text || '').includes(q),
    )
    .sort((x, y) => byOrd(y, x));
  o.innerHTML =
    `<p><b>${a.length}件</b>${a.length > 60 ? '（新しい60件を表示）' : ''}</p>` +
    a
      .slice(0, 60)
      .map(
        m =>
          `<button class="hit card" data-act="jump" data-id="${esc(m.id)}"><span class="mute">${X.dm ? '' : '#' + esc(cs.get(m.ch)) + '・'}${esc(nameOf(m.by))}・${esc(fmt(m.at))}</span><br>${esc(msgPreview(m))}</button>`,
      )
      .join('');
}
const muKey = (x, ch) => (x.dm ? 'dm:' + x.uid : x.info.code + '|' + ch),
  isMu = (x, ch) => !!P.mute?.[muKey(x, ch)];
const cleanMu = a => (Array.isArray(a) ? a.filter(idOk).slice(0, 8) : []);
const muOf = s =>
  s.pair
    ? P.mute?.['dm:' + s.pair]
      ? ['dm']
      : []
    : Object.keys(P.mute || {})
        .filter(k => k.startsWith(s.info.code + '|'))
        .map(k => k.split('|')[1])
        .slice(0, 8);
function setMute() {
  const x = X,
    k = muKey(x, V.ch);
  P.mute = P.mute || {};
  if (P.mute[k]) delete P.mute[k];
  else P.mute[k] = 1;
  P.muU = Date.now();
  saveP();
  shareProf();
  toast(
    P.mute[k]
      ? x.dm
        ? 'このDMの通知をオフにしました'
        : 'このチャンネルの通知をオフにしました。@で呼ばれたときだけ届きます'
      : '通知をオンに戻しました',
  );
  renderAll();
  moreMenu();
}
function moreMenu() {
  const mu = isMu(X, V.ch);
  if (X.dm) {
    const id = esc(X.uid),
      b = P.block.includes(X.uid);
    pop(
      esc(nameOf(X.uid)),
      `${isOn(X.uid) && !b ? `<button class="wb" data-act="poke" data-id="${id}">つつく</button>` : ''}<button class="wb srm" data-act="search">検索</button><button class="wb" data-act="pinList">ピン留めを見る</button><button class="wb" data-act="mute">${mu ? '通知をオンに戻す' : 'このDMの通知をオフにする'}</button>${FR.has(X.uid) ? `<button class="wb" data-act="unfriend" data-id="${id}">友達をやめる</button>` : `<button class="wb" data-act="frAsk" data-id="${id}">友達に追加</button>`}<button class="wb" data-act="block" data-id="${id}">${b ? 'ブロックを解除' : 'ブロックする'}</button>`,
      'more',
    );
  } else
    pop(
      '# ' + esc(chans().find(c => c.id === V.ch)?.name),
      `<button class="wb srm" data-act="search">検索</button><button class="wb" data-act="pinList">ピン留めを見る</button><button class="wb" data-act="mute">${mu ? '通知をオンに戻す' : 'このチャンネルの通知をオフにする'}</button>${canCh() ? `<button class="wb" data-act="delCh" data-id="${esc(V.ch)}">チャンネルを削除</button>` : ''}`,
      'more',
    );
}

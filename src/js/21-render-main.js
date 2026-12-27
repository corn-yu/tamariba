/* ---------- render: main ---------- */
const HB = '<button class="x" data-act="search">検索</button><button class="x" data-act="more" aria-label="その他">⋯</button>';
const head = (t, extra = '') =>
  `<div class="top"><button id="menuBtn" data-act="menu" aria-label="メニュー">☰</button><h1>${t}</h1>${extra}<button class="x rld" data-act="reload" title="読み込み直す" aria-label="読み込み直す"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4.6h-4.6"/></svg></button></div>`;
const isPinned = m => D.pins[pinId(m.id)]?.on;
function chipsOf(m) {
  const agg = {};
  for (const [u, e] of Object.entries(m.react || {}))
    if (e && Array.isArray(e.v))
      e.v.forEach(k => {
        if (RX.includes(k)) (agg[k] = agg[k] || []).push(u);
      });
  return Object.entries(agg)
    .map(
      ([k, us]) =>
        `<button data-act="rx" data-id="${esc(m.id)}" data-e="${esc(k)}" class="${us.includes(me) ? 'me' : ''}" title="${esc(us.map(u => nameOf(u)).join('、'))}">${esc(k)} ${us.length}</button>`,
    )
    .join('');
}
/* what can be done with a message, shown below it once it is chosen */
function openOf(m) {
  const mine = m.by === me,
    pinned = isPinned(m);
  return V.openRx === m.id
    ? `<button data-act="reply" data-id="${esc(m.id)}">返信</button><button data-act="pin" data-id="${esc(m.id)}">${pinned ? 'ピンを外す' : 'ピン留め'}</button>` +
        RX.map(k => `<button data-act="rx" data-id="${esc(m.id)}" data-e="${esc(k)}">${esc(k)}</button>`).join('') +
        (!mine && !X.dm && isAdm(X) ? `<button data-act="delMsg" data-id="${esc(m.id)}">削除（管理者）</button>` : '') +
        (mine
          ? `${m.kind === 'text' ? `<button data-act="edMsg" data-id="${esc(m.id)}">編集</button>` : ''}<button data-act="delMsg" data-id="${esc(m.id)}">削除</button>`
          : '')
    : '';
}
function readOf(m) {
  if (m.by !== me) return '';
  const rs = readers(m);
  return rs.length
    ? `<span class="rd" title="${esc(rs.map(u => nameOf(u)).join('、'))}">既読${X.dm ? '' : ' ' + rs.length}</span>`
    : '';
}
function msgHTML(m, prev) {
  if (m.kind === 'system') return `<div class="sys">${esc(str(m.text, 300))}</div>`;
  const mine = m.by === me;
  let body;
  if (m.kind === 'dice') {
    const v = (Array.isArray(m.vals) ? m.vals : []).filter(n => Number.isInteger(n) && n >= 1 && n <= 6).slice(0, 6);
    body = `<span class="bub dice">${v.map(n => `<span aria-hidden="true">${DICE[n - 1]}</span>`).join('')} ${v.join('+')}${v.length > 1 ? ' = ' + v.reduce((a, b) => a + b, 0) : ''}</span>`;
  } else if (m.kind === 'file') body = fileHTML(m);
  else if (m.kind === 'letter') body = letHTML(m);
  else if (m.kind === 'game') body = gameMsg(m);
  else if (m.kind === 'stamp' && ST[m.sid]) body = `<span class="sti">${art(m.sid)}</span>`;
  else
    body = `<span class="bub ${m.big === 1 && m.kind === 'text' ? 'bigm ' : ''}${m.kind === 'stamp' ? 'stamp' : m.kind === 'pick' || m.kind === 'fx' ? 'pick' : eqOf(m.by).b}">${isTx(m.tx) ? moveText(m) : richText(m)}</span>`;
  const chips = chipsOf(m);
  if (m.re && typeof m.re === 'object' && idOk(m.re.id)) body = quote(m) + body;
  const pinned = D.pins[pinId(m.id)]?.on,
    open = openOf(m),
    rd = readOf(m);
  const cont = follows(prev, m),
    note = [m.ed ? '編集済み' : '', pinned ? 'ピン留め' : ''].filter(Boolean);
  return `<div class="m ${mine ? 'mine' : ''} ${V.edit === m.id ? 'edg' : ''} ${meant(m) ? 'men' : ''} ${V.at === m.id ? 'hitm' : ''} ${cont ? 'cont' : ''}" data-m="${esc(m.id)}">${mine || cont ? '' : `<div class="who">${nmH(m.by)}${bdTag(m.by)}${lvTag(m.by)}</div>`}<div class="mrow"><div class="mbody">${body}</div><div class="mside"><button class="add" data-act="rxOpen" data-id="${esc(m.id)}" aria-label="返信・リアクションなど" title="返信・リアクションなど">${V.openRx === m.id ? '×' : '⋯'}</button><div class="mt">${note.map(t => `<span>${t}</span>`).join('')}${rd}<time title="${esc(fmt(m.at))}">${esc(fmt(m.at).split(' ').pop())}</time></div></div></div>${chips || open ? `<div class="rx">${chips}${open}</div>` : ''}</div>`;
}
const follows = (p, m) => !!p && p.kind !== 'system' && p.by === m.by && !m.re && m.at - p.at < 5 * 60e3 && sameDay(p.at, m.at);
/* Plain words sent one after another share a bubble, a line for each. Every line is still a message of its own that can be chosen,
   answered, changed or deleted. Reactions stand below the bubble, so a message that has some is the last in it. */
const plain = m => m.kind === 'text' && m.big !== 1 && !isTx(m.tx);
const joins = (p, m) => plain(p) && plain(m) && follows(p, m) && !chipsOf(p);
function runHTML(run, prev) {
  const m0 = run[0],
    m = run[run.length - 1],
    mine = m.by === me,
    cont = follows(prev, m0),
    ch = run.find(r => r.id === V.openRx),
    chips = chipsOf(m),
    open = ch ? openOf(ch) : '',
    rd = run.map(readOf);
  const line = (r, i) => {
    const note = [r.ed ? '編集済み' : '', isPinned(r) ? 'ピン留め' : ''].filter(Boolean).join('・'),
      seen = i < run.length - 1 && rd[i] !== rd[i + 1] ? rd[i] : '';
    return `<span class="mln ${V.edit === r.id ? 'edg' : ''} ${V.at === r.id ? 'hitm' : ''} ${ch === r ? 'sel' : ''} ${meant(r) ? 'men' : ''}" data-m="${esc(r.id)}" title="${esc(fmt(r.at))}">${richText(r)}${note ? ` <small>${note}</small>` : ''}${seen ? ` <small>${seen}</small>` : ''}</span>`;
  };
  const body =
    (m0.re && typeof m0.re === 'object' && idOk(m0.re.id) ? quote(m0) : '') +
    `<span class="bub run ${eqOf(m.by).b}">${run.map(line).join('')}</span>`;
  return `<div class="m ${mine ? 'mine' : ''} ${cont ? 'cont' : ''}" data-m="${esc(m.id)}">${mine || cont ? '' : `<div class="who">${nmH(m.by)}${bdTag(m.by)}${lvTag(m.by)}</div>`}<div class="mrow"><div class="mbody">${body}</div><div class="mside"><button class="add" data-act="rxOpen" data-id="${esc((ch || m).id)}" aria-label="返信・リアクションなど" title="返信・リアクションなど">${ch ? '×' : '⋯'}</button><div class="mt">${rd[run.length - 1]}<time title="${esc(fmt(m.at))}">${esc(fmt(m.at).split(' ').pop())}</time></div></div></div>${chips || open ? `<div class="rx">${chips}${open}</div>` : ''}</div>`;
}
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
/* messages with a line between days; a run of messages from one person is drawn together */
const dayName = t => (sameDay(t, Date.now()) ? 'きょう' : sameDay(t, Date.now() - 864e5) ? 'きのう' : fmt(t).split(' ')[0]);
/* one entry for each element of the list */
const threadParts = a => {
  const o = [];
  for (let i = 0; i < a.length; i++) {
    const m = a[i],
      prev = a[i - 1],
      run = [m];
    if (!i || !sameDay(prev.at, m.at)) o.push(`<div class="day"><span>${esc(dayName(m.at))}</span></div>`);
    while (run.length < 30 && a[i + 1] && joins(a[i], a[i + 1])) run.push(a[++i]);
    o.push(run.length > 1 ? runHTML(run, prev) : msgHTML(m, prev));
  }
  return o;
};
/* Redraws only the entries that changed. Rebuilding a long conversation for every reaction or read mark froze phones for a moment. */
function patchList(l, parts) {
  const old = l.__p,
    n = parts.length;
  const all = () => {
    l.innerHTML = parts.join('');
    l.__p = l.children.length === n ? parts : null;
  };
  if (!old || l.children.length !== old.length) return all();
  let a = 0,
    z = 0;
  while (a < n && a < old.length && old[a] === parts[a]) a++;
  while (z < n - a && z < old.length - a && old[old.length - 1 - z] === parts[n - 1 - z]) z++;
  if (a === n && n === old.length) return;
  const t = document.createElement('template');
  if (n === old.length) {
    // same length: single entries changed, perhaps far apart
    const ix = [];
    for (let i = a; i < n - z; i++) if (old[i] !== parts[i]) ix.push(i);
    t.innerHTML = ix.map(i => parts[i]).join('');
    if (t.content.children.length !== ix.length) return all();
    const at = ix.map(i => l.children[i]);
    [...t.content.children].forEach((e, k) => at[k].replaceWith(e));
  } else {
    t.innerHTML = parts.slice(a, n - z).join('');
    if (t.content.children.length !== n - z - a) return all();
    const out = [...l.children].slice(a, old.length - z),
      next = l.children[old.length - z] || null;
    out.forEach(e => e.remove());
    l.insertBefore(t.content, next);
  }
  l.__p = parts;
}
const PAGE = 60;
function readers(m) {
  const o = [];
  for (const [u, r] of Object.entries(D.reads || {}))
    if (u !== me && r && r.by === u && r.m && typeof r.m === 'object' && typeof r.m[m.ch] === 'number' && r.m[m.ch] >= ord(m))
      o.push(u);
  return o;
}
function shareRead() {
  const x = X;
  clearTimeout(x.rdT);
  x.rdT = setTimeout(() => {
    if (!me || (x.dm && P.block.includes(x.uid))) return;
    const cur = x.D.reads[me];
    const mm = { ...((cur && cur.m) || {}), ...x.D.lastRead };
    put('reads', { id: me, by: me, m: mm }, x);
  }, 1200);
}
function nextPlan() {
  return live('plans')
    .filter(p => typeof p.ts === 'number' && p.ts > Date.now() - 3600e3)
    .sort((a, b) => a.ts - b.ts)[0];
}
function renderChatList() {
  const l = $('#msgs');
  if (!l) return;
  const bottom = l.scrollHeight - l.scrollTop - l.clientHeight < 90;
  const all = live('msgs')
    .filter(m => m.ch === V.ch && typeof m.at === 'number')
    .sort(byOrd);
  const at = V.at ? all.findIndex(m => m.id === V.at) : -1,
    // while reading older messages, new ones are added below without dropping those at the top
    held = !bottom && !V.stick && !l.__up && l.__from ? all.findIndex(m => m.id === l.__from) : -1,
    a = at >= 0 ? all.slice(Math.max(0, at - 60), at + 60) : all.slice(held >= 0 ? held : -(V.n || PAGE));
  l.__from = at < 0 && a[0]?.id;
  l.__more = at < 0 && all.length > a.length;
  renderPins();
  const lt = $('#latest');
  if (lt) lt.hidden = at < 0;
  const cn = esc(chans().find(c => c.id === V.ch)?.name);
  patchList(
    l,
    a.length
      ? threadParts(a)
      : [
          `<p class="empty">${X.dm ? `${cn} とのDMです。ここの内容は二人だけに届きます。` : `#${cn} にはまだメッセージがありません`}</p>`,
        ],
  );
  if (V.at) {
    if (V.stick) {
      V.stick = false;
      [...l.querySelectorAll('.mln[data-m], .m')].find(e => e.dataset.m === V.at)?.scrollIntoView({ block: 'center' });
    }
  } else if (bottom || V.stick) {
    l.scrollTop = l.scrollHeight;
    V.stick = false;
  }
  const last = a.length ? ord(a[a.length - 1]) : 0;
  if (last > (D.lastRead[V.ch] || 0) && !document.hidden && document.hasFocus()) {
    D.lastRead[V.ch] = last;
    save();
    shareRead();
    renderRail();
    updateTitle();
  }
}
/* older messages are added when the top is reached */
document.addEventListener(
  'scroll',
  e => {
    const l = e.target;
    if (l.id !== 'msgs' || !l.__more || l.scrollTop > 300) return;
    const h = l.scrollHeight - l.scrollTop;
    V.n = (V.n || PAGE) + 100;
    l.__up = true;
    renderChatList();
    l.__up = false;
    l.scrollTop = l.scrollHeight - h;
  },
  { capture: true, passive: true },
);
function planHTML(p) {
  const past = p.ts < Date.now(),
    lab = { yes: '行ける', maybe: 'たぶん', no: 'むり' };
  const by = { yes: [], maybe: [], no: [] };
  for (const [u, e] of Object.entries(p.rsvp || {})) if (e && by[e.v]) by[e.v].push(u);
  const done = Object.entries(p.done || {})
    .filter(([, e]) => e && e.v)
    .map(([u]) => u);
  const who = past
    ? `参加：${done.length ? esc(done.map(u => nameOf(u)).join('、')) : '—'}`
    : Object.entries(lab)
        .map(([k, l]) => `${l} ${by[k].length}${by[k].length ? '（' + esc(by[k].map(u => nameOf(u)).join('、')) + '）' : ''}`)
        .join('　');
  const mine = own(p.rsvp, me);
  const ctrl = past
    ? own(p.done, me)
      ? '<span class="cd">参加済み +30pt</span>'
      : `<button class="go" data-act="done" data-id="${esc(p.id)}">参加した！</button>`
    : `<span class="rs row">${Object.entries(lab)
        .map(
          ([k, l]) =>
            `<button data-act="rsvp" data-id="${esc(p.id)}" data-v="${k}" class="${mine === k ? 'sel' : ''}">${l}</button>`,
        )
        .join('')}</span>`;
  return `<div class="card"><div class="row" style="justify-content:space-between"><span class="when">${esc(fmt(p.ts))}</span>${past ? '' : `<span class="cd">${esc(until(p.ts))}</span>`}</div>
  <div style="font-weight:700;font-size:18px;margin:4px 0">${esc(str(p.title, 80))}</div>${p.note ? `<div class="mute">${esc(str(p.note, 200))}</div>` : ''}
  <div class="mute" style="margin:6px 0">${who}・立てた人 ${esc(nameOf(p.by))}</div><div class="row">${ctrl}${p.by === me ? `<button class="x" data-act="delPlan" data-id="${esc(p.id)}">削除</button>` : ''}</div></div>`;
}
function dmStatus() {
  const e = $('#dmst');
  if (!e || !X.dm) return;
  const b = P.block.includes(X.uid),
    o = isOn(X.uid),
    sh = FR.has(X.uid) || [...S.values()].some(s => s.D.people[X.uid]);
  e.textContent = b
    ? 'ブロック中：この人からのDMは届きません'
    : o
      ? 'オンライン' + (staOf(X.uid) ? '・' + (staOf(X.uid).t || STA.find(e => e[0] === staOf(X.uid).k)[1]) : '')
      : sh
        ? lkWait()
          ? '確認しています…'
          : 'いまはつながっていません（メッセージは、相手が開いたときに届きます）'
        : '友達でも同じたまり場でもないので、いまは届きません。友達になると届きます';
  const n = $('#dmnt');
  if (n) {
    n.hidden = b || !sh;
    n.textContent = bellText(X.uid, X);
  }
  const p = $('#dmPoke');
  if (p) p.hidden = !o || b;
  const c = $('#dmCall');
  if (c) {
    c.hidden = b;
    c.textContent =
      C.srv && C.srv === FR.get(X.uid) ? '通話中' : inCallUsers(FR.get(X.uid), 'dm').includes(X.uid) ? '通話に入る' : '通話';
  }
}
const sendForm =
  ph => `<button id="latest" data-act="latest" hidden>最新のメッセージへ</button>${buddyBar()}<div class="stamps"><span class="tb0"><button data-act="gPicker" style="background:var(--acc);color:#fff">ミニゲーム</button><button data-act="let">手紙</button><button data-act="tx" id="txB">${V.tx ? '動く文字：' + esc(TX[V.tx]?.[1] || '') : '動く文字'}</button>${abTray()}</span>${trayHTML()}</div>
    <div id="sug" class="sug" hidden></div><div class="edbar" id="rebar" hidden><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span><button type="button" data-act="reX">やめる</button></div>
    <div class="edbar" id="recbar" hidden><b style="flex:1;color:var(--acc)"></b><button type="button" data-act="recX">やめる</button><button type="button" class="go" data-act="recOk">送る</button></div>
    <div class="edbar" id="edbar" hidden><b style="flex:1">メッセージを編集中</b><button type="button" data-act="edX">やめる</button></div>
    <form class="send" id="sendForm"><button type="button" data-act="attach" aria-label="ファイルを送る" title="ファイルを送る（ドラッグ＆ドロップ、画像の貼りつけもOK）" style="flex:none;padding:0 14px;font-size:20px">＋</button><input type="file" id="fileIn" multiple hidden><input id="msg" autocomplete="off" value="${esc(X.drafts[V.ch] || '')}" placeholder="${ph}" aria-label="メッセージ" maxlength="2000"><button type="button" data-act="rec" aria-label="ボイスメッセージを録音" title="ボイスメッセージ" style="flex:none;padding:0 12px">声</button><button class="go">送る</button></form>`;
const mainKey = () => (V.at ? '' : [keyOf(X), V.view, V.view === 'chat' ? V.ch : V.view === 'call' ? V.vc : ''].join('|'));
function renderMain() {
  if (X) stay($('#main'), mainKey, drawMain);
}
function drawMain() {
  if (V.view === 'call' && document.activeElement && document.activeElement.tagName === 'SELECT') {
    renderVids();
    return;
  }
  if (X.fun) {
    const t = TABS.find(t => t[0] === V.view) || TABS[0];
    V.view = t[0];
    const tx0 = $('#ftabs')?.scrollLeft || 0;
    $('#main').innerHTML =
      head('あそび場', '<button class="swbk" data-act="toChat">チャットへ <span id="backUn"></span></button>') +
      `<nav id="ftabs" aria-label="あそび場のページ">${TABS.map(([k, n]) => `<button class="${k === t[0] ? 'on' : ''}" data-go="${k}">${n}${k === 'goals' ? badge(claimable()) : ''}</button>`).join('')}</nav><div class="body" data-v="${t[0]}">${funHTML(t[0])}</div>`;
    $('#ftabs').scrollLeft = tx0;
    for (const [w, c] of [
      [$('#ftabs'), '.on'],
      [$('#main .cats'), '.go'],
    ]) {
      const e = w?.querySelector(c);
      if (e && (e.offsetLeft < w.scrollLeft || e.offsetLeft + e.offsetWidth > w.scrollLeft + w.clientWidth))
        w.scrollLeft = e.offsetLeft - 40;
    }
    renderRail();
    return;
  }
  if (X.home && V.view === 'app') {
    $('#main').innerHTML = head('たまり場') + `<div class="body" id="appm">${appHTML()}</div>`;
    return;
  }
  if (X.home) {
    const o = $('#frIn'),
      v = o ? o.value : '',
      f = o && document.activeElement === o;
    $('#main').innerHTML = head('友達') + `<div class="body">${homeHTML()}</div>`;
    if (v) {
      $('#frIn').value = v;
    }
    if (f) $('#frIn').focus();
    return;
  }
  if (X.dm && V.view === 'call' && !FR.has(X.uid)) V.view = 'chat';
  if (X.dm && V.view !== 'call') {
    const n = esc(nameOf(X.uid)),
      b = P.block.includes(X.uid);
    V.ch = 'dm';
    $('#main').innerHTML =
      head(
        n,
        `<button id="dmPoke" data-act="poke" data-id="${esc(X.uid)}" hidden>つつく</button>${FR.has(X.uid) ? '<button class="go" id="dmCall" data-act="dmCall">通話</button>' : ''}${HB}`,
      ) +
      `<div class="dmst"><span id="dmst"></span><button type="button" id="dmnt" data-act="ntMore" title="押すと全文を表示"></button>${FR.has(X.uid) ? '<button type="button" class="belq" data-act="bellPop">呼ぶ</button>' : ''}</div><div id="pins" hidden></div><div id="msgs"></div><div class="typing" id="typing"></div>` +
      sendForm(n + ' へのメッセージ');
    V.stick = true;
    dmStatus();
    readBox(X.uid);
    renderChatList();
    renderTyping();
    return;
  }
  const m = $('#main');
  const v = V.view;
  if (v === 'chat') {
    const ch = chans().find(c => c.id === V.ch) || chans()[0];
    V.ch = ch.id;
    const n = nextPlan();
    m.innerHTML =
      head(
        '# ' + esc(ch.name),
        `<button class="belq2" data-act="evPop" aria-label="みんなを呼ぶ"><span>みんなを</span>呼ぶ</button>` + HB,
      ) +
      `<div id="next" ${n ? '' : 'hidden'}>${n ? `次の約束 <b>${esc(fmt(n.ts))}</b> ${esc(str(n.title, 80))} <span class="cd">${esc(until(n.ts))}</span>` : ''}</div>
    ${!P.notif && P.notifAsk !== false && canNotif() ? `<div class="row" style="background:var(--sun);color:var(--band);padding:8px 16px;font-size:14px"><b style="flex:1 1 200px">通知をオンにすると、ゲーム中でも新しいメッセージに気づけます</b><button class="go" data-act="notif" style="min-height:36px">通知をオン</button><button data-act="notifLater" style="min-height:36px;background:transparent">あとで</button></div>` : ''}<div id="pins" hidden></div><div id="msgs"></div><div class="typing" id="typing"></div>` +
      sendForm('#' + esc(ch.name) + ' へのメッセージ');
    V.stick = true;
    renderChatList();
    renderTyping();
    return;
  }
  let h = '';
  if (v === 'plans') {
    const now = Date.now(),
      ps = live('plans').filter(p => typeof p.ts === 'number'),
      up = ps.filter(p => p.ts >= now).sort((a, b) => a.ts - b.ts),
      past = ps.filter(p => p.ts < now).sort((a, b) => b.ts - a.ts);
    h = `<form class="card" id="planForm"><h3>約束をたてる</h3><div class="grid2"><input id="pTitle" placeholder="やること（例：スプラ）" maxlength="80" required aria-label="内容"><input id="pWhen" type="datetime-local" required aria-label="日時"></div>
    <div class="row" style="margin-top:8px"><input id="pNote" placeholder="メモ（集合場所、人数など）" maxlength="200" style="flex:1 1 200px" aria-label="メモ"><button class="go">約束する</button></div></form>
    ${up.length ? up.map(planHTML).join('') : '<p class="empty">これからの約束はまだありません。</p>'}
    ${past.length ? `<details ${past.slice(0, 10).some(p => !own(p.done, me)) ? 'open' : ''}><summary>おわった約束（${past.length}）</summary>${past.slice(0, 30).map(planHTML).join('')}</details>` : ''}`;
    m.innerHTML = head('遊ぶ約束') + `<div class="body">${h}</div>`;
    return;
  }
  if (v === 'play') {
    const polls = live('polls').sort((a, b) => (b.at || 0) - (a.at || 0));
    h = `<div class="card"><h3>サイコロ</h3><div class="row"><div id="diceFace" aria-live="polite">⚄</div><button class="go" data-act="dice" data-n="1">1個ふる</button><button data-act="dice" data-n="2">2個ふる</button></div><p class="mute">結果は #${esc(chans()[0]?.name)} に流れます。</p></div>
    <div class="card"><h3>ゲームガチャ</h3><div id="gachaOut">今日はなにする？</div>
    <div class="chips">${D.games.list.length ? D.games.list.map((g, i) => `<span class="chip">${esc(g)}<button data-act="delGame" data-i="${i}" aria-label="${esc(g)}を消す">×</button></span>`).join('') : '<span class="mute">ゲームを追加すると、ガチャで今日やるゲームを決められます。</span>'}</div>
    <form class="row" id="gameForm"><input id="gAdd" placeholder="ゲームを追加" maxlength="40" style="flex:1 1 160px" aria-label="ゲーム名"><button>追加</button></form>
    <div class="row" style="margin-top:8px"><button class="go" data-act="gacha">ガチャを回す</button>${D.games.list.length ? '' : '<button data-act="seedGames">定番ゲームを入れる</button>'}</div></div>
    <div class="card"><h3>だれがやる？くじ</h3><p class="mute" style="margin-top:0">いまオンラインの人から1人をランダムに選びます。</p><form class="row" id="pickForm"><input id="pickTopic" placeholder="例：ホスト役、チーム分けのリーダー" maxlength="40" style="flex:1 1 160px" aria-label="くじの内容"><button class="go">くじを引く</button></form></div>
    <div class="card"><h3>ミニ投票</h3><form id="pollForm"><input id="qQ" placeholder="質問（例：次なにやる？）" maxlength="80" required aria-label="質問"><textarea id="qOpts" rows="3" placeholder="選択肢を1行ずつ" style="margin-top:8px" required aria-label="選択肢"></textarea><button class="go" style="margin-top:8px">投票をつくる</button></form>
    ${polls
      .map(p => {
        const opts = (Array.isArray(p.opts) ? p.opts : []).filter(o => typeof o === 'string').slice(0, 8);
        const vs = Object.entries(p.votes || {}).filter(([, e]) => e && Number.isInteger(e.v) && e.v < opts.length);
        const tot = vs.length;
        const mv = own(p.votes, me);
        return `<div class="card" style="margin-top:10px;background:var(--bg)"><div class="row" style="justify-content:space-between"><b>${esc(str(p.q, 80))}</b>${p.by === me ? `<button class="x" data-act="delPoll" data-id="${esc(p.id)}">削除</button>` : ''}</div>
      ${opts
        .map((o, i) => {
          const us = vs.filter(([, e]) => e.v === i).map(([u]) => u);
          const w = tot ? Math.round((us.length / tot) * 100) : 0;
          return `<button class="bar ${mv === i ? 'mine' : ''}" data-act="vote" data-id="${esc(p.id)}" data-i="${i}" title="${esc(us.map(u => nameOf(u)).join('、'))}"><i style="width:${w}%"></i><span><span>${esc(o)}</span><span>${us.length}票</span></span></button>`;
        })
        .join('')}
      <div class="mute">${tot}人が投票・つくった人 ${esc(nameOf(p.by))}</div></div>`;
      })
      .join('')}</div>`;
    m.innerHTML = head('あそぶ') + `<div class="body">${h}</div>`;
    return;
  }
  if (v === 'call') {
    if (X.dm) V.vc = 'dm';
    else if (!vchans().some(c => c.id === V.vc)) V.vc = vchans()[0]?.id;
    if (!V.vc) {
      V.vc = 'voice';
      V.view = 'chat';
      return renderMain();
    }
    const cs = callSrv(X),
      others = inCallUsers(cs, V.vc).filter(u => !X.dm || u === X.uid),
      vn = X.dm ? esc(nameOf(X.uid)) : esc(vcName(X, V.vc)),
      here = C.srv === cs && C.vc === V.vc;
    if (!here) {
      h = `${C.local ? `<div class="card">いまは「${esc(callTitle())}」で通話中です。ここに入ると、そちらからは抜けます。</div>` : ''}<div class="lead"><h2 style="color:var(--sun)">${vn}</h2><p>${others.length ? esc(others.map(u => nameOf(u)).join('、')) + (X.dm ? ' が待っています！' : ' が通話中！') : X.dm ? '通話を始めると、相手に呼び出し音が鳴ります。' : 'いまは誰も通話していません。'}</p><div class="row"><button class="go" data-act="joinCall">通話に入る（カメラ＋マイク）</button><button data-act="joinAudio" style="background:var(--band2);color:#fff4ea">声だけで入る</button></div></div>
      <details class="dvb" id="dvb" ${V.dv ? 'open' : ''}><summary>音の設定・マイクのテスト</summary><div class="card" id="devs"></div></details><p class="mute">${TOUCH ? '通話中にチャットやミニゲームを開くと、小窓で顔が見えます。' : 'パソコンのChromeかEdgeなら、通話中に「その他」→「ゲーム中は小窓で表示」で、ゲームの上に小さな通話画面を出せます。'}カメラありは5〜6人くらいまで、それより多いときは「声だけ」がおすすめです。</p>`;
    } else {
      const mic = C.local.getAudioTracks()[0],
        cam = C.camTrack;
      h = `<div class="vids" id="vids"></div><div class="callbar">
      <button data-act="mic" class="big1b ${mic && !mic.enabled ? 'off' : ''}">${mic && !mic.enabled ? 'マイクOFF' : 'マイクON'}</button>
      ${cam ? `<button data-act="cam" class="big1b ${!cam.enabled ? 'off' : ''}">${cam.enabled ? 'カメラON' : 'カメラOFF'}</button>` : ''}
      <button data-act="fxRow" class="big1b" aria-expanded="${!!V.fx}">効果音</button><button data-act="callMore" class="big1b" aria-expanded="${!!V.cm}">${V.cm ? 'しまう' : 'その他'}</button><button class="end big1b" data-act="leaveCall">退出</button>
      ${
        V.fx
          ? `<div class="cmore">${Object.entries(SFX)
              .map(([k, n]) => `<button data-act="sfx" data-id="${k}">${n}</button>`)
              .join('')}</div>`
          : ''
      }
      ${
        V.cm
          ? `<div class="cmore"><div id="vols" style="flex-basis:100%">${volHTML()}</div>${cam && TOUCH ? `<button data-act="flip">${C.face === 'user' ? '外カメにする' : 'インカメにする'}</button>` : ''}
      ${navigator.mediaDevices?.getDisplayMedia ? `<button data-act="screen">${C.screen ? '画面共有をやめる' : 'ゲーム画面を共有'}</button>` : ''}
      <button data-act="pip">${pipWin ? '小窓を表示中' : PC || window.documentPictureInPicture ? 'ゲーム中は小窓で表示' : '小窓で表示'}</button><button data-act="gather">${X.dm ? 'もう一度呼ぶ' : 'みんなを呼ぶ'}</button><button data-act="rejoin">つなぎ直す</button></div>`
          : ''
      }</div><details class="dvb" id="dvb" ${V.dv ? 'open' : ''}><summary>音の設定・声が聞こえないとき</summary><div class="card" id="devs"></div></details>`;
    }
    m.innerHTML =
      head(
        '♪ ' + vn,
        X.dm
          ? `<button class="x" data-act="dm" data-id="${esc(X.uid)}">チャットへ</button>`
          : canCh()
            ? `<button class="x" data-act="delCh" data-id="${esc(V.vc)}">チャンネル削除</button>`
            : '',
      ) + `<div class="body" style="max-width:1200px">${h}</div>`;
    if (here) renderVids();
    renderDevs();
    return;
  }
  if (v === 'pet') {
    m.innerHTML = head('♥ みんなのペット') + `<div class="body">${petHTML()}</div>`;
    return;
  }
  if (v === 'stall') {
    const t = stallHTML();
    if (m.__s !== t || !m.querySelector('#stall'))
      m.innerHTML = head('¥ みんなのお店') + `<div class="body" id="stall">${t}</div>`;
    m.__s = t;
    return;
  }
  if (v === 'rank') {
    const ids = members(),
      ss = ids.map(i => [i, stats(i)]).sort((a, b) => (eqOf(b[0]).er || 0) - (eqOf(a[0]).er || 0) || b[1].pts - a[1].pts);
    const tot = ss.reduce((a, [, s]) => a + s.pts, 0);
    const lv = Math.floor(Math.sqrt(tot / 30)) + 1,
      lo = (lv - 1) ** 2 * 30,
      hi = lv ** 2 * 30;
    const mine = me ? stats(me) : null;
    h = `<div class="lead"><div class="row" style="justify-content:space-between"><span>たまり場の盛り上がりレベル</span><span class="lv">Lv.${lv}</span></div><div class="meter"><i style="width:${Math.round(((tot - lo) / (hi - lo)) * 100)}%"></i></div><span style="font-size:14px">みんなの活動の合計 ${tot}</span></div>
    ${mine ? levelCard() : ''}
    <div class="card" style="padding:0">${ss.map(([id, s], i) => `<div class="lb"><span class="n">${i + 1}</span><span class="row" style="gap:8px;flex-wrap:nowrap">${ava(id)}<span><b>${esc(nameOf(id))}</b><span class="ti" style="display:block">${lvTag(id) || esc(s.title)}・約束参加${s.attended}回・発言${s.said}</span></span></span><span class="p">${(eqOf(id).er || 0).toLocaleString()}pt</span></div>`).join('')}</div>
    <p class="mute">今までにかせいだptの順位です。使っても下がりません。約束のあとに「参加した！」で +30pt、約束を立てると +10pt、サイコロ +2pt、メッセージ +1pt。どれも、ショップやガチャで使えるptです。</p>`;
    m.innerHTML = head('★ ランキング') + `<div class="body">${h}</div>`;
    return;
  }
  if (v === 'set') {
    const file = location.protocol === 'file:';
    h = `<div class="card"><h3>友達を招待</h3><p class="mute" style="margin-top:0">このリンクを送れば、誰でもアカウントなしで参加できます。リンクを知っている人は全員入れるので、仲間以外には送らないでね。</p>
    ${file ? '<p style="color:var(--acc)">ファイルを直接開いているので、友達にはこのファイルと下の<b>招待コード</b>を送ってね。友達はファイルを開いて「招待リンクで参加する」にコードを貼りつけます。</p>' : ''}
    <input readonly value="${esc(inviteLink())}" aria-label="招待リンク"><div class="row" style="margin-top:8px"><button class="go" data-act="copyInvite">リンクをコピー</button></div></div>
    <p class="mute">名前、通知、引き継ぎコード、アップデートは、左下の自分の丸いアイコンの中にあります。</p>
    ${
      [...chAll(X), ...chAll(X, true)].some(c => c.hid)
        ? `<div class="card"><h3>削除したチャンネル</h3>${[...chAll(X), ...chAll(X, true)]
            .filter(c => c.hid)
            .map(
              c =>
                `<div class="row" style="margin:4px 0"><span style="flex:1">${c.v ? '♪' : '#'} ${esc(c.name)}</span><button data-act="backCh" data-id="${esc(c.id)}">元に戻す</button></div>`,
            )
            .join('')}</div>`
        : ''
    }
    ${admHTML()}<div class="card"><h3>「${esc(X.info.title)}」を抜ける</h3><p class="mute" style="margin-top:0">このたまり場だけを外します。ほかのたまり場はそのままです。招待リンクがあればまた戻れます。</p><button data-act="leave">抜ける</button></div>
    <p class="mute">しくみ：メッセージや約束は各自の端末に保存され、オンラインの仲間同士で自動的に同期されます。仲間がいないときに書いたことは、暗号化してネット上に預け、仲間が開いたときに届きます。預けたものは、このたまり場の人しか読めません。</p>`;
    m.innerHTML = head('⚙ たまり場の設定') + `<div class="body">${h}</div>`;
    return;
  }
}
function renderAll() {
  renderSide();
  if (V.view === 'chat' && $('#msgs')) {
    renderChatList();
    renderTyping();
    dmStatus();
  } else if (inCallView()) renderVids();
  else if (!document.activeElement?.closest('#main form')) renderMain();
}
function go(view, ch, at) {
  if (X?.dm && !X.home && !X.fun && view === 'call' && !ch) view = 'chat';
  V.at = at || null;
  if (view === 'chat') $('#main').__at = ''; // going to a conversation shows its newest message
  V.n = 0;
  V.re = null;
  V.view = view;
  if (ch) {
    if (view === 'call') V.vc = ch;
    else V.ch = ch;
  }
  V.openRx = null;
  V.edit = null;
  document.body.classList.remove('menu');
  renderSide();
  renderMain();
}
/* show a hangout or DM, back where it was left unless told otherwise */
function open(x, view, ch) {
  if (!x) return;
  setX(x);
  if (!x.dm) {
    P.last = x.info.code;
    saveP();
  }
  go(view || x.last.view, ch || x.last.ch);
}
const HOME = {
  dm: true,
  home: true,
  uid: '',
  D: blank(),
  A: {},
  prof: null,
  online: new Set(),
  last: { view: 'home', ch: 'dm' },
  drafts: {},
  typ: 0,
};

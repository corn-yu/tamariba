/* ---------- render: sidebar ---------- */
function unread(ch, x = X) {
  const lr = x.D.lastRead[ch] || 0;
  return liveIn(x, 'msgs').filter(m => m.ch === ch && m.by !== me && ord(m) > lr).length;
}
const badge = n => (n ? `<span class="badge">${n > 99 ? '99+' : n}</span>` : '');
const meBtn = () =>
  `<button class="rl me${icCls(me || P.me)}" data-act="acct" style="background:${colorOf(me || P.me || '')}" title="${esc(P.name)}：自分の設定" aria-label="自分の設定（名前・通知・引き継ぎ・アップデート）">${esc([...P.name][0] || '?')}${newVer || (P.name && !P.bk) ? '<span class="badge">!</span>' : ''}</button>`;
/* chat and the play area are two separate places; the switch sits above both */
let chatX = null;
function toChat() {
  const x =
    chatX && !chatX.gone && (chatX === HOME || S.get(chatX.info?.code) === chatX || DM.get(chatX.uid) === chatX) ? chatX : HOME;
  open(x);
}
function renderSw(dn) {
  const f = !!X?.fun,
    un = dn + [...S.values()].reduce((n, s) => n + totalUn(s), 0);
  document.body.classList.toggle('infun', f);
  appBadge(un);
  instBar();
  $('#sw').innerHTML =
    `<button class="swb ${f ? '' : 'on'}" data-act="toChat" aria-pressed="${!f}">チャット${badge(un)}</button><button class="swb fun ${f ? 'on' : ''}" data-act="fun" aria-pressed="${f}">あそび場${badge(claimable())}</button>`;
  const b = $('#backUn');
  if (b) b.innerHTML = badge(un);
}
function renderRail() {
  const dn =
    [...DM.values()].filter(x => !P.block.includes(x.uid)).reduce((n, x) => n + totalUn(x), 0) +
    Object.keys(P.reqs).length +
    mailN();
  $('#rail').innerHTML =
    `<button class="rl dm ${X?.dm && !X.fun ? 'on' : ''}" data-act="dmHome" title="友達とDM" aria-label="友達とDM${dn ? '、未読' + dn : ''}">DM${badge(dn)}</button><hr>
  ${[...S.values()]
    .map(s => {
      const n = totalUn(s),
        c = inCallUsers(s, '*').length || C.srv === s;
      return `<button class="rl ${X === s ? 'on' : ''}" data-act="srv" data-id="${esc(s.info.code)}" style="background:${colorOf(s.info.code)}" title="${esc(s.info.title)}${c ? '（通話中の人がいます）' : ''}" aria-label="${esc(s.info.title)}${n ? '、未読' + n : ''}">${esc([...s.info.title][0] || '?')}${c ? '<span class="cl"></span>' : ''}${badge(n)}</button>`;
    })
    .join('')}
  <button class="rl" data-act="addSrv" title="たまり場を追加" aria-label="たまり場を追加">＋</button>
  ${meBtn()}`;
  renderSw(dn);
}
const inbar = () => {
  if (!C.local) return '';
  const t = C.local.getAudioTracks()[0];
  return `<div class="inbar" id="inbar"><b>通話中：${esc(callTitle())}</b>${C.srv.pair ? '' : '（' + esc(C.srv.info.title) + '）'}<div class="row" style="margin-top:6px;gap:6px"><button data-act="mic" class="${t && !t.enabled ? 'off' : ''}">${t && !t.enabled ? 'マイクOFF' : 'マイクON'}</button><button data-act="backCall">画面へ</button><button class="end" data-act="leaveCall">退出</button></div></div>`;
};
function renderInbar() {
  const o = $('#inbar');
  if (o) o.outerHTML = inbar();
  else if (C.local) $('#side').insertAdjacentHTML('beforeend', inbar());
}
function knownPeople() {
  const m = new Map();
  for (const s of S.values())
    for (const id of [...Object.keys(s.D.people), ...s.online]) if (id !== me && !DM.has(id)) m.set(id, 1);
  return [...m.keys()].sort((a, b) => routes(b).length - routes(a).length || nameOf(a).localeCompare(nameOf(b), 'ja'));
}
const lastAt = x => Math.max(0, ...liveIn(x, 'msgs').map(ord));
const staBtn = () => `<button class="nav" data-act="sta"><span class="h">●</span>いま何してる？${staTag(me)}</button>`;
function renderDMSide() {
  const xs = [...DM.values()].sort((a, b) => lastAt(b) - lastAt(a)),
    ppl = knownPeople();
  $('#side').innerHTML = `<div class="srv">友達とDM</div>
  <button class="nav ${X.home ? 'on' : ''}" data-act="frHome"><span class="h">＋</span>友達を追加・自分の番号${badge(Object.keys(P.reqs).length)}</button>
  ${staBtn()}<div class="sec"><span>ダイレクトメッセージ</span></div>
  ${appNav()}${xs.map(x => `<button class="nav ${X === x ? 'on' : ''}" data-act="dm" data-id="${esc(x.uid)}" style="min-height:46px">${ava(x.uid, isOn(x.uid))}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${nmH(x.uid, x)}${bdTag(x.uid)}</span>${staTag(x.uid)}${isMu(x, 'dm') ? '<span class="h" title="通知オフ">通知オフ</span>' : ''}${P.block.includes(x.uid) ? '<span class="h" style="margin-inline-start:auto">ブロック中</span>' : badge(totalUn(x))}</button>`).join('') || '<p style="font-size:14px;color:#d8c4d4;padding:0 8px">まだDMはありません。</p>'}
  ${ppl.length ? `<div class="sec"><span>DMを始める</span></div>` + ppl.map(id => `<button class="nav" data-act="dm" data-id="${esc(id)}" style="min-height:46px">${ava(id, isOn(id))}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(nameOf(id))}</span></button>`).join('') : xs.length ? '' : '<p style="font-size:14px;color:#d8c4d4;padding:0 8px">友達になるか、同じたまり場に入ると、ここに出ます。</p>'}${inbar()}`;
}
function renderSide() {
  if (!X) return;
  updateTitle();
  renderRail();
  if (X.fun) return renderFunSide();
  if (X.dm) return renderDMSide();
  const st = Object.fromEntries(members().map(i => [i, stats(i)]));
  const ms = members().sort((a, b) => isOn(b) - isOn(a) || (eqOf(b).er || 0) - (eqOf(a).er || 0) || st[b].pts - st[a].pts);
  const up = live('plans').filter(p => p.ts > Date.now()).length;
  $('#side').innerHTML =
    `<div class="srv">${esc(X.info.title)}</div><div class="net"><span class="dot ${me && X.net === 'オンライン' ? 'on' : ''}"></span><span id="netTxt">${esc(X.net)}</span>・${online.size + (me ? 1 : 0)}人オンライン</div>
  <button class="nav" data-act="invite">＋ 友達を招待</button>
  ${staBtn()}
  <div class="sec"><span>テキストチャンネル</span><button data-act="addCh" ${canCh() ? '' : 'hidden'} aria-label="テキストチャンネルを追加">＋</button></div>
  ${chans()
    .map(
      c =>
        `<div class="chr"><button class="nav ${V.view === 'chat' && V.ch === c.id ? 'on' : ''}" data-go="chat" data-ch="${esc(c.id)}"><span class="h">#</span>${esc(c.name)}${isMu(X, c.id) ? '<span class="h" style="font-size:11px">通知オフ</span>' : ''}${badge(unread(c.id))}</button><button class="del" ${canCh() ? '' : 'hidden'} data-act="delCh" data-id="${esc(c.id)}" aria-label="${esc(c.name)}を削除" title="削除">×</button></div>`,
    )
    .join('')}
  <div class="sec"><span>音声チャンネル</span><button data-act="addCh" ${canCh() ? '' : 'hidden'} data-v="1" aria-label="音声チャンネルを追加">＋</button></div>
  ${
    vchans()
      .map(c => {
        const u = [...new Set([...(C.srv === X && C.vc === c.id && me ? [me] : []), ...inCallUsers(X, c.id)])];
        return `<div class="chr"><button class="nav ${V.view === 'call' && V.vc === c.id ? 'on' : ''}" data-go="call" data-ch="${esc(c.id)}"><span class="h">♪</span>${esc(c.name)}${u.length ? `<span class="badge" style="background:#2e9d52">${u.length}</span>` : ''}</button><button class="del" ${canCh() ? '' : 'hidden'} data-act="delCh" data-id="${esc(c.id)}" aria-label="${esc(c.name)}を削除" title="削除">×</button></div>${u.map(i => `<div class="incall">● ${esc(nameOf(i))}</div>`).join('')}`;
      })
      .join('') || '<p style="font-size:13px;color:#c9b3c6;margin:0;padding:0 10px">＋から追加できます</p>'
  }
  <div class="sec"><span>みんなで</span></div>
  <button class="nav ${V.view === 'plans' ? 'on' : ''}" data-go="plans"><span class="h">◷</span>遊ぶ約束${up ? `<span class="badge" style="background:var(--sun);color:var(--band)">${up}</span>` : ''}</button>
  <button class="nav ${V.view === 'play' ? 'on' : ''}" data-go="play"><span class="h">⚂</span>サイコロ・くじ・投票</button>
  <button class="nav ${V.view === 'pet' ? 'on' : ''}" data-go="pet"><span class="h">♥</span>みんなのペット</button>
  <button class="nav ${V.view === 'stall' ? 'on' : ''}" data-go="stall"><span class="h">¥</span>みんなのお店${wares(X).filter(l => l.by !== me && leftOf(X, l) !== 0).length ? `<span class="badge" style="background:var(--sun);color:var(--band)">${wares(X).filter(l => l.by !== me && leftOf(X, l) !== 0).length}</span>` : ''}</button>
  <button class="nav ${V.view === 'rank' ? 'on' : ''}" data-go="rank"><span class="h">★</span>ランキング</button>
  <button class="nav ${V.view === 'set' ? 'on' : ''}" data-go="set"><span class="h">⚙</span>たまり場の設定</button>
  <div class="sec"><span>メンバー ${ms.length}</span></div>
  ${ms.map(id => `<div class="mem ${isOn(id) ? '' : 'off'}">${id === me ? `<button class="ava eb ${frCls(id)}" data-act="acct" style="background:${colorOf(id)}" title="名前を変える" aria-label="自分の名前を変える">${esc([...P.name][0] || '?')}<i class="on"></i></button>` : ava(id, isOn(id))}<span>${nmH(id)}${bdTag(id)}${id === me ? '（あなた）' : ''}${isAdm(X, id) ? '<span class="cd adt">管理</span>' : ''}${staTag(id)}<span class="t">${lvTag(id) || esc(st[id].title)}</span></span>${id !== me ? `<button data-act="dm" data-id="${esc(id)}" aria-label="${esc(nameOf(id))}にDM">DM</button>` : ''}${id !== me && online.has(id) ? `<button data-act="poke" data-id="${esc(id)}">つつく</button>` : ''}</div>`).join('')}${inbar()}`;
}

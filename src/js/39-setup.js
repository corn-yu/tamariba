/* ---------- setup ---------- */
function parseInvite(s) {
  const m =
    String(s).match(/#j=([a-z0-9]{8,20})\.([a-z0-9]{12,40})\.?(.*)$/i) ||
    String(s).match(/^([a-z0-9]{8,20})\.([a-z0-9]{12,40})\.?(.*)$/i);
  if (!m) return null;
  let t = '';
  try {
    t = decodeURIComponent(m[3] || '');
  } catch (e) {}
  return { code: m[1], secret: m[2], title: t.slice(0, 30) || 'ゲーム部' };
}
function showSetup(inv) {
  const s = $('#setup');
  s.hidden = false;
  if (!P.name && (!inv || V.si)) {
    const fr = !!parseFriend(location.hash);
    s.innerHTML = `<form class="box" id="startForm"><h1>たまり場</h1><p>友達とチャット・通話・ミニゲーム。ぜんぶ無料です。</p>
    ${
      V.si
        ? `<div class="card"><h3>ログイン</h3><label class="fl">番号<input id="liNum" inputmode="numeric" autocomplete="username" maxlength="20" placeholder="1234 567 890"></label><label class="fl">あいことば<input id="liPw" type="password" autocomplete="current-password" maxlength="60"></label><button class="go wide">ログイン</button>
      <details><summary>あいことばを決めていない・忘れた</summary><p class="mute">前から使っている機種で、左下の丸いアイコン →「ほかの機種でも使う」を開くと、あいことばを決めたり変えたりできます。</p><p class="mute">引き継ぎコードがあれば、ここからも入れます。</p><input id="bkCode" placeholder="引き継ぎコード（24文字）" autocomplete="off" maxlength="60" aria-label="引き継ぎコード"><button type="button" class="wide" data-act="bkGo">コードで入る</button></details></div>
      <button type="button" class="lk" data-act="siOff">← 戻る</button>`
        : `<div class="card"><h3>はじめての方</h3>${fr ? '<p class="mute" style="margin-top:0">友達から招待が届いています。はじめると友達になれます。</p>' : ''}<label class="fl">ニックネーム<input id="sName" maxlength="24" placeholder="例：たろう" autocomplete="off"></label>${hidePick()}<button type="button" class="go wide" data-act="begin">はじめる</button><p class="mute" style="margin-bottom:0">メールアドレスはいりません。名前はあとで変えられます。</p></div>
      <button type="button" class="lk" data-act="siOn">アカウントを持っている方はログイン</button><br><button type="button" class="lk" data-act="safe">安全について</button>`
    }</form>`;
    return;
  }
  s.innerHTML = `<div class="box">${X ? '<button data-act="closeSetup" style="background:var(--band2);color:#fff4ea;margin-bottom:14px">もどる</button>' : ''}<h1>${inv ? 'たまり場' : 'たまり場を追加'}</h1><p>${inv ? '友達とチャット・通話・ミニゲーム。ぜんぶ無料です。' : '友達と集まるグループです。20個まで入れます。'}</p>
  ${P.name ? '' : `<div class="card"><h3>ニックネーム</h3><input id="sName" maxlength="24" placeholder="ニックネーム" aria-label="名前">${hidePick()}</div><button type="button" class="lk" data-act="siOn" style="margin-bottom:12px">アカウントを持っている方はログイン</button><br><button type="button" class="lk" data-act="safe" style="margin-bottom:12px">安全について</button>`}
  ${
    inv
      ? `<div class="card"><h3>「${esc(inv.title)}」への招待</h3><input id="sLink" type="hidden" value="${esc('#j=' + inv.code + '.' + inv.secret + '.' + encodeURIComponent(inv.title))}"><button class="go" data-act="join" style="width:100%">参加する</button></div>`
      : `<div class="card"><h3>新しくつくる</h3><input id="sTitle" maxlength="30" placeholder="たまり場の名前（例：深夜ゲーム部）" aria-label="たまり場の名前"><button class="go" data-act="create" style="width:100%;margin-top:8px">つくる</button></div>
  <div class="card"><h3>招待リンクで参加する</h3><input id="sLink" placeholder="招待リンクを貼り付け" aria-label="招待リンク"><button data-act="join" style="width:100%;margin-top:8px;background:#56385f;color:#fff4ea">参加する</button></div>`
  }
  <p style="font-size:13px;color:#d8c4d4">メッセージは、あなたと仲間の端末に保存されます。あいことばか引き継ぎコードを作った人の分は、暗号化したコピーもネット上に保存します。相手がいないときに送ったメッセージは、暗号化して一時的に預かります。</p></div>`;
}
const clearHash = () => {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
};
function addSrv(info) {
  $('#setup').hidden = true;
  let s = S.get(info.code);
  if (s) {
    open(s);
    return s;
  }
  if (S.size >= MAXROOMS) {
    toast(`たまり場は${MAXROOMS}個までです`);
    return null;
  }
  P.rooms.push({ ...info, at: Date.now() });
  saveP();
  pushState();
  s = makeSrv(info);
  open(s);
  connect(s);
  return s;
}
function onInvite() {
  const inv = parseInvite(location.hash);
  if (!inv) return false;
  if (S.has(inv.code)) {
    clearHash();
    open(S.get(inv.code));
  } else showSetup(inv);
  return true;
}
function onOpen() {
  const m = location.hash.match(/^#o=([^~]+)~([^~]+)(?:~(.+))?$/);
  if (!m) return;
  clearHash();
  if (m[3]) bellDrop(decodeURIComponent(m[3]));
  openKey(decodeURIComponent(m[1]), decodeURIComponent(m[2]));
}
function onFriendLink() {
  const f = location.hash.startsWith('#f=') && parseFriend(location.hash);
  if (!f || !P.name) return;
  clearHash();
  open(HOME, 'home');
  startLobby().then(() => askFriend(f));
}
window.addEventListener('hashchange', () => {
  onInvite();
  onOpen();
  onFriendLink();
});
P.rooms = P.rooms.filter(r => r && r.code && r.secret);
async function boot() {
  applyTheme();
  if (P.g && noDebt(P.g)) {
    saveP();
    setTimeout(() => toast('ptがマイナスになっていたので、0に戻しました'), 2500);
  }
  await relayReady();
  if (P.name) await getId().catch(() => toast('起動に失敗しました。開き直してね'));
  if (P.name) for (const r of P.rooms) makeSrv(r);
  for (const u of P.dms) getDM(u, true);
  if (P.name && comeBack());
  else if (S.size) open(S.get(P.last) || S.values().next().value);
  else if (P.name) open(HOME, 'home');
  if (!onInvite() && !P.name) showSetup(null);
  if (P.name) {
    for (const f of P.friends) makePair(f);
    startLobby();
    onFriendLink();
    try {
      navigator.storage?.persist?.();
    } catch (e) {}
  }
  for (const s of S.values()) connect(s);
  drainInbox().then(onOpen);
  setMySub();
  ensurePush();
  rollDay();
  checkVer();
  if (P.restored) {
    delete P.restored;
    saveP();
    toast('ログインできました。おかえりなさい！');
    devLink();
    backup(true);
  } else if (P.bk) {
    devLink();
    catchUp();
  } else if (P.moved) {
    delete P.moved;
    saveP();
    toast('番号が新しくなりました。友達とDMはそのままです');
  }
}
/* Two tabs would overwrite each other's points and messages, so only one is in use. The newer one may take over. */
const ONE = 'tamariba-one';
function onlyOne() {
  if (!navigator.locks || location.protocol === 'file:') return Promise.resolve(true);
  return new Promise(ok => {
    const ab = new AbortController(),
      t = setTimeout(() => ab.abort(), 1500); // a page just being reloaded lets go within moments
    let mine = false;
    navigator.locks
      .request(ONE, { signal: ab.signal }, () => {
        mine = true;
        clearTimeout(t);
        ok(true);
        return new Promise(() => {});
      })
      .catch(e => {
        if (mine) stepBack();
        else ok(e?.name !== 'AbortError');
      });
  });
}
function cover() {
  const c = document.createElement('div');
  c.id = 'cover';
  c.innerHTML =
    '<div><h2>たまり場は、別のタブで開いています</h2><p>データが混ざらないように、使えるのは1つだけです。</p><button class="go">こっちで使う</button></div>';
  c.querySelector('button').onclick = () => {
    c.querySelector('button').disabled = true;
    navigator.locks.request(ONE, { steal: true }, () => new Promise(() => {})).catch(() => {});
    setTimeout(() => location.reload(), 900); // time for the other tab to save
  };
  document.body.append(c);
}
function stepBack() {
  try {
    leaveCall();
  } catch (e) {}
  saveP();
  flushAll();
  bye = true;
  for (const x of [...S.values(), ...DM.values()]) x.gone = true;
  for (const s of links())
    try {
      s.room?.leave();
    } catch (e) {}
  if (MU.on) muP.pause();
  cover();
}
/* A screen that cannot be drawn must not take the rest with it */
const shaky = new Set();
const sturdy = (f, name, other) =>
  function (...a) {
    try {
      return f.apply(this, a);
    } catch (e) {
      if (!shaky.has(name + e.message)) console.error('[draw]', name, e);
      shaky.add(name + e.message);
      return other?.(e);
    }
  };
renderMain = sturdy(renderMain, 'main', () => {
  $('#main').innerHTML =
    head('表示できませんでした', '') +
    '<div class="card" style="margin:16px"><p style="margin-top:0">この画面に、うまく読めないデータがありました。ほかの画面はそのまま使えます。</p><button class="go" data-act="reload">読み込み直す</button></div>';
});
renderSide = sturdy(renderSide, 'side');
renderRail = sturdy(renderRail, 'rail');
msgHTML = sturdy(msgHTML, 'msg', () => '');
renderChatList = sturdy(renderChatList, 'chat');
onlyOne().then(ok => (ok ? boot() : cover()));
const flushAll = () => {
  for (const x of [...S.values(), ...DM.values()]) flush(x);
};
window.addEventListener('beforeunload', flushAll);
window.addEventListener('pagehide', flushAll);
document.addEventListener('visibilitychange', () => document.hidden && flushAll());

/* ---------- account ---------- */
function setName(v) {
  const n = v.trim().slice(0, 24);
  if (!n) {
    toast('名前を入れてね');
    return false;
  }
  P.name = n;
  P.nu = Date.now();
  saveP();
  for (const s of links()) {
    if (me) s.D.people[me] = { name: n, seen: Date.now() };
    save(s);
    s.prof?.set(p => ({ ...p, name: n })).catch(() => {});
  }
  toast('名前を変えました');
  renderSide();
  if (X.home) renderMain();
  return true;
}
/* settings are folded into a short list; each line shows its present state */
const FOLD_OPEN = false,
  foldsOpen = new Set();
const FOLDS = {
  me: () => ['名前とアイコン', P.name],
  nt: () => [
    '通知',
    P.notif && (!canNotif() || Notification.permission === 'granted')
      ? ownSub?.e || !canPush()
        ? 'オン'
        : pushErr
          ? '要確認'
          : 'オン'
      : 'オフ',
  ],
  ps: () => [
    '軽さ・プライバシー',
    [LITE ? '軽いモード' : '', HIDE === 'a' ? '住所を全員に隠す' : HIDE ? '住所を友達以外に隠す' : '']
      .filter(Boolean)
      .join('・') || 'ふつう',
  ],
  mu: () => ['音楽', MU.on && muOfId(MU.now) ? '♪ ' + muOfId(MU.now).n : MU.l.length ? MU.l.length + '曲' : '好きな曲を入れる'],
  bk: () => ['ほかの機種・引き継ぎ', P.bk ? '設定ずみ' : 'まだです'],
  app: () => ['アプリとして使う', inApp() ? '使っています' : 'まだです'],
  ver: () => ['アップデート', newVer || appNew() || (PC && !PC.updNow) ? '新しい版があります' : '最新です'],
};
const foldHot = k =>
  (k === 'bk' && !P.bk) || (k === 'ver' && (newVer || appNew() || (PC && !PC.updNow))) || (k === 'nt' && !P.notif);
const fold = (k, h) => {
  const [t, v] = FOLDS[k]();
  return `<details class="fold" data-fold="${k}" ${FOLD_OPEN || foldsOpen.has(k) ? 'open' : ''}><summary><b>${t}</b><span class="fv ${foldHot(k) ? 'hot' : ''}">${esc(v)}</span></summary><div class="fb">${h}</div></details>`;
};
document.addEventListener(
  'toggle',
  e => {
    const k = e.target.dataset?.fold;
    if (k) e.target.open ? foldsOpen.add(k) : foldsOpen.delete(k);
  },
  true,
);
setInterval(() => {
  if ($('#acct').hidden) return;
  for (const d of document.querySelectorAll('#acct [data-fold]')) {
    const k = d.dataset.fold,
      e = d.querySelector('.fv'),
      v = FOLDS[k]()[1];
    if (e.textContent !== v) {
      e.textContent = v;
      e.classList.toggle('hot', !!foldHot(k));
    }
  }
}, 1000);
function showAcct() {
  const a = $('#acct');
  if (a.hidden) a.__at = ''; // opened, not drawn anew
  stay(a, () => 'acct', drawAcct);
}
function drawAcct() {
  const a = $('#acct');
  a.innerHTML = `<div class="acbox"><div class="row" style="flex-wrap:nowrap;margin-bottom:12px"><span class="ava ${frCls(me)}" style="width:52px;height:52px;font-size:24px;background:${colorOf(me || P.me || '')}">${esc([...P.name][0] || '?')}</span><span style="flex:1"><b style="font-size:20px;overflow-wrap:anywhere">${esc(P.name)}</b><br><span class="mute">番号 ${P.num ? numFmt(P.num) : '準備中…'}</span></span><button type="button" data-act="acctX">閉じる</button></div>
  ${fold('me', `<form class="card" id="acctForm"><h3>名前</h3><div class="row"><input id="acName" value="${esc(P.name)}" maxlength="24" autocomplete="off" aria-label="名前" style="flex:1 1 160px"><button class="go">保存</button><button type="button" data-act="copyNum" ${P.num ? '' : 'disabled'}>番号をコピー</button></div><p class="mute" style="margin-bottom:0">どのたまり場でもDMでも、この名前で表示されます。番号は変わりません。</p></form>${icCard()}`)}${fold('nt', notifCard())}${fold('mu', musicCard())}${fold('ps', liteCard() + hideCard() + '<div class="card"><h3>安全について</h3>' + safeText() + '</div>')}${fold('bk', bkCard())}${fold('app', deskCard())}${fold('ver', verCard())}
  <div class="row ends"><button type="button" data-act="toMine">着せかえ</button><button type="button" class="out" data-act="logout">ログアウト</button></div>
  <p class="mute" style="margin:8px 2px 0">ログアウトしても、友達やDM、ptは保存されます。番号とあいことばでまた入れます。</p></div>`;
  a.hidden = false;
  document.body.classList.remove('menu');
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') $('#acct').hidden = true;
});
$('#acct').addEventListener('click', e => {
  if (e.target.id === 'acct') e.target.hidden = true;
});

/* ---------- on a computer: an app of its own ----------
   Windows has a real app (desktop/ in the repository): a window without a browser around it. It loads this same page and lends it a few
   abilities as window.tbPC. Elsewhere Edge and Chrome can at least give the page its own window and icon; they say when that is
   possible, and index.html keeps that moment (window.__inst), because it may come before this script runs. */
const PC_EXE = 'https://github.com/corn-yu/tamariba/releases/latest/download/tamariba-setup.exe',
  PC_OUT = true; // the Windows app can be downloaded
const isWin = /Windows/.test(navigator.userAgent),
  isPC = !isIOS && !matchMedia('(pointer:coarse)').matches,
  isEdge = /Edg\//.test(navigator.userAgent),
  hasExe = isWin && PC_OUT;
const inApp = () =>
  !!PC || ['standalone', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia(`(display-mode:${m})`).matches);
const instOffer = () => isPC && !inApp() && !P.instLater && !!P.name && (hasExe || !!window.__inst);
function deskCard() {
  if (PC) return pcCard();
  const box = h => `<div class="card" id="deskCard"><h3>アプリとして使う</h3>${h}</div>`;
  if (hasExe)
    return box(`<p style="margin-top:0">Edgeなどのブラウザを使わずに、デスクトップのアイコンから開けます。無料です。</p>
    <ul class="insl"><li>閉じても右下に残って、呼び出しや通知を受け取る</li><li>ゲーム中でも、キーひとつでマイクのON/OFF</li><li>遊んだゲームを自動で記録（ONにした人だけ）</li><li>通話の小窓をゲームの上に出す</li></ul>
    <a class="abtn" href="${PC_EXE}">Windows用アプリをダウンロード</a>
    <ol class="insl"><li>ダウンロードした「tamariba-setup」を開く</li><li>青い画面で「WindowsによってPCが保護されました」と出たら、<b>詳細情報</b>→<b>実行</b></li><li>開いたら「ログイン」を押して、番号${P.num ? `（<b>${numFmt(P.num)}</b>）` : ''}とあいことばを入れる</li></ol>
    ${P.bk ? '' : '<p style="color:var(--acc)"><b>先に、すぐ上の「ほかの機種・引き継ぎ」で、あいことばを決めてください。</b>決めないと、友達やptを引き継げません。</p>'}
    <p class="mute" style="margin-bottom:0">青い画面は、お金を払って登録していないアプリに必ず出るものです。</p>`);
  if (inApp()) return box('<p class="mute" style="margin:0">いま、アプリとして開いています。このままで大丈夫です。</p>');
  if (isIOS)
    return box('<p class="mute" style="margin:0">Safariの共有ボタン（□に↑）→「ホーム画面に追加」で、アイコンから開けます。</p>');
  return box(
    '<p class="mute" style="margin-top:0">アイコンから、専用の画面で開けるようになります。</p><button type="button" class="wb go" data-act="inst">アプリとして入れる</button>',
  );
}
async function install() {
  if (hasExe) {
    foldsOpen.add('app');
    showAcct();
    $('#acct [data-fold=app]')?.scrollIntoView();
    return;
  }
  const e = window.__inst;
  window.__inst = null;
  try {
    await e.prompt();
  } catch (x) {
    pop(
      'アプリとして入れる',
      `<p style="margin-top:0">${isEdge ? '右上の「…」→「その他のツール」→「アプリ」→「このサイトをアプリとしてインストール」' : 'ブラウザのメニューから「インストール」や「ホーム画面に追加」'}を押してください。出てこないときは、もう入っているか、このブラウザでは使えません。</p>`,
      'inst',
    );
  }
  instBar();
}
/* one line under the side list, only on computers, until it is put off */
function instBar() {
  const h = instOffer()
      ? '<div class="insb"><button data-act="inst">パソコンのアプリにする</button><button data-act="instX" aria-label="このお知らせを消す">×</button></div>'
      : '',
    b = $('#instBox');
  if (b.__h !== h) b.innerHTML = b.__h = h;
}
/* pressing the icon again brings the open window forward; a link that came with it is still followed */
try {
  window.launchQueue?.setConsumer(l => {
    const h = l.targetURL && new URL(l.targetURL).hash;
    if (h && h !== location.hash) location.hash = h;
  });
} catch (e) {}
/* unread number on the icon */
let badgeWas = -1;
function appBadge(n) {
  if (n === badgeWas) return;
  badgeWas = n;
  if (PC) PC.badge(n);
  else if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}

/* --- inside the Windows app --- */
let pcUpd = { v: '', st: '', pct: 0 }; // a new version of the app: get = on its way, ready = can be exchanged
let pcSet = null; // {key, keyOk, auto, tray, ver}
const PC_KEYS = {
  '': '使わない',
  F6: 'F6',
  F8: 'F8',
  F9: 'F9',
  F10: 'F10',
  'Control+Shift+M': 'Ctrl + Shift + M',
  'Alt+M': 'Alt + M',
  Pause: 'Pause',
};
function pcCard() {
  const s = pcSet;
  if (!s)
    return '<div class="card" id="deskCard"><h3>パソコンのアプリ</h3><p class="mute" style="margin:0">読み込み中…</p></div>';
  return `<div class="card" id="deskCard"><h3>パソコンのアプリ</h3>
  <label class="fl2">マイクのON/OFFを切り替えるキー（ゲーム中でも使えます）<select id="pcKey">${Object.entries(PC_KEYS)
    .map(([k, t]) => `<option value="${k}" ${s.key === k ? 'selected' : ''}>${t}</option>`)
    .join(
      '',
    )}</select></label>${s.key && !s.keyOk ? '<p style="color:var(--acc)">このキーは、ほかのソフトが使っています。別のキーにしてね。</p>' : ''}
  <label class="muc"><input type="checkbox" data-pcs="auto" ${s.auto ? 'checked' : ''}>パソコンをつけたら自動で開く（右下に隠れてはじまります）</label>
  <label class="muc"><input type="checkbox" data-pcs="tray" ${s.tray ? 'checked' : ''}>×で閉じても、右下に残して通知を受け取る</label>
  ${typeof s.timer === 'boolean' ? `<label class="muc"><input type="checkbox" data-pcs="timer" ${s.timer ? 'checked' : ''}>遊んだゲームの時間を自動で測る（いちばん前に出ているソフトの名前を見ます）</label>` : ''}
  <p class="mute" style="margin-bottom:0">アプリの版：${esc(s.ver)}。完全に終わらせるときは、右下の小さなアイコンを右クリック→「終了」。</p></div>`;
}
async function pcTimer() {
  pcSet = await PC.set('timer', true);
  await helpTick();
  renderMain();
}
function pcDraw() {
  const c = $('#deskCard');
  if (PC && c) c.outerHTML = pcCard();
}
function micKey() {
  const t = micT();
  if (!t) return;
  t.enabled = !t.enabled;
  beep(t.enabled ? 880 : 440, t.enabled ? 2 : 1);
  renderInbar();
  if (inCallView()) renderMain();
  renderPip();
}
if (PC) {
  document.documentElement.classList.add('pcapp');
  PC.get().then(s => {
    pcSet = s;
    pcDraw();
  });
  if (P.notif === undefined || !lsGet('tamariba:pcn')) {
    // here notifications need no permission, so they start switched on
    P.notif = true;
    lsSet('tamariba:pcn', 1);
    lsSet('tamariba:profile', P);
  }
  let was = false;
  setInterval(() => {
    if (!!C.local === was) return;
    was = !!C.local;
    PC.call(was); // the key works only during a call
  }, 400);
  PC.on('mic', micKey);
  const upd = u => {
    const was = pcUpd.st;
    pcUpd = u;
    if (u.st === was) return;
    if (u.st === 'ready') showUpd();
    redrawVer();
  };
  if (PC.updNow) {
    PC.on('upd', upd);
    PC.updGet().then(upd);
  } else setTimeout(redrawVer, 0);
  PC.on('wake', () => setTimeout(() => back(60e3), 3000)); // the computer slept; give the network a moment
  PC.on('open', d => {
    if (d?.key) openKey(d.key, d.ch);
  });
  document.addEventListener('change', async e => {
    const t = e.target,
      k = t.id === 'pcKey' ? 'key' : t.dataset?.pcs;
    if (!k) return;
    pcSet = await PC.set(k, k === 'key' ? t.value : t.checked);
    pcDraw();
  });
}

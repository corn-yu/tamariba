/* ---------- version ---------- */
{
  const e = document.createElement('style');
  e.textContent =
    Object.keys(PT)
      .map(k => `.bdi.${k}{background-image:url("data:image/svg+xml,${encodeURIComponent(buddy(k))}")}`)
      .join('\n') + seaCss();
  document.head.append(e);
}
icSheet();
const APP_VER = '2026.12.24-8';
let newVer = null,
  verMsg = '';
async function checkVer(say) {
  if (location.protocol === 'file:') {
    verMsg = 'ファイルで開いているので、自動では確認できません';
    redrawVer();
    return;
  }
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw 0;
    const d = await r.json();
    newVer =
      typeof d.v === 'string' && d.v > APP_VER
        ? { v: d.v.slice(0, 20), notes: (Array.isArray(d.notes) ? d.notes : []).filter(n => typeof n === 'string').slice(0, 12) }
        : null;
    verMsg = newVer ? '' : '最新です（' + fmt(Date.now()).split(' ')[1] + ' に確認）';
    if (say && !newVer) toast('最新の版です');
    if (newVer && !say && !$('#upd')) showUpd();
  } catch (e) {
    verMsg = '確認できませんでした。ネットを確認してね';
  }
  redrawVer();
  if (X) renderRail();
}
function showUpd() {
  const d = document.createElement('div');
  d.id = 'upd';
  d.innerHTML = `<b style="flex:1">新しい版があります</b><button class="go" data-act="update">更新する</button><button data-act="updLater">あとで</button>`;
  document.body.append(d);
}
/* The page that is being served right now names its version first in a comment at the top (tools/build.mjs). Anything newer than this
   app will do: while we wait for one version, the next may already have taken its place. */
async function servedPage() {
  const r = await fetch(location.pathname, { cache: 'reload', signal: AbortSignal.timeout?.(20e3) }),
    v = (await r.text()).match(/APP_VER='([^']+)'/)?.[1];
  return !newVer || (!!v && v > APP_VER);
}
const busyHands = () => popForm() || !!$('#msg')?.value.trim();
let updWait = 0;
async function doUpdate() {
  if (updWait) return;
  if (C.local && !confirm('通話中です。更新すると通話から抜けます。いいですか？')) return;
  toast('更新しています…');
  const label = t => document.querySelectorAll('[data-act=update]').forEach(b => (b.textContent = t));
  try {
    // it can take a few minutes until a new version is handed out everywhere: wait for it and go on without another tap
    for (updWait = 1; updWait <= 80; updWait++) {
      // one failed look is no reason to give up
      if (await servedPage().catch(() => (updWait > 3 ? false : Promise.reject()))) {
        // not in the middle of writing something
        for (let i = 0; i < 300 && busyHands(); i++) {
          label('入力が終わったら更新します');
          await new Promise(r => setTimeout(r, 2000));
        }
        location.reload();
        return;
      }
      if (updWait === 1) toast('もうすぐ届きます。届いたら自動で更新するので、そのまま使っていてOKです');
      label('届くのを待っています…');
      await new Promise(r => setTimeout(r, 10e3));
    }
    toast('まだ届きません。あとでもう一度押してね');
  } catch (e) {
    toast('更新できませんでした。ネットを確認してね');
  }
  updWait = 0;
  label('更新する');
}
/* the reload button: fetches the page anew (and with it a new version, if there is one) and comes back to the same place,
   with whatever was being written */
const BACK = 'tamariba-back';
let reloading = false;
async function reloadApp() {
  if (reloading) return;
  if (C.local && !confirm('通話中です。読み込み直すと通話から抜けます。いいですか？')) return;
  reloading = true;
  document.querySelectorAll('.rld').forEach(b => b.classList.add('spin'));
  try {
    const i = $('#msg');
    if (i && !V.edit) X.drafts[V.ch] = i.value;
    sessionStorage[BACK] = JSON.stringify({
      k: X.fun ? 'fun' : X.home ? 'home' : keyOf(X),
      v: V.view,
      c: V.view === 'call' ? V.vc : V.ch,
      d: X.drafts,
      t: Date.now(),
    });
  } catch (e) {}
  if (location.protocol !== 'file:')
    await fetch(location.pathname, { cache: 'reload', signal: AbortSignal.timeout?.(6e3) })
      .then(r => r.text())
      .catch(() => {});
  location.reload();
}
/* true when the place from before was found again */
function comeBack() {
  let d;
  try {
    d = JSON.parse(sessionStorage[BACK] || 'null');
    delete sessionStorage[BACK];
  } catch (e) {}
  if (!d || Date.now() - d.t > 60e3) return false;
  const x = d.k === 'fun' ? FUN : d.k === 'home' ? HOME : [...S.values(), ...DM.values()].find(q => keyOf(q) === d.k);
  if (!x) return false;
  if (d.d && typeof d.d === 'object') Object.assign(x.drafts, d.d);
  open(x, d.v, d.c);
  return true;
}
const verOf = id => {
  let v = '';
  for (const s of links()) {
    const p = s.prof?.getAll?.()[id];
    if (p && s.online.has(id) && typeof p.v === 'string' && p.v > v) v = p.v.slice(0, 20);
  }
  return v;
};
function verCard() {
  const on = [...new Set(links().flatMap(s => [...s.online]))].filter(i => i !== me);
  return `<div class="card" id="verCard"><h3>アップデート</h3><div class="row" style="justify-content:space-between"><span>いまの版 <b>${APP_VER}</b></span>${newVer ? `<b style="color:var(--acc)">新しい版 ${esc(newVer.v)} があります</b>` : `<b>${esc(verMsg || '確認中…')}</b>`}</div>
  ${newVer ? `<ul style="margin:10px 0;padding-left:1.3em">${newVer.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<div class="row" style="margin-top:10px">${newVer ? '<button class="go" data-act="update">更新する</button>' : ''}<button data-act="verChk">今すぐ確認</button></div>
  ${
    on.length
      ? `<p class="mute" style="margin:12px 0 0">オンラインの友達：${on
          .slice(0, 20)
          .map(i => {
            const v = verOf(i);
            return (
              esc(nameOf(i)) +
              '（' +
              (v === APP_VER ? '同じ版' : v > APP_VER ? 'もっと新しい版' : '古い版です。開き直してもらってください') +
              '）'
            );
          })
          .join('、')}</p>`
      : ''
  }</div>`;
}
function redrawVer() {
  const c = $('#verCard');
  if (c) c.outerHTML = verCard();
}
setInterval(() => checkVer(), 30 * 60e3);
setInterval(() => {
  rollDay();
  if (P.name) applyTheme();
}, 60e3);

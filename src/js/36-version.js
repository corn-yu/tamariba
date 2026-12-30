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
const APP_VER = '2026.12.30-1';
let newVer = null,
  verMsg = '';
async function checkVer(say) {
  if (say && PC?.updLook) await PC.updLook().catch(() => {});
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
    if (say && !newVer) toast(appNew() ? '新しいアプリがあります' : '最新の版です');
    if (newVer && !say && !$('#upd')) showUpd();
  } catch (e) {
    verMsg = '確認できませんでした。ネットを確認してね';
  }
  redrawVer();
  if (X) renderRail();
}
function showUpd() {
  if ($('#upd')) return;
  const d = document.createElement('div');
  d.id = 'upd';
  d.innerHTML = `<b style="flex:1">新しい版があります</b><button class="go" data-act="update">更新する</button><button data-act="updLater">あとで</button>`;
  document.body.append(d);
}
/* The page that is being served right now names its version first in a comment at the top (tools/build.mjs). Anything newer than this
   app will do: while we wait for one version, the next may already have taken its place. */
async function servedPage() {
  const r = await fetch(location.pathname, { cache: 'reload', signal: AbortSignal.timeout?.(20e3) }),
    t = await r.text(),
    v = t.match(/APP_VER='([^']+)'/)?.[1];
  if (v) await keepShell(t)?.catch(() => {}); // so that a slow line does not bring the old one back
  return !newVer || (!!v && v > APP_VER);
}
const busyHands = () => popForm() || !!$('#msg')?.value.trim();
let updWait = 0;
const updLabel = t => document.querySelectorAll('[data-act=update]').forEach(b => b.textContent !== t && (b.textContent = t));
async function handsFree() {
  // not in the middle of writing something
  for (let i = 0; i < 300 && busyHands(); i++) {
    updLabel('入力が終わったら更新します');
    await new Promise(r => setTimeout(r, 2000));
  }
}
/* The Windows app itself has a new version: one press waits until it has arrived, exchanges it and opens again, with the newest page.
   false: it did not work, then at least the page is renewed */
const appNew = () => !!PC?.updNow && ['get', 'ready'].includes(pcUpd.st);
async function updateApp() {
  for (let i = 0; pcUpd.st === 'get' && i < 900; i++) {
    updLabel(`アプリを受け取っています… ${pcUpd.pct}%`);
    await new Promise(r => setTimeout(r, 1000));
  }
  if (pcUpd.st !== 'ready') return false;
  await handsFree();
  await servedPage().catch(() => {});
  // the app closes entirely, so the place is kept for longer than the session
  lsSet(BACK + ':app', placeNow());
  if (C.local) leaveCall();
  saveP();
  flushAll();
  updLabel('入れ替えています…');
  toast('アプリを入れ替えています。自動で開き直すまで、パソコンを切らないでね');
  await new Promise(r => setTimeout(r, 900));
  if (!(await PC.updNow().catch(() => false))) return false;
  await new Promise(r => setTimeout(r, 60e3)); // the app closes now
  return false;
}
async function doUpdate(sure) {
  if (updWait) return;
  if (C.local && !sure) return askUpdate();
  toast('更新しています…');
  const label = updLabel;
  if (appNew()) {
    updWait = 1;
    await updateApp().catch(() => {});
    updWait = 0;
  }
  try {
    // it can take a few minutes until a new version is handed out everywhere: wait for it and go on without another tap
    for (updWait = 1; updWait <= 80; updWait++) {
      // one failed look is no reason to give up
      if (await servedPage().catch(() => (updWait > 3 ? false : Promise.reject()))) {
        await handsFree();
        try {
          sessionStorage[BACK] = JSON.stringify(placeNow());
        } catch (e) {}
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
  if (C.local && !confirm('通話中です。読み込み直すと、数秒だけ切れてから、自動で通話に戻ります。いいですか？')) return;
  reloading = true;
  document.querySelectorAll('.rld').forEach(b => b.classList.add('spin'));
  try {
    sessionStorage[BACK] = JSON.stringify(placeNow());
  } catch (e) {}
  if (location.protocol !== 'file:') await Promise.race([servedPage().catch(() => {}), new Promise(r => setTimeout(r, 6e3))]);
  location.reload();
}
/* true when the place from before was found again */
function comeBack() {
  let d;
  try {
    d = JSON.parse(sessionStorage[BACK] || 'null') || lsGet(BACK + ':app');
    delete sessionStorage[BACK];
    localStorage.removeItem(BACK + ':app');
  } catch (e) {}
  if (!d || !(Date.now() - d.t < 180e3)) return false;
  if (d.was) Object.assign(was, { on: 1, at: Date.now(), again: d.was === 2 });
  if (d.call) backToCall(d.call);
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
  return `<div class="card" id="verCard"><h3>アップデート</h3><div class="row" style="justify-content:space-between"><span>いまの版 <b>${APP_VER}</b></span>${newVer ? `<b style="color:var(--acc)">新しい版 ${esc(newVer.v)} があります</b>` : `<b>${esc(verMsg || '確認中…')}</b>`}</div>${
    PC?.updNow && pcSet
      ? `<div class="row" style="justify-content:space-between"><span>パソコンのアプリ <b>${esc(pcSet.ver)}</b></span>${appNew() ? `<b style="color:var(--acc)">新しいアプリ ${esc(pcUpd.v)} があります</b>` : '<b>最新です</b>'}</div>`
      : PC
        ? '<p>パソコンのアプリに新しい版があります。<b>今回だけ</b>、右下のたまり場のアイコンを右クリック→「終了」して、開き直してください。次からは「更新する」を押すだけで新しくなります。</p>'
        : ''
  }
  ${newVer ? `<ul style="margin:10px 0;padding-left:1.3em">${newVer.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<div class="row" style="margin-top:10px">${newVer || appNew() ? '<button class="go" data-act="update">更新する</button>' : ''}<button data-act="verChk">今すぐ確認</button></div>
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

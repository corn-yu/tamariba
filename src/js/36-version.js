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
const APP_VER = '2026.12.23-9b';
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
async function doUpdate() {
  if (C.local && !confirm('通話中です。更新すると通話から抜けます。いいですか？')) return;
  toast('更新しています…');
  try {
    const t = await (await fetch(location.pathname, { cache: 'reload' })).text();
    if (newVer && !t.includes("APP_VER='" + newVer.v + "'")) {
      toast('新しい版を配っている途中です。数分たってからもう一度押してね');
      return;
    }
  } catch (e) {
    toast('更新できませんでした。ネットを確認してね');
    return;
  }
  location.reload();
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

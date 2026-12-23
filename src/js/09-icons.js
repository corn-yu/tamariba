/* ---------- icons: a small picture instead of the first letter ---------- */
const ICN = lsGet('tamariba:icons') || {},
  icOk = d => typeof d === 'string' && d.length < 14000 && /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(d);
const icOf = id => (id && (id === me || id === P.me) ? P.icon || '' : ICN[id]?.d || '');
const icCls = id => (idOk(id) && icOk(icOf(id)) ? ' icn i_' + id : '');
function icSheet() {
  let e = $('#icss');
  if (!e) {
    e = document.createElement('style');
    e.id = 'icss';
    document.head.append(e);
  }
  const ids = new Set([...Object.keys(ICN), me || P.me || '']);
  e.textContent = [...ids]
    .filter(i => idOk(i) && icOk(icOf(i)))
    .map(i => `.icn.i_${i}{background:url(${icOf(i)}) center/cover!important;color:transparent!important}`)
    .join('\n');
}
function takeIcon(d, uid) {
  if (!d || uid === me || !idOk(uid) || !(+d.u > (ICN[uid]?.u || 0))) return;
  if (d.d && !icOk(d.d)) return;
  ICN[uid] = { d: d.d || '', u: +d.u };
  const k = Object.keys(ICN);
  if (k.length > 150) delete ICN[k.sort((a, b) => ICN[a].u - ICN[b].u)[0]];
  lsSet('tamariba:icons', ICN);
  icSheet();
  renderAll();
}
const sendIcon = (s, target) => {
  if (P.icU) s.A.icon?.send({ d: P.icon || '', u: P.icU }, target ? { target } : undefined).catch(() => {});
};
async function setIcon(file) {
  if (file) {
    let b;
    try {
      b = await createImageBitmap(file);
    } catch (e) {
      toast('この画像は使えませんでした');
      return;
    }
    const c = document.createElement('canvas'),
      n = Math.min(b.width, b.height);
    let d = '';
    for (const [z, q] of [
      [128, 0.82],
      [96, 0.75],
      [72, 0.65],
    ]) {
      c.width = c.height = z;
      c.getContext('2d').drawImage(b, (b.width - n) / 2, (b.height - n) / 2, n, n, 0, 0, z, z);
      d = c.toDataURL('image/jpeg', q);
      if (icOk(d)) break;
    }
    if (!icOk(d)) {
      toast('この画像は使えませんでした');
      return;
    }
    P.icon = d;
  } else P.icon = '';
  P.icU = Date.now();
  saveP();
  icSheet();
  for (const s of links()) sendIcon(s);
  renderAll();
  showAcct();
  toast(file ? 'アイコンを変えました' : 'アイコンを文字に戻しました');
}
const icCard = () =>
  `<div class="card"><h3>アイコン</h3><p class="mute" style="margin-top:0">好きな写真や絵にできます。まんなかが四角く切り抜かれ、友達とたまり場の人に見えます。</p><div class="row"><button type="button" class="go" data-act="icPick">画像を選ぶ</button>${P.icon ? '<button type="button" data-act="icDel">文字に戻す</button>' : ''}<input type="file" id="icIn" accept="image/*" hidden></div></div>`;

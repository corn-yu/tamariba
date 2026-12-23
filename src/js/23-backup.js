/* ---------- backup ----------
   A transfer code (about 119 bits) makes three separate values: where the backup is kept, the right to write it, and the key.
   Only the first two are ever sent; the contents are sealed here before they leave. */
const hex = u => Array.from(u, x => x.toString(16).padStart(2, '0')).join('');
const cleanCode = s =>
  String(s)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
const showCode = c => c.match(/.{1,4}/g).join('-');
let bkBusy = false,
  bkDirty = true,
  bkErr = '';
async function bkKeys(code) {
  const z = new Uint8Array(16),
    k = utf(code);
  return {
    id: hex(await hk(z, k, utf('tamariba id'), 20)),
    w: hex(await hk(z, k, utf('tamariba write'), 20)),
    key: await crypto.subtle.importKey('raw', await hk(z, k, utf('tamariba key'), 32), 'AES-GCM', false, ['encrypt', 'decrypt']),
  };
}
const pipe = async (u, t) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(t)).arrayBuffer());
function snapshot(n) {
  settle(P.g);
  for (const x of [...S.values(), ...DM.values()]) flush(x);
  const st = {};
  for (const k of storeKeys()) {
    const d = lsGet(k);
    if (!d) continue;
    const a = Object.values(d.msgs || {})
      .sort((p, q) => ord(q) - ord(p))
      .slice(0, n);
    d.msgs = {};
    for (const m of a) d.msgs[m.id] = m;
    st[k] = d;
  }
  const { bk, dev, pushE, pushU, vapid, sink, mic, restored, moved, notif, notifAsk, ...prof } = P;
  return { v: 1, at: Date.now(), by: P.dev, prof, st, subs: direct };
}
const bkCall = (m, k, body, take) =>
  fetch(PUSH_URL + 'b/' + k.id, {
    method: m,
    headers: { 'x-w': k.w, 'x-d': P.dev || '', ...(take ? { 'x-t': '1' } : {}) },
    ...(body ? { body } : {}),
  });
const unpack = async (k, b) =>
  JSON.parse(
    new TextDecoder().decode(
      await pipe(
        new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k.key, b.slice(12))),
        new DecompressionStream('gzip'),
      ),
    ),
  );
/* read what our other devices saved and take it in */
let pullAt = 0;
async function pull(k) {
  k = k || (await bkKeys(P.bk.code));
  const r = await bkCall('GET', k);
  if (r.status === 404) return;
  if (!r.ok) throw 0;
  const d = await unpack(k, new Uint8Array(await r.arrayBuffer()));
  pullAt = Date.now();
  if (d && d.by !== P.dev) mergeDev(d);
}
async function catchUp() {
  if (!P.bk || bkBusy || bye || Date.now() - pullAt < 60e3) return;
  pullAt = Date.now();
  try {
    await pull();
  } catch (e) {}
}
async function backup(force) {
  if (!P.bk || bye || bkBusy || (!force && (!bkDirty || Date.now() - (P.bk.at || 0) < 15 * 60e3))) return false;
  bkBusy = true;
  bkErr = '';
  try {
    const k = await bkKeys(P.bk.code);
    let out;
    await pull(k);
    for (const n of [800, 300, 80, 0]) {
      const iv = crypto.getRandomValues(new Uint8Array(12)),
        z = await pipe(utf(JSON.stringify(snapshot(n))), new CompressionStream('gzip'));
      out = cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, z)));
      if (out.length < 1900000) break;
    }
    const r = await bkCall('PUT', k, out, true);
    if (r.status === 200) {
      P.bk.at = Date.now();
      delete P.bk.off;
      bkDirty = false;
    } else
      bkErr =
        r.status === 503 ? '保存場所が混み合っています。あとで自動でやり直します' : '保存できませんでした（' + r.status + '）';
  } catch (e) {
    bkErr = '保存できませんでした。ネットにつながったら自動でやり直します';
  }
  bkBusy = false;
  const dty = bkDirty;
  applying = true;
  saveP();
  applying = false;
  bkDirty = dty;
  redrawBk();
  return !bkErr;
}
function redrawBk() {
  const c = $('#bkCard');
  if (c) c.outerHTML = bkCard();
  if (X) renderRail();
}
async function restore(raw) {
  const code = cleanCode(raw);
  if (code.length !== 24) {
    toast('引き継ぎコードは24文字です');
    return;
  }
  toast('さがしています…');
  try {
    const k = await bkKeys(code),
      r = await bkCall('GET', k);
    if (r.status === 404 || r.status === 403) {
      toast('そのコードのバックアップは見つかりませんでした');
      return;
    }
    if (!r.ok) throw 0;
    const b = new Uint8Array(await r.arrayBuffer()),
      d = await unpack(k, b);
    if (!d || d.v !== 1 || !d.prof?.idk) throw 0;
    if (
      P.name &&
      !confirm(
        `${new Date(d.at).toLocaleString('ja-JP')} のバックアップに戻しますか？（いまこのブラウザにある「${P.name}」のデータは置きかわります）`,
      )
    )
      return;
    for (const x of [...S.values(), ...DM.values()]) {
      clearTimeout(x.saveT);
      x.dirty = false;
      x.gone = true;
    }
    for (const key of storeKeys()) localStorage.removeItem(key);
    for (const key in d.st) if (/^tamariba:(dm:)?[A-Za-z0-9]+$/.test(key)) lsSet(key, d.st[key]);
    bye = true;
    lsSet('tamariba:subs', d.subs || {});
    P = { ...d.prof, bk: { code, at: d.at }, dev: rnd(12), notif: false, notifAsk: true, restored: true };
    lsSet('tamariba:profile', P);
    if (!location.hash.startsWith('#j=') && !location.hash.startsWith('#f=')) clearHash();
    location.reload();
  } catch (e) {
    toast('戻せませんでした。ネットを確認して、もう一度試してね');
  }
}
function bkCard() {
  const b = P.bk;
  return `<div class="card" id="bkCard"><h3>ほかの機種でも使う</h3><p class="mute" style="margin-top:0">${P.lg ? `<b>設定ずみ。</b>ほかの機種で同じリンクを開いて、番号 <b>${numFmt(P.num)}</b> とあいことばでログインしてください。${dl?.peers.size ? '<br><b style="color:#2f9e44">いま、ほかの機種ともつながっています。</b>' : ''}` : 'あいことばを決めると、スマホやほかのパソコンでも、番号とあいことばで同じアカウントにログインできます。'}</p>
    <form id="lgForm" class="row"><input type="text" autocomplete="username" value="${esc(P.num || '')}" hidden><input type="password" id="lgPw" autocomplete="new-password" maxlength="60" placeholder="${P.lg ? '新しいあいことば' : 'あいことば（8文字以上）'}" aria-label="あいことば" style="flex:1 1 170px"><button class="go">${P.lg ? '変える' : '決める'}</button></form><p class="mute">あいことばは友達にも教えないでください。忘れても、ログイン中の機種ならここで新しく決められます。</p>
    <h3>引き継ぎコード</h3>${
      b
        ? `<p class="mute" style="margin-top:0">あいことばを忘れたときの予備です。<b>スクショかメモで残しておいてください。</b>友達にも見せないでください。</p>
    ${V.bkShow ? `<input readonly value="${esc(showCode(b.code))}" aria-label="引き継ぎコード" style="font-family:monospace">` : ''}<div class="row" style="margin-top:8px"><button class="go" data-act="bkShow">${V.bkShow ? '隠す' : 'コードを見る'}</button>${V.bkShow ? '<button data-act="bkCopy">コピー</button>' : ''}<button data-act="bkNow">今すぐ保存</button><button class="x" data-act="bkDel">やめる</button></div>
    <p class="mute" style="margin-bottom:0">${bkErr ? `<b style="color:var(--acc)">${esc(bkErr)}</b>` : b.at ? '最後に保存：' + esc(fmt(b.at)) + '（変わったときに自動で保存します）' : '保存中…'}</p>`
        : `<p class="mute" style="margin-top:0">あいことばを決めると自動で作られます。コードだけ作ることもできます。どちらも作らないと、ブラウザのデータを消したときに番号も友達も消えます。画像などのファイルは保存されません。</p><button class="go" data-act="bkOn">引き継ぎコードを作る</button>`
    }</div>`;
}
setInterval(() => backup(), 60e3);
/* hand over promptly when someone puts one device down and picks up another */
document.addEventListener('visibilitychange', () => {
  if (!P.bk) return;
  if (!document.hidden) catchUp();
  else if (bkDirty && Date.now() - (P.bk.at || 0) > 120e3) backup(true);
});

/* ---------- mailbox: our push address, sealed for one friend ----------
   Kept beside the backups, under names and a key that only the two of us can work out from our private link. */
const myNt = () =>
  mySub?.e || (PC && P.notif)
    ? 'on'
    : !P.notif
      ? 'off'
      : !canNotif()
        ? 'no'
        : Notification.permission !== 'granted'
          ? 'deny'
          : pushErr
            ? 'fail'
            : canPush()
              ? 'wait'
              : 'no';
const ntOf = uid => {
  for (const s of links()) {
    const p = s.prof?.getAll?.()[uid];
    if (p && s.online.has(uid) && typeof p.nt === 'string') return p.nt;
  }
  return P.fnt?.[uid] || '';
};
const boxKeys = (f, uid) => bkKeys('box:' + f.code + ':' + f.secret + ':' + uid);
async function postBox() {
  if (location.protocol !== 'https:' || !me) return;
  const nt = myNt();
  if (nt === 'wait') return;
  for (const s of links()) s.prof?.set(p => ({ ...p, nt })).catch(() => {});
  for (const f of [...P.friends]) {
    const sig = [me, nt, mySub?.u || 0].join();
    if (f.box === sig || P.block.includes(f.uid)) continue;
    if (!P.tk[f.uid]) {
      P.tk[f.uid] = rnd(24);
      saveP();
      pushState();
    }
    try {
      const k = await boxKeys(f, me),
        iv = crypto.getRandomValues(new Uint8Array(12)),
        z = utf(JSON.stringify({ nt, sub: mySub ? { ...mySub, tk: P.tk[f.uid] } : null }));
      const r = await bkCall(
        'PUT',
        k,
        cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, z))),
        true,
      );
      if (r.ok) {
        f.box = sig;
        saveP();
      }
    } catch (e) {}
  }
}
const boxAt = {};
async function readBox(uid) {
  const f = P.friends.find(f => f.uid === uid);
  if (!f || location.protocol !== 'https:' || Date.now() - (boxAt[uid] || 0) < 60e3) return;
  boxAt[uid] = Date.now();
  try {
    const k = await boxKeys(f, uid),
      r = await bkCall('GET', k);
    if (!r.ok) return;
    const b = new Uint8Array(await r.arrayBuffer()),
      d = JSON.parse(
        new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k.key, b.slice(12))),
      );
    if (typeof d.nt === 'string' && !routes(uid).length) setNt(uid, d.nt);
    if (
      d.sub &&
      !(direct[uid] && !direct[uid].dead && direct[uid].u > d.sub.u) &&
      !(direct[uid]?.dead && direct[uid].e === d.sub.e)
    )
      takeDirect(d.sub, uid);
    dmStatus();
  } catch (e) {}
}
function setNt(uid, nt) {
  if (P.fnt?.[uid] === nt) return;
  (P.fnt = P.fnt || {})[uid] = nt.slice(0, 8);
  saveP();
}
const NTX = {
  off: '相手はまだ通知をオンにしていません。相手が、左下の丸いアイコン →「通知をオンにする」を押すと届くようになります',
  deny: '相手のブラウザが通知をブロックしています。相手のアドレスバー左のアイコンから「許可」にしてもらってください',
  fail: '相手は通知をオンにしていますが、相手のブラウザが通知サービスに登録できていません。相手にEdgeかChromeで開いてもらうと直ることが多いです',
  no: '相手の開き方では通知が出せません。LINEなどの中ではなくブラウザで開いてもらってください。iPhoneは「ホーム画面に追加」したアイコンから開くと出せます',
  wait: '相手の通知を準備中です',
};
function bellText(uid, x) {
  if (subOf(uid, x)?.tk) return '🔔 相手がアプリを閉じていても通知が鳴ります' + (x.pst ? '　／　' + x.pst : '');
  return (
    '🔕 ' +
    (NTX[ntOf(uid)] ||
      (FR.has(uid)
        ? '相手の通知の設定がまだ分かりません。相手が新しい版を開くと、ここに出ます'
        : '友達になると、相手の通知の設定が分かります'))
  );
}

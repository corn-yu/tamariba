/* ---------- light mode: kept per device; lowers call video, photos and movement together ---------- */
let LITE = false;
try {
  LITE = localStorage.getItem('tamariba:lite') === '1';
} catch (e) {}
let MOVE = false;
try {
  MOVE = localStorage.getItem('tamariba:move') === '1';
} catch (e) {}
const sysCalm = () => matchMedia('(prefers-reduced-motion:reduce)').matches,
  calm = () => sysCalm() && !MOVE;
const liteLook = () => {
  const e = document.documentElement;
  e.toggleAttribute('data-lite', LITE);
  e.toggleAttribute('data-move', MOVE);
};
liteLook();
function setMove(v) {
  MOVE = v;
  try {
    localStorage.setItem('tamariba:move', v ? '1' : '0');
  } catch (e) {}
  liteLook();
  toast(v ? '動くようにしました' : '動きを止めました');
}
/* why nothing moves on this device, with the button that changes it */
const stillWhy = () =>
  LITE
    ? '<div class="card" style="border-color:var(--acc)"><p style="margin-top:0"><b>「軽いモード」がオンなので、動きが止まっています。</b></p><button class="go" data-act="unLite">軽いモードを切って動かす</button></div>'
    : calm()
      ? '<div class="card" style="border-color:var(--acc)"><p style="margin-top:0"><b>この機種は「動きを減らす」設定なので、動きが止まっています。</b></p><button class="go" data-act="moveOn">たまり場では動かす</button></div>'
      : '';
/* A device that cannot keep up stops the falling decorations by itself, until the app is opened again.
   Frames are counted for two seconds at a time; two slow rounds in a row decide. */
let SLOW = false,
  slowN = 0;
function countFrames() {
  if (SLOW || LITE || document.hidden || !$('#deco')?.children.length) return;
  let n = 0;
  const t0 = performance.now(),
    f = t => {
      n++;
      if (document.hidden) return;
      if (t - t0 < 2000) return requestAnimationFrame(f);
      slowN = (n * 1000) / (t - t0) < 40 ? slowN + 1 : 0;
      if (slowN >= 2) {
        SLOW = true;
        applyTheme();
      }
    };
  requestAnimationFrame(f);
}
setTimeout(countFrames, 6000);
setInterval(countFrames, 20e3);
const liteCard = () =>
  `<div class="card" id="ltCard"><h3>軽いモード</h3><label class="row" style="font-weight:700"><input type="checkbox" id="liteChk" ${LITE ? 'checked' : ''} style="width:22px;height:22px"> ギガと電池を節約する</label><p class="mute" style="margin-bottom:0">カメラと画面共有の画質を下げ、送る写真を小さくします。写真は押したときだけ受け取り、飾りや動く文字は止まります。この機種だけに効きます。</p>${sysCalm() ? `<label class="row" style="font-weight:700;margin-top:12px"><input type="checkbox" id="moveChk" ${MOVE ? 'checked' : ''} style="width:22px;height:22px"> 動きを減らす設定の機種でも、たまり場では動かす</label>` : ''}</div>`;
function setLite(v) {
  LITE = v;
  try {
    localStorage.setItem('tamariba:lite', v ? '1' : '0');
  } catch (e) {}
  liteLook();
  applyTheme();
  if (C.local && C.srv) {
    C.camTrack?.applyConstraints?.(camAsk({ ideal: C.face })).catch(() => {});
    C.screen
      ?.getVideoTracks()[0]
      ?.applyConstraints(scrAsk())
      .catch(() => {});
    sayCv(C.srv);
    tuneVideo();
  }
  toast(v ? '軽いモードにしました' : 'ふつうに戻しました');
}
const scrAsk = () =>
  LITE
    ? { width: { max: 1280 }, height: { max: 720 }, frameRate: { max: 15 } }
    : { width: { max: 3840 }, height: { max: 2160 }, frameRate: { max: 30 } };
/* the sender decides how much video leaves, so a friend's light mode is respected too */
function tuneVideo() {
  const s = C.srv;
  if (!s?.room) return;
  const ps = s.room.getPeers();
  for (const p of callPeers()) {
    const low = LITE || s.lt?.has(p),
      r = low ? (C.screen ? 700e3 : 180e3) : 0;
    for (const q of [...(ps[p]?.connection?.getSenders?.() || []), ...(ALT.get(p)?.pc.getSenders() || [])]) {
      if (q.track?.kind !== 'video') continue;
      try {
        const o = q.getParameters(),
          e = o.encodings?.[0];
        const on = !npSees(p); // seen over the near line: this one rests
        if (!e || ((e.maxBitrate || 0) === r && (e.active !== false) === on)) continue;
        e.active = on;
        if (r) {
          e.maxBitrate = r;
          e.maxFramerate = 15;
        } else {
          delete e.maxBitrate;
          delete e.maxFramerate;
        }
        q.setParameters(o).catch(() => {});
      } catch (x) {}
    }
  }
}
async function shrink(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 3e5) return f;
  try {
    const b = await createImageBitmap(f),
      z = Math.min(1, 1280 / Math.max(b.width, b.height)),
      c = document.createElement('canvas');
    c.width = Math.round(b.width * z);
    c.height = Math.round(b.height * z);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(b, 0, 0, c.width, c.height);
    b.close();
    const o = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.72));
    return o && o.size < f.size ? new File([o], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
  } catch (e) {
    return f;
  }
}
const redrawNt = () => {
  const c = $('#ntCard');
  if (c) c.outerHTML = notifCard();
};
const notifCard = () =>
  `<div class="card" id="ntCard"><h3>通知</h3><p class="mute" style="margin-top:0">新しいメッセージを、画面の端の通知と音でお知らせします。${P.notif && ownSub?.e ? '<br><b>オンになっています。アプリを閉じていても届きます。</b>パソコンでは、ブラウザが裏で動いている間だけ届きます。<br>最後に届いた通知：' + (lastPush ? fmt(lastPush) : 'まだありません') : P.notif && canPush() && pushErr ? '<br><b style="color:var(--acc)">いまは、アプリを開いている間だけ届きます。</b>ブラウザの通知サービスに登録できませんでした。EdgeかChromeで開くと直ることが多いです。Braveは、設定で「プッシュ メッセージに Google サービスを使用する」をオンにしてください。（' + esc(pushErr) + '）' : isIOS && !canNotif() ? '<br><b>iPhone・iPadでは：</b>Safariの共有ボタンから「ホーム画面に追加」して、できたアイコンから開くとオンにできます。' : ''}${P.notif && canNotif() && Notification.permission !== 'granted' ? '<br><b style="color:var(--acc)">ブラウザで通知がブロックされています。アドレスバー左のアイコンから通知を「許可」にしてね。</b>' : ''}</p><div class="row"><button data-act="notif">${P.notif ? '通知をオフにする' : '通知をオンにする'}</button>${P.notif ? '<button data-act="testNotif">テスト通知</button>' + (ownSub?.e ? '<button data-act="fixNotif">届かないとき：登録し直す</button>' : '') : ''}</div><label class="fl2" style="margin-top:12px">通知の音の大きさ <b>${pingVol() ? pingVol() + '%' : '鳴らさない'}</b><span class="row" style="flex-wrap:nowrap"><input type="range" id="pingV" min="0" max="100" step="10" value="${pingVol()}" style="flex:1;min-width:0"><button type="button" data-act="pingTry">鳴らす</button></span></label>${PC ? '' : '<p class="mute" style="margin:6px 0 0">アプリを閉じているときの音は、スマホやパソコンの設定で決まります。</p>'}<label class="belc"><input type="checkbox" id="bellChk" ${P.nobell ? '' : 'checked'}> 友達が「呼ぶ」で音を鳴らせるようにする</label></div>`;
function homeHTML() {
  const rq = Object.entries(P.reqs),
    out = Object.entries(P.out),
    fc = friendCode();
  return `${appCard()}<div class="lead"><div style="font-size:14px">${esc(P.name)} の番号</div><div class="lv" style="font-size:clamp(30px,9vw,44px);letter-spacing:.02em">${P.num ? numFmt(P.num) : '準備中…'}</div><div class="row" style="margin-top:10px"><button class="go" data-act="copyNum" ${P.num ? '' : 'disabled'}>番号をコピー</button></div><p style="font-size:14px;margin:10px 0 0">友達にこの番号を教えると、申請を送ってもらえます。</p></div>
  ${rq.length ? `<div class="card"><h3>届いた友達申請</h3>${rq.map(([u, r]) => `<div class="row" style="margin:6px 0"><span style="flex:1 1 140px"><b>${esc(r.n)}</b><br><span class="mute">${numFmt(r.num)}</span></span><button class="go" data-act="frYes" data-id="${esc(u)}">友達になる</button><button data-act="frNo" data-id="${esc(u)}">断る</button></div>`).join('')}</div>` : ''}
  <form class="card" id="frForm"><h3>友達を追加</h3><div class="row"><input id="frIn" placeholder="10けたの番号か、招待コード" maxlength="300" autocomplete="off" style="flex:1 1 200px" aria-label="友達の番号か招待コード"><button class="go">追加</button></div><p class="mute" style="margin-bottom:0">番号で送ると、相手が承認したら友達になれます。招待コードなら承認なしで友達になれます。どちらも、二人が同時にアプリを開いているときにつながります。</p></form>
  ${out.length ? `<div class="card"><h3>返事待ち</h3>${out.map(([n, o]) => `<div class="row" style="margin:6px 0"><span style="flex:1 1 140px"><b>${o.n ? esc(o.n) : numFmt(n)}</b><br><span class="mute">${o.st === 'wait' ? '相手に届きました。承認を待っています' : '相手がたまり場を開くのを待っています'}</span></span><button data-act="frCancel" data-id="${esc(n)}">取り消す</button></div>`).join('')}</div>` : ''}
  <div class="card"><h3>あなたの招待コード</h3><p class="mute" style="margin-top:0">このコードを使うと、承認なしで友達になれます。知り合いにだけ送ってください。</p><input readonly value="${esc(fc)}" aria-label="招待コード"><div class="row" style="margin-top:8px"><button class="go" data-act="copyFr" ${fc ? '' : 'disabled'}>コピー</button><button data-act="newFr">作り直す</button></div></div>
  ${S.size ? '' : '<div class="card"><h3>グループで集まる</h3><p class="mute" style="margin-top:0">みんなでチャットや通話ができる「たまり場」を作れます。</p><button class="go" data-act="addSrv">たまり場をつくる・参加する</button></div>'}`;
}

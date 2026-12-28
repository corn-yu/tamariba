/* ---------- anywhere ----------
   Without a network the app still opens (sw.js keeps the last page) and everything can be read and written; what was written goes out
   once there is a network again. */
const SHELL = 'tamariba-shell';
const keepShell = t =>
  window.caches &&
  caches.open(SHELL).then(c => c.put('./', new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:')
  navigator.serviceWorker.register('sw.js').catch(() => {});
let offl = false;
function netLook() {
  const off = navigator.onLine === false;
  if (off === offl) return;
  offl = off;
  let b = $('#offl');
  if (off && !b) {
    b = document.createElement('div');
    b.id = 'offl';
    b.setAttribute('role', 'status');
    b.textContent = 'ネットにつながっていません。書いたものは、つながったら自動で送ります';
    document.body.append(b);
  } else if (!off) {
    b?.remove();
    toast('ネットにつながりました');
    setTimeout(() => {
      kick();
      for (const x of [...S.values(), ...DM.values()])
        if (x.cDirty) {
          clearTimeout(x.cT);
          x.cT = setTimeout(() => cloudPut(x), 6000); // first give the direct way a chance
        }
      cloudAll();
    }, 1500);
  }
}
setInterval(netLook, 1500);
/* Some networks (offices, some mobile lines) allow no direct connection at all. Then the relay carries it; it is used only if nothing else
   works, so it costs nothing elsewhere. Its login is fetched ahead and kept. */
/* Whoever has never chosen is hidden from everyone, friends too, from before the first connection on. Somebody who chose "not hidden"
   keeps that. Without a usable relay it stays as it was, for hiding would then cut the connection; it is tried again later. */
async function hideUnasked() {
  const K = 'tamariba:hide',
    within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
  try {
    if (HIDE || !P.name || location.protocol === 'file:' || localStorage.getItem(K) !== null) return;
    if (Date.now() - (lsGet('tamariba:hideT') || 0) < 36e5) return;
    const t = await within(getTurn(), 4000);
    if (!t || !(await within(turnTest(t), 6000))) {
      lsSet('tamariba:hideT', Date.now());
      // never quietly: whoever is not hidden yet is told so
      setTimeout(() => toast('いまはIPアドレスを隠せていません。中継につながらないためです。あとで自動でやり直します'), 4000);
      return;
    }
    TURN = t;
    lsSet('tamariba:turn', t);
    localStorage.setItem(K, 'a');
    HIDE = 'a';
  } catch (e) {}
}
async function relayReady() {
  await hideUnasked();
  if (HIDE || location.protocol === 'file:') return;
  const get = getTurn().then(t => {
    if (!t) return;
    TURN = t;
    try {
      localStorage.setItem('tamariba:turn', JSON.stringify(t));
    } catch (e) {}
  });
  if (!turnOk(TURN)) await Promise.race([get, new Promise(r => setTimeout(r, 1500))]);
}

/* --- back to the same place, and into the same call, after an update --- */
function placeNow() {
  const i = $('#msg');
  if (i && !V.edit) X.drafts[V.ch] = i.value;
  const mic = micT();
  return {
    k: X.fun ? 'fun' : X.home ? 'home' : keyOf(X),
    v: V.view,
    c: V.view === 'call' ? V.vc : V.ch,
    d: X.drafts,
    t: Date.now(),
    ...(C.local && C.srv
      ? {
          call: {
            r: C.srv.info.code,
            p: C.srv.pair || '',
            vc: C.vc,
            cam: !!C.camTrack,
            on: C.camTrack?.enabled !== false,
            mic: mic?.enabled !== false,
            mini: pipSpot(),
            scr: scrNow(),
            snd: PC?.sound && C.mix ? 1 : 0,
          },
        }
      : {}),
  };
}
async function backToCall(c) {
  if (!c || !idOk(c.vc)) return;
  const s = c.p ? FR.get(c.p) : S.get(c.r);
  if (!s) return;
  for (let i = 0; i < 60 && !s.prof; i++) await new Promise(r => setTimeout(r, 200));
  if (C.local || !s.prof) return;
  toast('通話に戻っています…');
  // the others are heard of a little later; until then nobody is rung again
  C.again = Date.now();
  await joinCall(c.cam, s, c.vc);
  if (!C.local) return toast('自動で戻れませんでした。「通話に入る」を押してね');
  const m = micT();
  if (m) m.enabled = c.mic;
  if (C.camTrack) C.camTrack.enabled = c.on;
  renderInbar();
  if (inCallView()) renderMain();
  pipBack(c.mini);
  if (c.snd && PC?.sound) PC.sound(true);
  scrBack(c.scr);
}
/* updating during a call: afterwards, or now with a short gap */
let updAfter = false;
function askUpdate() {
  pop(
    '通話中です',
    `<p style="margin-top:0">更新すると、アプリを開き直します。いつにしますか？</p><button class="wb go" data-act="updEnd">通話が終わったら、自動で更新する</button><button class="wb" data-act="updNow">いま更新する</button><p class="mute" style="margin-bottom:0">いま更新すると、声と映像が${appNew() ? '30秒くらい' : '数秒'}止まりますが、自動で通話に戻ります。${PC ? '画面共有と小窓も、自動で続きます。' : '画面共有は、戻ったあとに1回押すと続けられます。'}</p>`,
    'upd',
  );
}
setInterval(() => {
  if (!updAfter || C.local) return;
  updAfter = false;
  doUpdate(true);
}, 1500);

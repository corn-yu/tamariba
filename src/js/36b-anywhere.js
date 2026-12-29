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
async function relayReady() {
  if (!HIDDEN || turnOk(TURN)) return;
  const t = await Promise.race([getTurn(), new Promise(r => setTimeout(() => r(null), 6000))]);
  if (!t) return;
  TURN = t;
  lsSet('tamariba:turn', t);
}

/* --- back to the same place, and into the same call, after an update --- */
/* Nobody could be reached. Is it our own way to the relay, or is the other one simply not there? Only the first is our fault. */
let relayAsk = null;
const relayWorks = () =>
  (relayAsk =
    relayAsk ||
    new Promise(ok => {
      const pc = new RTCPeerConnection({}),
        end = v => {
          clearTimeout(t);
          pc.close();
          ok(v);
          setTimeout(() => (relayAsk = null), 20e3);
        },
        t = setTimeout(() => end(false), 9000);
      pc.onicecandidate = e => e.candidate?.type === 'relay' && end(true);
      pc.createDataChannel('x');
      pc.createOffer()
        .then(o => pc.setLocalDescription(o))
        .catch(() => end(false));
    }));
function placeNow() {
  const i = $('#msg');
  if (i && !V.edit) setKey(X.drafts, V.ch, i.value);
  const mic = micT();
  return {
    k: X.fun ? 'fun' : X.home ? 'home' : keyOf(X),
    v: V.view,
    c: V.view === 'call' ? V.vc : V.ch,
    d: X.drafts,
    t: Date.now(),
    was: links().some(s => s.online.size) ? 1 : 0,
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
  // at the start the lines to friends are not there yet
  const find = () => (c.p ? FR.get(c.p) : S.get(c.r));
  for (let i = 0; i < 75 && !find()?.prof; i++) await new Promise(r => setTimeout(r, 200));
  const s = find();
  if (C.local || !s?.prof) return;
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

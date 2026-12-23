/* ---------- small call window ----------
   Three ways to keep seeing a call, best first:
   1. computers: a real window with buttons, on top of every app (openPip in calls)
   2. phones whose browser allows it: a floating video, on top of other apps
   3. everywhere: a small window inside this app, shown while the call screen is not open.
   iPhones do not give apps opened from the home screen a floating video, so those use 3. */
const MINI = { on: true, x: null, y: 76, right: true };
try {
  Object.assign(MINI, JSON.parse(localStorage.getItem('tamariba:mini') || '{}'), { on: true });
} catch (e) {}
const homeScreen = navigator.standalone === true || matchMedia('(display-mode:standalone)').matches;

/* one person can fill the small window: tap a picture for that, tap again to see everyone */
const FOCUS = { u: null };
function soloTiles(box) {
  const t = [...box.children].find(t => t.dataset.u === FOCUS.u);
  if (!t) FOCUS.u = null;
  box.classList.toggle('solo', !!t);
  for (const c of box.children) c.classList.toggle('only', c === t);
  return t;
}
const withPicture = () =>
  callList()
    .filter(([, s]) => hasPicture(s))
    .map(([u]) => u);
function nextSolo() {
  const l = withPicture();
  if (l.length) FOCUS.u = l[(l.indexOf(FOCUS.u) + 1) % l.length];
}

function syncMini() {
  const w = $('#mini');
  const show = !!C.local && MINI.on && !pipWin && !PV.on && !inCallView();
  if (!show) {
    if (!w.hidden) {
      w.hidden = true;
      w.innerHTML = '';
    }
    return;
  }
  if (!w.firstChild)
    w.innerHTML =
      '<div class="mvs"></div><div class="mbar"><button data-act="mic" aria-label="マイクの切り替え"></button><button data-act="miniNext" hidden>切替</button><button data-act="miniGo">通話へ</button><button data-act="miniOff" aria-label="小窓をしまう">×</button></div>';
  w.hidden = false;
  const v = w.querySelector('.mvs');
  fillTiles(v, document, true);
  const only = soloTiles(v);
  v.classList.toggle('many', !only && v.children.length > 3);
  w.classList.toggle('large', !!only);
  if (only) {
    // as wide as the screen allows, but never so tall that the chat disappears
    const p = only.querySelector('video'),
      ratio = p.videoWidth && !only.classList.contains('novid') ? p.videoWidth / p.videoHeight : 4 / 3;
    only.style.aspectRatio = ratio;
    w.style.width = Math.round(Math.min(innerWidth - 16, 640, innerHeight * 0.55 * ratio)) + 'px';
    if (w.offsetWidth < 210) w.style.width = '210px';
  } else {
    w.style.width = '';
    for (const c of v.children) c.style.aspectRatio = '';
  }
  w.querySelector('[data-act=miniNext]').hidden = !only || withPicture().length < 2;
  w.querySelector('[data-act=miniGo]').hidden = !only || !$('#play').hidden;
  const t = C.local.getAudioTracks()[0],
    b = w.querySelector('[data-act=mic]'),
    off = !!t && !t.enabled;
  if (b.textContent !== (off ? 'マイクOFF' : 'マイクON')) b.textContent = off ? 'マイクOFF' : 'マイクON';
  b.classList.toggle('off', off);
  if (!MINI.drag) placeMini();
}
function placeMini() {
  const w = $('#mini'),
    top = Math.max(8, Math.min(MINI.y, innerHeight - w.offsetHeight - 8));
  w.style.top = top + 'px';
  w.style.left = (MINI.right ? innerWidth - w.offsetWidth - 8 : 8) + 'px';
}
setInterval(syncMini, 400);
addEventListener('resize', () => !$('#mini').hidden && placeMini());

/* drag it anywhere; it settles at the nearer side. A tap without moving makes that person large, or everyone small again. */
{
  const w = $('#mini');
  let p = null;
  w.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = w.getBoundingClientRect();
    p = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      l: r.left,
      t: r.top,
      moved: false,
      u: e.target.closest('.tile')?.dataset.u,
    };
    w.setPointerCapture(e.pointerId);
  });
  w.addEventListener('pointermove', e => {
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < 7) return;
    p.moved = MINI.drag = true;
    w.style.left = p.l + dx + 'px';
    w.style.top = p.t + dy + 'px';
  });
  const end = e => {
    if (!p || p.id !== e.pointerId) return;
    const moved = p.moved,
      u = p.u;
    p = null;
    MINI.drag = false;
    if (moved) {
      const r = w.getBoundingClientRect();
      MINI.right = r.left + r.width / 2 > innerWidth / 2;
      MINI.y = Math.round(r.top);
      placeMini();
      try {
        localStorage.setItem('tamariba:mini', JSON.stringify({ y: MINI.y, right: MINI.right }));
      } catch (err) {}
    } else if (e.type === 'pointerup' && u) {
      FOCUS.u = FOCUS.u ? null : u;
      syncMini();
    }
  };
  w.addEventListener('pointerup', end);
  w.addEventListener('pointercancel', end);
}

/* floating video for phones: a friend's picture, or a drawn card with names when nobody shows one */
const PV = { on: false, el: null, card: null, timer: 0 };
const canFloat = v =>
  !!(document.pictureInPictureEnabled && v.requestPictureInPicture) || !!v.webkitSupportsPresentationMode?.('picture-in-picture');
const friendPicture = () => {
  const f = callList().find(([u, s]) => u === FOCUS.u && hasPicture(s));
  if (f) return part(f[1], 'v');
  for (const [u, s] of callList())
    if (u !== 'me' && s?.getVideoTracks().some(t => t.readyState === 'live' && !t.muted)) return part(s, 'v');
  return null;
};
function drawCard() {
  const c = (PV.card = PV.card || Object.assign(document.createElement('canvas'), { width: 360, height: 270 })),
    g = c.getContext('2d'),
    l = callList().slice(0, 6),
    many = l.length > 3,
    h = 270 / Math.max(2, many ? Math.ceil(l.length / 2) : l.length);
  g.fillStyle = '#123524';
  g.fillRect(0, 0, 360, 270);
  g.textBaseline = 'middle';
  l.forEach(([u], i) => {
    const x = many ? (i % 2) * 180 : 0,
      y = h * (many ? i >> 1 : i) + h / 2,
      r = Math.min(30, h * 0.36),
      n = callName(u);
    g.beginPath();
    g.arc(x + 16 + r, y, r, 0, 7);
    g.fillStyle = colorOf(whoOf(u));
    g.fill();
    if (C.talk[u]) {
      g.lineWidth = 6;
      g.strokeStyle = '#5be37d';
      g.stroke();
    }
    g.fillStyle = '#fff';
    g.font = `700 ${r}px sans-serif`;
    g.textAlign = 'center';
    g.fillText([...n][0] || '?', x + 16 + r, y + 1);
    g.textAlign = 'left';
    g.font = `700 ${many ? 20 : 26}px sans-serif`;
    g.fillText(n, x + 28 + r * 2, y, (many ? 180 : 360) - 40 - r * 2);
  });
}
function feedFloat() {
  const v = PV.el,
    f = friendPicture();
  drawCard();
  const s = f || (PV.stream = PV.stream || PV.card.captureStream(5));
  if (v.srcObject !== s) {
    v.srcObject = s;
    v.play().catch(() => {});
  }
}
async function openFloat() {
  const v = (PV.el = PV.el || $('#pipv'));
  if (!canFloat(v)) return false;
  try {
    v.muted = true;
    feedFloat();
    for (let i = 0; i < 20 && v.readyState < 2; i++) await new Promise(r => setTimeout(r, 75));
    await v.play().catch(() => {});
    if (v.requestPictureInPicture && document.pictureInPictureEnabled) await v.requestPictureInPicture();
    else {
      v.webkitSetPresentationMode('picture-in-picture');
      await new Promise(r => setTimeout(r, 700));
      if (v.webkitPresentationMode !== 'picture-in-picture') return false;
    }
  } catch (e) {
    return false;
  }
  PV.on = true;
  clearInterval(PV.timer);
  PV.timer = setInterval(() => (C.local ? feedFloat() : closeFloat()), 250);
  const gone = () => {
    if (v.webkitPresentationMode === 'picture-in-picture') return;
    PV.on = false;
    clearInterval(PV.timer);
  };
  v.onleavepictureinpicture = gone;
  v.onwebkitpresentationmodechanged = gone;
  return true;
}
function closeFloat() {
  PV.on = false;
  clearInterval(PV.timer);
  const v = PV.el;
  if (!v) return;
  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  else if (v.webkitPresentationMode === 'picture-in-picture') v.webkitSetPresentationMode('inline');
  v.srcObject = null;
}
/* the button on phones */
async function smallWindow() {
  if (await openFloat()) {
    toast('小窓を出しました。ほかのアプリに移っても見えます');
    return;
  }
  MINI.on = true;
  open(ctxOfSrv(C.srv), 'chat');
  syncMini();
  if (isIOS && homeScreen)
    pop(
      '小窓について',
      `<p style="margin-top:0"><b>たまり場の中では、右上の小窓で通話を見られます。</b>指で好きな場所に動かせます。顔をタップすると大きくなります。</p>
      <p>ほかのアプリやゲームの上に出す小窓は、<b>ホーム画面から開いたアプリでは、iPhone側が使えなくしています。</b>Safariで開くと使えることがあります。</p>
      <ol style="padding-inline-start:20px"><li>先に、左下の●→「ほかの機種・引き継ぎ」で、あいことばを決める</li><li>Safariでたまり場を開き、番号とあいことばでログインする</li><li>通話に入り、「その他」→「小窓で表示」を押す</li></ol>`,
      'mini',
    );
  else toast('たまり場の中に小窓を出しました');
}

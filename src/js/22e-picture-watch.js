/* ---------- why is there no picture? ----------
   A camera that is switched off, covered, or stopped by the phone looks the same to the others: black. So everyone says what their
   camera is doing (with 'cv'), black pictures get a reason, and a picture that should come but does not is fetched another way. */
const CAM = { none: 0, on: 1, off: 2, held: 3, screen: 4 };
function camSt() {
  const t = C.camTrack;
  if (C.screen) return CAM.screen;
  if (!t) return CAM.none;
  if (!t.enabled) return CAM.off;
  return t.muted || t.readyState !== 'live' ? CAM.held : CAM.on;
}
const camOf = u => C.srv?.cm?.get(u); // undefined: an older version that does not say
const PIC = {}; // peer -> {n: packets, at: last growth, f: frames, dark, id}
/* what to write next to the name; true in the second place: show the round letter instead of the picture */
function picNote(u, s) {
  if (u === 'me') return camSt() === CAM.held ? ['カメラが止められています', true] : ['', false];
  const c = camOf(u),
    p = PIC[u];
  if (c === CAM.none) return ['声だけ', true];
  if (c === CAM.off) return ['カメラOFF', true];
  if (c === CAM.held) return ['カメラが止まっています', true];
  if (!s?.getVideoTracks().length) return [c === CAM.on || c === CAM.screen ? '映像を待っています…' : '', true];
  if (p && !p.f) return ['映像を待っています…', true];
  if (p?.dark && c !== CAM.screen) return [c === CAM.on ? 'カメラに何も映っていません' : 'カメラOFFかも', c !== CAM.on];
  return ['', false];
}
const picCv = document.createElement('canvas');
picCv.width = picCv.height = 8;
/* null: cannot tell yet */
function isDark(v) {
  if (!v || !v.videoWidth || v.readyState < 2) return null;
  try {
    const g = picCv.getContext('2d', { willReadFrequently: true });
    g.drawImage(v, 0, 0, 8, 8);
    const d = g.getImageData(0, 0, 8, 8).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 20 || d[i + 1] > 20 || d[i + 2] > 20) return false;
    return true;
  } catch (e) {
    return null;
  }
}
let picBusy = false,
  camSaid = -1;
async function picWatch() {
  const s = C.srv;
  if (!C.local || !s) {
    camSaid = -1;
    for (const k in PIC) delete PIC[k];
    return;
  }
  camKeep();
  const c = camSt();
  if (c !== camSaid) {
    camSaid = c;
    sayCv(s);
    if (inCallView()) renderVids();
  }
  if (picBusy) return;
  picBusy = true;
  try {
    const l = callPeers();
    for (const k in PIC) if (!l.includes(k)) delete PIC[k];
    for (const p of l) {
      const pc = pcOf(p);
      let n = 0,
        f = 0;
      try {
        (await pc?.getStats())?.forEach(r => {
          if (r.type !== 'inbound-rtp' || r.kind !== 'video') return;
          n += r.packetsReceived || 0;
          f += r.framesDecoded || 0;
        });
      } catch (e) {}
      if (C.srv !== s || !C.local) return;
      const now = Date.now();
      let w = PIC[p];
      if (!w || w.pc !== pc || w.c !== camOf(p)) w = PIC[p] = { n: 0, f: 0, at: now, dark: w?.dark || false, pc, c: camOf(p) };
      if (npOn(p)) {
        // it comes over the near line, which looks after itself
        w.near = true;
        w.at = now;
        f = Math.max(1, f);
      } else if (w.near) {
        w.near = false;
        w.at = now; // the usual one needs a moment to come back
      }
      if (n !== w.n) w.at = now;
      if (f !== w.f) w.fat = now;
      w.n = n;
      w.f = f;
      const v = [...document.querySelectorAll('#vids .tile')].find(e => e.dataset.u === p)?.querySelector('video'),
        d = isDark(v);
      if (d !== null) w.dark = d;
      /* their camera is on, but nothing comes (or nothing can be shown): take the spare line. A shared screen that does not change
         sends almost nothing, so only a missing first picture counts there. */
      const c = camOf(p),
        lost = document.hidden
          ? false
          : c === CAM.on
            ? now - w.at > 7000 || (!f && n > 0 && now - (w.t0 = w.t0 || now) > 9000)
            : c === CAM.screen && !f && now - w.at > 9000;
      if (!lost || now - (w.fix || 0) < 13e3) continue;
      w.fix = now;
      if (ALT.get(p)?.ok && now - ALT.get(p).at > 12e3) altEnd(p);
      altStart(s, p);
    }
  } finally {
    picBusy = false;
  }
}
setInterval(picWatch, 1000);
/* Phones stop the camera when another app takes it or the screen was locked, and do not always give it back. */
let camHeld = 0,
  camTry = 0;
async function camKeep() {
  const t = C.camTrack;
  if (!t || C.screen || C.flip || document.hidden || !t.enabled || (!t.muted && t.readyState === 'live')) {
    camHeld = 0;
    if (t && !t.muted && t.readyState === 'live') camTry = 0;
    return;
  }
  camHeld = camHeld || Date.now();
  if (Date.now() - camHeld < 4000 * (camTry + 1) || camTry >= 4) return;
  camHeld = 0;
  camTry++;
  const l = C.local;
  C.flip = true;
  try {
    t.stop(); // phones open one camera at a time
    const nt = (await navigator.mediaDevices.getUserMedia({ video: camAsk({ ideal: C.face }) })).getVideoTracks()[0];
    if (C.local !== l || C.screen) return nt.stop();
    await camPut(t, nt);
  } catch (e) {
    if (camTry === 1) toast('カメラが止まっています。ほかのアプリで使っていたら閉じて、「つなぎ直す」を押してね');
  } finally {
    C.flip = false;
    if (inCallView()) renderMain();
  }
}
/* put another camera track in place of the old one, for us and everyone in the call */
async function camPut(old, nt) {
  const l = C.local;
  C.camTrack = nt;
  l.removeTrack(old);
  l.addTrack(nt);
  altSwap(old, nt);
  const target = callPeers();
  if (target.length) await C.srv.room.replaceTrack(old, nt, { target }).catch(() => {});
}

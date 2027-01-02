/* ---------- near picture ----------
   Cameras and screens over our own relay close by, like the voice (22g): the far one shows everything half a second late.
   Goes only between devices that can and have the near voice's keys. As long as somebody sees our picture this way, the usual one to
   them rests; it comes back by itself when this line fails. */
let NP = null;
/* Our part of the relay's free day is a million messages (voice-relay adds them up and closes the line, 4429). Pictures take most
   of them, so they stop in time and go the usual way for the rest of the day; the voice, which matters more, keeps the short one. */
const NP_DAY = 400e3;
const npDay = () => {
  const d = new Date().toISOString().slice(0, 10), // it starts anew at 9 in the morning here
    o = lsGet('tamariba:near');
  return o?.d === d ? o : { d, n: 0 };
};
const npLeft = () => npDay().n < NP_DAY / Math.max(2, callPeers().length + 1);
const npCan = () =>
  nvCan() &&
  typeof MediaStreamTrackProcessor !== 'undefined' &&
  typeof MediaStreamTrackGenerator !== 'undefined' &&
  typeof VideoEncoder !== 'undefined' &&
  typeof VideoDecoder !== 'undefined';
const npOn = p => !!NP?.ps.get(p)?.on;
/* does that person see our picture over the near line? */
const npSees = p => !!NP?.ps.get(p)?.sees;
/* everything from that person: the usual stream, with the near picture in place of its own */
function remS(p) {
  const s = C.remotes[p] || null,
    o = NP?.ps.get(p);
  if (!s || !o?.on) return s;
  if (o.of !== s) {
    o.of = s;
    o.mix = new MediaStream([...s.getAudioTracks(), o.gen]);
  }
  return o.mix;
}
function npStart(v) {
  const n = (NP = { v, ps: new Map(), t: undefined, live: null });
  try {
    n.w = new Worker('picture.js?v=' + APP_VER);
    n.w.onerror = () => npStop(true);
    n.w.onmessage = e => {
      const m = e.data;
      if (NP !== n) return;
      if (m.t === 'cannot') return npStop(true);
      if (m.t === 'sent') {
        const d = npDay();
        d.n += m.n;
        lsSet('tamariba:near', d);
        if (!npLeft()) {
          clog('near pictures: share of today used');
          npStop(true);
        }
        return;
      }
      const o = n.ps.get(m.p);
      if (!o) return;
      const ch = o.on !== m.on;
      o.on = m.on;
      o.sees = m.sees;
      tuneVideo();
      if (ch) callChanged();
    };
    n.w.postMessage({ t: 'start', tag: v.tag, key: v.key, url: v.url.replace('/v/', '/p/') });
  } catch (e) {
    npStop(true);
  }
}
function npDrop(p) {
  const o = NP?.ps.get(p);
  if (!o) return;
  NP.ps.delete(p);
  NP.w.postMessage({ t: 'gone', p });
  o.gen.stop();
}
/* bad: not again in this call */
function npStop(bad) {
  const n = NP;
  if (!n) return;
  for (const p of [...n.ps.keys()]) npDrop(p);
  n.w?.postMessage({ t: 'end' });
  NP = bad ? { v: n.v, off: true, ps: new Map() } : null;
  if (C.local) {
    tuneVideo();
    callChanged();
  }
}
function npTick() {
  const v = NV;
  if (NP && (!C.local || NP.v !== v)) npStop();
  if (!v?.w || !C.local || !npCan()) return;
  const ok = callPeers().filter(p => v.ps.get(p)?.pic);
  if (!NP && ok.length && v.open && v.far < VOICE_FAR && npLeft()) npStart(v);
  const n = NP;
  if (!n?.w || n.off) return;
  for (const [p, o] of [...n.ps]) if (!ok.includes(p) || v.ps.get(p).k !== o.k) npDrop(p);
  for (const p of ok) {
    if (n.ps.has(p)) continue;
    const q = v.ps.get(p),
      gen = new MediaStreamTrackGenerator({ kind: 'video' });
    n.ps.set(p, { k: q.k, gen, on: false, sees: false });
    n.w.postMessage({ t: 'peer', p, tag: q.tag, key: q.key, out: gen.writable }, [gen.writable]);
  }
  const t = C.local.getVideoTracks().find(x => x.readyState === 'live') || null;
  if (t !== n.t) {
    n.t = t;
    // the track itself, not a copy: switching the camera off has to count here as well
    const rd = t && new MediaStreamTrackProcessor({ track: t, maxBufferSize: 1 }).readable;
    n.w.postMessage({ t: 'src', rd, screen: !!C.screen }, rd ? [rd] : []);
  }
  if (!!ok.length !== n.live) n.w.postMessage({ t: 'live', on: (n.live = !!ok.length) });
}
setInterval(npTick, 500);

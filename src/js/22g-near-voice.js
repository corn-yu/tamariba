/* ---------- near voice ----------
   Everything in a call runs through a relay, so that nobody sees anybody's address, and the free one is far away. The voice alone
   takes a shorter way as well: over a small relay of our own that runs close to where we are (voice-relay/ in the repository).
   It is sealed with a key that only the people in the call have. The usual way always carries the voice too: whoever has nothing
   from the near one for a moment simply hears that again. */
const VOICE_URL = 'wss://tamariba-voice.tamariba-app.workers.dev/v/',
  VOICE_FAR = 250; // ms there and back; further away it is no gain
let NV = null;
const nvCan = () =>
  !LITE && typeof AudioEncoder !== 'undefined' && typeof AudioDecoder !== 'undefined' && typeof AudioWorkletNode !== 'undefined';
const nvOf = p => {
  const o = NV?.ps.get(p);
  return o?.on && !(o.bad > Date.now()) ? o.st : null;
};
/* The far relay may be gone for a moment while the near one still brings the voice: then that person stays in the call.
   Gives the (empty) stream to go on with, or nothing. */
function nvKeep(s, c) {
  const p = c.peerId;
  if (!C.local || !nvOf(p) || s.cv.get(p) !== C.vc) return null;
  const st = new MediaStream();
  C.keep.set(p, { uid: c.userId, st, at: Date.now() });
  return st;
}
function nvKept() {
  const s = C.srv;
  let ch = false;
  for (const [p, k] of C.keep) {
    const back = s.cv.has(p);
    if (nvOf(p)) k.at = Date.now();
    // there again as usual, or here from another start of the app, or gone for real
    const twin = !back && callDevs().some(e => e[0] !== p && e[1] === k.uid && !C.keep.has(e[0]) && e[1] !== me),
      left = back && s.cv.get(p) !== C.vc;
    if (back && C.remotes[p] !== k.st && !left) {
      C.keep.delete(p);
      continue;
    }
    if (!twin && !left && Date.now() - k.at < 3000) continue;
    C.keep.delete(p);
    if (C.remotes[p] === k.st) delete C.remotes[p];
    ch = true;
  }
  if (ch) callChanged();
}
/* what is to be heard from that person right now */
const hearS = (p, s) => (p !== 'me' && s && nvOf(p)) || s;
async function nvStart() {
  const l = C.local,
    s = C.srv,
    vc = C.vc;
  if (NV || !l || !s?.A?.nv || !nvCan()) return;
  const v = (NV = { l, ps: new Map(), n: 0, far: 0, open: false });
  try {
    const h = await crypto.subtle.digest('SHA-256', utf('tamariba-voice:' + s.info.code + ':' + s.info.secret + ':' + vc)),
      ctx = (v.ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }));
    v.url = VOICE_URL + hex(new Uint8Array(h)).slice(0, 40);
    await ctx.audioWorklet.addModule('voice.js?v=' + APP_VER);
    if (NV !== v || C.local !== l) return nvStop(v);
    v.tag = crypto.getRandomValues(new Uint8Array(8));
    v.key = crypto.getRandomValues(new Uint8Array(32));
    v.in = new AudioWorkletNode(ctx, 'tb-in', { numberOfInputs: 1, numberOfOutputs: 0 });
    v.w = new Worker('voice.js?v=' + APP_VER);
    v.w.onmessage = e => nvHeard(v, e.data);
    const c = new MessageChannel();
    v.in.port.postMessage(c.port1, [c.port1]);
    v.w.postMessage({ t: 'start', tag: v.tag, key: v.key, url: v.url, in: c.port2 }, [c.port2]);
    nvTick();
  } catch (e) {
    nvStop(v);
    NV = { off: true, l, ps: new Map() }; // not in this call any more
  }
}
function nvHeard(v, m) {
  if (NV !== v) return;
  if (m.t === 'far') {
    if (!v.open) clog('near voice: there, ' + m.ms + ' ms');
    v.open = true;
    v.used = false;
    v.n = 0;
    v.far = m.ms;
    if (m.n >= 3) nvTell();
  } else if (m.t === 'shut') {
    if (v.open || !v.n) clog('near voice: gone ' + (m.code || ''));
    v.open = false;
    v.used = m.code === 4429;
    v.told = '';
    if (v.used) {
      // the usual voice at once, not only after a moment of silence
      for (const p of [...v.ps.keys()]) nvDrop(p);
      v.n = Math.max(v.n, 5);
    }
    // not there, or used up for today: ask again, ever more rarely
    clearTimeout(v.again);
    v.again = setTimeout(() => NV === v && v.w.postMessage({ t: 'open', url: v.url }), Math.min(5e3 * 3 ** v.n++, 6e5));
  } else {
    const p = v.ps.get(m.p);
    if (!p || p.on === (m.t === 'on')) return;
    p.on = m.t === 'on';
    callChanged();
  }
}
/* only the people in the call are given the key to our voice */
function nvTell(force) {
  const v = NV,
    s = C.srv;
  if (!v?.w || !v.open || !s?.A?.nv || C.local !== v.l) return;
  const good = v.far < VOICE_FAR,
    to = callPeers(),
    k = [good, ...to].join();
  if (!to.length || (k === v.told && !force)) return;
  v.told = k;
  s.A.nv
    .send(good ? { t: b64(v.tag), k: b64(v.key), vc: C.vc, ...(npCan() ? { p: 1 } : {}) } : { x: 1 }, { target: to })
    .catch(() => {});
}
function onNv(s, d, c) {
  const p = c.peerId;
  if (!d || typeof d !== 'object') return;
  const v = NV;
  if (s !== C.srv || !v?.w) return;
  if (d.x) return nvDrop(p);
  if (d.ok) return void ((v.can = v.can || new Set()).add(p), nvTick());
  if (typeof d.t !== 'string' || typeof d.k !== 'string' || d.t.length > 20 || d.k.length > 60 || d.vc !== C.vc) return;
  let tag, key;
  try {
    tag = unb(d.t);
    key = unb(d.k);
  } catch (e) {
    return;
  }
  if (tag.length !== 8 || key.length !== 32) return;
  if (v.ps.get(p)?.k !== d.k) {
    nvDrop(p);
    const n = new AudioWorkletNode(v.ctx, 'tb-out', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] }),
      o = v.ctx.createMediaStreamDestination(),
      ch = new MessageChannel();
    n.connect(o);
    n.port.postMessage(ch.port1, [ch.port1]);
    const q = { k: d.k, tag, key, pic: d.p === 1, n, st: o.stream, on: false, gaps: [], bad: 0 };
    v.ps.set(p, q);
    // breaks again and again: back to the usual way for a while
    n.port.onmessage = () => {
      const t = Date.now();
      q.gaps = [...q.gaps.filter(x => t - x < 10e3), t];
      if (q.gaps.length < 8 || q.bad > t) return;
      q.bad = t + 6e4;
      q.gaps = [];
      callChanged();
      setTimeout(callChanged, 60500);
    };
    v.w.postMessage({ t: 'peer', p, tag, key, out: ch.port2 }, [ch.port2]);
  }
  s.A.nv.send({ ok: 1 }, { target: p }).catch(() => {});
}
function nvDrop(p) {
  const o = NV?.ps.get(p);
  if (!o) return;
  NV.ps.delete(p);
  o.n.port.postMessage('end');
  o.n.disconnect();
  NV.w.postMessage({ t: 'gone', p });
  npDrop(p);
  if (o.on) callChanged();
}
function nvStop(v = NV) {
  if (!v) return;
  if (NV === v) NV = null;
  clearTimeout(v.again);
  try {
    v.w?.postMessage({ t: 'end' });
    v.in?.port.postMessage('end');
    for (const o of v.ps.values()) o.n.port.postMessage('end');
    v.ctx?.close().catch(() => {});
  } catch (e) {}
}
/* keeps up with whoever comes and goes, and with a changed microphone */
function nvTick() {
  if (C.local) nvKept();
  if (NV && (!C.local || NV.l !== C.local)) nvStop();
  const ps = C.local ? callPeers() : [];
  if (!NV && ps.length) nvStart();
  const v = NV;
  if (!v?.w) return;
  if (v.ctx.state !== 'running') v.ctx.resume().catch(() => {});
  const t = C.local.getAudioTracks()[0];
  if (t !== v.t) {
    v.src?.disconnect();
    v.t = t;
    v.src = t ? v.ctx.createMediaStreamSource(new MediaStream([t])) : null;
    v.src?.connect(v.in);
  }
  for (const p of [...v.ps.keys()]) if (!ps.includes(p)) nvDrop(p);
  for (const p of [...(v.can || [])]) if (!ps.includes(p)) v.can.delete(p);
  // our own voice goes out only while someone there takes it
  const on = v.open && v.ctx.state === 'running' && !!v.can?.size;
  if (on !== v.live) v.w.postMessage({ t: 'live', on: (v.live = on) });
  const b = C.mix ? 80000 : 40000;
  if (b !== v.bits) v.w.postMessage({ t: 'bits', v: (v.bits = b) });
  nvTell((v.tk = (v.tk || 0) + 1) % 10 === 0 && ps.some(p => !v.can?.has(p)));
}
setInterval(() => {
  nvTick();
  const e = $('#nvSt'),
    t = e && nvText();
  if (e && e.textContent !== t) e.textContent = t;
}, 1000);
const nvText = () =>
  !C.local || !callPeers().length
    ? ''
    : (callPeers().some(nvOf)
        ? `声の通り道：近い中継（行き来 ${(Math.max(10, NV.far) / 1000).toFixed(2)}秒）`
        : NV?.used
          ? '声の通り道：いつもの中継（近い中継は、今日の無料の分を使い切りました。朝9時に戻ります）'
          : '声の通り道：いつもの中継') + (callPeers().some(npOn) ? '　映像：近い中継' : '');

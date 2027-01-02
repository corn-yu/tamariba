/* The near picture of a call: packs, seals and carries what a camera or a screen shows, and unpacks what the others show.
   Runs as a worker, so that neither side makes the page stutter. The voice has its own line (voice.js) and never waits for this one. */
const PIECE = 58000,
  AHEAD = 8;
let ws = null,
  key = null,
  tag = null,
  seq = 0,
  url = '',
  ends = false,
  tries = 0,
  chain = Promise.resolve(),
  waiting = 0,
  sent = 0;
const from = new Map(), // tag -> who
  hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
/* the key comes from the voice's one, but is another: the same key must never number two different lines */
const raw = async k => {
  const s = new Uint8Array(k.length + 7);
  s.set(new TextEncoder().encode('picture'));
  s.set(k, 7);
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', s), 'AES-GCM', false, ['encrypt', 'decrypt']);
};
const nonce = (t, n) => {
  const v = new Uint8Array(12);
  v.set(t);
  new DataView(v.buffer).setUint32(8, n);
  return v;
};
/* packet: who (8) number (4) sealed: kind (1) ... */
function send(p) {
  if (ws?.readyState !== 1 || !key) return;
  const n = seq++,
    w = ws;
  waiting += p.length;
  chain = chain
    .then(() => crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce(tag, n) }, key, p))
    .then(b => {
      const o = new Uint8Array(12 + b.byteLength);
      o.set(nonce(tag, n));
      o.set(new Uint8Array(b), 12);
      if (w.readyState === 1) {
        w.send(o);
        sent++;
      }
    })
    .catch(() => {})
    .then(() => (waiting -= p.length));
}

/* ---- ours ---- */
let src = null, // {rd, screen}
  live = false,
  enc = null,
  size = '',
  no = 0,
  wantKey = true,
  keyAt = 0,
  rate = 0,
  skipped = 0,
  easy = Date.now(),
  bad = 0;
const top = () => (src?.screen ? 3.5e6 : 9e5),
  fps = () => (src?.screen ? 20 : 12); // the relay's free share of a day counts messages
function setRate(r) {
  r = Math.round(Math.max(src?.screen ? 5e5 : 1.5e5, Math.min(top(), r)));
  if (r === rate) return;
  rate = r;
  size = ''; // told to the coder with the next picture
}
function coder() {
  enc = new VideoEncoder({
    output: c => {
      const b = new Uint8Array(c.byteLength);
      c.copyTo(b);
      const n = no++,
        all = Math.ceil(b.length / PIECE) || 1;
      if (all > 60) return void (wantKey = true);
      for (let i = 0; i < all; i++) {
        const d = b.subarray(i * PIECE, (i + 1) * PIECE),
          p = new Uint8Array(16 + d.length),
          v = new DataView(p.buffer);
        p[0] = 1;
        p[1] = c.type === 'key' ? 1 : 0;
        p[2] = i;
        p[3] = all;
        v.setUint32(4, n);
        v.setFloat64(8, c.timestamp);
        p.set(d, 16);
        send(p);
      }
    },
    error: () => {
      enc = null;
      size = '';
      if (++bad > 4) stop();
    },
  });
}
function stop() {
  live = false;
  postMessage({ t: 'cannot' });
}
function show(f) {
  if (!live || !src || ws?.readyState !== 1) return;
  // the line is not keeping up: leave pictures out before they are made, and make them smaller
  const late = ws.bufferedAmount + waiting,
    now = Date.now();
  if (late > Math.max(30000, rate / 8 / 5) || (enc && enc.encodeQueueSize > 2)) {
    if (++skipped > 3) {
      skipped = 0;
      easy = now;
      setRate(rate * 0.7);
    }
    return;
  }
  if (now - easy > 6000) {
    easy = now;
    skipped = 0;
    setRate(rate * 1.25);
  }
  if (!enc || enc.state !== 'configured') {
    coder();
    size = '';
  }
  const z = Math.min(1, 1920 / f.displayWidth, 1080 / f.displayHeight),
    w = Math.max(2, Math.round((f.displayWidth * z) / 2) * 2),
    h = Math.max(2, Math.round((f.displayHeight * z) / 2) * 2),
    s = [w, h, rate].join();
  if (s !== size) {
    if (size.split(',').slice(0, 2).join() !== w + ',' + h) wantKey = true;
    size = s;
    enc.configure({ codec: 'vp8', width: w, height: h, bitrate: rate, framerate: fps(), latencyMode: 'realtime' });
  }
  const k = wantKey && now - keyAt > 700;
  if (k) {
    wantKey = false;
    keyAt = now;
  }
  // our own clock: a camera and a screen count differently, and the others measure delays with it
  const g = new VideoFrame(f, { timestamp: Math.round(performance.now() * 1000) });
  enc.encode(g, { keyFrame: k });
  g.close();
}
async function look(o) {
  const r = o.rd.getReader();
  let last = -1e9,
    next = -1e9, // when the next one is due: 20 a second also out of a source with 30
    keep = null;
  o.end = () => r.cancel().catch(() => {});
  // a screen on which nothing moves gives no new pictures: whoever comes later still has to get one
  const again = setInterval(() => {
    if (src === o && keep && wantKey && live && Date.now() - keyAt > 700) {
      try {
        const c = new VideoFrame(keep, { timestamp: (last += 1000) });
        show(c);
        c.close();
      } catch {}
    }
  }, 300);
  try {
    for (;;) {
      const { value: f, done } = await r.read();
      if (done) break;
      if (src === o && (o.screen ? f.timestamp > next - 4000 : f.timestamp - last > (1e6 / fps()) * 0.8)) {
        next = Math.max(next + 1e6 / fps(), f.timestamp);
        last = f.timestamp;
        try {
          show(f);
        } catch {}
        keep?.close();
        keep = null;
        if (o.screen) keep = f;
      }
      if (keep !== f) f.close();
    }
  } catch {}
  clearInterval(again);
  keep?.close();
}

/* ---- theirs ---- */
function decoder(w) {
  w.dec = new VideoDecoder({
    output: f => {
      w.at = Date.now();
      if (w.wr.desiredSize > 0) w.wr.write(f).catch(() => {});
      else f.close();
      if (!w.shown) {
        w.shown = true;
        tell();
      }
    },
    error: () => {
      w.dec = null;
      ask(w);
    },
  });
  w.dec.configure({ codec: 'vp8', optimizeForLatency: true });
}
function ask(w) {
  w.need = true;
  if (Date.now() - (w.asked || 0) < 600) return;
  w.asked = Date.now();
  const p = new Uint8Array(9);
  p[0] = 3;
  p.set(w.tag, 1);
  send(p);
}
function frame(w, p) {
  const v = new DataView(p.buffer, p.byteOffset),
    first = p[1] === 1,
    i = p[2],
    all = p[3],
    n = v.getUint32(4),
    ts = v.getFloat64(8);
  if (!all || all > 60 || i >= all) return;
  if (i === 0) w.part = { n, l: [] };
  if (w.part?.n !== n || w.part.l.length !== i) return ask(w);
  w.part.l.push(p.subarray(16));
  if (w.part.l.length < all) return;
  const l = w.part.l;
  w.part = null;
  // how much later than the quickest one did it come? A line that is too slow only piles pictures up
  const d = performance.now() - ts / 1000;
  w.best = Math.min(w.best ?? d, d) + 0.02;
  w.late = d - w.best;
  if (first) w.need = false;
  else if (w.need || n !== w.n + 1) return ask(w);
  w.n = n;
  if (!w.dec || w.dec.state !== 'configured') {
    if (!first) return ask(w);
    decoder(w);
  }
  if (w.dec.decodeQueueSize > AHEAD) {
    w.dec.reset();
    w.dec = null;
    return ask(w);
  }
  let data = l[0];
  if (l.length > 1) {
    data = new Uint8Array(l.reduce((a, x) => a + x.length, 0));
    let k = 0;
    for (const x of l) (data.set(x, k), (k += x.length));
  }
  w.dec.decode(new EncodedVideoChunk({ type: first ? 'key' : 'delta', timestamp: ts, data }));
}
function got(b) {
  if (b.byteLength < 29 || b.byteLength > 61000) return;
  const v = new Uint8Array(b),
    w = from.get(hex(v.subarray(0, 8)));
  if (!w) return;
  const n = new DataView(b).getUint32(8);
  w.chain = w.chain
    .then(() => crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.subarray(0, 12) }, w.key, v.subarray(12)))
    .then(p => {
      if (n <= w.seq) return; // played again by somebody
      w.seq = n;
      w.heard = Date.now();
      p = new Uint8Array(p);
      if (p[0] === 1 && p.length > 16) frame(w, p);
      else if (p[0] === 3 && hex(p.subarray(1, 9)) === hex(tag)) wantKey = true;
      else if (p[0] === 2) {
        w.sends = p[1] === 1;
        if (!w.sends) ((w.shown = false), (w.need = true));
        w.sees = false;
        for (let i = 2; i + 9 <= p.length; i += 9)
          if (hex(p.subarray(i, i + 8)) === hex(tag)) {
            w.sees = true;
            if (p[i + 8] > 4 && Date.now() - easy > 1500) {
              easy = Date.now();
              setRate(rate * 0.7);
            }
          }
        if (w.sends && !w.shown) ask(w);
        look2();
      }
    })
    .catch(() => {});
}
/* once a second everyone says whether they show something and whose pictures they see (and how late, in tenths of a second) */
function tell() {
  const l = [...from.values()].filter(w => w.shown && !w.off),
    p = new Uint8Array(2 + l.length * 9);
  p[0] = 2;
  p[1] = live && src ? 1 : 0;
  l.forEach((w, i) => {
    p.set(w.tag, 2 + i * 9);
    p[10 + i * 9] = Math.min(255, Math.max(0, w.late || 0) / 100);
  });
  if (from.size) send(p);
}
/* what the page has to know: whose picture is here, and who sees ours */
function look2() {
  const now = Date.now();
  for (const w of from.values()) {
    const here = now - w.heard < 3500 && ws?.readyState === 1;
    if (w.shown && w.late > 1500) {
      w.slow = w.slow || now;
      if (now - w.slow > 4000) {
        w.off = now + 60e3; // no use on this line: the usual way again for a while
        w.shown = false;
        w.slow = 0;
      }
    } else w.slow = 0;
    if (w.off && now > w.off) {
      w.off = 0;
      w.best = null;
      ask(w);
    }
    if (!here) ((w.shown = false), (w.sees = false));
    const on = here && w.shown && !w.off,
      s = [on, here && w.sees].join();
    if (s !== w.said) {
      w.said = s;
      postMessage({ t: 'peer', p: w.p, on, sees: here && !!w.sees });
    }
  }
}
setInterval(() => {
  tell();
  look2();
  if (sent > 99) {
    postMessage({ t: 'sent', n: sent });
    sent = 0;
  }
}, 1000);

function open() {
  if (ends || ws) return;
  let w;
  try {
    w = ws = new WebSocket(url);
  } catch {
    return;
  }
  w.binaryType = 'arraybuffer';
  w.onopen = () => {
    tries = 0;
    wantKey = true;
    tell();
  };
  w.onmessage = e => {
    if (typeof e.data !== 'string') return got(e.data);
    if (e.data === 'x') (w.onclose({ code: 4429 }), w.close()); // today's share is used up
  };
  w.onclose = e => {
    if (ws !== w) return;
    ws = null;
    if (e.code === 4429) tries = 5; // used up for today
    look2();
    setTimeout(open, Math.min(4e3 * 3 ** tries++, 6e5));
  };
}
onmessage = async e => {
  const m = e.data;
  if (m.t === 'start') {
    tag = m.tag;
    url = m.url;
    key = await raw(m.key);
    open();
  } else if (m.t === 'src') {
    src?.end?.();
    src = m.rd ? { rd: m.rd, screen: m.screen } : null;
    enc?.state === 'configured' && enc.close();
    enc = null;
    size = '';
    wantKey = true;
    keyAt = 0;
    rate = 0;
    if (src) {
      setRate(src.screen ? 2e6 : 6e5);
      look(src);
    }
    tell();
  } else if (m.t === 'live') {
    live = m.on;
    wantKey = true;
    tell();
  } else if (m.t === 'peer') {
    for (const [k, w] of from) if (w.p === m.p) from.delete(k);
    from.set(hex(m.tag), {
      p: m.p,
      tag: m.tag,
      key: await raw(m.key),
      wr: m.out.getWriter(),
      heard: 0,
      seq: -1,
      n: -1,
      need: true,
      chain: Promise.resolve(),
    });
    wantKey = true;
    tell();
  } else if (m.t === 'gone') {
    for (const [k, w] of from)
      if (w.p === m.p) {
        from.delete(k);
        try {
          w.dec?.close();
        } catch {}
        w.wr.close().catch(() => {});
      }
  } else if (m.t === 'end') {
    ends = true;
    src?.end?.();
    ws?.close();
    close();
  }
};

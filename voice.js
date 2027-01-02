/* The near voice of a call, away from the page so that nothing the page does makes it stutter. The same file is two things:
   in the audio engine it takes in and gives out sound, as a worker it packs, seals and carries it. */
const RATE = 48000,
  FRAME = 960, // 20 ms
  PACK = 3; // so many go out together: the relay's free share of a day counts messages, not their size

if (typeof AudioWorkletProcessor !== 'undefined') {
  registerProcessor(
    'tb-in',
    class extends AudioWorkletProcessor {
      constructor() {
        super();
        this.b = new Float32Array(FRAME);
        this.n = 0;
        this.on = true;
        this.port.onmessage = e => {
          if (e.data === 'end') this.on = false;
          else this.to = e.data;
        };
      }
      process([i]) {
        const c = i[0],
          d = i[1];
        for (let k = 0; k < 128; k++) {
          this.b[this.n++] = c ? (d ? (c[k] + d[k]) / 2 : c[k]) : 0;
          if (this.n === FRAME) {
            this.to?.postMessage(this.b, [this.b.buffer]);
            this.b = new Float32Array(FRAME);
            this.n = 0;
          }
        }
        return this.on;
      }
    },
  );
  /* Sound arrives in bursts. A little is kept in hand (want), more after every gap and slowly less again while all goes well. */
  registerProcessor(
    'tb-out',
    class extends AudioWorkletProcessor {
      constructor() {
        super();
        this.q = [];
        this.at = 0;
        this.have = 0;
        this.want = FRAME * (PACK + 1);
        this.run = false;
        this.low = 1e9;
        this.t = 0;
        this.on = true;
        this.gain = 0;
        this.port.onmessage = e => {
          const m = e.data;
          if (m === 'end') this.on = false;
          else if (m === 'say') this.port.postMessage({ have: this.have, want: this.want });
          else m.onmessage = x => this.take(x.data);
        };
      }
      take(d) {
        if (d === 0) return void (this.rest = true); // silence begins: running dry now is no fault of the line
        this.rest = false;
        this.q.push(d);
        this.have += d.length;
        while (this.have > RATE * 0.6) this.drop(FRAME);
      }
      drop(n) {
        while (n > 0 && this.q.length) {
          const l = this.q[0].length - this.at,
            k = Math.min(l, n);
          this.at += k;
          this.have -= k;
          n -= k;
          if (this.at >= this.q[0].length) (this.q.shift(), (this.at = 0));
        }
      }
      process(_, [o]) {
        const out = o[0];
        if (!this.run && (this.have >= this.want || (this.rest && this.have))) this.run = true;
        if (this.run)
          for (let k = 0; k < out.length; k++) {
            if (!this.q.length) {
              this.run = false;
              if (!this.rest) {
                this.want = Math.min(this.want + FRAME, FRAME * 10);
                this.port.postMessage('gap');
              }
              break;
            }
            this.gain = Math.min(1, this.gain + 0.01);
            out[k] = this.q[0][this.at++] * this.gain;
            this.have--;
            if (this.at >= this.q[0].length) (this.q.shift(), (this.at = 0));
          }
        if (!this.run) this.gain = 0;
        for (let c = 1; c < o.length; c++) o[c].set(out);
        if (this.run) this.low = Math.min(this.low, this.have);
        // every three seconds: what was never touched is only delay
        if ((this.t += 128) >= RATE * 3) {
          if (this.run && this.low < 1e9) {
            if (this.low > FRAME * 1.5) {
              this.want = Math.max(FRAME * PACK, this.want - FRAME / 2);
              this.drop(Math.min(this.low - FRAME, FRAME));
              this.gain = 0.3;
            }
          }
          this.low = 1e9;
          this.t = 0;
        }
        return this.on;
      }
    },
  );
} else {
  let ws = null,
    enc = null,
    key = null,
    tag = null,
    seq = 0,
    hold = [],
    quiet = 0,
    sentAt = 0,
    bits = 40000,
    live = false,
    ends = false,
    chain = Promise.resolve();
  const from = new Map(), // tag -> who
    hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  const raw = k => crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const nonce = (t, n) => {
    const v = new Uint8Array(12);
    v.set(t);
    new DataView(v.buffer).setUint32(8, n);
    return v;
  };
  /* packet: who (8) number (4) sealed: [length (2) sound]... ; nothing inside means silence */
  function send(list) {
    if (ws?.readyState !== 1 || !key || !live) return;
    if (ws.bufferedAmount > 6000) return; // the line is stuck: late sound helps nobody
    const n = seq++,
      size = list.reduce((a, c) => a + 2 + c.length, 0),
      p = new Uint8Array(size);
    let i = 0;
    for (const c of list) {
      p[i] = c.length >> 8;
      p[i + 1] = c.length & 255;
      p.set(c, i + 2);
      i += 2 + c.length;
    }
    sentAt = Date.now();
    chain = chain
      .then(() => crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce(tag, n) }, key, p))
      .then(b => {
        const o = new Uint8Array(12 + b.byteLength);
        o.set(nonce(tag, n));
        o.set(new Uint8Array(b), 12);
        if (ws?.readyState === 1) ws.send(o);
      })
      .catch(() => {});
  }
  function coder() {
    enc = new AudioEncoder({
      output: c => {
        const b = new Uint8Array(c.byteLength);
        c.copyTo(b);
        hold.push(b);
        if (hold.length >= PACK) send(hold.splice(0));
      },
      error: () => (enc = null),
    });
    enc.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: bits });
  }
  let ts = 0;
  function sound(f) {
    let m = 0;
    for (const x of f) m = Math.max(m, Math.abs(x));
    quiet = m > 0.004 ? 0 : quiet + 1;
    if (!live) return;
    // half a second of nothing: say so, then only a sign of life twice a second
    if (quiet > 25) {
      if (quiet === 26 || Date.now() - sentAt > 450) {
        hold = [];
        send([]);
      }
      return;
    }
    if (!enc || enc.state !== 'configured') coder();
    const d = new AudioData({
      format: 'f32-planar',
      sampleRate: RATE,
      numberOfFrames: f.length,
      numberOfChannels: 1,
      timestamp: ts,
      data: f,
    });
    ts += 20000;
    enc.encode(d);
    d.close();
  }
  function reader(w) {
    w.dec = new AudioDecoder({
      output: a => {
        const f = new Float32Array(a.numberOfFrames);
        a.copyTo(f, { planeIndex: 0, format: 'f32-planar' });
        a.close();
        w.out.postMessage(f, [f.buffer]);
      },
      error: () => (w.dec = null),
    });
    w.dec.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1 });
  }
  function got(b) {
    if (b.byteLength < 28 || b.byteLength > 1400) return;
    const v = new Uint8Array(b),
      w = from.get(hex(v.subarray(0, 8)));
    if (!w) return;
    const n = new DataView(b).getUint32(8);
    w.chain = w.chain
      .then(() => crypto.subtle.decrypt({ name: 'AES-GCM', iv: v.subarray(0, 12) }, w.key, v.subarray(12)))
      .then(p => {
        if (n <= w.n) return; // a packet played again by somebody
        w.n = n;
        p = new Uint8Array(p);
        const now = Date.now();
        if (now - w.at > 400) postMessage({ t: 'on', p: w.p });
        w.at = now;
        if (!p.length) return void w.out.postMessage(0);
        for (let i = 0; i + 2 < p.length;) {
          const l = (p[i] << 8) | p[i + 1];
          if (!w.dec || w.dec.state !== 'configured') reader(w);
          if (w.dec.decodeQueueSize < 30)
            w.dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: (w.ts += 20000), data: p.subarray(i + 2, i + 2 + l) }));
          i += 2 + l;
        }
      })
      .catch(() => {});
  }
  let asked = 0,
    far = [];
  function open(u) {
    if (ends) return;
    try {
      ws = new WebSocket(u);
    } catch {
      return postMessage({ t: 'shut' });
    }
    const w = ws;
    w.binaryType = 'arraybuffer';
    w.onopen = () => {
      far = [];
      ping();
    };
    w.onmessage = e => {
      if (typeof e.data !== 'string') return got(e.data);
      if (e.data === 'x') return (w.onclose({ code: 4429 }), w.close()); // today's share is used up
      far = [...far, performance.now() - asked].slice(-5);
      postMessage({ t: 'far', ms: Math.ceil(Math.min(...far)), n: far.length });
      if (far.length < 4) setTimeout(ping, 120);
    };
    w.onclose = e => {
      if (ws !== w) return;
      ws = null;
      postMessage({ t: 'shut', code: e.code });
    };
  }
  const ping = () => {
    if (ws?.readyState !== 1) return;
    asked = performance.now();
    ws.send('p');
  };
  setInterval(ping, 15e3);
  setInterval(() => {
    for (const w of from.values())
      if (w.at && Date.now() - w.at > 1500) {
        w.at = 0;
        postMessage({ t: 'off', p: w.p });
      }
  }, 300);
  onmessage = async e => {
    const m = e.data;
    if (m.t === 'start') {
      tag = m.tag;
      key = await raw(m.key);
      m.in.onmessage = x => sound(x.data);
      open(m.url);
    } else if (m.t === 'open') {
      if (!ws) open(m.url);
    } else if (m.t === 'live') live = m.on;
    else if (m.t === 'bits') {
      bits = m.v;
      if (enc?.state === 'configured') enc.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: bits });
    } else if (m.t === 'peer') {
      for (const [k, w] of from) if (w.p === m.p) from.delete(k);
      from.set(hex(m.tag), { p: m.p, key: await raw(m.key), out: m.out, at: 0, n: -1, ts: 0, chain: Promise.resolve() });
    } else if (m.t === 'gone') {
      for (const [k, w] of from) if (w.p === m.p) from.delete(k);
    } else if (m.t === 'end') {
      ends = true;
      ws?.close();
      close();
    }
  };
}

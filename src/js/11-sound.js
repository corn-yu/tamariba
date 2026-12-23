/* ---------- volume for each person, sound effects ---------- */
const volOf = k => {
  const v = P.vol?.[whoOf(k)];
  return Number.isFinite(v) ? Math.max(0, Math.min(200, v)) : 100;
};
function volHTML() {
  const u = [...new Set(callPeers().map(whoOf))].filter(Boolean);
  return (
    u
      .map(
        i =>
          `<label class="vol"><span>${esc(nameOf(i, C.srv))} の音量</span><input type="range" min="0" max="200" step="10" value="${Number.isFinite(P.vol?.[i]) ? P.vol[i] : 100}" data-vol="${esc(i)}"><b>${Number.isFinite(P.vol?.[i]) ? P.vol[i] : 100}%</b></label>`,
      )
      .join('') || '<span style="color:#fff4ea;font-size:14px">ほかの人が入ると、ここで音量を変えられます。</span>'
  );
}
function renderVols() {
  const e = $('#vols');
  if (e && !e.contains(document.activeElement)) {
    const h = volHTML();
    if (e.__h !== h) {
      e.innerHTML = h;
      e.__h = h;
    }
  }
}
const SFX = {
  clap: '拍手',
  roll: 'ドラムロール',
  ok: '正解',
  ng: 'ざんねん',
  bell: 'チャイム',
  boom: 'どーん',
  spark: 'キラキラ',
  laugh: 'ずっこけ',
};
function sfx(k) {
  try {
    tone = tone || new AudioContext();
    if (tone.state !== 'running') tone.resume();
  } catch (e) {
    return;
  }
  const c = tone,
    t0 = c.currentTime + 0.02,
    out = c.createGain();
  out.gain.value = 0.5;
  out.connect(c.destination);
  const osc = (f, t, d, g = 0.3, type = 'sine', f2) => {
    const o = c.createOscillator(),
      a = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0 + t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + t + d);
    a.gain.setValueAtTime(g, t0 + t);
    a.gain.exponentialRampToValueAtTime(0.001, t0 + t + d);
    o.connect(a).connect(out);
    o.start(t0 + t);
    o.stop(t0 + t + d + 0.02);
  };
  const noise = (t, d, g, fr, q = 1) => {
    const n = Math.ceil(c.sampleRate * d),
      b = c.createBuffer(1, n, c.sampleRate),
      x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      a = c.createGain();
    s.buffer = b;
    f.type = 'bandpass';
    f.frequency.value = fr;
    f.Q.value = q;
    a.gain.value = g;
    s.connect(f).connect(a).connect(out);
    s.start(t0 + t);
  };
  if (k === 'clap')
    for (let i = 0; i < 46; i++) noise(Math.random() * 1.7, 0.05, 0.9 * (1 - i / 70), 900 + Math.random() * 1500, 1.2);
  else if (k === 'roll') {
    for (let i = 0; i < 44; i++) noise(i * 0.036, 0.06, 0.25 + i * 0.012, 220 + Math.random() * 60, 0.8);
    noise(1.62, 0.9, 1.2, 5200, 0.4);
    osc(90, 1.62, 0.5, 0.8, 'sine', 45);
  } else if (k === 'ok') {
    osc(784, 0, 0.18, 0.3, 'triangle');
    osc(1175, 0.14, 0.5, 0.3, 'triangle');
  } else if (k === 'ng') {
    osc(196, 0, 0.22, 0.25, 'sawtooth');
    osc(165, 0.24, 0.5, 0.25, 'sawtooth');
  } else if (k === 'bell') [659, 523, 587, 392].forEach((f, i) => osc(f, i * 0.42, 0.9, 0.3));
  else if (k === 'boom') {
    osc(120, 0, 1, 1, 'sine', 32);
    noise(0, 0.7, 0.9, 160, 0.5);
  } else if (k === 'spark') [1319, 1568, 1976, 2637, 3136].forEach((f, i) => osc(f, i * 0.07, 0.5, 0.16));
  else if (k === 'laugh') {
    osc(700, 0, 0.5, 0.3, 'triangle', 180);
    osc(140, 0.52, 0.22, 0.6, 'sine', 60);
    noise(0.52, 0.2, 0.7, 300, 0.6);
  }
}
const sfxAt = {};
function sendSfx(k) {
  if (!C.srv || !SFX[k] || Date.now() - (sfxAt.me || 0) < 500) return;
  sfxAt.me = Date.now();
  sfx(k);
  const t = callPeers();
  if (t.length) C.srv.A.sfx?.send({ k, vc: C.vc }, { target: t }).catch(() => {});
}
function onSfx(s, d, uid) {
  if (
    C.srv !== s ||
    !d ||
    d.vc !== C.vc ||
    !Object.hasOwn(SFX, d.k) ||
    P.block.includes(uid) ||
    Date.now() - (sfxAt[uid] || 0) < 450
  )
    return;
  sfxAt[uid] = Date.now();
  if ((P.vol?.[uid] ?? 100) > 0) sfx(d.k);
}

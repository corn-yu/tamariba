/* ---------- call ---------- */
function callList() {
  return [['me', C.local], ...callPeers().map(p => [p, remS(p)])];
}
const parts = new WeakMap();
function part(st, k) {
  let o = parts.get(st);
  const ts = k === 'v' ? st.getVideoTracks() : st.getAudioTracks(),
    sig = ts.map(t => t.id).join();
  if (!o) parts.set(st, (o = {}));
  if (!o[k] || o[k].sig !== sig) o[k] = { sig, s: new MediaStream(ts) };
  return o[k].s;
}
function fillTiles(w, doc, pip) {
  const want = callList();
  const keep = new Set(want.map(x => x[0]));
  [...w.children].forEach(t => {
    if (!keep.has(t.dataset.u)) t.remove();
  });
  for (const [u, s] of want) {
    let t = [...w.children].find(x => x.dataset.u === u);
    if (!t) {
      t = doc.createElement('div');
      t.className = 'tile' + (u === 'me' ? ' me' : '');
      t.dataset.u = u;
      if (!pip) {
        t.tabIndex = 0;
        t.title = 'タップで大画面';
      }
      const vd = doc.createElement('video');
      vd.autoplay = true;
      vd.playsInline = true;
      vd.muted = true;
      const b = doc.createElement('b');
      const sp = doc.createElement('span');
      t.append(vd, b, sp);
      w.append(t);
    }
    const hasV = !!(s && s.getVideoTracks().some(x => x.readyState === 'live' && x.enabled !== false));
    const [why, hide] = picNote(u, s);
    t.classList.toggle('novid', !hasV || hide);
    t.classList.toggle('screen', u === 'me' && !!C.screen);
    t.classList.toggle('talk', !!C.talk[u]);
    const vd = t.querySelector('video');
    const vs = s && part(s, 'v');
    if (u === 'me') t.classList.toggle('back', C.face !== 'user');
    if (vs && vd.srcObject !== vs) {
      vd.srcObject = vs;
      vd.play().catch(() => {});
    }
    const nm = callName(u);
    t.querySelector('b').textContent = nm[0] || '?';
    {
      const q = t.querySelector('b');
      q.style.background = colorOf(whoOf(u));
      const k = icCls(whoOf(u)).trim();
      if (q.className !== k) q.className = k;
    }
    t.querySelector('span').textContent =
      nm +
      callTag(u) +
      (s
        ? why && '・' + why
        : C.srv?.room.getPeers()[u]?.direct === false && Date.now() - (C.wait[u] || Date.now()) > 12e3
          ? '・回線の相性でつながりません'
          : '・接続中…');
  }
}
function renderVids() {
  const w = $('#vids');
  if (w && C.local) fillTiles(w, document, false);
  renderPip();
}
/* voices play from elements outside the page area, so they keep going while you chat or switch hangouts */
function syncAudio() {
  const w = $('#aud'),
    want = C.local
      ? callList()
          .filter(([u, s]) => u !== 'me' && s)
          .map(([u, s]) => [u, hearS(u, s)])
      : [];
  [...w.children].forEach(a => {
    if (!want.some(([u]) => u === a.dataset.u)) {
      a.srcObject = null;
      a.remove();
    }
  });
  for (const [u, s] of want) {
    let a = [...w.children].find(e => e.dataset.u === u);
    if (!a) {
      a = document.createElement('audio');
      a.autoplay = true;
      a.dataset.u = u;
      w.append(a);
    }
    const as = part(s, 'a');
    if (a.srcObject !== as) {
      a.srcObject = as;
      a.setAttribute('playsinline', '');
      setSink(a);
      a.play().catch(() => {});
    }
  }
}
/* send our camera/mic to exactly the people who are in the call right now */
function syncStreams() {
  const s = C.srv;
  if (!C.local || !s) return;
  const now = s.room.getPeers(),
    want = new Set(callPeers().filter(p => now[p]));
  /* one side goes first: when both offered at once, one direction could stay silent at random */
  let held = false;
  const hold = p => {
    if (!s.pid || s.pid < p || (C.remotes[p] && !C.keep.has(p))) return false;
    const t = (C.hold[p] = C.hold[p] || Date.now());
    if (Date.now() - t > 4000) return false;
    held = true;
    return true;
  };
  for (const p of [...want]) if (!C.sent.has(p) && hold(p)) want.delete(p);
  if (held) {
    clearTimeout(C.hT);
    C.hT = setTimeout(syncStreams, 500);
  }
  const add = [...want].filter(p => !C.sent.has(p)),
    rem = [...C.sent].filter(p => !want.has(p) && now[p]);
  for (const p in C.hold) if (!now[p]) delete C.hold[p];
  C.sent = want;
  if (rem.length)
    try {
      s.room.removeStream(C.local, { target: rem });
    } catch (e) {}
  if (add.length) s.room.addStream(C.local, { target: add }).catch(() => {});
}
const inCallView = () => !!C.srv && C.srv === callSrv(X) && V.view === 'call' && C.vc === V.vc;
function callChanged() {
  syncStreams();
  syncAudio();
  syncBoost();
  renderVols();
  if (inCallView()) renderVids();
  else renderPip();
}
/* audio devices */
const canSink = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
function setSink(el) {
  if (canSink && P.sink) el.setSinkId(P.sink).catch(() => {});
}
function applySink() {
  document.querySelectorAll('video,audio').forEach(v => {
    if (!v.muted) setSink(v);
  });
  try {
    if (tone && tone.setSinkId) tone.setSinkId(P.sink && P.sink !== 'default' ? P.sink : '').catch(() => {});
  } catch (e) {}
}
async function renderDevs() {
  const box = $('#devs');
  if (!box) return;
  let ds = [];
  try {
    ds = await navigator.mediaDevices.enumerateDevices();
  } catch (e) {}
  const outs = ds.filter(d => d.kind === 'audiooutput'),
    ins = ds.filter(d => d.kind === 'audioinput');
  const curMic = micT()?.getSettings?.().deviceId || P.mic;
  const named = ds.some(d => d.label);
  box.innerHTML = `<h3>音の設定</h3>
  <div class="grid2"><label>スピーカー・ヘッドホン（聞こえる方）<select id="sinkSel" ${canSink && outs.length ? '' : 'disabled'}>${canSink && outs.length ? outs.map(d => `<option value="${esc(d.deviceId)}" ${d.deviceId === (P.sink || 'default') ? 'selected' : ''}>${esc(d.label || 'スピーカー')}</option>`).join('') : '<option>本体の設定に従う</option>'}</select></label>
  <label>マイク（話す方）<select id="micSel" ${ins.length ? '' : 'disabled'}>${ins.map(d => `<option value="${esc(d.deviceId)}" ${d.deviceId === curMic ? 'selected' : ''}>${esc(d.label || 'マイク')}</option>`).join('') || '<option>マイクが見つかりません</option>'}</select></label></div>
  <div style="margin-top:10px"><b style="font-size:14px">マイクの反応</b><div class="meter" style="height:16px"><i id="micLvl" style="width:0%;background:var(--ok);transition:width .1s"></i></div><div class="mute" id="micSt">${C.local ? '' : '通話に入る前に試せます'}</div>${C.local ? '' : `<button data-act="micTest" style="margin-top:6px">${C.test ? 'マイクテストをやめる' : 'マイクをテストする'}</button>`}</div>
  ${C.local ? '<div style="margin-top:12px"><b style="font-size:14px">いまの状態</b><div id="callSt" class="mute">調べています…</div><div id="nvSt" class="mute">' + nvText() + '</div><button data-act="boost" style="margin-top:6px">' + (C.boost ? '普通の鳴らし方に戻す' : '別の方法で鳴らす（音が大きくなります）') + '</button></div>' : ''}
  <div class="row" style="margin-top:8px"><button data-act="testSound">テスト音を鳴らす</button><button data-act="logCopy">つながりの記録をコピー</button><span class="mute">${!canSink ? 'このブラウザでは出力先を選べません。スマホかパソコン本体の設定に従います。' : !named ? '通話に一度入ると、機器の名前が表示されます。' : 'テスト音が聞こえる機器を選んでください。'}</span></div>`;
}
async function switchMic(id) {
  P.mic = id;
  saveP();
  if (C.test && !C.local) {
    C.test.getTracks().forEach(t => t.stop());
    try {
      C.test = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { exact: id }, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (e) {
      C.test = null;
      toast('そのマイクを使えませんでした');
    }
    delete C.an.test;
    return;
  }
  if (!C.local) return;
  try {
    const ns = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: { exact: id }, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    const nt = ns.getAudioTracks()[0],
      old = micT();
    if (old) nt.enabled = old.enabled;
    if (old) micS().removeTrack(old);
    micS().addTrack(nt);
    const t = callPeers();
    if (C.mix) sndMic();
    else altSwap(old, nt);
    if (!C.mix && old && t.length) await C.srv.room.replaceTrack(old, nt, { target: t }).catch(() => {});
    if (old) old.stop();
    delete C.an.me;
    toast('マイクを切り替えました');
  } catch (e) {
    toast('そのマイクを使えませんでした');
  }
}
document.addEventListener('change', e => {
  if (e.target.id === 'sinkSel') {
    P.sink = e.target.value;
    saveP();
    applySink();
    toast('スピーカーを切り替えました');
    e.target.blur();
  } else if (e.target.id === 'micSel') {
    switchMic(e.target.value);
    e.target.blur();
  }
});
try {
  navigator.mediaDevices.addEventListener('devicechange', () => {
    if (V.view === 'call') renderDevs();
  });
} catch (e) {}
/* Phones stop sound on their own: the audio engine pauses when the microphone starts, and playback may wait for a tap */
/* second way to play voices: through the audio engine, louder. The normal players are muted meanwhile */
const bst = {};
const needB = k => {
  const v = volOf(k);
  return v > 0 && (C.boost || v > 100 || (isIOS && v !== 100));
};
function syncBoost() {
  const on = C.local && tone && tone.state === 'running';
  for (const k in bst)
    if (!on || bst[k].ctx !== tone || bst[k].st !== hearS(k, remS(k)) || !needB(k)) {
      try {
        bst[k].src.disconnect();
        bst[k].g.disconnect();
      } catch (e) {}
      delete bst[k];
    }
  if (on)
    for (const [k, s0] of callList()) {
      const st = hearS(k, s0);
      if (k !== 'me' && st && !bst[k] && needB(k) && st.getAudioTracks().length)
        try {
          const src = tone.createMediaStreamSource(st),
            g = tone.createGain(),
            c = tone.createDynamicsCompressor();
          g.gain.value = 1;
          src.connect(g).connect(c).connect(tone.destination);
          bst[k] = { src, g, ctx: tone, st };
        } catch (e) {}
    }
  for (const a of document.querySelectorAll('#aud audio')) {
    const k = a.dataset.u,
      vo = volOf(k);
    if (bst[k]) bst[k].g.gain.value = ((C.boost ? 2.5 : 1) * vo) / 100;
    const v = bst[k] ? 0 : Math.min(1, vo / 100);
    if (a.volume !== v) a.volume = v;
    a.muted = !!bst[k] || vo === 0;
  }
}
function newTone() {
  try {
    tone?.close().catch(() => {});
  } catch (e) {}
  try {
    tone = new AudioContext();
    tone.resume().catch(() => {});
  } catch (e) {}
  C.an = {};
}
function wake() {
  try {
    if (tone && tone.state !== 'running' && tone.state !== 'closed') tone.resume().catch(() => {});
  } catch (e) {}
  if (!C.local) return;
  for (const a of document.querySelectorAll('#aud audio,#vids video,#big video'))
    if (a.paused && a.srcObject) a.play().catch(() => {});
}
for (const e of ['pointerup', 'touchend', 'click', 'keydown'])
  document.addEventListener(e, wake, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(wake, 200);
});
let toneBad = 0;
setInterval(() => {
  const b = $('#sndBtn');
  if (!C.local) {
    if (b) b.hidden = true;
    if (!C.test) return;
  }
  /* an engine that will not restart is replaced; allowed without a tap while the microphone is on */
  if (tone && tone.state !== 'running') {
    if (++toneBad >= 2) {
      toneBad = 0;
      newTone();
    }
  } else toneBad = 0;
  syncBoost();
  if (!C.local) return;
  wake();
  if (b) b.hidden = ![...document.querySelectorAll('#aud audio')].some(a => a.paused && a.srcObject);
  trueTracks();
  tuneVideo();
  /* ask again for a stream that never came */
  for (const p of callPeers()) {
    const st = C.remotes[p],
      ok = st && st.getAudioTracks().some(t => t.readyState === 'live');
    if (ok) {
      delete C.wait[p];
      continue;
    }
    const w = (C.wait[p] = C.wait[p] || Date.now()),
      n = Date.now() - w;
    if (n > 5000 && Date.now() - (C.re['ask' + p] || 0) > 8000) {
      C.re['ask' + p] = Date.now();
      sayCv(C.srv, p, true);
    }
  }
  if (inCallView()) {
    renderVids();
    callReport();
  }
}, 1500);
/* plain words about each connection, so that a problem can be described */
const rx = {};
/* Go by what the connection is receiving right now, not by what was announced: after someone rejoins, an old stream
   can look alive although nothing flows through it any more. */
function trueTracks() {
  let ch = false;
  const ps = C.srv.room.getPeers();
  for (const p of callPeers()) {
    if (ALT.get(p)?.ok) continue;
    const pc = ps[p]?.connection;
    if (!pc?.getTransceivers) continue;
    const got = {};
    for (const t of pc.getTransceivers())
      if (/recv/.test(t.currentDirection || '') && !t.stopped && t.receiver.track?.readyState === 'live')
        got[t.receiver.track.kind] = t.receiver.track;
    const want = [got.audio, got.video].filter(Boolean);
    if (!got.audio) continue;
    const cur = C.remotes[p]?.getTracks() || [];
    if (cur.length !== want.length || want.some(t => !cur.includes(t))) {
      C.remotes[p] = new MediaStream(want);
      delete C.wait[p];
      ch = true;
    }
  }
  if (ch) callChanged();
}
const dg = {};
const bars = v => '▮'.repeat(Math.max(1, Math.min(6, Math.ceil(v / 8)))).padEnd(6, '▯');
async function callReport() {
  const box = $('#callSt');
  if (!box || !C.local) return;
  const tr = micT(),
    peers = C.srv.room.getPeers(),
    L = [],
    extra = [];
  L.push(
    'あなたのマイク：' +
      (!tr
        ? '見つかりません'
        : tr.readyState !== 'live'
          ? '切れています。入り直してください'
          : !tr.enabled
            ? 'ミュート中'
            : tr.muted
              ? 'スマホかパソコンが止めています。ほかの通話アプリやゲームのボイスチャットを閉じてみてください'
              : C.pk.me > 3
                ? '声を拾っています ' + bars(C.pk.me)
                : '動いていますが、無音です。何か話しても変わらなければ、上でマイクを選び直してください'),
  );
  for (const p of callPeers()) {
    const i = peers[p] || {},
      pc = pcOf(p);
    let t = '';
    if (!pc) t = '回線の相性で、直接つながれていません（どちらかがWi-Fiとモバイル回線を切り替えると、つながることがあります）';
    else {
      let n = 0,
        f = 0,
        vp = 0,
        cod = '';
      const st = C.remotes[p],
        ids = (st?.getTracks() || []).map(t => t.id);
      try {
        const q = await pc.getStats();
        q.forEach(r => {
          if (r.type !== 'inbound-rtp' || (r.trackIdentifier && !ids.includes(r.trackIdentifier))) return;
          if (r.kind === 'audio') n += r.packetsReceived || 0;
          else {
            f += r.framesDecoded || 0;
            vp += r.packetsReceived || 0;
            cod = (q.get(r.codecId)?.mimeType || '').replace('video/', '');
          }
        });
      } catch (e) {}
      const vt = st?.getVideoTracks()[0],
        el = [...document.querySelectorAll('#vids .tile')].find(e => e.dataset.u === p)?.querySelector('video'),
        au = [...document.querySelectorAll('#aud audio')].find(e => e.dataset.u === p),
        was = dg[p] || {};
      dg[p] = { n, f, vp, t: au?.currentTime || 0 };
      extra.push(
        `診断 音${n - (was.n || 0)}/${Math.round(C.pk[p] || 0)}/${au ? (au.paused ? '停' : '再') + (au.currentTime > (was.t || 0) ? '進' : '止') : '無'} 映${vp - (was.vp || 0)}/${f - (was.f || 0)}/${cod}/${vt ? (vt.muted ? '消' : '生') : '無'}/${el ? el.videoWidth + 'x' + el.videoHeight + (el.paused ? '停' : '再') : '無'} ${pc.iceConnectionState} ${ALT.get(p)?.ok ? '予備' : '本線'}${C.altN[p] || 0} ${isIOS ? 'iP' : TOUCH ? 'An' : 'PC'}/${tone?.state || '-'}/${C.boost ? '別' : '普'}`,
      );
      const o = rx[p];
      rx[p] = n;
      t = !C.remotes[p]
        ? '声と映像を待っています…'
        : o !== undefined && n > o
          ? [...document.querySelectorAll('#aud audio')].some(a => a.dataset.u === p && a.paused)
            ? '声は届いています。画面をタップすると聞こえます'
            : C.pk[p] > 3
              ? '声が届いています ' + bars(C.pk[p]) + '　聞こえないときは音量を上げるか、下の「別の方法で鳴らす」を押してください'
              : 'つながっていますが、無音です（相手が話しても変わらなければ、相手のマイクが止まっています）'
          : 'つながっていますが、声が届いていません（接続：' + pc.iceConnectionState + '）';
    }
    L.push(callName(p) + callTag(p) + '：' + t);
  }
  if (callPeers().length === 0) L.push('この通話には、まだほかの人がいません');
  L.push(...extra);
  const h = L.map(l => `<div>${esc(l)}</div>`).join('');
  if (box.innerHTML !== h) box.innerHTML = h;
}
/* speaking detection */
C.talk = {};
C.an = {};
function lvlOf(key, s) {
  let a = C.an[key];
  if (!a || a.s !== s || a.tid !== s.getAudioTracks()[0]?.id) {
    try {
      const src = tone.createMediaStreamSource(s),
        an = tone.createAnalyser();
      an.fftSize = 512;
      src.connect(an);
      a = C.an[key] = { s, an, tid: s.getAudioTracks()[0]?.id, buf: new Uint8Array(512) };
    } catch (e) {
      return 0;
    }
  }
  a.an.getByteTimeDomainData(a.buf);
  let m = 0;
  for (const v of a.buf) m = Math.max(m, Math.abs(v - 128));
  return m;
}
function rxLevel(p) {
  try {
    let m = 0;
    const pc = pcOf(p);
    for (const r of pc?.getReceivers() || [])
      if (r.track?.kind === 'audio')
        for (const q of r.getSynchronizationSources())
          if (
            Date.now() - (performance.timeOrigin + q.timestamp) < 1500 ||
            (q.timestamp > 1e12 && Date.now() - q.timestamp < 1500)
          )
            m = Math.max(m, q.audioLevel || 0);
    return m * 128;
  } catch (e) {
    return 0;
  }
}
function micStatus(tr) {
  if (!tr) return 'マイクが見つかりません';
  if (tr.readyState === 'ended') return 'マイクが切断されました。マイクを選び直してね';
  if (!tr.enabled) return 'ミュート中です（「マイクOFF」を押すとONになります）';
  if (tr.muted)
    return 'スマホかパソコンの側でマイクが止まっています。ほかの通話アプリやボイスチャットを閉じて、マイクの設定を確認してください';
  if (tone && tone.state !== 'running') return '画面をタップすると反応し始めます';
  return '声を出すとバーが動けばOK。動かないときは上でマイクを選び直してね';
}
setInterval(() => {
  const src = micS() || C.test;
  const bar = $('#micLvl');
  if (!src) {
    C.talk = {};
    if (bar) bar.style.width = '0%';
    return;
  }
  try {
    tone = tone || new AudioContext();
    if (tone.state !== 'running') tone.resume().catch(() => {});
  } catch (e) {
    return;
  }
  if (bar) {
    const tr = src.getAudioTracks()[0];
    const lv = tr && tr.enabled ? lvlOf(C.local ? 'me' : 'test', src) : 0;
    bar.style.width = Math.min(100, lv * 2.2) + '%';
    const st = $('#micSt');
    if (st) st.textContent = micStatus(tr);
  }
  if (!C.local) return;
  let ch = false;
  for (const [u, s] of callList()) {
    if (!s || !s.getAudioTracks().length) continue;
    let a = C.an[u];
    const m = isIOS && u !== 'me' ? rxLevel(u) : lvlOf(u, u === 'me' ? micS() : hearS(u, s));
    C.pk[u] = Math.max(m, (C.pk[u] || 0) * 0.97);
    const mt = u === 'me' && micT()?.enabled === false;
    const on = m > 10 && !mt;
    if (!!C.talk[u] !== on) {
      C.talk[u] = on;
      ch = true;
    }
  }
  if (ch) {
    for (const doc of [document, pipWin?.document])
      if (doc) doc.querySelectorAll('.tile').forEach(t => t.classList.toggle('talk', !!C.talk[t.dataset.u]));
    renderPipList();
  }
}, 200);
/* picture in picture */
let pipWin = null,
  pipMode = 'face';
const PIP_CSS = `[hidden]{display:none!important}*{box-sizing:border-box}body{margin:0;background:#120c15;color:#fff4ea;font:13px/1.4 "Zen Maru Gothic",system-ui,sans-serif;display:flex;flex-direction:column;height:100vh;overflow:hidden}
#pv{flex:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:4px;padding:4px;overflow:auto;align-content:start}
.tile{position:relative;background:#2a1730;border-radius:10px;overflow:hidden;aspect-ratio:4/3;border:3px solid transparent}
.tile.talk{border-color:#5be37d}.tile video{width:100%;height:100%;object-fit:cover;display:block}.tile.me video{transform:scaleX(-1)}.tile.back video{transform:none}.tile.screen video{object-fit:contain;transform:none}
.tile b{display:none;position:absolute;inset:0;margin:auto;width:44px;height:44px;border-radius:50%;place-items:center;font-size:20px;color:#fff}.tile.novid b{display:grid}.tile.novid video{opacity:0}
.tile span{position:absolute;left:4px;bottom:4px;background:#000a;padding:0 8px;border-radius:99px;font-size:11px;max-width:calc(100% - 8px);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#pv .tile{cursor:zoom-in}#pv.solo{padding:0;grid-template-columns:1fr;grid-template-rows:minmax(0,1fr);align-content:stretch;overflow:hidden}#pv.solo .tile{display:none}#pv.solo .only{display:block;cursor:zoom-out;aspect-ratio:auto;height:100%;border-radius:0}.only video{object-fit:contain}
#pl{flex:1;overflow:auto;padding:6px}.pi{display:flex;align-items:center;gap:8px;padding:4px 6px;border-radius:8px;border:2px solid transparent}.pi.talk{border-color:#5be37d;background:#1e3a26}
.pi i{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-style:normal;color:#fff;flex:none}
.pb{display:flex;gap:4px;padding:4px;background:#2a1730}.pb button{flex:1;border:0;border-radius:8px;min-height:32px;background:#3d2546;color:#fff4ea;font:inherit;font-weight:700;cursor:pointer}.pb button.off{background:#6a6370}.pb .end{background:#ff4f6d}.pb .px{flex:0 0 34px}
#pdrag{position:fixed;inset:0 0 auto 0;height:20px;z-index:5;-webkit-app-region:drag;display:grid;place-items:center}#pdrag::before{content:'';width:44px;height:4px;border-radius:9px;background:#fff;opacity:.35;box-shadow:0 0 3px #000}`;
function renderPipList() {
  if (!pipWin || pipMode !== 'list') return;
  const l = pipWin.document.getElementById('pl');
  if (!l) return;
  l.innerHTML = callList()
    .map(([u]) => {
      const n = callName(u);
      return `<div class="pi ${C.talk[u] ? 'talk' : ''}"><i style="background:${colorOf(whoOf(u))}">${esc(n[0] || '?')}</i>${esc(n)}${callTag(u)}</div>`;
    })
    .join('');
}
function renderPip() {
  if (!pipWin) return;
  const d = pipWin.document;
  const mic = micT();
  if (!d.getElementById('pbar')) {
    d.body.innerHTML =
      (PC ? '<div id="pdrag" title="ここをつかむと動かせます"></div>' : '') +
      '<div id="pv"></div><div id="pl" hidden></div><div class="pb" id="pbar"></div>';
  }
  d.getElementById('pv').hidden = pipMode !== 'face';
  d.getElementById('pl').hidden = pipMode !== 'list';
  d.getElementById('pbar').innerHTML =
    `<button data-p="mic" class="${mic && !mic.enabled ? 'off' : ''}">${mic && !mic.enabled ? 'ミュート中' : 'マイクON'}</button><button data-p="mode">${pipMode === 'face' ? '名前だけ' : '顔を出す'}</button><button data-p="leave" class="end">退出</button>${PC ? '<button data-p="close" class="px" title="小窓を閉じる（通話は続きます）" aria-label="小窓を閉じる">×</button>' : ''}`;
  if (pipMode === 'face') {
    fillTiles(d.getElementById('pv'), d, true);
    soloTiles(d.getElementById('pv'));
  } else renderPipList();
}
/* where the small window is, so that it can be put back there after an update */
const pipSpot = () =>
  pipWin && !pipWin.closed
    ? { m: pipMode, x: pipWin.screenX, y: pipWin.screenY, w: pipWin.innerWidth, h: pipWin.innerHeight }
    : null;
/* The Windows app's small window outlives this page, but nothing would draw in it any more: a black picture with dead buttons */
addEventListener('pagehide', () => {
  if (PC && pipWin)
    try {
      pipWin.close();
    } catch (e) {}
});
async function pipBack(o) {
  if (!C.local || pipWin || o === null) return;
  if (o) pipMode = o.m === 'list' ? 'list' : 'face';
  if (PC) return openPip(o || null);
  if (!o || !window.documentPictureInPicture) return;
  // browsers open it only after a touch
  toast('小窓は、画面をどこか1回押すと戻ります');
  addEventListener('click', () => C.local && !pipWin && openPip(), { once: true });
}
async function openPip(at) {
  if (!C.local) return;
  if (pipWin) {
    pipWin.focus();
    return;
  }
  if (PC || window.documentPictureInPicture) {
    try {
      // the Windows app keeps this window above everything itself. Our own open() hides the browser's, hence __open
      if (PC) {
        const n = (v, d) => (Number.isFinite(v) ? Math.round(v) : d),
          face = pipMode === 'face',
          size =
            `width=${Math.max(200, n(at?.w, face ? 360 : 240))},height=${Math.max(160, n(at?.h, face ? 320 : 240))}` +
            (Number.isFinite(at?.x) && Number.isFinite(at?.y) ? `,left=${n(at.x)},top=${n(at.y)}` : ''),
          show = () => window.__open('about:blank', 'tamariba-mini', size);
        let w = show();
        const left = !!w.document.getElementById('pbar'); // left behind by the page before an update
        if (left || at === null) {
          w.close();
          await new Promise(r => setTimeout(r, 400));
          if (!left || !C.local || pipWin) return;
          w = show();
        }
        pipWin = w;
      } else
        pipWin = await documentPictureInPicture.requestWindow({
          width: pipMode === 'face' ? 340 : 220,
          height: pipMode === 'face' ? 280 : 200,
        });
    } catch (e) {
      toast('小窓を開けませんでした');
      return;
    }
    const st = pipWin.document.createElement('style');
    st.textContent = PIP_CSS;
    pipWin.document.head.append(st);
    pipWin.document.title = 'たまり場 通話';
    pipWin.document.addEventListener('click', e => {
      const tile = e.target.closest('.tile');
      if (tile) {
        FOCUS.u = FOCUS.u ? null : tile.dataset.u;
        if (FOCUS.u)
          try {
            // make room, but leave a window the person has already made larger
            pipWin.resizeTo(Math.max(pipWin.outerWidth, 480), Math.max(pipWin.outerHeight, 350));
          } catch (err) {}
        renderPip();
        return;
      }
      const b = e.target.closest('[data-p]');
      if (!b) return;
      const a = b.dataset.p;
      if (a === 'mic') {
        const t = micT();
        if (t) t.enabled = !t.enabled;
        renderInbar();
        if (inCallView()) renderMain();
      } else if (a === 'mode') {
        pipMode = pipMode === 'face' ? 'list' : 'face';
        try {
          pipWin.resizeTo(pipMode === 'face' ? 340 : 220, pipMode === 'face' ? 280 : Math.min(80 + callList().length * 34, 400));
        } catch (err) {}
      } else if (a === 'close') {
        pipWin.close();
        return;
      } else if (a === 'leave') {
        leaveCall();
        return;
      }
      renderPip();
    });
    pipWin.addEventListener('pagehide', () => {
      pipWin = null;
      if (V.view === 'call') renderMain();
    });
    renderPip();
    renderMain();
  } else smallWindow();
}
async function joinCall(video, s = X, vc = V.vc) {
  if (s?.dm) {
    s = FR.get(s.uid);
    vc = 'dm';
  }
  if (!me || !s?.prof) {
    toast('接続の準備中…');
    return;
  }
  if (C.srv === s && C.vc === vc) return open(ctxOfSrv(s), 'call', vc);
  if (C.local) leaveCall();
  /* a microphone that never answers must not block the button: a later press starts over */
  if (C.joining && Date.now() - C.joining < 5000) return;
  const turn = (C.joining = Date.now() + Math.random()),
    old = () => C.joining !== turn;
  const slow = setTimeout(
    () => !old() && toast('マイクの許可を待っています。出てこないときは、もう一度「通話」を押してね'),
    6000,
  );
  let got = null;
  try {
    $('#ring').hidden = true;
    C.cvid = !!video;
    try {
      tone = tone || new AudioContext();
      tone.resume();
    } catch (e) {}
    if (C.test) {
      C.test.getTracks().forEach(t => t.stop());
      C.test = null;
    }
    try {
      got = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: video ? camAsk({ ideal: C.face }) : false,
        ...(P.mic
          ? { audio: { deviceId: { ideal: P.mic }, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }
          : {}),
      });
    } catch (e) {
      if (video) {
        try {
          got = await navigator.mediaDevices.getUserMedia({ audio: true });
          toast('カメラが使えないので声だけで入りました');
        } catch (e2) {}
      }
      if (!got && !old()) {
        toast('マイクを使えませんでした（ブラウザの許可を確認してね）');
        return;
      }
    }
    if (old()) {
      got?.getTracks().forEach(t => t.stop());
      return;
    }
    C.local = got;
    C.srv = s;
    C.vc = vc;
    C.sent = new Set();
    C.remotes = {};
    C.wait = {};
    C.re = {};
    C.pk = {};
    C.hold = {};
    C.altN = {};
    C.altW = {};
    C.altC = {};
    C.keep = new Map();
    MINI.on = true;
    FOCUS.u = null;
    if (TOUCH) newTone();
    sayCv(s);
    const mt = micT();
    if (mt)
      mt.onended = () => {
        if (C.local && micT() === mt) {
          toast('マイクが止まったので、つなぎ直します');
          rejoin();
        }
      };
    C.camTrack = C.local.getVideoTracks()[0] || null;
    s.prof.set(p => ({ ...p, inCall: vc })).catch(() => {}); // not awaited: a sleeping device at the other end can hold it up
    callChanged();
    applyTheme();
    applySink();
    track('call');
    beep(523, 2);
    open(ctxOfSrv(s), 'call', vc);
    if (s.pair) dmRing(s);
  } finally {
    clearTimeout(slow);
    if (!old()) C.joining = false;
  }
}
/* a phone can keep the sound of an earlier call half alive, so every new call starts with fresh parts */
const TOUCH = isIOS || matchMedia('(pointer:coarse)').matches;
const camAsk = f => ({
  width: { ideal: LITE ? 320 : 640 },
  height: { ideal: LITE ? 180 : 360 },
  frameRate: { ideal: LITE ? 15 : 30 },
  ...(TOUCH ? { facingMode: f } : {}),
});
/* front <-> back camera. Phones open one camera at a time, so the old one is closed first and reopened if the other fails */
async function flipCam() {
  const old = C.camTrack,
    l = C.local;
  if (!old || !l || C.flip) return;
  C.flip = true;
  const from = C.face,
    to = from === 'user' ? 'environment' : 'user',
    on = old.enabled;
  const get = async f => (await navigator.mediaDevices.getUserMedia({ video: camAsk(f) })).getVideoTracks()[0];
  try {
    old.stop();
    let nt = null;
    try {
      nt = await get({ exact: to });
      C.face = to;
    } catch (e) {
      try {
        nt = await get({ ideal: from });
        toast('もう片方のカメラを使えませんでした');
      } catch (e2) {
        toast('カメラを使えませんでした。「つなぎ直す」を押してください');
      }
    }
    if (!nt) return;
    if (C.local !== l) {
      nt.stop();
      return;
    }
    nt.enabled = on;
    C.camTrack = nt;
    if (!C.screen) {
      await camPut(old, nt);
    }
  } finally {
    C.flip = false;
    if (inCallView()) renderMain();
    renderPip();
  }
}
async function rejoin() {
  const s = C.srv,
    vc = C.vc,
    v = C.cvid;
  if (!s || C.joining) return;
  const snd = sndOff(true);
  leaveCall();
  await new Promise(r => setTimeout(r, 500));
  C.altNow = Date.now(); // pressing this means something is wrong: do not wait long for the usual way
  await joinCall(v, s, vc);
  if (snd) sndOn(snd);
}
function leaveCall() {
  if (!C.local) return;
  const s = C.srv,
    t = [...C.sent];
  try {
    if (t.length) s.room.removeStream(C.local, { target: t });
  } catch (e) {}
  if (C.screen) {
    C.screen.getTracks().forEach(x => x.stop());
    C.screen = null;
    C.camTrack?.stop();
  }
  const mx = C.mix;
  C.local.getTracks().forEach(x => x.stop());
  C.local = null;
  if (mx) {
    mx.raw.getTracks().forEach(x => x.stop());
    sndOff();
  }
  C.srv = null;
  C.vc = null;
  C.camTrack = null;
  C.remotes = {};
  nvStop();
  altEndAll();
  C.sent = new Set();
  C.an = {};
  C.talk = {};
  syncAudio();
  if (TOUCH && tone) {
    const t = tone;
    tone = null;
    setTimeout(() => t.close().catch(() => {}), 50);
  }
  if (pipWin) {
    try {
      pipWin.close();
    } catch (e) {}
    pipWin = null;
  }
  closeFloat();
  closeBig();
  applyTheme(); // the falling decorations rest during a call
  syncMini();
  sayCv(s);
  s.prof.set(p => ({ ...p, inCall: false })).catch(() => {});
  renderSide();
  dmStatus();
  if (V.view === 'call') renderMain();
}
/* without a camera there is no picture to exchange, so everyone is sent the whole stream anew */
function resendAll() {
  altEndAll();
  for (const p of callPeers()) {
    C.re[p] = 0;
    resend(p);
  }
}
async function swapPic(a, b) {
  const l = C.local;
  if (a) l.removeTrack(a);
  if (b) l.addTrack(b);
  if (a && b) {
    altSwap(a, b);
    await C.srv.room.replaceTrack(a, b, { target: callPeers() }).catch(() => {});
  } else resendAll();
  if (inCallView()) renderMain();
  renderPip();
}
function showScreen(got) {
  const st = got.getVideoTracks()[0];
  st.contentHint = 'motion'; // games: smooth rather than sharp
  C.screen = got;
  st.onended = () => {
    if (C.screen === got) toggleScreen();
  };
  return swapPic(C.camTrack, st);
}
/* The screen that was being shown before an update. The Windows app shows the same one again by itself;
   browsers always want to be asked by a press. */
const scrNow = () => (C.screen ? (PC && C.screen.getVideoTracks()[0]?.getSettings().deviceId) || 'ask' : '');
async function scrBack(id) {
  const l = C.local;
  if (!id || !l || C.screen || C.pick) return;
  if (PC && /^(screen|window):\d+:\d+$/.test(id)) {
    C.pick = true;
    let got = null;
    try {
      got = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop',
            chromeMediaSourceId: id,
            maxWidth: LITE ? 1280 : 1920,
            maxHeight: LITE ? 720 : 1080,
            maxFrameRate: LITE ? 15 : 30,
          },
        },
      });
    } catch (e) {}
    C.pick = false;
    if (got && C.local !== l) return got.getTracks().forEach(x => x.stop());
    if (got) {
      await showScreen(got);
      return toast('画面共有も続けています');
    }
  }
  pop(
    '画面共有が止まっています',
    '<p style="margin-top:0">更新で止まりました。押すと、もう一度見せられます。</p><button class="wb go" data-act="scrAgain">画面共有を続ける</button>',
    'scr',
  );
}
async function toggleScreen() {
  const l = C.local;
  if (!l || C.pick) return;
  if (C.screen) {
    const st = C.screen.getVideoTracks()[0];
    C.screen.getTracks().forEach(x => x.stop());
    C.screen = null;
    return swapPic(st, C.camTrack);
  }
  let got;
  C.pick = true;
  try {
    // larger than full HD only makes the computer and the line slower
    got = await navigator.mediaDevices.getDisplayMedia({
      video: LITE ? scrAsk() : { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 30, max: 60 } },
      audio: false,
    });
  } catch (e) {
    return;
  } finally {
    C.pick = false;
  }
  const st = got.getVideoTracks()[0];
  if (C.local !== l || !st) return got.getTracks().forEach(x => x.stop()); // left the call meanwhile
  await showScreen(got);
}

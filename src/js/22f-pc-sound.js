/* ---------- the computer's own sound in a call ----------
   While it is on, what is sent (the audio track in C.local) is the voice and the computer's sound mixed.
   C.mix.raw keeps the microphone alone, so switching the mic off silences only the voice.
   The friends' voices must never go back to them: the Windows app takes every sound except its own,
   and a browser that cannot leave its own sound out is refused. */
const micT = () => (C.mix ? C.mix.raw : C.local)?.getAudioTracks()[0];
const micS = () => (C.mix ? C.mix.raw : C.local);
const canSnd = () => !TOUCH && !!navigator.mediaDevices?.getDisplayMedia;
const sndVol = () => (Number.isFinite(P.sndv) ? Math.max(0, Math.min(100, P.sndv)) : 50);
const sndGain = () => (sndVol() / 50) ** 1.5 * 0.6; // half way sits a little under a voice
function toggleSnd() {
  if (!C.local || C.pick) return;
  if (C.mix) {
    sndOff();
    return toast('パソコンの音を止めました');
  }
  if (!PC) return tbSound();
  if (!PC.sound) return toast('先にパソコンアプリを新しくしてね。自動で新しい版が届くので、「更新する」が出たら押してください');
  PC.sound(); // the app comes back to tbSound, with leave to start without asking which screen
}
async function tbSound(back) {
  const l = C.local;
  if (!l || C.pick || C.mix) return;
  C.pick = true;
  let got = null;
  const own = !PC && !!navigator.mediaDevices.getSupportedConstraints().restrictOwnAudio;
  try {
    got = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        ...(own ? { restrictOwnAudio: true } : {}),
      },
      systemAudio: 'include',
      selfBrowserSurface: 'exclude',
    });
  } catch (e) {
    if (PC) toast('パソコンの音を取れませんでした');
  }
  C.pick = false;
  if (!got) return;
  const stop = m => {
    got.getTracks().forEach(t => t.stop());
    if (m) toast(m);
  };
  if (C.local !== l || C.mix) return stop();
  const t = got.getAudioTracks()[0],
    v = got.getVideoTracks()[0];
  if (!t) return stop('音が入っていませんでした。選ぶ画面で「音声も共有する」をONにしてね');
  if (!PC && !own && v?.getSettings().displaySurface !== 'browser')
    return stop('このブラウザだと友達の声が友達に返ってしまうので止めました。タブを選ぶか、パソコンアプリを使ってね');
  if (PC) v?.stop(); // a browser stops the sound together with the picture, the app does not
  if (await sndOn(got)) toast(back === true ? 'パソコンの音も続けています' : 'パソコンの音が友達にも聞こえます');
}
async function sndOn(got) {
  const l = C.local,
    mic = l?.getAudioTracks()[0],
    t = got.getAudioTracks()[0];
  if (!l || C.mix || t?.readyState !== 'live') {
    got.getTracks().forEach(x => x.stop());
    return false;
  }
  let ctx;
  try {
    ctx = new AudioContext({ sampleRate: 48000, sinkId: { type: 'none' } }); // goes on when headphones are pulled out
  } catch (e) {
    ctx = new AudioContext();
  }
  await Promise.race([ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 1500))]);
  if (ctx.state !== 'running' || C.local !== l || C.mix || l.getAudioTracks()[0] !== mic) {
    ctx.close().catch(() => {});
    got.getTracks().forEach(x => x.stop());
    if (C.local === l) toast('パソコンの音を流せませんでした。もう一度押してみてね');
    return false;
  }
  const out = ctx.createMediaStreamDestination(),
    lim = ctx.createDynamicsCompressor(),
    g = ctx.createGain();
  // both loud at once must not crackle
  lim.threshold.value = -3;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.002;
  lim.release.value = 0.1;
  lim.connect(out);
  g.gain.value = sndGain();
  ctx
    .createMediaStreamSource(new MediaStream([t]))
    .connect(g)
    .connect(lim);
  const mt = out.stream.getAudioTracks()[0];
  mt.contentHint = 'music';
  const m = { ctx, g, lim, got, out: mt, raw: new MediaStream(mic ? [mic] : []), src: null };
  C.mix = m;
  sndMic();
  t.onended = () => {
    if (C.mix !== m) return;
    sndOff();
    toast('パソコンの音が止まりました');
  };
  await sndSwap(mic, mt);
  sndDraw();
  return true;
}
/* the voice goes into the mix; again after the mic has been changed */
function sndMic() {
  const m = C.mix;
  m.src?.disconnect();
  m.src = m.raw.getAudioTracks().length ? m.ctx.createMediaStreamSource(new MediaStream(m.raw.getAudioTracks())) : null;
  m.src?.connect(m.lim);
}
async function sndSwap(a, b) {
  const l = C.local;
  if (a) l.removeTrack(a);
  if (b) l.addTrack(b);
  if (a && b) {
    altSwap(a, b);
    const target = callPeers();
    if (target.length) await C.srv.room.replaceTrack(a, b, { target }).catch(() => {});
  } else resendAll();
  tuneSnd();
}
/* keep: hand the sound over instead of stopping it (joining again) */
function sndOff(keep) {
  const m = C.mix;
  if (!m) return null;
  const mic = m.raw.getAudioTracks()[0];
  C.mix = null;
  m.got.getTracks().forEach(t => {
    t.onended = null;
    if (!keep) t.stop();
  });
  const end = () => {
    m.out.stop();
    m.ctx.close().catch(() => {});
  };
  if (C.local) sndSwap(m.out, mic).then(end, end);
  else end();
  sndDraw();
  return keep ? m.got : null;
}
function sndDraw() {
  if (inCallView()) renderMain();
  renderInbar();
  renderPip();
}
/* music needs more room on the line than a voice */
function tuneSnd() {
  const s = C.srv;
  if (!C.local || !s?.room) return;
  const ps = s.room.getPeers(),
    r = C.mix ? (LITE ? 48e3 : 96e3) : 0;
  for (const p of callPeers())
    for (const pc of [ps[p]?.connection, ALT.get(p)?.pc])
      for (const q of pc?.getSenders?.() || []) {
        if (q.track?.kind !== 'audio') continue;
        try {
          const o = q.getParameters(),
            e = o.encodings?.[0];
          if (!e || (e.maxBitrate || 0) === r) continue;
          if (r) e.maxBitrate = r;
          else delete e.maxBitrate;
          q.setParameters(o).catch(() => {});
        } catch (x) {}
      }
}
setInterval(() => {
  if (!C.mix) return;
  if (C.mix.ctx.state !== 'running') C.mix.ctx.resume().catch(() => {});
  tuneSnd();
}, 3000);
const sndHTML = () =>
  C.mix
    ? `<div style="flex-basis:100%"><label class="vol"><span>パソコンの音の大きさ</span><input type="range" min="0" max="100" step="5" value="${sndVol()}" id="sndVol"><b>${sndVol()}%</b></label></div>`
    : '';
document.addEventListener('input', e => {
  if (e.target.id !== 'sndVol') return;
  P.sndv = +e.target.value;
  e.target.parentNode.querySelector('b').textContent = P.sndv + '%';
  if (C.mix) C.mix.g.gain.value = sndGain();
});
document.addEventListener('change', e => e.target.id === 'sndVol' && saveP());
if (PC) window.tbSound = tbSound;

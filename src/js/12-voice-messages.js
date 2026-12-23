/* ---------- voice messages ---------- */
const R0 = { rec: null };
const recType = () =>
  ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find(t =>
    window.MediaRecorder?.isTypeSupported(t),
  );
async function recStart() {
  if (R0.rec || !me) return;
  if (!window.MediaRecorder || !recType()) {
    toast('このブラウザでは録音できません');
    return;
  }
  let st,
    own = false;
  try {
    const m = C.local?.getAudioTracks()[0];
    if (m?.readyState === 'live') {
      st = new MediaStream([m.clone()]);
      st.getTracks()[0].enabled = true;
    } else
      st = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
  } catch (e) {
    toast('マイクを使えませんでした（ブラウザの許可を確認してください）');
    return;
  }
  const r = new MediaRecorder(st, { mimeType: recType(), audioBitsPerSecond: 32000 }),
    ch = [];
  R0.rec = r;
  R0.at = Date.now();
  R0.x = X;
  R0.ch = V.ch;
  R0.send = false;
  r.ondataavailable = e => {
    if (e.data.size) ch.push(e.data);
  };
  r.onstop = () => {
    st.getTracks().forEach(t => t.stop());
    clearInterval(R0.t);
    const sec = Math.round((Date.now() - R0.at) / 1000),
      x = R0.x,
      go = R0.send;
    R0.rec = null;
    recBar();
    if (!go) return;
    if (Date.now() - R0.at < 700) {
      toast('短すぎます。もう少し長く話してください');
      return;
    }
    const type = r.mimeType.split(';')[0];
    sendFiles([new File(ch, 'ボイスメッセージ.' + (type === 'audio/mp4' ? 'm4a' : type.slice(6)), { type })], {
      x,
      ch: R0.ch,
      voice: Math.max(1, sec),
    });
  };
  r.start(500);
  R0.t = setInterval(() => {
    recBar();
    if (Date.now() - R0.at > 60e3) recStop(true);
  }, 250);
  recBar();
}
function recStop(send) {
  if (!R0.rec) return;
  R0.send = send;
  if (R0.rec.state !== 'inactive') R0.rec.stop();
}
function recBar() {
  const e = $('#recbar');
  if (!e) return;
  e.hidden = !R0.rec;
  if (R0.rec) e.querySelector('b').textContent = `● 録音中 ${Math.floor((Date.now() - R0.at) / 1000)}秒（60秒まで）`;
}
/* a voice message to a friend who is away waits in the letter box, and is removed once they have it */
const fKey = (x, fid) => {
  const c = x.dm && boxOf(x, 'file');
  return c ? bkKeys(c + ':' + fid) : null;
};
async function voicePut(x, fid, blob) {
  const p = fKey(x, fid);
  if (!p || blob.size > 700000) return;
  try {
    const k = await p,
      iv = crypto.getRandomValues(new Uint8Array(12));
    await bkCall(
      'PUT',
      k,
      cat(
        iv,
        new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, new Uint8Array(await blob.arrayBuffer()))),
      ),
      true,
    );
  } catch (e) {}
}
async function voiceGet(x, m) {
  const p = fKey(x, m.fid);
  if (!p || F.urls[m.fid]) return;
  try {
    const k = await p,
      r = await bkCall('GET', k);
    if (!r.ok) return;
    const b = new Uint8Array(await r.arrayBuffer()),
      t = AUD.test(m.type) ? m.type : 'audio/mp4',
      f = new Blob([await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k.key, b.slice(12))], { type: t });
    await idb.put(m.fid, f);
    haveFile(m.fid, f);
    bkCall('DELETE', k).catch(() => {});
  } catch (e) {}
}

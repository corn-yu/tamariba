/* ---------- a spare line for calls ----------
   Voices normally travel over the connection that already carries the messages. On some phones or networks sound and picture never
   start there although messages arrive. Then a second connection is made for the call alone, agreed over our own messages ('md').
   First try: any route; after that only through the relay. The one with the smaller id makes the offer. */
const ALT = new Map(); // peer -> {pc, k, st, ok, at, n}
let altTurnAt = 0;
const pcOf = p => (ALT.get(p)?.ok ? ALT.get(p).pc : C.srv?.room.getPeers()[p]?.connection);
const altSay = (s, p, d) => s.A.md?.send(d, { target: p }).catch(() => {});
function altEnd(p) {
  const a = ALT.get(p);
  if (!a) return;
  ALT.delete(p);
  if (a.ok) {
    delete C.remotes[p];
    C.sent?.delete(p); // back to the usual way until another one stands
  }
  a.pc.onicecandidate = a.pc.ontrack = a.pc.onconnectionstatechange = null;
  try {
    a.pc.close();
  } catch (e) {}
}
const altEndAll = () => [...ALT.keys()].forEach(altEnd);
/* the relay's login */
async function altTurn() {
  if (turnOk(TURN) || Date.now() - altTurnAt < 60e3) return;
  altTurnAt = Date.now();
  const t = await getTurn();
  if (t) TURN = t;
}
async function altMake(s, p, k, n) {
  await Promise.race([altTurn(), new Promise(r => setTimeout(r, 3000))]);
  if (C.srv !== s || !C.local) return null;
  const relay = iceOf(TURN);
  if (HIDDEN && !relay.length) return null;
  altEnd(p);
  const pc = new RTCPeerConnection({
      iceServers: relay,
      bundlePolicy: 'max-bundle',
    }),
    a = { pc, k, st: new MediaStream(), ok: false, at: Date.now(), n, q: [] };
  ALT.set(p, a);
  const cur = () => ALT.get(p) === a;
  pc.onicecandidate = e => e.candidate && cur() && altSay(s, p, { k, c: e.candidate.toJSON() });
  pc.ontrack = e => {
    if (!cur()) return;
    a.st
      .getTracks()
      .filter(t => t.kind === e.track.kind)
      .forEach(t => a.st.removeTrack(t));
    a.st.addTrack(e.track);
    altUse(p, a);
  };
  pc.onconnectionstatechange = () => {
    if (!cur()) return;
    if (pc.connectionState === 'connected') altUse(p, a);
    else if (pc.connectionState === 'failed') {
      altEnd(p);
      callChanged();
    }
  };
  return a;
}
function altUse(p, a) {
  if (a.pc.connectionState !== 'connected' || !a.st.getAudioTracks().length || !C.local) return;
  a.ok = true;
  C.remotes[p] = new MediaStream(a.st.getTracks());
  delete C.wait[p];
  callChanged();
  // no need to send everything twice
  setTimeout(() => {
    if (ALT.get(p) !== a || !C.local) return;
    try {
      C.srv.room.removeStream(C.local, { target: [p] });
    } catch (e) {}
  }, 3000);
}
const altTracks = a => {
  for (const t of C.local.getTracks()) if (!a.pc.getSenders().some(q => q.track === t)) a.pc.addTrack(t, C.local);
};
async function altOffer(s, p) {
  const n = (C.altN[p] = (C.altN[p] || 0) + 1),
    a = await altMake(s, p, rnd(10), n);
  if (!a) return;
  try {
    altTracks(a);
    // a friend may have a camera while we have none
    if (!C.local.getVideoTracks().length) a.pc.addTransceiver('video', { direction: 'recvonly' });
    await a.pc.setLocalDescription(await a.pc.createOffer());
    altSay(s, p, { k: a.k, o: a.pc.localDescription.sdp, n });
  } catch (e) {
    altEnd(p);
  }
}
async function onAlt(s, d, c) {
  const p = c.peerId;
  if (!d || typeof d !== 'object' || C.srv !== s || !C.local || !callPeers().includes(p)) return;
  if (d.w === 1) return altStart(s, p);
  if (typeof d.k !== 'string' || d.k.length > 20) return;
  try {
    if (typeof d.o === 'string' && d.o.length < 60000) {
      if (s.pid < p) return; // it is our place to offer
      const early = (C.altC[d.k] = C.altC[d.k] || []),
        a = await altMake(s, p, d.k, d.n > 1 ? 2 : 1);
      if (!a) return;
      await a.pc.setRemoteDescription({ type: 'offer', sdp: d.o });
      altTracks(a);
      await a.pc.setLocalDescription(await a.pc.createAnswer());
      altSay(s, p, { k: d.k, a: a.pc.localDescription.sdp });
      a.rd = true;
      for (const i of early.splice(0)) await a.pc.addIceCandidate(i).catch(() => {});
      return;
    }
    const a = ALT.get(p);
    if (typeof d.a === 'string' && d.a.length < 60000 && a?.k === d.k && a.pc.signalingState === 'have-local-offer') {
      await a.pc.setRemoteDescription({ type: 'answer', sdp: d.a });
      a.rd = true;
      for (const i of (C.altC[d.k] || []).splice(0)) await a.pc.addIceCandidate(i).catch(() => {});
    } else if (d.c && typeof d.c === 'object' && JSON.stringify(d.c).length < 2000) {
      if (a?.k === d.k && a.rd) await a.pc.addIceCandidate(d.c).catch(() => {});
      else {
        const l = (C.altC[d.k] = C.altC[d.k] || []);
        if (l.length < 60) l.push(d.c);
      }
    }
  } catch (e) {}
}
/* either side may ask for it; the offer always comes from the same one */
function altStart(s, p) {
  const a = ALT.get(p);
  if (a && Date.now() - a.at < 12e3) return;
  if ((C.altN[p] || 0) >= 6) return;
  clog('nothing heard: spare line ' + (a ? a.pc.connectionState : 'new'));
  if (s.pid < p) altOffer(s, p);
  else altSay(s, p, { w: 1 });
}
/* sound is arriving when the count of audio packets grows, whatever the connection claims */
async function altWatch() {
  const s = C.srv;
  if (!C.local || !s || C.altBusy) return;
  C.altBusy = true;
  try {
    for (const p of callPeers()) {
      if (nvOf(p)) {
        // heard over the near relay: nothing is missing
        delete C.altW[p];
        continue;
      }
      let n = 0;
      try {
        (await pcOf(p)?.getStats())?.forEach(r => {
          if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.packetsReceived || 0;
        });
      } catch (e) {}
      if (C.srv !== s || !C.local) return;
      const w = (C.altW[p] = C.altW[p] || { n: 0, at: Date.now() });
      if (n > w.n) w.at = Date.now();
      w.n = n;
      const wait = C.altNow ? 2500 : 4500;
      if (Date.now() - w.at < wait) continue;
      // neither way brings anything: drop the whole connection, it is made anew within seconds
      if (!w.cut && Date.now() - w.at > 25e3) {
        w.cut = true;
        // only if really nothing gets through: somebody without a microphone is silent too
        const pc = s.room.getPeers()[p]?.connection,
          off = await Promise.race([s.room.ping(p).then(() => false), new Promise(r => setTimeout(() => r(true), 8000))]).catch(
            () => false,
          );
        if (off && C.srv === s && C.local && pc && pc === s.room.getPeers()[p]?.connection) {
          clog('call line is dead');
          w.at = Date.now();
          w.n = 0;
          altEnd(p);
          pc.close();
          continue;
        }
      }
      if (ALT.get(p)?.ok && Date.now() - ALT.get(p).at > 12e3) altEnd(p);
      altStart(s, p);
    }
  } finally {
    C.altBusy = false;
  }
}
setInterval(altWatch, 1000);
/* microphone, camera and screen changes go to the spare lines too */
function altSwap(old, nt) {
  for (const a of ALT.values())
    a.pc
      .getSenders()
      .find(q => q.track === old)
      ?.replaceTrack(nt)
      .catch(() => {});
}

/* ---------- calls inside a DM ---------- */
const callSrv = x => (x?.dm ? FR.get(x.uid) : x);
const ctxOfSrv = s => (s?.pair ? getDM(s.pair, true) : s);
const callTitle = () => (C.srv.pair ? nameOf(C.srv.pair) + ' との通話' : vcName(C.srv, C.vc));
let ringT = 0;
function ringShow(html, sec) {
  const r = $('#ring');
  r.innerHTML = html;
  r.hidden = false;
  clearTimeout(r.t);
  clearInterval(ringT);
  let n = 0,
    song = !!muOfId(MU.call);
  if (song)
    muRing('call').then(ok => {
      song = ok;
      if (!ok) beep(523, 3);
      else if (r.hidden) muHush();
    });
  else beep(523, 3);
  clearInterval(r.w);
  r.w = setInterval(() => {
    if (!r.hidden) return;
    clearInterval(r.w);
    if (muRk === 'call') muHush();
  }, 200);
  ringT = setInterval(() => {
    if (r.hidden || ++n > sec / 3) return clearInterval(ringT);
    if (!song) beep(523, 3);
  }, 3000);
  r.t = setTimeout(() => (r.hidden = true), sec * 1000);
}
function dmCall() {
  const s = FR.get(X.uid);
  if (!s) {
    toast('友達になると通話できます');
    return;
  }
  go('call', 'dm');
}
/* friend is already in: join quietly; otherwise ring them, and leave a note for when they are away */
function dmRing(s, again) {
  const x = ctxOfSrv(s);
  if (!again && Date.now() - (C.again || 0) < 20e3) return; // back after an update
  if (!again && inCallUsers(s, 'dm').some(u => u === s.pair)) return;
  s.A.gather?.send({ vc: 'dm' }).catch(() => {});
  if (!again || Date.now() - (x.rgAt || 0) > 60e3) {
    x.rgAt = Date.now();
    post({ kind: 'system', text: `${P.name} が通話をかけました` }, x);
  }
}

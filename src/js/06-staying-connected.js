/* ---------- staying connected ----------
   After a phone sleeps or changes network, its sockets can look open although nothing gets through any more, and friends
   then stay "offline" for minutes. Coming back replaces the sockets, and the list of who is here is re-read from the rooms. */
const LK = { hid: 0, kick: 0, seen: Date.now() };
const lkWait = () => Date.now() - LK.seen < 25e3;
function kick() {
  if (Date.now() - LK.kick < 12e3 || navigator.onLine === false) return;
  LK.kick = Date.now();
  window.dispatchEvent(new Event('offline'));
  setTimeout(() => window.dispatchEvent(new Event('online')), 60);
}
function recount() {
  for (const s of links()) {
    if (!s.room || !me) continue;
    let u;
    try {
      u = s.room.getUsers();
    } catch (e) {
      continue;
    }
    const now = new Set(
      Object.keys(u).filter(i => i !== me && (!s.pair || i === s.pair) && !isBan(s, i) && u[i].peerIds?.length),
    );
    if (now.size === s.online.size && [...now].every(i => s.online.has(i))) continue;
    for (const i of [...s.online]) if (!now.has(i)) s.online.delete(i);
    for (const i of now) s.online.add(i);
    refresh(s);
  }
}
function back(gap) {
  LK.seen = Date.now();
  if (gap > 10e3) kick();
  recount();
  if (X) {
    renderSide();
    dmStatus();
  }
  setTimeout(() => {
    if (X) {
      renderSide();
      dmStatus();
    }
  }, 25500);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) LK.hid = Date.now();
  else back(Date.now() - (LK.hid || Date.now()));
});
window.addEventListener('pageshow', e => {
  if (e.persisted) back(60e3);
});
let lkT = Date.now(),
  lone = 0;
setInterval(() => {
  const n = Date.now(),
    gap = n - lkT;
  lkT = n;
  // the Windows app sits in the corner unseen, but must hear of calls: it reconnects while hidden, too
  const away = document.hidden && !PC;
  if (gap > 20e3 && !away) back(gap);
  recount();
  /* open for a while and nobody at all can be seen: try fresh sockets now and then */
  const known = P.friends.length > 0 || [...S.values()].some(s => Object.keys(s.D.people).length > 1),
    any = links().some(s => s.online.size);
  if (away || !known || any) lone = n;
  else if (n - lone > 40e3 && n - LK.kick > 90e3) kick();
}, 3000);

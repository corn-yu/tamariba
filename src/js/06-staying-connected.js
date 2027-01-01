/* ---------- staying connected ----------
   After a phone sleeps or changes network, its sockets can look open although nothing gets through any more, and friends
   then stay "offline" for minutes. Coming back replaces the sockets, and the list of who is here is re-read from the rooms. */
const LK = { hid: 0, kick: 0, seen: Date.now() };
const lkWait = () => Date.now() - LK.seen < 25e3;
function kick() {
  if (Date.now() - LK.kick < 12e3 || navigator.onLine === false) return;
  LK.kick = Date.now();
  clog('connect anew');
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
    clog((s.pair ? 'friend' : 'room') + ' online ' + now.size);
    refresh(s);
  }
}
/* Phones stop the app as soon as another one is opened. The lines to friends die meanwhile, but still look connected afterwards:
   nothing arrives, and the friends' new tries are turned away because "there is a line already". So ask each line for an answer;
   one that stays silent is dropped, and made anew within seconds. In a call the call itself looks after its line. */
const asking = new Set();
async function askLine(s, p, ms) {
  const pc = s.room?.getPeers()[p]?.connection;
  if (!pc || asking.has(pc)) return true;
  asking.add(pc);
  try {
    const ok = await Promise.race([
      s.room.ping(p).then(
        () => true,
        () => false,
      ),
      new Promise(r => setTimeout(() => r(false), ms)),
    ]);
    if (ok) {
      markHeard(s, p);
      return true;
    }
    if ((C.srv === s && C.local) || document.hidden || s.room.getPeers()[p]?.connection !== pc) return true;
    clog('line is dead');
    pc.close();
    return false;
  } finally {
    asking.delete(pc);
  }
}
async function askLines(ms) {
  const l = [];
  for (const s of links()) if (s.room) for (const p of Object.keys(s.room.getPeers())) l.push(askLine(s, p, ms));
  if ((await Promise.all(l)).every(Boolean)) return;
  recount();
  if (Date.now() - LK.kick > 8e3) {
    LK.kick = 0;
    kick();
  }
}
setInterval(() => !document.hidden && askLines(9000), 40e3);
/* Everyone who shares something with us says so at least every 15 s (06b), and a ping counts too. While the app is open, a peer
   that has been silent longer has probably died without a word: nothing arrives, yet the line still looks connected. Ask it for a
   sign, and if none comes, drop it and make it anew. This is what catches "the app is open but nothing comes". */
const LH = new Map();
function markHeard(s, p) {
  let h = LH.get(s);
  if (!h) LH.set(s, (h = new Map()));
  if (h.size > 400) h.clear();
  h.set(p, Date.now());
}
setInterval(() => {
  if (document.hidden || !me) return;
  const now = Date.now();
  for (const s of links()) {
    if (!s.room) continue;
    let peers;
    try {
      peers = Object.entries(s.room.getPeers());
    } catch (e) {
      continue;
    }
    for (const [p, i] of peers) {
      if (!i?.userId || i.userId === me) continue;
      const t = LH.get(s)?.get(p);
      if (t === undefined) {
        markHeard(s, p);
        continue;
      }
      if (now - t > 20e3)
        askLine(s, p, 6000).then(ok => {
          if (ok) return;
          recount();
          if (Date.now() - LK.kick > 8e3) {
            LK.kick = 0;
            kick();
          }
        });
    }
  }
}, 5e3);
function back(gap) {
  LK.seen = Date.now();
  if (gap > 10e3) kick();
  if (gap > 2500) {
    clog('back after ' + Math.round(gap / 1000) + ' s');
    askLines(3500);
  }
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
/* Everybody gone at once: often it is our own network, and a line that dies behind a Wi-Fi which stays up is not reported by anyone.
   The library then tries again ever more rarely. So look every few seconds, and connect anew the moment something gets through. */
let lost = false,
  had = false;
const netAlive = () =>
  fetch('version.json?n=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(4000) }).then(
    r => r.ok,
    () => false,
  );
async function lookOut() {
  if (lost || location.protocol === 'file:') return;
  lost = true;
  const from = Date.now();
  try {
    while (!links().some(s => s.online.size)) {
      if (await netAlive()) {
        LK.kick = 0;
        return kick();
      }
      await new Promise(r => setTimeout(r, Date.now() - from < 600e3 ? 2500 : 15e3));
    }
  } finally {
    lost = false;
  }
}
setInterval(() => {
  const any = links().some(s => s.online.size);
  if (was.on) {
    /* started anew while somebody was here, and now nobody is found: connect again, and then once more from the beginning */
    const t = Date.now() - was.at;
    if (any || t > 90e3) was.on = 0;
    else if (t > 20e3 && was.on === 1) {
      was.on = 2;
      LK.kick = 0;
      kick();
    } else if (t > 45e3 && was.on === 2 && !was.again && !C.joining) {
      was.on = 0;
      netAlive().then(ok => {
        if (!ok || links().some(s => s.online.size)) return;
        clog('nobody after the restart: once more');
        try {
          sessionStorage[BACK] = JSON.stringify({ ...placeNow(), was: 2 });
        } catch (e) {}
        location.reload();
      });
    }
  }
  if (had && !any) {
    lookOut();
    goneAt = Date.now();
  } else if (any) goneAt = 0;
  had = any;
  /* Still nobody after three minutes: do once what helps when everything else is stuck, start anew. Only while nobody is using it. */
  if (
    !goneAt ||
    Date.now() - goneAt < 180e3 ||
    Date.now() - touched < 60e3 ||
    C.local ||
    C.joining ||
    location.protocol === 'file:'
  )
    return;
  if ([...document.querySelectorAll('audio,video')].some(e => !e.paused)) return;
  goneAt = 0;
  netAlive().then(ok => ok && !C.local && reloadApp());
}, 1000);
const was = { on: 0, at: 0, again: false };
let goneAt = 0,
  touched = Date.now();
for (const e of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'pointermove'])
  document.addEventListener(e, () => (touched = Date.now()), { capture: true, passive: true });
let lkT = Date.now(),
  lone = Date.now(); // not 0: that cut the very first connection short, three seconds after every start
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

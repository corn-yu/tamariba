/* ---------- connect ---------- */
/* Nobody ever learns another person's network address: every connection runs through the relay, friends and own devices included.
   There is no setting for it, and the gate below holds for the library too, whatever it asks for. Without the relay nothing
   connects, rather than quietly going direct. */
const HIDDEN = true;
let TURN = null;
try {
  localStorage.removeItem('tamariba:hide');
  TURN = JSON.parse(localStorage.getItem('tamariba:turn') || 'null');
} catch (e) {}
/* A short diary of how connecting went, for finding out why it did not: times and states only, no names, addresses or messages.
   Stays on this device until somebody copies it. */
let CL = [];
try {
  CL = JSON.parse(sessionStorage['tamariba-log'] || '[]');
} catch (e) {}
function clog(t) {
  CL.push([Date.now(), String(t).slice(0, 90)]);
  if (CL.length > 160) CL.splice(0, CL.length - 160);
  try {
    sessionStorage['tamariba-log'] = JSON.stringify(CL);
  } catch (e) {}
}
clog('---- start ' + (performance.getEntriesByType?.('navigation')[0]?.type || '') + ' turn:' + !!TURN);
if (window.WebSocket) {
  const W = window.WebSocket;
  let n = 0;
  window.WebSocket = class extends W {
    constructor(u, ...a) {
      super(u, ...a);
      if (/workers\.dev/.test(u)) return;
      this.addEventListener('open', () => {
        this.tbOpen = true;
        clog('meet ' + ++n);
      });
      this.addEventListener('close', e => this.tbOpen && clog('meet ' + --n + ' closed ' + e.code));
    }
  };
}
if (HIDDEN && window.RTCPeerConnection) {
  const R = window.RTCPeerConnection,
    shut = c => ({ ...c, iceServers: iceOf(TURN), iceTransportPolicy: 'relay' });
  window.RTCPeerConnection = class extends R {
    constructor(c, ...a) {
      super(shut(c), ...a);
      const n = (window.__pcN = (window.__pcN || 0) + 1);
      this.addEventListener('connectionstatechange', () => clog('line ' + n + ' ' + this.connectionState));
      this.addEventListener('icecandidateerror', e => e.errorCode !== 701 && clog('line ' + n + ' relay error ' + e.errorCode));
    }
    setConfiguration(c) {
      super.setConfiguration(shut(c));
    }
  };
}
const turnOk = t => t && [t.h, t.u, t.p].every(v => typeof v === 'string' && v && v.length < 300);
async function getTurn() {
  try {
    const r = await fetch(PUSH_URL + 'turn');
    if (!r.ok) return null;
    const t = await r.json();
    if (!turnOk(t)) return null;
    for (const k of ['h', 'u', 'p']) t[k] = t[k].trim();
    return t;
  } catch (e) {
    return null;
  }
}
const iceOf = t =>
  turnOk(t)
    ? [{ urls: ['udp', 'tcp'].map(x => `turn:${t.h.replace(/^turns?:/, '')}?transport=${x}`), username: t.u, credential: t.p }]
    : [];
/* The relay is the only route there is. Its address goes out together with the offer: sent on its own it could cross with the answer, get
   lost, and leave the two waiting for good. */
const ONCE = HIDDEN ? { trickleIce: false } : {};
const joinP2P = (code, secret) => {
  const T = window.Trystero;
  return T.joinRoom({ appId: 'tamariba-gamers-hangout-v1', password: secret, identity: IDN, ...ONCE, use: [T.scale()] }, code);
};
/* An offer nobody answered would block every later change (and leave a call silent): take it back so it is made again. */
const stuck = new WeakMap();
setInterval(() => {
  const now = Date.now();
  for (const s of links())
    for (const [p, i] of Object.entries(s.room?.getPeers?.() || {})) {
      const pc = i.connection;
      if (!pc || pc.connectionState !== 'connected') continue;
      if (pc.signalingState !== 'have-local-offer') {
        stuck.delete(pc);
        continue;
      }
      const t = stuck.get(pc) || now;
      stuck.set(pc, t);
      if (now - t > (s.pid < p ? 6500 : 4500)) {
        stuck.delete(pc);
        pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
      }
    }
}, 1500);
const hideCard = () =>
  '<div class="card" id="hdCard"><h3>IPアドレス（ネット上の住所）</h3><p style="margin:0"><b>友達にも、だれにも見えません。</b></p><p class="mute" style="margin-bottom:0">つながるときは、いつも中継を通ります。そのぶん、通話が0.5秒くらい遅れることがあります。</p></div>';
const safeText = () =>
  `<h4>安心してほしいこと</h4><ul class="insl"><li>本名・メール・電話番号は聞きません。ニックネームだけで使えます。</li><li>メッセージと通話は、暗号化して友達の機種とやりとりします。間に入る中継も、中身は読めません。</li><li>IPアドレス（だいたいの地域がわかることがある番号）は、友達にも、だれにも見えません。</li><li>ネットに預ける分は、鍵をかけてから送ります。預かる側は中身を読めません。</li><li>広告や、行動を追いかけるしくみはありません。</li><li>中のプログラムは全部公開しています。<a href="https://github.com/corn-yu/tamariba" target="_blank" rel="noopener noreferrer">見る</a></li></ul>
  <h4>知っておいてほしいこと</h4><ul class="insl"><li>IPアドレスは、ふつうのサイトと同じように、中継やGitHub、Google、Cloudflareなどのサービスには伝わります。</li><li>友達が見た画面や、受け取ったメッセージは、友達の機種に残ります。</li><li>招待リンクを持っている人は、だれでも入れます。知らない人に送らないでね。</li><li>Windowsアプリの自動計測は、ONにした人だけです。いちばん前のソフトの名前を見ます。</li><li>文字の形の読み込みや、つなぐ手伝い、通知に、GoogleやCloudflareなどのサービスを使います。</li><li>個人が作ったアプリです。自動の検査は受けていますが、専門家の検査は受けていません。</li></ul>`;
/* The relay's login can be renewed, and without it nothing connects at all: look for it soon after the start, and again until it is there. */
async function relayRenew() {
  const t = await getTurn();
  if (!t) return void setTimeout(relayRenew, 20e3);
  if (JSON.stringify(t) === JSON.stringify(TURN)) return;
  TURN = t;
  lsSet('tamariba:turn', t);
  // the rooms already opened still hold the old one
  if (P.name && !C.local && ![...S.values(), ...FR.values()].some(s => s.online.size)) location.reload();
}
if (HIDDEN) setTimeout(relayRenew, 4000);
/* Our identity is a key kept in the profile, so that it can be backed up. Older profiles used one locked inside the browser. */
let IDN = null,
  idP = null;
const getId = () =>
  (idP =
    idP ||
    (async () => {
      const T = window.Trystero;
      if (P.idk) IDN = await T.importUserIdentity(P.idk);
      else {
        let old = P.me;
        if (!old && P.name && !P.nw) {
          try {
            const r = T.joinRoom(
              { appId: 'tamariba-gamers-hangout-v1', password: rnd(20), ...ONCE, use: [T.scale()] },
              'b' + rnd(14),
            );
            old = (await r.getSelf()).userId;
            r.leave().catch(() => {});
          } catch (e) {}
        }
        const id = await T.createUserIdentity();
        P.idk = T.exportUserIdentity(id);
        IDN = await T.importUserIdentity(P.idk);
        if (old && old !== IDN.userId) {
          for (const k of storeKeys()) {
            const v = localStorage.getItem(k);
            if (v && v.includes(old))
              try {
                localStorage.setItem(k, v.replaceAll(old, IDN.userId));
              } catch (e) {}
          }
          P.moved = true;
        }
      }
      P.me = me = IDN.userId;
      P.num = await numOf(P.me);
      saveP();
    })());
const storeKeys = () => [...P.rooms.map(r => 'tamariba:' + r.code), ...P.dms.map(u => 'tamariba:dm:' + u)];
/* a friend's own link holds only the two of us, so a new id there is that same friend after a change of number */
function friendMoved(s, uid) {
  const old = s.pair,
    f = P.friends.find(f => f.uid === old);
  if (!f || uid === me || uid === old || FR.has(uid)) return false;
  s.online.delete(old);
  const x = DM.get(old),
    y = DM.get(uid);
  f.uid = uid;
  delete f.num;
  s.pair = uid;
  FR.delete(old);
  FR.set(uid, s);
  if (x) {
    const d = JSON.parse(JSON.stringify(x.D).replaceAll(old, uid));
    if (y) {
      Object.assign(d.msgs, y.D.msgs);
      DM.delete(uid);
      clearTimeout(y.saveT);
      y.dirty = false;
    }
    try {
      localStorage.removeItem(keyOf(x));
    } catch (e) {}
    DM.delete(old);
    x.uid = uid;
    x.D = d;
    DM.set(uid, x);
    save(x);
    if (X === x || X === y) open(x);
  }
  P.dms = [...new Set(P.dms.map(u => (u === old ? uid : u)))];
  for (const o of [P.tk, direct])
    if (o[old]) {
      o[uid] = o[uid] || o[old];
      delete o[old];
    }
  delete P.reqs[uid];
  delete f.box;
  saveP();
  saveSubs();
  pushState();
  setTimeout(postBox, 500);
  return true;
}
function setNet(s, t) {
  if (s.net !== t) clog((s.pair ? 'friend: ' : 'room: ') + t);
  s.net = t;
  if (X === s) {
    const e = $('#netTxt');
    if (e) e.textContent = t;
  }
}
function makeSrv(info) {
  const s = {
    info,
    D: loadD('tamariba:' + info.code),
    room: null,
    prof: null,
    A: {},
    online: new Set(),
    cv: new Map(),
    net: 'つないでいます…',
    last: { view: 'chat', ch: 'general' },
    drafts: {},
  };
  S.set(info.code, s);
  return s;
}
async function connect(s) {
  const T = window.Trystero;
  if (!T) {
    setNet(s, '部品の読み込みに失敗しました');
    return;
  }
  await getId();
  if (!links().includes(s)) return;
  const A = s.A;
  let room, prof;
  try {
    room = joinP2P(s.info.code, s.info.secret, !!s.pair);
  } catch (e) {
    setNet(s, '接続できませんでした');
    return;
  }
  s.room = room;
  room.onError(e => {
    clog('error ' + e?.code + (s.pair ? ' friend' : ' room'));
    if (e && e.code === 'relay-failed' && !s.online.size) setNet(s, '接続サーバーに届きません（ネットを確認）');
    else if (e && e.code === 'peer-connect-failed' && !s.online.size && HIDDEN)
      relayWorks().then(ok => {
        if (s.online.size) return;
        if (ok)
          setNet(
            s,
            s.pair
              ? '友達のネットが切れているかも。戻ったら自動でつながります'
              : 'つながらない人がいます。戻ったら自動でつながります',
          );
        else setNet(s, '自分の回線から中継につながりません。ちがうWi-Fiや回線で試してみてね');
      });
  });
  prof = s.prof = room.makeUserState(
    'prof',
    { name: P.name, inCall: false, typing: null, v: APP_VER, eq: cleanEq(P.g?.eq), nb: P.nobell ? 1 : 0 },
    { maxBytes: 1000 },
  );
  if (X === s) setX(s);
  for (const k of [
    'sync',
    'put',
    'poke',
    'gather',
    'file',
    'freq',
    'dm',
    'psub',
    'game',
    'cv',
    'icon',
    'sfx',
    'rt',
    'vis',
    'bell',
    'md',
    'chk',
    'nv',
  ])
    A[k] = room.makeAction(k);
  setupFiles(s);
  A.dm.onMessage((d, c) => onDM(d, c.userId));
  A.game.onMessage((d, c) => onGame(d, c.userId));
  A.icon.onMessage((d, c) => takeIcon(d, c.userId));
  A.sfx.onMessage((d, c) => onSfx(s, d, c.userId));
  // older versions ask here for a direct route: always no
  A.rt.onMessage((d, c) => d?.o && A.rt.send({ k: d.k, x: 1 }, { target: c.peerId }).catch(() => {}));
  A.nv.onMessage((d, c) => onNv(s, d, c));
  A.chk.onMessage((d, c) => onEven(s, d, c));
  A.md.onMessage((d, c) => onAlt(s, d, c));
  s.vis = new Map();
  A.vis.onMessage((d, c) => {
    if (!d || typeof d !== 'object') return;
    if (d.v === 0 || d.v === 1) s.vis.set(c.peerId, d.v);
    if (typeof d.a === 'string' && d.a.length < 60) {
      if (ACK.size > 300) ACK.clear();
      ACK.add(c.userId + '|' + d.a);
    }
  });
  A.cv.onMessage((d, c) => {
    if (!d || typeof d !== 'object') return;
    const vc = idOk(d.vc) ? d.vc : null,
      old = s.cv.get(c.peerId);
    s.cv.set(c.peerId, vc);
    s.cm = s.cm || new Map();
    if (Number.isInteger(d.cm) && d.cm >= 0 && d.cm <= 4) s.cm.set(c.peerId, d.cm);
    else s.cm.delete(c.peerId);
    s.lt = s.lt || new Set();
    if (d.lt) s.lt.add(c.peerId);
    else s.lt.delete(c.peerId);
    if (C.srv === s) {
      if (old !== vc && vc !== C.vc) {
        delete C.remotes[c.peerId];
        delete C.hold[c.peerId];
        altEnd(c.peerId);
      }
      if (d.need && vc === C.vc && C.local) resend(c.peerId);
      callChanged();
    }
    if (old !== vc) {
      if (callSrv(X) === s) {
        renderSide();
        dmStatus();
        if (V.view === 'call' && !inCallView()) renderMain();
      }
      renderRail();
    }
  });
  room.onPeerJoin(c => sayCv(s, c.peerId), { replay: true });
  room.onPeerLeave(c => {
    const kept = C.srv === s && nvKeep(s, c);
    s.cv.delete(c.peerId);
    s.cm?.delete(c.peerId);
    if (C.srv === s) {
      altEnd(c.peerId);
      if (kept) C.remotes[c.peerId] = kept;
      else delete C.remotes[c.peerId];
      callChanged();
    }
  });
  A.psub.onMessage((d, c) => {
    takeDirect(d, c.userId);
    setNt(c.userId, d && d.off ? 'off' : 'on');
  });
  if (!s.pair) {
    A.sync.onMessage((d, c) => {
      if (isBan(s, c.userId) || !d || typeof d !== 'object') return;
      /* a member's copy may bring news from a manager, but not changes of the member's own */
      if (metaOf(s).admins.length && !isAdm(s, c.userId)) {
        const keep = (col, f) => {
            if (d[col] && typeof d[col] === 'object')
              d = { ...d, [col]: Object.fromEntries(Object.entries(d[col]).filter(([k, i]) => f(i, k))) };
          },
          o = metaOf(s).admins;
        keep('meta', i => o.includes(i?.by) && okMeta(s, i.by, i));
        keep('chans', (i, k) => {
          const h = s.D.chans[k];
          return (
            o.includes(i?.ed || i?.by) ||
            (!!h && JSON.stringify([i?.name, !!i?.hid, !!i?.deleted]) === JSON.stringify([h.name, !!h.hid, !!h.deleted]))
          );
        });
      }
      mergeAll(s, d);
    });
    A.put.onMessage((d, c) => {
      if (!d || typeof d !== 'object' || isBan(s, c.userId)) return;
      if (d.col === 'meta' && !okMeta(s, c.userId, d.item)) return;
      if (d.col === 'chans') {
        const m = metaOf(s);
        if (m.admins.length && !m.admins.includes(c.userId)) return;
      }
      if (d.col === 'msgs' && d.item && d.item.by !== c.userId) {
        const o = s.D.msgs[d.item.id];
        if (d.item.deleted) {
          if (!isAdm(s, c.userId) || !o) return;
        } else if (o) d = { ...d, item: { ...o, u: d.item.u, react: d.item.react } };
      }
      if (d.col === 'games') {
        if (takeGames(s, d.item)) {
          save(s);
          refresh(s);
        }
        return;
      }
      if (
        !COLS.includes(d.col) ||
        (d.col === 'plays' && !okPlays(c.userId, d.item)) ||
        (d.col === 'cups' && !okCups(s, c.userId, d.item)) ||
        (['shop', 'buys'].includes(d.col) && !okStall(s, c.userId, d.col, d.item)) ||
        (['scores', 'raid'].includes(d.col) && d.item?.by !== c.userId) ||
        (d.col === 'pet' &&
          !['name', 'hat', 'kind'].includes(d.item?.id) &&
          (d.item?.by !== c.userId || d.item?.id !== 'pt' + c.userId))
      )
        return;
      const isNew = !s.D[d.col][d.item?.id];
      if (mergeItem(s, d.col, d.item)) {
        if (d.col === 'msgs') trim(s);
        save(s);
        refresh(s);
        if (isNew && d.col === 'msgs' && !d.item.deleted && d.item.kind !== 'system') {
          notify(d.item, s);
          if (d.item.kind === 'fx' && X === s) playFx(d.item.fx);
        }
      }
    });
  }
  A.poke.onMessage((d, c) => {
    if (d && d.to === me && !P.block.includes(c.userId)) {
      toast(nameOf(c.userId, s) + ' につつかれた！');
      beep(880, 3);
      document.body.classList.remove('shake');
      void document.body.offsetWidth;
      document.body.classList.add('shake');
      setTimeout(() => document.body.classList.remove('shake'), 1100);
    }
  });
  A.bell.onMessage((d, c) => (s.pair ? onBell(s, d, c) : onBellAll(s, d, c)));
  if (s.pair)
    A.gather.onMessage((d, c) => {
      if (c.userId !== s.pair || P.block.includes(c.userId) || C.srv === s) return;
      const n = nameOf(s.pair);
      ringShow(
        `<b style="flex:1">${esc(n)} から通話です</b><button class="go" data-act="dmAns" data-id="${esc(s.pair)}">声で出る</button><button data-act="dmAns" data-v="1" data-id="${esc(s.pair)}">カメラで出る</button><button data-act="closeRing">出ない</button>`,
        30,
      );
      if (P.notif && document.hidden && swReg)
        swReg
          .showNotification(n + ' から通話です', {
            body: 'タップして開く',
            icon: 'icon-192.png',
            badge: 'badge.png',
            tag: 'tamariba-call',
            renotify: true,
            data: { key: 'tamariba:dm:' + s.pair, ch: 'dm' },
          })
          .catch(() => {});
    });
  else
    A.gather.onMessage((d, c) => {
      const vc = idOk(d && d.vc) ? d.vc : 'voice';
      if (C.srv === s && C.vc === vc) return;
      beep(523, 3);
      const r = $('#ring');
      r.innerHTML = `<b style="flex:1">${esc(nameOf(c.userId, s))} が「${esc(s.info.title)}」の ${esc(vcName(s, vc))} に集合をかけています！</b><button class="go" data-act="joinCall" data-srv="${esc(s.info.code)}" data-vc="${esc(vc)}">通話に入る</button><button data-act="closeRing">あとで</button>`;
      r.hidden = false;
      clearTimeout(r.t);
      r.t = setTimeout(() => (r.hidden = true), 40000);
    });
  room.onUserJoin(
    c => {
      if (c.userId === me || c.userId === P.me) {
        if (!s.pair) A.sync.send(payload(s), { target: c.peerId }).catch(() => {});
        return;
      }
      if (s.pair && c.userId !== s.pair && !friendMoved(s, c.userId)) return;
      if (!s.pair && isBan(s, c.userId)) {
        A.sync.send({ meta: s.D.meta }, { target: c.peerId }).catch(() => {});
        cutBan(s);
        return;
      }
      s.online.add(c.userId);
      setNet(s, 'オンライン');
      A.vis.send({ v: document.hidden ? 0 : 1 }, { target: c.peerId }).catch(() => {});
      if (!s.pair) A.sync.send(payload(s), { target: c.peerId }).catch(() => {});
      dmSyncTo(s, c.userId, c.peerId);
      sendSub(s, c.userId, c.peerId);
      sendIcon(s, c.peerId);
      redrawVer();
      if (C.srv === s) syncStreams();
      refresh(s);
    },
    { replay: true },
  );
  room.onUserLeave(c => {
    if (c.userId === me) return;
    if (!room.getUsers()[c.userId]) s.online.delete(c.userId);
    if (C.srv === s) callChanged();
    refresh(s);
  });
  prof.onChange(
    (v, c) => {
      if (c && (c.self || c.userId === me) && C.srv === s && C.local && vcOf(v) !== C.vc)
        setTimeout(() => {
          if (C.srv === s && C.local) prof.set(p => ({ ...p, inCall: C.vc })).catch(() => {});
        }, 300);
      if (!c || c.self || c.userId === me) return;
      const uid = c.userId;
      let look = false;
      if (v && typeof v.name === 'string') {
        const p = {
          name: str(v.name, 24) || '名無し',
          seen: Date.now(),
          eq: cleanEq(v.eq),
          ...(cleanMu(s.D.people[uid]?.mu).length ? { mu: s.D.people[uid].mu } : {}),
        };
        const o = s.D.people[uid];
        look = !o || o.name !== p.name || JSON.stringify(cleanEq(o.eq)) !== JSON.stringify(p.eq);
        s.D.people[uid] = p;
        save(s);
        const x = DM.get(uid);
        if (x && x.D.people[uid]?.name !== p.name) {
          x.D.people[uid] = { ...x.D.people[uid], ...p };
          save(x);
        }
        takeProf(s, uid, v);
      }
      if (C.srv === s) callChanged();
      else if (X === s && V.view === 'call') renderMain();
      if (X === s || X?.dm) renderSide();
      renderRail();
      if (look && V.view === 'chat') renderChatList();
      renderTyping();
      redrawVer();
      {
        const q = cleanSc(v?.sc);
        if (q && JSON.stringify(P.fs?.[uid]) !== JSON.stringify(q)) {
          (P.fs = P.fs || {})[uid] = q;
          saveP();
        }
      }
      if (v && typeof v.nt === 'string') {
        setNt(uid, v.nt);
        dmStatus();
      }
    },
    { replay: true },
  );
  room.onPeerStream(
    (st, c) => {
      if (C.srv !== s) return;
      const take = () => {
        if (C.srv !== s) return;
        const t = st.getTracks().filter(t => t.readyState === 'live');
        if (!t.length || ALT.get(c.peerId)?.ok) return;
        C.remotes[c.peerId] = new MediaStream(t);
        delete C.wait[c.peerId];
        callChanged();
      };
      st.onaddtrack = () => setTimeout(take, 50);
      take();
    },
    { replay: true },
  );
  try {
    const self = await room.getSelf();
    me = self.userId;
    s.pid = self.peerId;
    s.D.people[me] = { name: P.name, seen: Date.now(), eq: cleanEq(P.g?.eq) };
    save(s);
  } catch (e) {
    setNet(s, '本人確認に失敗しました');
    return;
  }
  if (!links().includes(s)) return;
  if (s.info.mk && !s.pair && !s.D.meta.adm)
    put('meta', { id: 'adm', by: me, own: me, at: Date.now(), admins: [me], ban: [], lock: true }, s);
  prof
    .set(p => ({
      ...p,
      name: P.name,
      v: APP_VER,
      nt: myNt(),
      sc: P.g?.best || null,
      mu: muOf(s),
      ...(cleanSta(P.st) ? { sta: cleanSta(P.st) } : {}),
      eq: cleanEq(P.g?.eq),
    }))
    .catch(() => {});
  if (s.net === 'つないでいます…') setNet(s, 'オンライン');
  refresh(s);
  cloudGet(s.pair ? DM.get(s.pair) : s);
  if (mySub) shareSub();
}
const peersOf = (s, uid) => s?.room?.getUsers()?.[uid]?.peerIds || [];
const vcOf = p => (p && p.inCall ? (p.inCall === true ? 'voice' : String(p.inCall)) : null);
/* [device, person] for everyone in a voice channel; versions before 2026.12.22-7 only say it once per person */
const callDevs = (s = C.srv, vc = C.vc) => {
  if (!s?.room) return [];
  const all = s.prof?.getAll() || {};
  const now = s.room.getPeers(),
    keep = C.srv === s && C.keep ? C.keep : new Map();
  return Object.entries(now)
    .map(([p, i]) => [p, i.userId, s.cv.has(p) ? s.cv.get(p) : keep.has(p) ? C.vc : i.userId === me ? null : vcOf(all[i.userId])])
    .concat([...keep].filter(([p]) => !now[p]).map(([p, k]) => [p, k.uid, C.vc]))
    .filter(e => e[1] && e[2] && (vc === '*' || e[2] === vc));
};
const inCallUsers = (s = C.srv, vc = C.vc) => [...new Set(callDevs(s, vc).map(e => e[1]))];
const callPeers = () => callDevs().map(e => e[0]);
const sayCv = (s, target, need) =>
  s.A.cv
    ?.send(
      {
        vc: C.srv === s && C.local ? C.vc : null,
        ...(C.srv === s && C.local ? { cm: camSt() } : {}),
        ...(LITE ? { lt: 1 } : {}),
        ...(need ? { need: 1 } : {}),
      },
      target ? { target } : undefined,
    )
    .catch(() => {});
const whoOf = k => (k === 'me' ? me : C.srv?.room.getPeers()[k]?.userId || '');
const callName = k => (k === 'me' ? P.name || 'あなた' : nameOf(whoOf(k), C.srv));
const callTag = k => (k === 'me' ? '（あなた）' : whoOf(k) === me ? '（自分の別の機種）' : '');
function resend(p) {
  if (Date.now() - (C.re[p] || 0) < 4000) return;
  C.re[p] = Date.now();
  const s = C.srv,
    l = C.local;
  try {
    s.room.removeStream(l, { target: [p] });
  } catch (e) {}
  setTimeout(() => {
    if (C.srv === s && C.local === l && callPeers().includes(p)) {
      C.sent.add(p);
      s.room.addStream(l, { target: [p] }).catch(() => {});
    }
  }, 400);
}
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const canNotif = () => 'Notification' in window && window.isSecureContext;
function msgPreview(m) {
  return m.kind === 'letter'
    ? '手紙' + (giftOk(m.gift) ? '（プレゼント付き）' : '')
    : m.kind === 'file' && +m.voice
      ? 'ボイスメッセージ（' + Math.min(60, +m.voice | 0) + '秒）'
      : m.kind === 'file'
        ? 'ファイル「' + str(m.name, 40) + '」'
        : m.kind === 'dice'
          ? 'サイコロをふった'
          : m.kind === 'stamp'
            ? 'スタンプ「' + str(m.text, 20) + '」'
            : str(m.text, 80);
}
function notify(m, x) {
  if (m.by !== me && !x.dm) ackMsg(m);
  if (m.by === me || (!x.dm && isBan(x, m.by)) || (!x.dm && (+m.at || 0) < Date.now() - 5 * 60e3)) return;
  const focused = !document.hidden && document.hasFocus();
  if (X === x && V.view === 'chat' && V.ch === m.ch && focused) return;
  const call = meant(m);
  if (isMu(x, m.ch) && !call) return;
  ping(call);
  const who = nameOf(m.by, x) + (call ? ' があなたを呼んでいます' : ''),
    where = x.dm ? 'ダイレクトメッセージ' : `${x.info.title} #${chans(x).find(c => c.id === m.ch)?.name || ''}`;
  if (!document.hidden) toast(`${who}（${where}）：${msgPreview(m)}`);
  if (P.notif && !focused && canNotif() && Notification.permission === 'granted') {
    if (swReg) {
      const tag = keyOf(x) + m.ch;
      swReg
        .getNotifications({ tag })
        .catch(() => [])
        .then(l => {
          if (l.some(n => n.data?.id === m.id)) return;
          return swReg.showNotification(`${who}（${where}）`, {
            body: msgPreview(m),
            icon: 'icon-192.png',
            badge: 'badge.png',
            tag,
            renotify: true,
            data: { key: keyOf(x), ch: m.ch, id: m.id },
          });
        })
        .catch(() => {});
      return;
    }
    try {
      const n = new Notification(`${who}（${where}）`, { body: msgPreview(m), tag: keyOf(x) + m.ch, renotify: true });
      n.onclick = () => {
        try {
          window.focus();
        } catch (e) {}
        open(x, 'chat', m.ch);
        n.close();
      };
    } catch (e) {}
  }
}
const totalUn = x => chans(x).reduce((n, c) => n + unread(c.id, x), 0);
function updateTitle() {
  let n = 0,
    o = 0;
  for (const x of [...S.values(), ...DM.values()]) {
    const u = totalUn(x);
    n += u;
    if (!(x === X && V.view === 'chat')) o += u;
  }
  document.title = (n ? `(${n > 99 ? '99+' : n}) ` : '') + 'たまり場';
  document.body.classList.toggle('un', o > 0);
}

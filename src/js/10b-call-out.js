/* ---------- calling a friend over: a sound that goes on until someone stops it, or one big notice ----------
   App open: the sound and a full-screen notice come over the direct connection.
   App closed: a web app cannot play a sound then, so notifications are sent again and again instead.
   Only friends can do this, it ends by itself after two minutes, and it can be switched off in the settings. */
const BELL_MAX = 120e3,
  BELL_REST = 20e3,
  BELL_PUSH = 6e3;
let bellOut = null, // what we are sending: {id, u, loop, x, t, pushAt, seen}
  bellIn = null; // what is ringing here: {id, u, loop, at}
const bellDone = new Map(); // id or friend -> when it was stopped here

/* --- the one who calls --- */
function bellPop() {
  if (!X?.dm || !FR.has(X.uid)) {
    toast('友達になると呼べます');
    return;
  }
  const n = esc(nameOf(X.uid));
  pop(
    `${n} を呼ぶ`,
    `<label class="fl2">ひとこと（なくてもOK）<input id="belTx" maxlength="40" placeholder="例：ゲームやろ！" autocomplete="off"></label>
    <button class="wb go" data-act="bellGo" data-v="1">止めるまで鳴らす</button><p class="mute" style="margin:4px 2px 14px">相手かあなたが止めるまで、音が鳴ります（最長2分）。</p>
    <button class="wb" data-act="bellGo">でっかい通知を1回</button><p class="mute" style="margin:4px 2px 0">相手の画面いっぱいに出ます。相手がアプリを閉じているときは、どちらもスマホの通知で知らせます。</p>`,
    'bell',
  );
}
const bellTo = (u, d) => {
  const s = FR.get(u);
  return s?.A?.bell?.send(d).catch(() => {});
};
async function bellGo(loop) {
  const u = X.uid,
    x = X,
    text = str($('#belTx')?.value || '', 40).trim();
  if (bellOut) bellStop();
  evStop();
  if (P.fnb?.[u]) {
    toast(nameOf(u) + ' は呼び出しをオフにしています');
    return;
  }
  if (cleanMu(x.D.people[u]?.mu).includes('dm')) {
    toast(nameOf(u) + ' はこのDMの通知を切っています');
    return;
  }
  if (loop && Date.now() - (bellDone.get('to' + u) || 0) < BELL_REST) {
    toast('さっき止められたばかりです。少し待ってね');
    return;
  }
  if (!subOf(u, x)?.tk) await readBox(u).catch(() => {});
  if (!routes(u).length && !subOf(u, x)?.tk) {
    toast('いまは届きません。相手がアプリを閉じていて、通知もオンになっていません');
    return;
  }
  popX();
  bellOut = { id: rnd(10), u, loop, x: text, t: Date.now(), pushAt: 0, seen: false };
  post({ kind: 'system', text: `${P.name} が呼び出しました${text ? '：' + text : ''}`, quiet: true }, x);
  bellTo(u, { k: 'start', id: bellOut.id, loop: loop ? 1 : 0, x: text });
  showBellOut();
  bellTick();
}
async function bellPush(o) {
  const x = getDM(o.u, true),
    r = subOf(o.u, x);
  if (!r?.tk) return false;
  const msg = {
    f: me,
    n: P.name,
    dm: true,
    tk: r.tk,
    i: o.id + '-' + Date.now().toString(36),
    b: o.x || 'たまり場で呼んでいます',
    bell: 1,
    o: o.id,
    loop: o.loop,
    at: Date.now(),
  };
  const all = await Promise.all([r, ...(r.more || [])].map(q => pushTo(o.u, q, msg)));
  return all.some(c => c >= 200 && c < 300);
}
/* every second: over the direct connection while they look at the app, by notification otherwise */
function bellTick() {
  const o = bellOut;
  if (!o) return;
  const now = Date.now(),
    on = looking(o.u, getDM(o.u, true));
  if (now - o.t > (o.loop ? BELL_MAX : 9e3)) {
    bellStop(o.loop ? '返事がなかったので止めました' : o.seen || o.pushed ? '' : '届いたか分かりませんでした');
    return;
  }
  // someone who has just opened the app hears the rest there
  if (o.loop && on && !o.seen) bellTo(o.u, { k: 'start', id: o.id, loop: 1, x: o.x });
  const due = o.loop ? now - o.pushAt > BELL_PUSH : !o.pushAt;
  if (due && !(o.seen && on === 2) && (on !== 2 || now - o.t > 3e3)) {
    o.pushAt = now;
    bellPush(o).then(ok => {
      if (ok) o.pushed = true;
      if (bellOut === o) showBellOut();
    });
  }
  showBellOut();
}
setInterval(bellTick, 1000);
function bellStop(say) {
  const o = bellOut;
  if (!o) return;
  bellOut = null;
  if (o.loop) bellTo(o.u, { k: 'stop', id: o.id });
  $('#bellOut').hidden = true;
  if (say) toast(say);
}
function showBellOut() {
  const o = bellOut,
    e = $('#bellOut');
  if (!o) return;
  const st =
    o.seen && (!o.loop || looking(o.u, getDM(o.u, true)) === 2)
      ? o.loop
        ? '鳴っています'
        : '相手の画面に出ました'
      : o.pushed
        ? '通知を送っています'
        : '呼んでいます…';
  const h = `<b>${esc(nameOf(o.u))}</b><span>${st}</span>${o.loop ? '<button data-act="bellStop">止める</button>' : ''}`;
  if (e.__h !== h) {
    e.innerHTML = h;
    e.__h = h;
  }
  e.hidden = false;
}

/* --- the one who is called --- */
function onBell(s, d, c) {
  if (c.userId !== s.pair || !d || typeof d !== 'object' || !idOk(d.id)) return;
  const u = s.pair,
    x = getDM(u, true);
  if (d.k === 'start') {
    if (P.block.includes(u)) return;
    if (bellIn?.id === d.id) {
      if (!document.hidden) bellTo(u, { k: 'got', id: d.id });
      return;
    }
    if (bellDone.has(d.id)) {
      bellTo(u, { k: 'stop', id: d.id });
      return;
    }
    if (P.nobell || isMu(x, 'dm')) {
      bellTo(u, { k: 'no', id: d.id });
      return;
    }
    if (d.loop && Date.now() - (bellDone.get(u) || 0) < BELL_REST) {
      bellTo(u, { k: 'no', id: d.id, w: 1 });
      return;
    }
    bellShow(u, d.id, d.loop === 1, str(d.x, 40));
    if (!document.hidden) bellTo(u, { k: 'got', id: d.id });
  } else if (d.k === 'stop') {
    if (bellIn?.id === d.id) bellHide();
    bellDone.set(d.id, Date.now());
    if (bellOut?.id === d.id) {
      bellDone.set('to' + u, Date.now());
      bellOut.loop = false; // already stopped over there
      bellStop(nameOf(u) + ' が止めました');
      bellTo(u, { k: 'stop', id: d.id }); // and on their other devices
    }
  } else if (bellOut?.id === d.id) {
    if (d.k === 'got') {
      bellOut.seen = true;
      showBellOut();
    } else if (d.k === 'no')
      bellStop(d.w ? 'さっき止められたばかりです。少し待ってね' : nameOf(u) + ' は呼び出しをオフにしています');
  }
}
let bellSnd = 0;
/* two tones like an alarm clock, louder than the usual sounds */
function bellSound() {
  try {
    tone = tone || new AudioContext();
    if (tone.state !== 'running') tone.resume().catch(() => {});
    const t = tone.currentTime + 0.02;
    for (let i = 0; i < 6; i++) {
      const o = tone.createOscillator(),
        g = tone.createGain();
      o.type = 'square';
      o.frequency.value = i % 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, t + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.45, t + i * 0.16 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 0.15);
      o.connect(g).connect(tone.destination);
      o.start(t + i * 0.16);
      o.stop(t + i * 0.16 + 0.16);
    }
  } catch (e) {}
  navigator.vibrate?.([400, 150, 400]);
}
function bellShow(u, id, loop, text, s, vc) {
  bellIn = { id, u, loop, at: Date.now(), s, vc };
  if (PC) {
    PC.attention();
    if (P.notif && (document.hidden || !document.hasFocus()))
      PC.notify(nameOf(u, s) + (s ? ' がみんなを呼んでいます！' : ' が呼んでいます！'), {
        body: text || '押して開く',
        tag: 'bell',
      });
  }
  const e = $('#bell');
  e.innerHTML = `<div class="belb"><div class="beli" style="background:${colorOf(u)}">${esc([...nameOf(u, s)][0] || '?')}</div><h2>${esc(nameOf(u, s))}</h2><p>${s ? `が「${esc(s.info.title)}」のみんなを呼んでいます！` : 'が呼んでいます！'}${text ? '<br>「' + esc(text) + '」' : ''}</p>
    <button class="belx" data-act="bellOff">${loop ? '止める' : '閉じる'}</button>${vc ? '<button class="go" data-act="bellJoin" style="margin-bottom:12px">通話に入る</button>' : ''}<button data-act="bellChat">チャットを開く</button></div>`;
  e.hidden = false;
  e.classList.toggle('loop', loop);
  clearInterval(bellSnd);
  let song = !!muOfId(MU.bell);
  if (song)
    muRing('bell').then(ok => {
      song = ok;
      if (bellIn?.id !== id) ok && muHush();
      else if (!ok) bellSound();
    });
  else bellSound();
  navigator.vibrate?.([400, 150, 400]);
  bellSnd = setInterval(() => {
    if (!bellIn) return;
    const n = Date.now() - bellIn.at;
    if (loop ? n > BELL_MAX : n > 15e3) return bellHide();
    if (song) {
      if (!loop && n > 8e3 && muRk === 'bell') muHush();
      if (loop) navigator.vibrate?.([400, 150, 400]);
    } else if (loop || n < 3e3) bellSound();
  }, 1500);
}
function bellHide() {
  bellIn = null;
  if (muRk === 'bell') muHush();
  clearInterval(bellSnd);
  navigator.vibrate?.(0);
  $('#bell').hidden = true;
  $('#bell').innerHTML = '';
}
/* stopped by touching the notification: the answer goes out as soon as we are connected */
function bellDrop(id) {
  bellDone.set(id, Date.now());
  if (bellIn?.id === id) bellOff();
  for (const [u, s] of FR) if (s.online?.size) bellTo(u, { k: 'stop', id });
  for (const s of S.values()) evTell(s, { k: 'stop', id });
}
/* stopped by the one who is called */
function bellOff(chat) {
  const i = bellIn;
  if (!i) return;
  bellHide();
  bellDone.set(i.id, Date.now());
  if (i.s) {
    bellDone.set('ev' + i.u, Date.now());
    evTell(i.s, { k: 'stop', id: i.id });
    if (chat) open(i.s, 'chat', homeCh(i.s));
    return i;
  }
  if (i.loop) bellDone.set(i.u, Date.now());
  bellTo(i.u, { k: i.loop ? 'stop' : 'got', id: i.id });
  if (chat) open(getDM(i.u, true), 'chat', 'dm');
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && bellIn)
    bellIn.s ? evTell(bellIn.s, { k: 'got', id: bellIn.id }, bellIn.u) : bellTo(bellIn.u, { k: 'got', id: bellIn.id });
});
addEventListener('pagehide', () => evOut?.loop && evTell(evOut.s, { k: 'stop', id: evOut.id }));
addEventListener('pagehide', () => bellOut?.loop && bellTo(bellOut.u, { k: 'stop', id: bellOut.id }));
/* tell friends whether they may call us like this */
function shareBell() {
  for (const s of FR.values()) s.prof?.set(p => ({ ...p, nb: P.nobell ? 1 : 0 })).catch(() => {});
}
setInterval(() => {
  for (const [u, s] of FR) {
    const p = s.prof?.getAll?.()[u];
    if (!p || !s.online.has(u) || (p.nb !== 0 && p.nb !== 1)) continue;
    P.fnb = P.fnb || {};
    if (!!P.fnb[u] !== !!p.nb) {
      P.fnb[u] = p.nb;
      saveP();
    }
  }
}, 5000);

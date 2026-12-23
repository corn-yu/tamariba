/* ---------- mini games ----------
   Matches: whoever starts one is the host. Players send moves to the host, the host sends back the whole state. */
const GM = {
  esc: {
    n: 'ひみつの脱出',
    min: 2,
    max: 6,
    coop: 1,
    u: '部屋 脱出した',
    d: 'ヒントが全員に分かれている脱出ゲーム。伝え合ってドアの番号を当てよう',
  },
  wolf: { n: 'ワードウルフ', min: 3, max: 8, d: 'ひとりだけお題が違う！ 会話でオオカミを見つけよう（通話しながらがおすすめ）' },
  siri: { n: 'しりとり', min: 2, max: 8, d: '時間内に答えよう。2回失敗で脱落、最後まで残った人の勝ち' },
  fix: {
    n: 'ゲーム機しゅうり隊',
    min: 2,
    max: 8,
    coop: 1,
    d: 'ひとりは壊れた機械、ほかの人は説明書だけが見える。伝え合って直そう（通話しながらがおすすめ）',
  },
  draw: { n: 'お絵かきクイズ', min: 2, max: 8, d: 'ひとりが描いて、みんなで当てる' },
  quick: { n: 'はやおし対決', min: 2, max: 8, d: '合図が出たら最速でタップ。フェイントに注意！' },
  four: { n: '4つならべ', min: 2, max: 2, d: '先に4つ並べたら勝ちの2人対戦' },
};
const SOLO = {
  run: { n: 'カートリッジ・ラン', d: 'タップでジャンプ、空中でもう1回。障害物をよけて走り続けよう', m: [400, 1000, 2000] },
  stack: { n: 'カプセルタワー', d: '動くブロックをタップで重ねる。ぴったりだと細くならない', m: [10, 20, 35] },
};
const MEDAL = ['銅', '銀', '金'],
  MPT = [10, 20, 40],
  PRIZE = [500, 200, 100],
  PRIZE2 = [100, 60, 40]; // for a second hangout in the same week
const wkKey = (o = 0) => {
  const d = new Date(weekStart());
  d.setDate(d.getDate() + o * 7);
  return dayKey(d);
};
const cupOf = w => (Math.round(new Date(w + 'T00:00').getTime() / 6048e5) % 2 ? 'run' : 'stack');
/* two hours a day, picked from the date so everyone gets the same time: start 16:00-22:00 on weekdays, 10:00-22:00 at weekends */
const goldAt = (d = new Date()) => {
  const we = d.getDay() % 6 === 0,
    a = we ? 20 : 32,
    t = new Date(d);
  t.setHours(0, (a + ((hash('gold' + dayKey(d)) >>> 8) % (45 - a))) * 30, 0, 0);
  return t.getTime();
};
const goldEnd = () => {
  const t = new Date(goldAt() + 72e5);
  return t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0');
};
const golden = (n = Date.now()) => {
  const a = goldAt(new Date(n));
  return n >= a && n < a + 72e5;
};
let wasGold = null;
function goldTick() {
  const g = golden();
  if (g === wasGold) return;
  const first = wasGold === null;
  wasGold = g;
  if (g) {
    beep(988, 3);
    toast(`ゴールデンタイム開始！ ${goldEnd()}までpt2倍`);
    if (!first && P.notif && document.hidden && swReg)
      swReg
        .showNotification('ゴールデンタイム開始！', {
          body: `${goldEnd()}までpt2倍`,
          icon: 'icon-192.png',
          badge: 'badge.png',
          tag: 'tamariba-gold',
        })
        .catch(() => {});
  }
  if (!first && X === FUN && $('#play').hidden) {
    renderSide();
    renderMain();
  }
}
setInterval(goldTick, 5000);
const WORDS =
  'ねこ|猫,いぬ|犬,うさぎ,ぞう|象,きりん,ぺんぎん,さかな|魚,たこ,いか,かに,くじら,いるか,かめ|亀,へび|蛇,とり|鳥,ちょうちょ|蝶,かたつむり,くも,はち|蜂,ぶた|豚,うし|牛,うま|馬,らいおん,ぱんだ,こあら,さる|猿,きょうりゅう|恐竜,りんご,ばなな,いちご,すいか,ぶどう,みかん,もも|桃,ぱいなっぷる,にんじん,だいこん|大根,とうもろこし,きのこ,おにぎり,すし|寿司,らーめん,かれー|かれーらいす,はんばーがー,ぴざ,ほっとどっぐ,どーなつ,けーき,あいす|あいすくりーむ,そふとくりーむ,ぷりん,だんご|団子,たいやき|たい焼き,たまごやき|卵焼き,くるま|車,ばす,でんしゃ|電車,しんかんせん|新幹線,ひこうき|飛行機,ふね|船,ろけっと,へりこぷたー,じてんしゃ|自転車,ばいく,しょうぼうしゃ|消防車,ききゅう|気球,いえ|家,がっこう|学校,しろ|お城|城,はし|橋,とんねる,かんらんしゃ|観覧車,じぇっとこーすたー,すべりだい|すべり台,ぶらんこ,やま|山,ふじさん|富士山,うみ|海,しま|島,たいよう|太陽,つき|月,ほし|星,にじ|虹,かみなり|雷,ゆきだるま|雪だるま,たつまき|竜巻,はな|花,ひまわり,さくら|桜,さぼてん,かさ|傘,ぼうし|帽子,めがね|眼鏡,くつ|靴,くつした|靴下,てぶくろ|手袋,とけい|時計,かぎ|鍵,はさみ,えんぴつ|鉛筆,けしごむ|消しゴム,ほん|本,てれび,すまほ,ぱそこん,こんとろーらー,へっどほん,かめら,でんきゅう|電球,ろうそく,ふうせん|風船,ぷれぜんと,たからばこ|宝箱,けん|剣,たて|盾,おうかん|王冠,つえ|杖,ばくだん|爆弾,おばけ|お化け,ろぼっと,うちゅうじん|宇宙人,にんじゃ|忍者,かいぞく|海賊,まじょ|魔女,どらごん,ゆうれい|幽霊,ぴあの,ぎたー,たいこ|太鼓,さっかーぼーる,ばすけっとぼーる,つり|釣り,おふろ|お風呂,べっど,いす|椅子,といれ,れいぞうこ|冷蔵庫,せんぷうき|扇風機,はぶらし|歯ブラシ,はなび|花火,こいのぼり|鯉のぼり,かどまつ|門松,さんたくろーす|さんた,とんかち,のこぎり,はしご,じしゃく|磁石,ぼうえんきょう|望遠鏡'.split(
    ',',
  );
const nrm = t =>
  String(t)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s・!！?？。、]/g, '');
let M = null;
const gOnline = u => u === me || (M && (M.x.dm ? routes(u).length > 0 : M.x.online.has(u)));
function gSend(uids, msg) {
  for (const u of uids) {
    if (u === me) continue;
    const s = M.x.dm ? routes(u)[0] : M.x;
    if (s?.A.game) s.A.game.send({ id: M.id, ...msg }, { target: peersOf(s, u) }).catch(() => {});
  }
}
const gPush = () => {
  gSend(M.players, { t: 'st', game: M.game, players: M.players, s: M.s });
  gShow();
};
const later = (f, ms) => {
  const m = M;
  clearTimeout(M.tm);
  M.tm = setTimeout(() => {
    if (M === m) f();
  }, ms);
};
const act = a => {
  if (!M) return;
  if (M.host === me) gHost(me, a);
  else gSend([M.host], { t: 'in', a });
};
function startGame(game, x) {
  if (!GM[game] || !x || x.fun || x.home) return;
  if (!me) {
    toast('接続の準備中…');
    return;
  }
  if (M && !leaveGame()) return;
  M = { id: nid(), game, host: me, x, players: [me], s: { ph: 'lobby' } };
  post(
    {
      kind: 'game',
      gid: M.id,
      game,
      text: `ミニゲーム「${GM[game].n}」の参加者を募集中！`,
      ...(x.dm || x !== X || V.view !== 'chat' ? {} : { ch: V.ch }),
    },
    x,
  );
  gShow();
}
function joinGame(gid, host, game, x) {
  if (M && M.id === gid) {
    gShow();
    return;
  }
  if (!GM[game] || host === me) {
    toast('このゲームは終わっています');
    return;
  }
  if (M && !leaveGame()) return;
  M = { id: gid, game, host, x, players: [], s: { ph: 'join' } };
  if (!gOnline(host)) {
    M = null;
    toast('始めた人がオフラインなので参加できません');
    return;
  }
  gShow();
  act({ k: 'join' });
  later(() => {
    if (M.s.ph === 'join') {
      M = null;
      $('#play').hidden = true;
      toast('このゲームは終わっています');
    }
  }, 5000);
}
function leaveGame(q = true) {
  if (!M) return true;
  if (q && !['lobby', 'join', 'end'].includes(M.s.ph) && !confirm('ゲームを抜けますか？')) return false;
  if (M.host === me) gSend(M.players, { t: 'bye' });
  else gSend([M.host], { t: 'in', a: { k: 'leave' } });
  clearTimeout(M.tm);
  M = null;
  $('#play').hidden = true;
  return true;
}
function onGame(d, uid) {
  if (!d || typeof d !== 'object' || P.block.includes(uid)) return;
  if (d.t === 'in' && uid === me) return;
  if (d.t === 'in' && idOk(d.id) && M?.id !== d.id) {
    const r = routes(uid)[0];
    r?.A.game?.send({ id: d.id, t: 'none' }, { target: peersOf(r, uid) }).catch(() => {});
    return;
  }
  if (!M || d.id !== M.id) return;
  if (d.t === 'in') {
    (M.hb = M.hb || {})[uid] = Date.now();
    if (M.host === me && d.a && typeof d.a === 'object') gHost(uid, d.a);
    return;
  }
  if (d.t === 'dr') {
    if (uid === M.s.d && uid !== me) drawLine(d.l);
    return;
  }
  if (uid !== M.host) return;
  if (d.t === 'none') {
    if (Date.now() - (M.ok || 0) > 8000 && M.s.ph !== 'join') {
      M = null;
      $('#play').hidden = true;
      toast('始めた人がゲームを終わりました');
    }
    return;
  }
  M.ok = Date.now();
  if (d.t === 'st' && d.s && typeof d.s === 'object' && Array.isArray(d.players)) {
    M.players = d.players.filter(idOk).slice(0, 8);
    M.s = d.s;
    if (M.s.left !== undefined) M.endAt = Date.now() + (+d.s.left || 0) * 1000;
    gShow();
  } else if (d.t === 'opt' && Array.isArray(d.w)) {
    M.opts = d.w.map(w => str(w, 20)).slice(0, 3);
    gShow();
  } else if (d.t === 'fx') {
    M.fxv = Array.isArray(d.v) ? d.v.slice(0, 6) : null;
    M.man = Array.isArray(d.m) ? d.m.slice(0, 6) : null;
    gKey = '';
    if (['fix', 'esc'].includes(M.s.ph)) gShow();
  } else if (d.t === 'say') toast(str(d.m, 60));
  else if (d.t === 'word') {
    M.word = str(d.w, 20);
    gShow();
  } else if (d.t === 'no') {
    M = null;
    $('#play').hidden = true;
    toast('もう始まっているか、満員です');
  } else if (d.t === 'bye') {
    M = null;
    $('#play').hidden = true;
    toast('始めた人がゲームを終わりました');
  }
}
setInterval(() => {
  if (!M) return;
  if (M.host !== me) {
    if (!gOnline(M.host)) {
      M = null;
      $('#play').hidden = true;
      toast('始めた人の接続が切れました');
    } else if (M.s.ph !== 'join') act({ k: 'hb' });
    return;
  }
  const gone = M.players.filter(u => u !== me && (!gOnline(u) || Date.now() - (M.hb?.[u] || 0) > 15000));
  gone.forEach(u => gHost(u, { k: 'leave' }));
}, 3000);

function gHost(uid, a) {
  const s = M.s,
    ply = M.players.includes(uid);
  if (a.k === 'join') {
    if (ply) return gPush();
    if (s.ph !== 'lobby' || M.players.length >= GM[M.game].max) return gSend([uid], { t: 'no' });
    M.players.push(uid);
    beep(660, 1);
    return gPush();
  }
  if (!ply) return;
  if (a.k === 'hb') return gSend([uid], { t: 'ok' });
  if (a.k === 'leave') {
    M.players = M.players.filter(u => u !== uid);
    if (['lobby', 'end'].includes(s.ph)) return gPush();
    if (M.players.length < GM[M.game].min) {
      clearTimeout(M.tm);
      M.s = { ph: 'end', sc: s.sc || {}, why: '人が足りなくなったので終わりました' };
      return gPush();
    }
    if (M.game === 'draw') {
      s.order = s.order.filter((u, i) => u !== uid || i <= s.i);
      if (s.d === uid && s.ph !== 'show') drawShow();
      else gPush();
    } else if (M.game === 'quick') quickCheck();
    else if (M.game === 'fix') {
      if (s.op === uid && s.ph === 'fix') fixStage(s.st);
      else gPush();
    } else if (M.game === 'siri') {
      if (s.p[s.t] === uid) {
        s.life[uid] = 0;
        siriTurn();
      } else {
        const c = s.p[s.t];
        s.p = s.p.filter(u => u !== uid);
        s.t = Math.max(0, s.p.indexOf(c));
        if (s.p.filter(u => s.life[u] > 0).length < 2) siriTurn();
        else gPush();
      }
    } else if (M.game === 'wolf') {
      if (uid === M.wolf) {
        clearTimeout(M.tm);
        s.ph = 'end';
        s.why = 'オオカミが抜けてしまいました';
        delete s.left;
        gPush();
      } else if (s.ph === 'vote' && M.players.every(u => s.voted.includes(u))) wolfEnd();
      else gPush();
    } else if (M.game === 'esc') {
      if (s.ph === 'esc') escRoom(s.st);
      else gPush();
    }
    return;
  }
  if (a.k === 'start' && uid === me && ['lobby', 'end'].includes(s.ph) && M.players.length >= GM[M.game].min) {
    M.run = (M.run || 0) + 1;
    M.s = { sc: Object.fromEntries(M.players.map(u => [u, 0])), run: M.run };
    return { quick: quickNext, four: fourNew, draw: drawNew, fix: fixNew, wolf: wolfNew, siri: siriNew, esc: escNew }[M.game]();
  }
  if (['wolf', 'esc'].includes(M.game) && a.k === 'g' && s.log && ['talk', 'vote', 'esc'].includes(s.ph) && str(a.t, 60).trim()) {
    s.log.push([uid, str(a.t, 60), 0]);
    s.log = s.log.slice(-20);
    s.left = Math.max(0, (M.endAt - Date.now()) / 1000);
    return gPush();
  }
  if (M.game === 'wolf') return wolfAct(uid, a);
  if (M.game === 'siri') {
    if (a.k === 'g') siriSay(uid, str(a.t, 20));
    if (a.k === 'ng') siriNg(uid);
    return;
  }
  if (M.game === 'esc') {
    if (a.k === 'door') escTry(uid, str(a.c, 5));
    return;
  }
  if (M.game === 'fix') {
    if (a.k === 'fix' && uid === s.op) fixTry(a.i | 0, a.v | 0);
    if (a.k === 'g' && s.log && str(a.t, 60).trim()) {
      s.log.push([uid, str(a.t, 60), 0]);
      s.log = s.log.slice(-20);
      s.left = Math.max(0, (M.endAt - Date.now()) / 1000);
      gPush();
    }
  }
  if (M.game === 'four' && a.k === 'drop') fourDrop(uid, a.c | 0);
  if (M.game === 'quick' && a.k === 'tap') quickTap(uid, a);
  if (M.game === 'draw') {
    if (a.k === 'pick' && uid === s.d && s.ph === 'pick') drawPick(M.opts0[a.i | 0]);
    if (a.k === 'g') drawGuess(uid, str(a.t, 30));
  }
}
/* repair crew: the machine goes only to the operator and the manual only to the rest; both are new every stage */
const FC = [
    ['r', '赤', '#e03131'],
    ['b', '青', '#1c7ed6'],
    ['y', '黄', '#f5c518'],
    ['g', '緑', '#2f9e44'],
    ['w', '白', '#ffffff'],
  ],
  FS = ['☆', '◎', '△', '♪', '◇', '∞', 'Ω', '※', '♥', '＃', '？', '〒'];
const ri = n => (Math.random() * n) | 0,
  shuf = a => [...a].sort(() => Math.random() - 0.5);
function mkWire() {
  const n = 4 + ri(2),
    w = Array.from({ length: n }, () => ri(5)),
    cnt = c => w.filter(x => x === c).length;
  const conds = shuf([0, 1, 2, 3, 4])
    .slice(0, 4)
    .map((c, i) => {
      const t = ri(4),
        N = FC[c][1];
      return t === 0
        ? [`${N}のコードが2本以上ある`, cnt(c) >= 2]
        : t === 1
          ? [`${N}のコードが1本もない`, cnt(c) === 0]
          : t === 2
            ? [`一番上のコードが${N}`, w[0] === c]
            : [`一番下のコードが${N}`, w[n - 1] === c];
    });
  const acts = shuf([0, 1, 2, 3, 9]),
    at = a => (a === 9 ? '一番下のコード' : `上から${a + 1}本目のコード`),
    k = conds.findIndex(c => c[1]),
    a = acts[k < 0 ? 4 : k];
  return {
    k: 'w',
    v: { k: 'w', w },
    sol: [a === 9 ? n - 1 : a],
    m: { k: 'w', r: [...conds.map((c, i) => [c[0], at(acts[i])]), ['どれでもない', at(acts[4])]] },
  };
}
function mkSym() {
  let cols, b;
  do {
    cols = [0, 1, 2].map(() => shuf([...FS.keys()]).slice(0, 6));
    b = shuf([0, 1, 2, 3, 4, 5])
      .slice(0, 4)
      .sort((x, y) => x - y)
      .map(i => cols[0][i]);
  } while (cols.slice(1).some(c => b.every(x => c.includes(x))));
  const v = shuf(b);
  return { k: 's', v: { k: 's', b: v }, sol: b.map(x => v.indexOf(x)), m: { k: 's', c: shuf(cols) } };
}
function mkDial() {
  const L = shuf('ABCDEFG'.split('')).slice(0, 3),
    T = L.map(() => [0, 1, 2, 3].map(() => 1 + ri(9))),
    r = ri(3),
    c = ri(4);
  return { k: 'd', v: { k: 'd', l: L[r], c }, sol: [T[r][c]], m: { k: 'd', L, T } };
}
function fixNew() {
  const s = M.s;
  s.miss = 0;
  s.log = [];
  M.ops = shuf(M.players);
  fixStage(1);
}
function fixStage(n) {
  const s = M.s;
  s.st = n;
  s.ph = 'fix';
  const ps = M.ops.filter(u => M.players.includes(u));
  for (const u of M.players) if (!ps.includes(u)) ps.push(u);
  M.ops = ps;
  s.op = ps[(n - 1) % ps.length];
  const ks = [mkWire, mkSym, mkDial];
  M.fx = [...shuf(ks), ...(n >= 3 ? [ks[ri(3)]] : []), ...(n >= 5 ? [ks[ri(3)]] : [])].map(f => ({ ...f(), pr: 0, done: false }));
  const T = Math.max(60, 150 - n * 12);
  s.left = T;
  s.max = T;
  M.endAt = Date.now() + T * 1000;
  M.fxv = M.man = null;
  const v = M.fx.map(f => f.v),
    m = M.fx.map(f => f.m);
  for (const u of M.players) {
    const op = u === s.op;
    if (u === me) {
      if (op) M.fxv = v;
      else M.man = m;
    } else gSend([u], op ? { t: 'fx', v } : { t: 'fx', m });
  }
  fixPush();
  later(() => {
    s.ph = 'end';
    s.why = '時間切れ！';
    gPush();
  }, T * 1000);
}
function fixPush() {
  const s = M.s;
  s.mods = M.fx.map(f => ({ k: f.k, pr: f.pr, done: f.done }));
  s.left = Math.max(0, (M.endAt - Date.now()) / 1000);
  gPush();
}
function fixTry(i, v) {
  const s = M.s,
    f = M.fx?.[i];
  if (s.ph !== 'fix' || !f || f.done) return;
  if (f.sol[f.pr] === v) {
    f.pr++;
    if (f.pr === f.sol.length) f.done = true;
    s.bad = -1;
  } else {
    f.pr = 0;
    s.miss++;
    s.bad = i;
    if (s.miss >= 3) {
      clearTimeout(M.tm);
      s.ph = 'end';
      s.why = '3回まちがえてしまった…';
      return gPush();
    }
  }
  if (M.fx.every(f => f.done)) {
    clearTimeout(M.tm);
    s.clr = s.st;
    s.ph = 'clear';
    delete s.left;
    s.mods = null;
    gPush();
    later(() => fixStage(s.st + 1), 3000);
  } else fixPush();
}
function fixHTML() {
  const s = M.s,
    op = s.op === me,
    dot = i => (s.mods?.[i]?.done ? '<b style="color:#2f9e44">直った！</b>' : '');
  const mach = (M.fxv || [])
    .map(
      (v, i) =>
        `<div class="fm ${s.mods?.[i]?.done ? 'ok' : ''} ${s.bad === i ? 'bad' : ''}"><div class="row" style="justify-content:space-between"><b>${{ w: 'コード', s: '記号ボタン', d: 'ダイヤル' }[v.k]}</b>${dot(i)}</div>${v.k === 'w' ? v.w.map((c, n) => `<button data-act="gFix" data-n="${i}" data-v="${n}" class="wr" aria-label="${n + 1}本目 ${FC[c]?.[1]}"><i style="background:${FC[c]?.[2]}"></i><span>${FC[c]?.[1]}</span></button>`).join('') : v.k === 's' ? `<div class="sy">${v.b.map((x, n) => `<button data-act="gFix" data-n="${i}" data-v="${n}">${FS[x] || ''}</button>`).join('')}</div><span class="mute">${s.mods?.[i]?.pr || 0} / 4</span>` : `<div class="dl"><span style="background:${FC[v.c]?.[2]};color:${v.c === 2 ? '#2a1730' : '#fff'}">${esc(v.l)}</span></div><div class="ky">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="gFix" data-n="${i}" data-v="${n}">${n}</button>`).join('')}</div>`}</div>`,
    )
    .join('');
  const man = (M.man || [])
    .map(
      (m, i) =>
        `<div class="fm ${s.mods?.[i]?.done ? 'ok' : ''}"><div class="row" style="justify-content:space-between"><b>${{ w: 'コード：上から順に、最初に当てはまるものを切る', s: '記号ボタン：4つ全部ある列を探し、上から順に押す', d: 'ダイヤル：文字とランプの色が交わる数字' }[m.k]}</b>${dot(i)}</div>${m.k === 'w' ? `<ol>${m.r.map(r => `<li>${esc(r[0])} → <b>${esc(r[1])}</b></li>`).join('')}</ol>` : m.k === 's' ? `<div class="cl">${m.c.map(c => `<div>${c.map(x => `<span>${FS[x] || ''}</span>`).join('')}</div>`).join('')}</div>` : `<table><tr><th></th>${[0, 1, 2, 3].map(c => `<th>${FC[c][1]}</th>`).join('')}</tr>${m.L.map((l, r) => `<tr><th>${esc(l)}</th>${m.T[r].map(n => `<td>${+n}</td>`).join('')}</tr>`).join('')}</table>`}</div>`,
    )
    .join('');
  return `<div class="row" style="justify-content:space-between"><b>ステージ ${s.st}</b><span>まちがい ${'●'.repeat(s.miss)}${'○'.repeat(Math.max(0, 3 - s.miss))}</span><b class="gtm" id="gtm"></b></div><p style="margin:6px 0 10px"><b>${op ? 'あなたは修理係！ 見えているものを伝えて、教えてもらったとおりに直そう' : esc(nameOf(s.op, M.x)) + ' が修理係。どんな部品か聞いて、説明書を読んであげよう'}</b></p><div class="fx">${op ? mach : man}</div><div id="glog" style="margin-top:10px"></div><form id="gForm" class="row"><input id="gIn" maxlength="60" autocomplete="off" placeholder="チャットで伝える" aria-label="チャット" style="flex:1"><button class="go">送る</button></form>`;
}

/* word wolf: one person gets a slightly different word and nobody is told who */
const WW =
  'うどん|そば,ねこ|いぬ,コーラ|サイダー,スマホ|パソコン,カレー|シチュー,夏休み|冬休み,海|プール,おにぎり|サンドイッチ,電車|バス,ラーメン|焼きそば,映画館|動物園,ハンバーガー|ピザ,サッカー|バスケ,アイス|かき氷,誕生日|クリスマス,ゲーム機|スマホゲーム,お風呂|温泉,朝ごはん|夜ごはん,マンガ|アニメ,りんご|みかん,ハロウィン|お正月,自転車|キックボード,ケーキ|ドーナツ,図書館|本屋,ジェットコースター|おばけ屋敷,YouTube|テレビ,チョコ|グミ,先生|店長,目覚まし時計|カレンダー,傘|レインコート,たこ焼き|お好み焼き,キャンプ|バーベキュー,花火|雪合戦,えんぴつ|シャーペン,通話|チャット,宝くじ|ガチャ'
    .split(',')
    .map(p => p.split('|'));
function wolfNew() {
  const s = M.s,
    p = [...M.players],
    used = (M.wu = M.wu || []);
  let k;
  do k = ri(WW.length);
  while (used.includes(k) && used.length < WW.length);
  used.push(k);
  const w = shuf(WW[k]);
  M.wolf = p[ri(p.length)];
  M.ww = w;
  M.votes = {};
  s.ph = 'talk';
  s.log = [];
  s.voted = [];
  const T = Math.min(240, 90 + p.length * 20);
  s.left = T;
  M.endAt = Date.now() + T * 1000;
  for (const u of p) {
    const x = u === M.wolf ? w[1] : w[0];
    if (u === me) M.word = x;
    else gSend([u], { t: 'word', w: x });
  }
  gPush();
  later(wolfVote, T * 1000);
}
function wolfVote() {
  const s = M.s;
  if (s.ph !== 'talk') return;
  s.ph = 'vote';
  s.left = 40;
  M.endAt = Date.now() + 40e3;
  gPush();
  later(wolfEnd, 40e3);
}
function wolfEnd() {
  const s = M.s;
  if (s.ph !== 'vote') return;
  clearTimeout(M.tm);
  const c = {};
  for (const t of Object.values(M.votes)) c[t] = (c[t] || 0) + 1;
  const top = Math.max(0, ...Object.values(c)),
    hit = Object.keys(c).filter(u => c[u] === top),
    won = top > 0 && hit.length === 1 && hit[0] === M.wolf;
  if (won) for (const u of M.players) if (u !== M.wolf) s.sc[u] = 1;
  if (!won) s.sc[M.wolf] = 1;
  s.ans = { w: M.wolf, a: M.ww[0], b: M.ww[1], v: M.votes };
  delete s.left;
  s.ph = 'end';
  s.why = won ? 'オオカミを見つけた！ 市民の勝ち！' : 'オオカミが逃げきった！';
  gPush();
}
function wolfAct(uid, a) {
  const s = M.s;
  if (a.k === 'go' && uid === me) return wolfVote();
  if (a.k === 'v' && s.ph === 'vote' && M.players.includes(a.u) && a.u !== uid && !s.voted.includes(uid)) {
    M.votes[uid] = a.u;
    s.voted.push(uid);
    s.left = Math.max(0, (M.endAt - Date.now()) / 1000);
    if (M.players.every(u => s.voted.includes(u))) return wolfEnd();
    gPush();
  }
}
const chatForm = (ph = 'チャットで話す') =>
  `<div id="glog" style="margin-top:10px"></div><form id="gForm" class="row"><input id="gIn" maxlength="60" autocomplete="off" placeholder="${ph}" aria-label="${ph}" style="flex:1"><button class="go">送る</button></form>`;
function wolfHTML() {
  const s = M.s,
    host = M.host === me,
    mv = s.voted?.includes(me);
  return `<div class="row" style="justify-content:space-between"><b>あなたのお題</b><b class="gtm" id="gtm"></b></div><div class="lead" style="text-align:center"><div class="lv">${esc(M.word || '…')}</div></div>
  ${
    s.ph === 'talk'
      ? `<p>ひとりだけ、お題が少し違う人（オオカミ）がいます。自分かもしれません。お題をそのまま言わずに話して、だれがオオカミか探そう。</p>${host ? '<button data-act="gWgo">もう投票する</button>' : ''}`
      : `<p><b>${mv ? 'ほかの人の投票を待っています…' : 'オオカミだと思う人に投票！'}</b></p><div class="gps">${M.players
          .filter(u => u !== me)
          .map(
            u =>
              `<button class="gp" data-act="gVote" data-id="${esc(u)}" ${mv ? 'disabled' : ''}>${ava(u)}<span>${esc(nameOf(u, M.x))}</span></button>`,
          )
          .join('')}</div><p class="mute">${s.voted.length} / ${M.players.length}人が投票</p>`
  }${chatForm()}`;
}
const wolfEndHTML = () => {
  const a = M.s.ans;
  if (!a) return '';
  return `<div class="card" style="text-align:center"><p style="margin:4px 0">オオカミは <b>${esc(nameOf(a.w, M.x))}</b></p><p style="margin:4px 0">市民「<b>${esc(str(a.a, 20))}</b>」　オオカミ「<b>${esc(str(a.b, 20))}</b>」</p><p class="mute" style="margin:4px 0">${Object.entries(
    a.v || {},
  )
    .map(([f, t]) => esc(nameOf(f, M.x)) + ' → ' + esc(nameOf(t, M.x)))
    .join('　')}</p></div>`;
};
/* shiritori */
const SMALL = {
  ぁ: 'あ',
  ぃ: 'い',
  ぅ: 'う',
  ぇ: 'え',
  ぉ: 'お',
  っ: 'つ',
  ゃ: 'や',
  ゅ: 'ゆ',
  ょ: 'よ',
  ゎ: 'わ',
  ぢ: 'じ',
  づ: 'ず',
  を: 'お',
};
const sKana = t => nrm(t),
  sLast = w => {
    const c = w.replace(/ー+$/, '').slice(-1);
    return SMALL[c] || c;
  },
  sFirst = w => SMALL[w[0]] || w[0];
function siriNew() {
  const s = M.s;
  s.ph = 'siri';
  s.p = shuf(M.players);
  s.t = 0;
  s.life = Object.fromEntries(s.p.map(u => [u, 2]));
  s.w = [[null, ['しりとり', 'ゲーム', 'りす', 'ともだち'][ri(4)]]];
  s.w[0][1] = sKana(s.w[0][1]);
  s.log = [];
  s.ng = [];
  siriTurn();
}
function siriTurn(msg) {
  const s = M.s;
  s.p = s.p.filter(u => M.players.includes(u));
  const al = s.p.filter(u => s.life[u] > 0);
  if (al.length < 2) {
    for (const u of al) s.sc[u] = 1;
    s.ph = 'end';
    s.n = s.w.length - 1;
    delete s.left;
    clearTimeout(M.tm);
    return gPush();
  }
  while (!(s.life[s.p[s.t % s.p.length]] > 0)) s.t++;
  s.t %= s.p.length;
  s.msg = msg || '';
  const T = Math.max(12, 25 - Math.floor(s.w.length / 6));
  s.left = T;
  M.endAt = Date.now() + T * 1000;
  gPush();
  later(() => siriMiss(s.p[s.t], '時間切れ'), T * 1000);
}
function siriMiss(u, why) {
  const s = M.s;
  s.life[u]--;
  const m = nameOf(u, M.x) + '：' + why + (s.life[u] > 0 ? '（あと1回）' : '（脱落）');
  s.t++;
  siriTurn(m);
}
function siriSay(uid, t) {
  const s = M.s;
  if (s.ph !== 'siri' || s.p[s.t] !== uid) return;
  const w = sKana(t),
    no = m => gSend1(uid, m);
  if (!/^[ぁ-んー]{2,15}$/.test(w)) return no('ひらがな・カタカナで2文字以上');
  if (sFirst(w) !== sLast(s.w[s.w.length - 1][1])) return no(`「${sLast(s.w[s.w.length - 1][1])}」から始まる言葉です`);
  if (s.w.some(e => e[1] === w)) return no('もう出た言葉です');
  s.ng = [];
  if (sLast(w) === 'ん') {
    s.w.push([uid, w]);
    const m = s.w.pop();
    return siriMiss(uid, `「${m[1]}」は「ん」で終わり`);
  }
  s.w.push([uid, w]);
  if (s.w.length > 400) s.w.splice(1, 1);
  s.t++;
  siriTurn();
}
function gSend1(u, m) {
  if (u === me) {
    toast(m);
  } else gSend([u], { t: 'say', m });
}
function siriNg(uid) {
  const s = M.s,
    l = s.w[s.w.length - 1];
  if (s.ph !== 'siri' || !l[0] || l[0] === uid || s.ng.includes(uid) || !M.players.includes(uid)) return;
  s.ng.push(uid);
  const need = Math.max(1, Math.ceil((M.players.length - 1) / 2));
  if (s.ng.length < need) {
    s.left = Math.max(0, (M.endAt - Date.now()) / 1000);
    return gPush();
  }
  s.w.pop();
  s.ng = [];
  const i = s.p.indexOf(l[0]);
  if (i >= 0) {
    s.t = i;
    siriMiss(l[0], `「${l[1]}」はナシになりました`);
  }
}
function siriHTML() {
  const s = M.s,
    mine = s.p[s.t] === me,
    l = s.w[s.w.length - 1];
  return `<div class="gps">${s.p.map((u, i) => `<span class="gp ${i === s.t ? 'now' : ''}" style="${s.life[u] > 0 ? '' : 'opacity:.4'}">${ava(u)}<span>${esc(nameOf(u, M.x))} ${'●'.repeat(Math.max(0, s.life[u]))}</span></span>`).join('')}</div>
  <div class="lead" style="text-align:center"><div style="font-size:14px">${l[0] ? esc(nameOf(l[0], M.x)) : '最初の言葉'}</div><div class="lv">${esc(l[1])}</div><div>次は「<b style="font-size:24px">${esc(sLast(l[1]))}</b>」　<b class="gtm" id="gtm" style="color:var(--sun)"></b></div></div>${s.msg ? `<p style="text-align:center"><b>${esc(str(s.msg, 80))}</b></p>` : ''}
  ${mine ? `<form id="gForm" class="row"><input id="gIn" maxlength="15" autocomplete="off" placeholder="「${esc(sLast(l[1]))}」から始まる言葉" aria-label="言葉" style="flex:1"><button class="go">答える</button></form>` : `<p style="text-align:center">${esc(nameOf(s.p[s.t], M.x))} が考え中…</p>`}
  ${l[0] && l[0] !== me ? `<button data-act="gNg" ${s.ng.includes(me) ? 'disabled' : ''}>そんな言葉ない！（${s.ng.length}票）</button>` : ''}<p class="mute">${s.w
    .slice(-9, -1)
    .map(e => esc(e[1]))
    .join(' → ')}</p>`;
}
/* escape room: the clues to one door are split between everybody */
const EC = [
  ['赤', '#e03131'],
  ['青', '#1c7ed6'],
  ['黄', '#f5c518'],
  ['緑', '#2f9e44'],
  ['紫', '#9c36b5'],
  ['白', '#ffffff'],
];
function mkDoor(n) {
  const L = n >= 3 ? 5 : 4,
    cs = shuf([0, 1, 2, 3, 4, 5]),
    use = cs.slice(0, L),
    v = {},
    cl = [];
  use.forEach((c, i) => {
    const N = EC[c][0];
    let t = i ? ri(4) : ri(3);
    if (t === 3) {
      const p = use[ri(i)],
        d = 1 + ri(3),
        up = v[p] + d <= 9;
      v[c] = up ? v[p] + d : Math.max(0, v[p] - d);
      const e = Math.abs(v[c] - v[p]);
      cl.push(`${N}の数は、${EC[p][0]}の数${v[c] === v[p] ? 'と同じ' : v[c] > v[p] ? `より${e}大きい` : `より${e}小さい`}`);
    } else {
      v[c] = ri(10);
      if (t === 0) cl.push(`${N}のメモに「${v[c]}」と書いてある`);
      else if (t === 1 && v[c] > 0) cl.push(`${N}の箱に、星が ${'★'.repeat(v[c])} 入っている`);
      else {
        const b = ri(6),
          s = v[c] + b;
        cl.push(`${N}の紙に「${s} − ${b}」と書いてある`);
      }
    }
  });
  const ord = shuf(use);
  cl.push('ドアの上に、色の順番：' + ord.map(c => EC[c][0]).join(' → '));
  if (n >= 2) cl.push(`${EC[cs[L]][0]}のメモに「${ri(10)}」と書いてある（使わないかも？）`);
  return { code: ord.map(c => v[c]).join(''), cl: shuf(cl) };
}
function escNew() {
  const s = M.s;
  s.miss = 0;
  s.log = [];
  escRoom(1);
}
function escRoom(n) {
  const s = M.s,
    d = mkDoor(n);
  s.st = n;
  s.ph = 'esc';
  s.len = d.code.length;
  s.msg = '';
  M.code = d.code;
  const T = Math.max(45, 120 - n * 10);
  s.left = T;
  M.endAt = Date.now() + T * 1000;
  const by = {};
  shuf(M.players).forEach((u, i, a) => (by[u] = d.cl.filter((_, k) => k % a.length === i)));
  for (const u of M.players)
    if (u === me) M.man = by[u];
    else gSend([u], { t: 'fx', m: by[u] });
  M.cl = by;
  gPush();
  later(() => {
    s.ph = 'end';
    s.why = '時間切れ！';
    gPush();
  }, T * 1000);
}
function escTry(uid, c) {
  const s = M.s;
  if (s.ph !== 'esc' || !/^\d{4,5}$/.test(c) || c.length !== s.len) return;
  if (c === M.code) {
    clearTimeout(M.tm);
    s.clr = s.st;
    s.ph = 'clear';
    delete s.left;
    gPush();
    later(() => escRoom(s.st + 1), 3000);
    return;
  }
  s.miss++;
  s.msg = `${nameOf(uid, M.x)} が「${c}」を入れた … ちがう！`;
  if (s.miss >= 3) {
    clearTimeout(M.tm);
    s.ph = 'end';
    s.why = '3回まちがえて、ドアが閉まってしまった…';
    return gPush();
  }
  s.left = Math.max(0, (M.endAt - Date.now()) / 1000);
  gPush();
}
function escHTML() {
  const s = M.s;
  return `<div class="row" style="justify-content:space-between"><b>部屋 ${s.st}</b><span>まちがい ${'●'.repeat(s.miss)}${'○'.repeat(Math.max(0, 3 - s.miss))}</span><b class="gtm" id="gtm"></b></div><p>ヒントは全員に分かれています。自分のヒントを伝え合って、${s.len}けたの番号を見つけよう。</p>
  <div class="card"><h3>あなたに見えるもの</h3>${(M.man || []).map(t => `<div class="cu">${esc(str(t, 80)).replace(/赤|青|黄|緑|紫|白/g, c => `<b class="cc" style="background:${EC.find(e => e[0] === c)[1]}${'黄白'.includes(c) ? ';color:#2a1730' : ''}">${c}</b>`)}</div>`).join('') || '準備中…'}</div>
  ${s.msg ? `<p><b style="color:var(--acc)">${esc(str(s.msg, 80))}</b></p>` : ''}<div class="row"><input id="eIn" inputmode="numeric" maxlength="${s.len}" placeholder="${'0'.repeat(s.len)}" aria-label="ドアの番号" autocomplete="off" style="flex:1 1 120px;font:28px 'DotGothic16',monospace;text-align:center;letter-spacing:.3em"><button class="go" data-act="gDoor">ドアを開ける</button></div>${chatForm('ヒントを伝える')}`;
}

/* quick draw: everyone times their own tap from when the signal appeared on their screen, so a slow line is no handicap */
function quickNext() {
  const s = M.s;
  s.r = (s.r || 0) + 1;
  s.ph = 'wait';
  s.last = {};
  let fakes = Math.random() < 0.5 ? 1 + ((Math.random() * 2) | 0) : 0;
  const wait = () => {
    s.ph = 'wait';
    gPush();
    later(
      () => {
        if (fakes-- > 0) {
          s.ph = 'fake';
          s.txt = ['まだ！', 'マテ', 'ドン…じゃない', 'GOー…', 'いまじゃない'][(Math.random() * 5) | 0];
          gPush();
          later(wait, 800);
        } else {
          s.ph = 'go';
          gPush();
          later(quickEnd, 4000);
        }
      },
      1300 + Math.random() * 2600,
    );
  };
  wait();
}
function quickTap(uid, a) {
  const s = M.s;
  if (a.r !== s.r || s.last[uid] !== undefined || !['wait', 'fake', 'go'].includes(s.ph)) return;
  const ms = +a.ms;
  s.last[uid] = s.ph === 'go' && ms >= 60 ? Math.min(4000, Math.round(ms)) : -1;
  quickCheck();
}
function quickCheck() {
  if (['wait', 'fake', 'go'].includes(M.s.ph) && M.players.every(u => M.s.last[u] !== undefined)) quickEnd();
}
function quickEnd() {
  const s = M.s;
  s.ph = 'res';
  Object.entries(s.last)
    .filter(([u, m]) => m > 0 && M.players.includes(u))
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .forEach(([u], i) => (s.sc[u] = (s.sc[u] || 0) + 3 - i));
  gPush();
  later(() => {
    if (s.r >= 5) {
      s.ph = 'end';
      gPush();
    } else quickNext();
  }, 3000);
}
/* four in a row */
function fourNew() {
  const s = M.s;
  s.ph = 'play';
  s.b = '.'.repeat(42);
  s.p = Math.random() < 0.5 ? [...M.players] : [...M.players].reverse();
  s.t = 0;
  s.last = -1;
  gPush();
}
function fourDrop(uid, c) {
  const s = M.s;
  if (s.ph !== 'play' || s.p[s.t] !== uid || c < 0 || c > 6) return;
  let r = 5;
  while (r >= 0 && s.b[r * 7 + c] !== '.') r--;
  if (r < 0) return;
  const i = r * 7 + c,
    k = String(s.t);
  s.b = s.b.slice(0, i) + k + s.b.slice(i + 1);
  s.last = i;
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ]) {
    const L = [i];
    for (const g of [1, -1]) {
      let x = c + dx * g,
        y = r + dy * g;
      while (x >= 0 && x < 7 && y >= 0 && y < 6 && s.b[y * 7 + x] === k) {
        L.push(y * 7 + x);
        x += dx * g;
        y += dy * g;
      }
    }
    if (L.length >= 4) {
      s.ph = 'end';
      s.win = L;
      s.sc[uid] = 1;
      return gPush();
    }
  }
  if (!s.b.includes('.')) {
    s.ph = 'end';
    s.why = '引き分け！';
  } else s.t = 1 - s.t;
  gPush();
}
/* draw and guess */
const DTIME = 75;
function drawNew() {
  const s = M.s,
    o = [...M.players].sort(() => Math.random() - 0.5);
  s.order = M.players.length <= 3 ? [...o, ...o] : o;
  s.i = -1;
  M.used = M.used || [];
  drawTurn();
}
function drawTurn() {
  const s = M.s;
  do s.i++;
  while (s.i < s.order.length && !M.players.includes(s.order[s.i]));
  if (s.i >= s.order.length) {
    s.ph = 'end';
    delete s.word;
    return gPush();
  }
  s.d = s.order[s.i];
  s.ph = 'pick';
  s.got = [];
  s.log = [];
  delete s.word;
  delete s.left;
  const pool = WORDS.filter(w => !M.used.includes(w));
  M.opts0 = [...(pool.length > 3 ? pool : WORDS)].sort(() => Math.random() - 0.5).slice(0, 3);
  M.word0 = '';
  const w = M.opts0.map(w => w.split('|')[0]);
  if (s.d === me) M.opts = w;
  else gSend([s.d], { t: 'opt', w });
  gPush();
  later(() => drawPick(M.opts0[0]), 15000);
}
function drawPick(w) {
  if (!w || M.s.ph !== 'pick') return;
  const s = M.s;
  M.word0 = w;
  M.used.push(w);
  const show = w.split('|')[0];
  s.ph = 'draw';
  s.len = show.length;
  s.left = DTIME;
  M.endAt = Date.now() + DTIME * 1000;
  if (s.d === me) M.word = show;
  else gSend([s.d], { t: 'word', w: show });
  gPush();
  later(drawShow, DTIME * 1000);
}
function drawGuess(uid, t) {
  const s = M.s;
  if (s.ph !== 'draw' || uid === s.d || s.got.includes(uid) || !nrm(t)) return;
  const left = Math.max(0, (M.endAt - Date.now()) / 1000);
  s.left = left;
  if (M.word0.split('|').some(w => nrm(w) === nrm(t))) {
    s.got.push(uid);
    s.sc[uid] = (s.sc[uid] || 0) + 50 + Math.ceil((left / DTIME) * 50);
    s.sc[s.d] = (s.sc[s.d] || 0) + 25;
    s.log.push([uid, '', 1]);
    if (M.players.every(u => u === s.d || s.got.includes(u))) return drawShow();
  } else s.log.push([uid, t, 0]);
  s.log = s.log.slice(-30);
  gPush();
}
function drawShow() {
  const s = M.s;
  s.ph = 'show';
  s.word = M.word0.split('|')[0] || '（未選択）';
  delete s.left;
  gPush();
  later(drawTurn, 4000);
}
/* the picture: lines are [colour, width, x, y, x, y…] on a 1000×700 sheet */
let DL = [],
  dCol = '#2a1730',
  dW = 8,
  dBuf = null;
function paint(l, c = $('#dcv')) {
  const g = c?.getContext('2d');
  if (!g) return;
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = l[0];
  g.lineWidth = l[1];
  g.beginPath();
  g.moveTo(l[2], l[3]);
  if (l.length === 4) g.lineTo(l[2] + 0.1, l[3]);
  for (let i = 4; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]);
  g.stroke();
}
function repaint() {
  const c = $('#dcv');
  if (!c) return;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 1000, 700);
  DL.forEach(l => paint(l));
}
function drawLine(l) {
  if (l === 0) {
    DL = [];
    return repaint();
  }
  if (l === -1) {
    while (DL.length && DL.pop()[1] >= 0 && DL.length && !DL[DL.length - 1].end);
    return repaint();
  }
  if (
    !Array.isArray(l) ||
    l.length < 4 ||
    l.length > 400 ||
    !/^#[0-9a-f]{6}$/i.test(l[0]) ||
    l.slice(1).some(n => typeof n !== 'number' || !isFinite(n)) ||
    DL.length > 4000
  )
    return;
  l[1] = Math.max(2, Math.min(60, l[1]));
  if (l.length % 2) (l.pop(), (l.end = 1));
  DL.push(l);
  paint(l);
}
function drawSend(l) {
  gSend(M.players, { t: 'dr', l });
  drawLine(Array.isArray(l) ? [...l] : l);
}
function bindDraw(c) {
  const at = e => {
    const r = c.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 700)];
  };
  const flush = end => {
    if (!dBuf || dBuf.length < 4) return;
    const l = [dCol, dW, ...dBuf];
    if (end) l.push(0);
    drawSend(l);
    dBuf = end ? null : dBuf.slice(-2);
  };
  c.onpointerdown = e => {
    if (M?.s.d !== me || M.s.ph !== 'draw') return;
    e.preventDefault();
    c.setPointerCapture(e.pointerId);
    const p = at(e);
    dBuf = [...p, ...p];
    flush();
    c.t = setInterval(() => {
      if (dBuf && dBuf.length > 2) flush();
    }, 50);
  };
  c.onpointermove = e => {
    if (!dBuf) return;
    for (const v of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      const p = at(v),
        n = dBuf.length;
      if (Math.hypot(p[0] - dBuf[n - 2], p[1] - dBuf[n - 1]) > 3) dBuf.push(...p);
      if (dBuf.length > 300) flush();
    }
  };
  c.onpointerup = c.onpointercancel = () => {
    clearInterval(c.t);
    if (dBuf) {
      if (dBuf.length < 4) dBuf.push(...dBuf);
      flush(true);
    }
    dBuf = null;
  };
}

/* match screens */
let gKey = '';
const face = (u, x = '') => `<span class="gp ${x}">${ava(u)}<span>${esc(nameOf(u, M.x))}</span></span>`;
const board = () => {
  const s = M.s,
    r = [...M.players].sort((a, b) => (s.sc?.[b] || 0) - (s.sc?.[a] || 0));
  return `<div class="gsc">${r.map((u, i) => `<div class="${s.d === u ? 'dr' : ''}">${ava(u)}<span>${esc(nameOf(u, M.x))}${s.got?.includes(u) ? ' ✓' : ''}</span><b>${s.sc?.[u] || 0}</b></div>`).join('')}</div>`;
};
function gShow() {
  if (!M) return;
  const el = $('#play'),
    s = M.s,
    g = GM[M.game],
    host = M.host === me;
  el.hidden = false;
  const key = [M.id, s.ph, s.run, s.r, s.i, s.d, s.t].join();
  const same = key === gKey;
  gKey = key;
  if (M.game === 'draw' && s.ph === 'draw' && same && $('#dcv')) {
    const b = $('#gbd');
    if (b) b.innerHTML = board();
    drawLog();
    return;
  }
  let h = '';
  if (s.ph === 'join') h = '<p class="empty">参加しています…</p>';
  else if (s.ph === 'lobby')
    h = `<p>${g.d}</p><div class="gps">${M.players.map(u => face(u)).join('')}</div><p class="mute">${M.players.length} / ${g.max}人・${g.min}人から始められます</p>${host ? `<button class="go big" data-act="gGo" ${M.players.length < g.min ? 'disabled' : ''}>${M.players.length < g.min ? '参加を待っています…' : 'スタート'}</button>` : '<p>始めた人がスタートを押すのを待っています…</p>'}`;
  else if (s.ph === 'end' && g.coop) {
    gCoop(s.clr || 0);
    h = `<h2 style="text-align:center;font-size:26px">${esc(str(s.why, 60))}</h2><p style="text-align:center;font-size:20px">みんなで <b>${s.clr || 0}${g.u ? 'つの' : '台'}</b>${g.u || ' 修理した'}！</p><div class="gps">${M.players.map(u => face(u)).join('')}</div><p class="mute" style="text-align:center">${esc(M.pz || '')}</p>${host ? `<button class="go big" data-act="gGo" ${M.players.length < g.min ? 'disabled' : ''}>もう1回</button>` : '<p class="mute" style="text-align:center">始めた人が「もう1回」を押すと続けられます</p>'}`;
  } else if (s.ph === 'end') {
    const top = Math.max(0, ...M.players.map(u => s.sc?.[u] || 0)),
      w = top > 0 ? M.players.filter(u => s.sc[u] === top) : [];
    gPrize(w);
    h = `${s.b ? fourHTML() : ''}${s.ans ? wolfEndHTML() : ''}${s.n !== undefined ? `<p style="text-align:center">${+s.n}個つながった！</p>` : ''}<h2 style="text-align:center;font-size:26px">${s.why ? esc(str(s.why, 60)) : w.length ? w.map(u => esc(nameOf(u, M.x))).join('、') + ' の勝ち！' : '引き分け！'}</h2>${s.b ? '' : board()}<p class="mute" style="text-align:center">${esc(M.pz || '')}</p>${host ? `<button class="go big" data-act="gGo" ${M.players.length < g.min ? 'disabled' : ''}>もう1回</button>` : '<p class="mute" style="text-align:center">始めた人が「もう1回」を押すと続けられます</p>'}`;
  } else if (M.game === 'wolf') h = wolfHTML();
  else if (M.game === 'siri') h = siriHTML();
  else if (M.game === 'esc')
    h =
      s.ph === 'clear'
        ? `<h2 style="text-align:center;font-size:28px">ドアが開いた！</h2><p style="text-align:center">次の部屋へ…</p>`
        : escHTML();
  else if (M.game === 'fix')
    h =
      s.ph === 'clear'
        ? `<h2 style="text-align:center;font-size:28px">ステージ ${s.st} 修理完了！</h2><p style="text-align:center">次の修理係に交代します…</p><div class="gps">${M.players.map(u => face(u)).join('')}</div>`
        : fixHTML();
  else if (M.game === 'quick') {
    const go = s.ph === 'go',
      mine = s.last?.[me];
    if (go && !same) M.goAt = 0;
    h =
      s.ph === 'res'
        ? `<h2>${s.r}回戦の結果</h2>${
            Object.entries(s.last)
              .filter(([u]) => M.players.includes(u))
              .sort((a, b) => (a[1] < 0 ? 9e9 : a[1]) - (b[1] < 0 ? 9e9 : b[1]))
              .map(
                ([u, m], i) =>
                  `<div class="gl">${face(u)}<b style="margin-inline-start:auto">${m < 0 ? 'おてつき' : (m / 1000).toFixed(3) + '秒' + (i < 3 ? `　+${3 - i}` : '')}</b></div>`,
              )
              .join('') || '<p>だれも押しませんでした</p>'
          }${board()}`
        : `<p style="text-align:center">${s.r} / 5 回戦</p><button class="qk ${go ? 'on' : s.ph}" data-act="gTap">${go ? art('go', false) + '<b>いまだ！！</b>' : s.ph === 'fake' ? `<b>${esc(str(s.txt, 20))}</b>` : art('wait', false) + '<b>まだ押さないで…</b>'}</button><p class="mute" style="text-align:center;min-height:1.6em">${mine !== undefined || M.tapped === s.r ? 'ほかの人を待っています…' : '画面かスペースキー'}</p>`;
  } else if (M.game === 'four')
    h = `<div class="gps">${s.p.map((u, i) => face(u, (s.t === i ? 'now ' : '') + 'c' + i)).join('')}</div><p style="text-align:center;font-weight:700">${s.p[s.t] === me ? 'あなたの番！ 落とす列をタップ' : esc(nameOf(s.p[s.t], M.x)) + ' の番です'}</p>${fourHTML()}`;
  else if (M.game === 'draw') {
    const mine = s.d === me,
      dn = esc(nameOf(s.d, M.x));
    if (s.ph === 'pick') {
      DL = [];
      h = mine
        ? `<h2>描くものを選んでね</h2><div class="row">${(M.opts || []).map((w, i) => `<button class="go" style="font-size:20px;min-height:60px;flex:1" data-act="gPick" data-n="${i}">${esc(w)}</button>`).join('') || '準備中…'}</div>`
        : `<p class="empty">${dn} がお題を選んでいます…</p>` + board();
    } else {
      if (s.ph === 'draw') M.opts = null;
      h = `<div class="row" style="justify-content:space-between"><b>${s.ph === 'show' ? `答えは「${esc(str(s.word, 20))}」` : mine ? `お題：${esc(M.word || '')}` : `${dn} が描いています（${s.len}文字）`}</b>${s.ph === 'draw' ? '<b class="gtm" id="gtm"></b>' : ''}</div><div class="dw"><div><canvas id="dcv" width="1000" height="700" class="${mine && s.ph === 'draw' ? 'pen' : ''}"></canvas>${mine && s.ph === 'draw' ? `<div class="row pal">${['#2a1730', '#e03131', '#f08c00', '#ffd43b', '#2f9e44', '#1c7ed6', '#9c36b5', '#a0522d', '#ffc9c9', '#868e96', '#ffffff'].map(c => `<button data-act="gCol" data-id="${c}" class="${c === dCol ? 'on' : ''}" style="background:${c}" aria-label="${c === '#ffffff' ? '消しゴム' : '色'}"></button>`).join('')}<button data-act="gW" data-n="${dW === 8 ? 22 : dW === 22 ? 4 : 8}">太さ ${dW === 8 ? '中' : dW === 22 ? '太' : '細'}</button><button data-act="gUn">もどす</button><button data-act="gCl">全部消す</button></div>` : s.ph === 'draw' ? `<form id="gForm" class="row"><input id="gIn" maxlength="30" autocomplete="off" placeholder="答えをひらがなで" aria-label="答え" style="flex:1"><button class="go">答える</button></form>` : ''}</div><div><div id="gbd">${board()}</div><div id="glog"></div></div></div>`;
    }
  }
  const f = document.activeElement?.id === 'gIn',
    ev = document.activeElement?.id === 'eIn' ? $('#eIn').value : null,
    fv = f && ['fix', 'wolf', 'esc', 'siri'].includes(M.game) ? $('#gIn').value : '';
  const sc0 = el.firstElementChild?.scrollTop || 0;
  el.innerHTML = `<div class="acbox gbox"><div class="row" style="margin-bottom:10px;flex-wrap:nowrap"><b style="flex:1;font:22px 'DotGothic16',monospace">${g.n}</b><button data-act="gX">${s.ph === 'end' ? '閉じる' : '抜ける'}</button></div>${h}</div>`;
  if (same || ['fix', 'wolf', 'esc', 'siri'].includes(M.game)) el.firstElementChild.scrollTop = sc0;
  const c = $('#dcv');
  if (c) {
    repaint();
    bindDraw(c);
    drawLog();
  }
  if (['fix', 'wolf', 'esc'].includes(M.game)) drawLog();
  if (ev !== null && $('#eIn')) {
    $('#eIn').value = ev;
    $('#eIn').focus();
  }
  if (f) {
    const i = $('#gIn');
    if (i) {
      i.value = fv;
      i.focus();
    }
  }
  if (s.ph === 'go' && !M.goAt)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (M) M.goAt = performance.now();
      }),
    );
}
function drawLog() {
  const l = $('#glog');
  if (l) {
    l.innerHTML = (M.s.log || [])
      .slice(-9)
      .filter(Array.isArray)
      .map(([u, t, k]) => `<div class="${k ? 'ok' : ''}"><b>${esc(nameOf(u, M.x))}</b> ${k ? '正解！' : esc(str(t, 60))}</div>`)
      .join('');
    const f = $('#gForm');
    if (f && M.s.got?.includes(me)) f.outerHTML = '<p style="text-align:center"><b>正解！</b> ほかの人を待っています</p>';
  }
}
const fourHTML = () => {
  const s = M.s;
  return `<div class="f4">${[...s.b].map((c, i) => `<button data-act="gDrop" data-n="${i % 7}" aria-label="${(i % 7) + 1}列目" class="${c === '.' ? '' : 'c' + c}${s.last === i ? ' last' : ''}${s.win?.includes(i) ? ' win' : ''}"><i></i></button>`).join('')}</div>`;
};
setInterval(() => {
  const t = $('#gtm');
  if (t && M?.endAt) t.textContent = Math.max(0, Math.ceil((M.endAt - Date.now()) / 1000));
}, 250);
function gTap() {
  const s = M?.s;
  if (!s || M.game !== 'quick' || M.tapped === s.r + '/' + s.run || !['wait', 'fake', 'go'].includes(s.ph)) return;
  if (s.ph === 'go' && !M.goAt) return;
  M.tapped = s.r + '/' + s.run;
  act({ k: 'tap', r: s.r, ms: s.ph === 'go' ? performance.now() - M.goAt : -1 });
  if (M) gShow();
}
function gPrize(w) {
  const k = M.id + '/' + M.s.run;
  if (M.paid === k || (!M.s.run && M.host === me)) return;
  M.paid = k;
  petGive(M.x, 5);
  const g = G();
  rollDay();
  g.d.gp = (g.d.gp || 0) + 1;
  track('mg');
  if (M.s.why && !M.s.b && !M.s.ans) {
    M.pz = '';
    return;
  }
  const win = w.includes(me);
  if (win) g.c.win = (g.c.win || 0) + 1;
  if (g.d.gp <= 10) {
    const n = (win ? 10 : 3) * (golden() ? 2 : 1);
    pay(n);
    M.pz = `+${n}pt${golden() ? '（ゴールデンタイムで2倍）' : ''}`;
  } else M.pz = 'きょうの対戦ptは上限です';
  saveP();
  if (win) {
    beep(784, 4);
    playFx('fx_conf');
  }
}

function gCoop(n) {
  const k = M.id + '/' + M.s.run;
  if (M.paid === k) return;
  M.paid = k;
  petGive(M.x, 5);
  const g = G();
  rollDay();
  g.d.gp = (g.d.gp || 0) + 1;
  track('mg');
  if (M.game === 'fix') g.c.fix = Math.max(g.c.fix || 0, n);
  if (g.d.gp <= 10) {
    const p = (3 + Math.min(6, n) * 4) * (golden() ? 2 : 1);
    pay(p);
    M.pz = `全員に +${p}pt${golden() ? '（ゴールデンタイムで2倍）' : ''}`;
  } else M.pz = 'きょうの対戦ptは上限です';
  saveP();
  if (n) {
    beep(784, 4);
    playFx('fx_conf');
  }
}

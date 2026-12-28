const $ = s => document.querySelector(s);
const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const str = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const rnd = n => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[oneOf(31)]).join('');
/* One of n, every one equally likely: numbers that do not fit are thrown away instead of being folded over. */
function oneOf(n) {
  let mask = 1;
  while (mask < n - 1) mask = mask * 2 + 1;
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a);
  while ((a[0] & mask) >>> 0 >= n);
  return (a[0] & mask) >>> 0;
}
const lsGet = k => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch (e) {
    return null;
  }
};
const lsSet = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch (e) {
    return false;
  }
};
const DICE = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'],
  RX = ['👍', '😂', '🔥', '😮', 'GG'],
  WD = ['日', '月', '火', '水', '木', '金', '土'];
const STAMPS = ['GG！', 'ナイス！', '今からやる？', 'ちょい待ち', 'おつかれ', 'もう1戦！', '寝落ち注意'];
const SEED = ['スプラトゥーン3', 'マイクラ', 'APEX', 'スマブラ', 'フォートナイト', 'マリオカート', 'Among Us', '桃鉄'];
const TITLES = [
  [0, '見習いプレイヤー'],
  [30, 'ルーキー'],
  [100, 'いつものメンバー'],
  [250, '頼れる仲間'],
  [500, '伝説のプレイヤー'],
  [1000, '殿堂入り'],
];
const VBASE = [{ id: 'voice', name: '通話ルーム', v: true }];
const BASE = [
  { id: 'general', name: '雑談' },
  { id: 'boshu', name: 'ゲーム募集' },
  { id: 'meibamen', name: '名場面' },
];
const COLS = [
    'meta',
    'pet',
    'pins',
    'chans',
    'msgs',
    'plans',
    'polls',
    'reads',
    'scores',
    'raid',
    'shop',
    'buys',
    'cups',
    'plays',
  ],
  OWN = ['react', 'rsvp', 'done', 'votes'];
const COLORS = ['#ff4f6d', '#ff8a3c', '#e0b400', '#3cb371', '#2bb0c8', '#5b7cff', '#a05bff', '#e05bb5'];

let P = lsGet('tamariba:profile') || { name: '', notif: false };
/* P.rooms: every hangout this device belongs to. P.dms: people with a DM, at most one each. */
if (!Array.isArray(P.rooms)) P.rooms = P.room ? [P.room] : [];
delete P.room;
if (!Array.isArray(P.dms)) P.dms = [];
if (!Array.isArray(P.block)) P.block = [];
if (!Array.isArray(P.friends)) P.friends = [];
if (!P.reqs) P.reqs = {};
if (!P.out) P.out = {};
if (!P.fcode) P.fcode = '';
const MAXROOMS = 20;
/* A "context" is one hangout or one DM. X is the one on screen; D/prof/A/online are shortcuts into it. */
const S = new Map(),
  DM = new Map(),
  FR = new Map(); /* FR: a private two-person link per friend, so DMs work without a shared hangout */
const links = () => [...S.values(), ...FR.values()];
let X = null,
  D = null,
  prof = null,
  A = {},
  me = null,
  online = new Set();
function setX(x) {
  if (x?.fun && X && !X.fun) chatX = X;
  if (X && X !== x) {
    X.last = X.dm && !X.home && !X.fun ? { view: 'chat', ch: 'dm' } : { view: V.view, ch: V.view === 'call' ? V.vc : V.ch };
    clearTimeout(typT);
    typing(false);
  }
  X = x;
  D = x.D;
  prof = x.prof;
  A = x.A;
  online = x.online;
}
const V = { view: 'chat', ch: 'general', vc: 'voice', openRx: null, stick: true };
const C = {
  srv: null,
  vc: null,
  local: null,
  remotes: {},
  screen: null,
  camTrack: null,
  sent: new Set(),
  wait: {},
  re: {},
  pk: {},
  hold: {},
  boost: false,
  face: 'user',
};

const PC = window.tbPC || null; // inside the Windows app
if (!P.dev) P.dev = rnd(12);
const saveP = () => {
  if (bye) return;
  bkDirty = true;
  // storage full: make room among the oldest messages rather than lose points and friends
  for (let i = 0; i < 6 && !lsSet('tamariba:profile', P); i++) if (!roomFor()) break;
  devProf();
};
const blank = () => ({
  meta: {},
  pet: {},
  pins: {},
  subs: {},
  scores: {},
  raid: {},
  shop: {},
  buys: {},
  cups: {},
  plays: {},
  chans: {},
  msgs: {},
  plans: {},
  polls: {},
  reads: {},
  games: { list: [], u: 0 },
  people: {},
  lastRead: {},
});
const keyOf = x => (x.dm ? 'tamariba:dm:' + x.uid : 'tamariba:' + x.info.code);
function flush(x) {
  clearTimeout(x.saveT);
  if (!x.dirty || x.gone) return;
  x.dirty = false;
  {
    const l = JSON.stringify(x.D.lastRead);
    if (x.lrS !== l) {
      x.lrS = l;
      devOp({ k: keyOf(x), lr: x.D.lastRead });
    }
  }
  for (let i = 0; i < 5; i++) {
    if (lsSet(keyOf(x), x.D)) return;
    const a = Object.values(x.D.msgs).sort((p, q) => ord(q) - ord(p));
    if (a.length < 20) break;
    a.slice(Math.floor(a.length * 0.7)).forEach(m => delete x.D.msgs[m.id]);
    if (!i) toast('保存場所がいっぱいなので、古いメッセージから消しています');
  }
}
function roomFor() {
  const x = [...S.values(), ...DM.values()].sort((a, b) => Object.keys(b.D.msgs).length - Object.keys(a.D.msgs).length)[0],
    l = x ? Object.values(x.D.msgs).sort((p, q) => ord(q) - ord(p)) : [];
  if (l.length < 20) return false;
  l.slice(Math.floor(l.length * 0.7)).forEach(m => delete x.D.msgs[m.id]);
  toast('保存場所がいっぱいなので、古いメッセージから消しています');
  return lsSet(keyOf(x), x.D);
}
const save = (x = X) => {
  if (x.gone) return;
  x.dirty = true;
  bkDirty = true;
  clearTimeout(x.saveT);
  x.saveT = setTimeout(() => flush(x), 1000);
};
function loadD(k) {
  const d = Object.assign(blank(), lsGet(k) || {});
  // also what an earlier version already let in
  for (const c of COLS) {
    const o = {};
    for (const i in d[c] || {}) {
      const v = tameItem(d[c][i]);
      if (v) o[i] = v;
    }
    d[c] = o;
  }
  if (!d.games || !Array.isArray(d.games.list)) d.games = { list: [], u: 0 };
  for (const i in d.scores) if (!(Date.parse(d.scores[i]?.w) > Date.now() - 25 * 864e5)) delete d.scores[i];
  // finished sales are forgotten after a while
  for (const c of ['shop', 'buys'])
    for (const i in d[c]) if ((c === 'buys' || d[c][i]?.deleted) && !(d[c][i]?.at > Date.now() - 45 * 864e5)) delete d[c][i];
  for (const i in d.cups) if (!((d.cups[i]?.e || d.cups[i]?.at) > Date.now() - 45 * 864e5)) delete d.cups[i];
  for (const i in d.raid) if (!(Date.parse(d.raid[i]?.w) > Date.now() - 25 * 864e5)) delete d.raid[i];
  return d;
}
const toast = t => {
  const e = $('#toast');
  e.textContent = t;
  e.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (e.hidden = true), 2600);
};
const fmt = ts => {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]}) ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const until = ts => {
  let m = Math.round((ts - Date.now()) / 60000);
  if (m <= 0) return 'いま！';
  const d = Math.floor(m / 1440),
    h = Math.floor((m % 1440) / 60);
  m %= 60;
  return 'あと' + (d ? d + '日' : '') + (h ? h + '時間' : '') + (!d ? m + '分' : '');
};
function nameOf(id, x = X) {
  if (id === me) return P.name || 'あなた';
  const n = str(x?.D.people[id]?.name, 24);
  if (n) return n;
  let b = null;
  for (const c of [...S.values(), ...DM.values()]) {
    const p = c.D.people[id];
    if (p && p.name && (!b || (p.seen || 0) > (b.seen || 0))) b = p;
  }
  return b ? str(b.name, 24) : '名無し';
}
const colorOf = id => {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
};
const ava = (id, on) =>
  `<span class="ava ${frCls(id)}" style="background:${colorOf(id)}">${esc(nameOf(id)[0] || '?')}${on === undefined ? '' : `<i class="${on ? 'on' : ''}"></i>`}</span>`;
const routes = uid => links().filter(s => s.room && s.online.has(uid));
const isOn = id => id === me || routes(id).length > 0;
const live = col => Object.values(D[col]).filter(x => x && !x.deleted);
const liveIn = (x, col) => Object.values(x.D[col]).filter(i => i && !i.deleted);
/* a removed channel is only hidden (hid), so its messages survive and it can be brought back from settings */
const chAll = (x, v) => {
  const o = x.D.chans;
  return (v ? VBASE : BASE)
    .filter(b => !o[b.id]?.deleted)
    .map(b => ({ ...b, hid: !!o[b.id]?.hid }))
    .concat(
      liveIn(x, 'chans')
        .filter(c => typeof c.name === 'string' && !!c.v === !!v && ![...BASE, ...VBASE].some(b => b.id === c.id))
        .sort((a, b) => (a.at || 0) - (b.at || 0)),
    );
};
const chans = (x = X) => (x.dm ? [{ id: 'dm', name: nameOf(x.uid, x) }] : chAll(x).filter(c => !c.hid));
const vchans = (x = X) => (x.dm ? [] : chAll(x, true).filter(c => !c.hid));
const homeCh = (x = X) => (x.dm ? 'dm' : chans(x)[0]?.id || 'general');
const vcName = (x, id) => chAll(x, true).find(c => c.id === id)?.name || '通話ルーム';
const own = (m, uid) => (m && m[uid] ? m[uid].v : undefined);
const inviteCode = () => X.info.code + '.' + X.info.secret + '.' + encodeURIComponent(X.info.title);
const inviteLink = () =>
  location.protocol === 'file:' ? inviteCode() : location.origin + location.pathname + '#j=' + inviteCode();
let tone;
const beep = (f = 660, n = 2) => {
  try {
    tone = tone || new AudioContext();
    tone.resume();
    for (let i = 0; i < n; i++) {
      const o = tone.createOscillator(),
        g = tone.createGain();
      o.frequency.value = f + i * 220;
      g.gain.value = 0.08;
      o.connect(g).connect(tone.destination);
      const t = tone.currentTime + i * 0.15;
      o.start(t);
      o.stop(t + 0.1);
    }
  } catch (e) {}
};

/* ---------- the log of games: which ones, how long, and what to play next ----------
   Minutes come from the small helper program for Windows (helper/tamariba-game-timer.bat, it answers only on this very computer)
   and from the status "ゲーム中" with the name of the game.
   g.gt: 'source|game' -> seconds in all, only ever growing; g.gd: 'day|source|game' -> seconds; g.gn: game -> name */
const HELP = 'http://127.0.0.1:47821';
/* id: [name, tags, program names, words people type, more]   F free to start, S for Switch, Z not recommended by itself (for adults) */
const GC = {
  minecraft: ['マイクラ（Minecraft）', 'box coop build', 'minecraft minecraft.windows', 'マイクラ マインクラフト minecraft'],
  roblox: ['Roblox', 'box party', 'robloxplayerbeta', 'ロブロックス roblox', 'F'],
  terraria: ['テラリア', 'box coop action', 'terraria', 'テラリア terraria'],
  corekeeper: ['Core Keeper', 'box coop build', 'corekeeper', 'コアキーパー'],
  valheim: ['Valheim', 'survive coop build', 'valheim', 'ヴァルヘイム'],
  palworld: ['パルワールド', 'survive coop build', 'palworld-win64-shipping', 'パルワールド パルワ palworld'],
  dst: ["Don't Starve Together", 'survive coop', 'dontstarve_steam_x64 dontstarve_steam', 'ドンスタ'],
  raft: ['Raft', 'survive coop build', 'raft', 'ラフト'],
  satisfactory: [
    'Satisfactory',
    'build coop',
    'factorygamesteam-win64-shipping factorygameegs-win64-shipping',
    'サティスファクトリー',
  ],
  factorio: ['Factorio', 'build coop', 'factorio', 'ファクトリオ'],
  valorant: ['VALORANT', 'fps versus', 'valorant-win64-shipping', 'ヴァロラント ヴァロ valorant', 'F'],
  apex: ['Apex Legends', 'fps br', 'r5apex r5apex_dx12', 'エーペックス エペ apex', 'F'],
  fortnite: ['フォートナイト', 'fps br box', 'fortniteclient-win64-shipping', 'フォートナイト フォトナ fortnite', 'F'],
  overwatch: ['オーバーウォッチ', 'fps versus', 'overwatch', 'オーバーウォッチ ow2', 'F'],
  cs2: ['Counter-Strike 2', 'fps versus', 'cs2', 'cs2 csgo', 'FZ'],
  finals: ['THE FINALS', 'fps versus', 'discovery', 'ファイナルズ', 'F'],
  rivals: ['マーベル・ライバルズ', 'fps versus action', 'marvel-win64-shipping', 'マーベルライバルズ', 'F'],
  pubg: ['PUBG', 'fps br', 'tslgame', 'pubg', 'FZ'],
  splatoon: ['スプラトゥーン3', 'fps versus party', '', 'スプラ スプラトゥーン splatoon', 'S'],
  lol: ['リーグ・オブ・レジェンド', 'moba versus', 'league of legends', 'lol リーグオブレジェンド', 'F'],
  dota2: ['Dota 2', 'moba versus', 'dota2', 'dota', 'F'],
  unite: ['ポケモンユナイト', 'moba versus', '', 'ユナイト ポケモンユナイト', 'FS'],
  rocket: ['ロケットリーグ', 'sport versus', 'rocketleague', 'ロケットリーグ ロケリ', 'F'],
  efootball: ['eFootball', 'sport versus', 'efootball', 'イーフト efootball', 'F'],
  fallguys: ['フォールガイズ', 'party', 'fallguys_client_game', 'フォールガイズ', 'F'],
  amongus: ['Among Us', 'party talk', 'among us', 'アモアス アモングアス among'],
  goose: ['Goose Goose Duck', 'party talk', 'goose goose duck', 'グースグースダック ググダ', 'F'],
  human: ['ヒューマンフォールフラット', 'party coop', 'human', 'ヒューマンフォールフラット'],
  overcooked: ['オーバークック', 'party coop', 'overcooked2 overcooked all you can eat', 'オーバークック'],
  picopark: ['PICO PARK', 'party coop', 'pico park pico_park', 'ピコパーク'],
  peak: ['PEAK', 'coop party', 'peak', 'ピーク'],
  repo: ['R.E.P.O.', 'horror coop talk', 'repo', 'レポ'],
  lethal: ['Lethal Company', 'horror coop talk', 'lethal company', 'リーサルカンパニー リーサル'],
  phasmo: ['Phasmophobia', 'horror coop talk', 'phasmophobia', 'ファズモフォビア ファズモ'],
  dbd: [
    'Dead by Daylight',
    'horror versus',
    'deadbydaylight-win64-shipping deadbydaylight-egs-shipping',
    'dbd デッドバイデイライト',
    'Z',
  ],
  mario: ['マリオカート', 'race party', '', 'マリカ マリオカート', 'S'],
  smash: ['スマブラ', 'fight versus party', '', 'スマブラ スマッシュブラザーズ', 'S'],
  momo: ['桃鉄', 'party board', '', '桃鉄 桃太郎電鉄', 'S'],
  animal: ['あつまれ どうぶつの森', 'life', '', 'あつ森 どうぶつの森', 'S'],
  sf6: ['ストリートファイター6', 'fight versus', 'streetfighter6', 'スト6 ストリートファイター'],
  tekken: ['鉄拳8', 'fight versus', 'polaris-win64-shipping', '鉄拳'],
  forza: ['Forza Horizon', 'race open', 'forzahorizon5 forzahorizon4 forzahorizon6', 'フォルツァ'],
  ets2: ['Euro Truck Simulator 2', 'race life', 'eurotrucks2', 'ユーロトラック'],
  mhwilds: [
    'モンスターハンター',
    'hunt coop action',
    'monsterhunterwilds monsterhunterworld monsterhunterrise',
    'モンハン モンスターハンター',
  ],
  elden: ['エルデンリング', 'rpg action open', 'eldenring', 'エルデンリング'],
  nightreign: ['エルデンリング ナイトレイン', 'action coop rogue', 'nightreign', 'ナイトレイン'],
  genshin: ['原神', 'rpg open action', 'genshinimpact yuanshen', '原神', 'F'],
  hsr: ['崩壊：スターレイル', 'rpg', 'starrail', 'スタレ スターレイル', 'F'],
  zzz: ['ゼンレスゾーンゼロ', 'rpg action', 'zenlesszonezero', 'ゼンゼロ', 'F'],
  ff14: ['ファイナルファンタジー14', 'rpg coop', 'ffxiv_dx11', 'ff14 ffxiv'],
  dqx: ['ドラゴンクエストX', 'rpg coop', 'dqxgame', 'ドラクエ10 dqx'],
  stardew: ['Stardew Valley', 'life coop', 'stardew valley stardewmoddingapi', 'スターデュー'],
  slay: ['Slay the Spire', 'card rogue', 'slaythespire slaythespire2', 'スレスパ'],
  balatro: ['Balatro', 'card rogue', 'balatro', 'バラトロ'],
  shadow: ['シャドウバース', 'card versus', 'shadowversewb shadowverse', 'シャドバ', 'F'],
  vampire: ['Vampire Survivors', 'action rogue', 'vampiresurvivors', 'ヴァンサバ'],
  hollow: ['ホロウナイト', 'action solo', 'hollow_knight hollow knight silksong', 'ホロウナイト シルクソング'],
  cuphead: ['Cuphead', 'action coop', 'cuphead', 'カップヘッド'],
  ittakes: ['It Takes Two', 'coop action', 'ittakestwo', 'イットテイクストゥー'],
  split: ['Split Fiction', 'coop action', 'splitfiction', 'スプリットフィクション'],
  osu: ['osu!', 'rhythm', 'osu!', 'osu オス', 'F'],
  gd: ['Geometry Dash', 'rhythm action', 'geometrydash', 'ジオメトリーダッシュ ジオメ'],
  uma: ['ウマ娘', 'life', 'umamusume umamusumeprettyderby_jpn', 'ウマ娘', 'F'],
  gta5: ['GTA V', 'open action', 'gta5 gta5_enhanced', 'gta', 'Z'],
};
const GTAG = {
  box: 'つくって遊ぶ',
  build: 'つくる系',
  coop: '協力プレイ',
  survive: 'サバイバル',
  fps: 'シューティング',
  versus: '対戦',
  br: 'バトルロイヤル',
  moba: 'チーム戦略',
  sport: 'スポーツ',
  party: 'わいわい系',
  talk: 'しゃべって楽しい',
  horror: 'ホラー',
  race: 'レース・運転',
  fight: '格闘',
  board: 'ボードゲーム',
  life: 'のんびり',
  hunt: '狩り',
  action: 'アクション',
  rpg: 'RPG',
  open: '広い世界の冒険',
  rogue: '何度も挑戦する系',
  card: 'カード',
  solo: 'じっくり1人で',
  rhythm: 'リズム',
};
const gNorm = t =>
  str(t, 60)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s・:：!！'’.,|\-_]/g, '');
const gByExe = {},
  gByWord = {};
for (const [id, [n, , ex, wd]] of Object.entries(GC)) {
  // program names may hold spaces, so the words are tried in every joined form
  const w = ex.split(' ').filter(Boolean);
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j <= w.length; j++) gByExe[w.slice(i, j).join(' ')] ??= id;
  for (const k of [n, id, ...wd.split(' ')]) if (k) gByWord[gNorm(k)] = id;
}
/* one id for the same game, however it was found */
const gId = (raw, name) => {
  const e = gByExe[String(raw).toLowerCase()] || gByWord[gNorm(name || '')];
  if (e) return e;
  const n = gNorm(name || raw);
  // typed names are often longer or shorter than the listed ones
  for (const k in gByWord) if (k.length >= 3 && n.startsWith(k)) return gByWord[k];
  return 'x' + n.slice(0, 40);
};
const gName = id => (Object.hasOwn(GC, id) ? GC[id][0] : str(G().gn?.[id], 60) || str(id, 60).slice(1) || 'ゲーム');
const gTags = id => (Object.hasOwn(GC, id) ? GC[id][1].split(' ') : []);
const gFlag = (id, f) => Object.hasOwn(GC, id) && (GC[id][4] || '').includes(f);
const dayAgo = n => dayKey(new Date(Date.now() - n * 864e5));

function logAdd(src, id, name, sec, day = dayKey()) {
  if (!(sec > 0)) return;
  const g = G(),
    a = src + '|' + id,
    b = day + '|' + a;
  g.gt = g.gt || {};
  g.gd = g.gd || {};
  g.gn = g.gn || {};
  g.gt[a] = (g.gt[a] || 0) + sec;
  g.gd[b] = (g.gd[b] || 0) + sec;
  if (name && !Object.hasOwn(GC, id)) g.gn[id] = str(name, 60);
}
/* [{id, s: seconds}], the longest first; days: how far back, 0 for all time */
function logTop(days = 0) {
  const g = G(),
    o = {},
    from = days ? dayAgo(days - 1) : '';
  for (const [k, s] of Object.entries((days ? g.gd : g.gt) || {})) {
    const p = k.split('|');
    if (days && p[0] < from) continue;
    const id = p.at(-1);
    o[id] = (o[id] || 0) + (+s || 0);
  }
  return Object.entries(o)
    .map(([id, s]) => ({ id, s }))
    .filter(e => e.s >= 60)
    .sort((a, b) => b.s - a.s);
}
function mergeLog(o, a, b) {
  const old = dayAgo(60);
  for (const k of ['gt', 'gd']) if (a[k] || b[k]) o[k] = maxMap(a[k] || {}, b[k] || {});
  for (const k in o.gd || {}) if (k < old) delete o.gd[k];
  if (a.gn || b.gn) o.gn = { ...a.gn, ...b.gn };
}

/* --- the helper program --- */
let HP = { on: false, at: 0, now: null, err: '', recent: [], off: [] };
const helpUse = () => !!PC || lsGet('tamariba:pc') === 1;
const helpOk = () => HP.on && Date.now() - HP.at < 60e3;
async function helpAsk(path = '/play') {
  const r = PC
    ? { ok: true, json: () => PC.timer(path) }
    : await fetch(HELP + path, { cache: 'no-store', targetAddressSpace: 'loopback', signal: AbortSignal.timeout?.(8000) });
  if (!r.ok) throw 0;
  const d = await r.json();
  if (d.app !== 'tamariba-timer' || !Array.isArray(d.g) || !/^[a-z0-9]{6,20}$/.test(d.h)) throw 0;
  return d;
}
async function helpTick(path) {
  if (!me || !P.name || bye) return false;
  try {
    const d = await helpAsk(path),
      g = G(),
      src = 'p' + d.h;
    g.gs = g.gs || {}; // 'computer|program' -> seconds already taken over
    let sec = 0,
      ch = false;
    for (const e of d.g.slice(0, 500)) {
      if (!e || typeof e.id !== 'string' || !(e.t > 0)) continue;
      const raw = e.id.replace(/\|/g, ' ').slice(0, 60),
        id = gId(raw, e.n),
        k = d.h + '|' + raw,
        was = g.gs[k] || 0;
      if (e.t <= was) continue;
      let left = e.t - was;
      g.gs[k] = e.t;
      // the newest days first: what is new was played most recently
      for (const [day, s] of Object.entries(e.d || {}).sort((a, b) => (a[0] < b[0] ? 1 : -1))) {
        if (left <= 0 || !/^\d{4}-\d\d-\d\d$/.test(day)) break;
        const kd = day + '|' + k,
          n = Math.min(left, Math.max(0, (+s || 0) - (g.gs[kd] || 0)));
        g.gs[kd] = (g.gs[kd] || 0) + n;
        logAdd(src, id, str(e.n, 60), n, day);
        left -= n;
        sec += n;
      }
      if (left > 0) {
        logAdd(src, id, str(e.n, 60), left, dayAgo(15));
        sec += left;
      }
      ch = true;
    }
    for (const k in g.gs) if (/^\d{4}-/.test(k) && k < dayAgo(20)) delete g.gs[k];
    HP = {
      on: true,
      at: Date.now(),
      now:
        d.now && typeof d.now.id === 'string'
          ? { id: gId(d.now.id, d.now.n), n: str(d.now.n, 60), raw: str(d.now.id, 60) }
          : null,
      err: '',
      recent: (d.recent || []).slice(0, 8),
      off: (d.off || []).slice(0, 100),
    };
    // no points twice while the status is keeping the time as well
    if (sec && !(P.pl0 && P.pld === P.dev)) plAdd(sec * 1000);
    if (ch) saveP();
    helpSta();
  } catch (e) {
    const was = HP.on;
    HP = { ...HP, on: false, now: null };
    if (was) helpSta();
  }
  if (X === FUN && V.view === 'log' && !document.querySelector('#main details[open]')) renderMain();
  return HP.on;
}
setInterval(() => helpUse() && helpTick(), 20e3);
setTimeout(() => helpUse() && helpTick(), 7000);
/* what is being played right now shows as the status, if wanted; a status chosen by hand is left alone */
function helpSta() {
  const s = P.st && P.st.u > Date.now() ? P.st : null,
    want = P.gsh && HP.on && HP.now ? gName(HP.now.id).slice(0, 20) : '';
  if (s && !s.auto) return;
  if (!want && !s) return;
  if (want && s && s.t === want && s.u - Date.now() > 4 * 60e3) return;
  const look = (s?.t || '') !== want;
  P.st = want ? { k: 'game', t: want, u: Date.now() + 10 * 60e3, auto: 1 } : null;
  P.stU = Date.now();
  saveP();
  shareProf(true);
  if (look) renderAll();
}

/* --- what friends are told: the week and the whole, eight games at most, only if one agrees --- */
let shAt = 0,
  shWas = '';
function logShare(force) {
  if (!me || !P.name || bye) return;
  const wk = Object.fromEntries(logTop(7).map(e => [e.id, e.s])),
    top = P.gsh
      ? logTop()
          .sort((a, b) => (wk[b.id] || 0) - (wk[a.id] || 0) || b.s - a.s)
          .slice(0, 8)
          .map(e => [e.id, gName(e.id), Math.round((wk[e.id] || 0) / 60), Math.round(e.s / 60)])
      : [],
    sig = JSON.stringify(top);
  if (!force && (sig === shWas || Date.now() - shAt < 10 * 60e3)) return;
  shWas = sig;
  shAt = Date.now();
  for (const x of S.values()) {
    const id = 'g' + me,
      old = x.D.plays[id];
    if (!top.length && !old?.w?.length) continue;
    if (JSON.stringify(old?.w) !== sig) put('plays', { id, by: me, at: Date.now(), w: top }, x);
  }
}
setInterval(logShare, 60e3);
const okPlays = (uid, it) =>
  !!it && it.by === uid && it.id === 'g' + uid && Array.isArray(it.w) && JSON.stringify(it.w).length < 3000;
/* game -> [{u, w: minutes this week, t: minutes in all}] */
function friendGames() {
  const o = {},
    seen = {};
  for (const x of S.values())
    for (const p of Object.values(x.D.plays || {})) {
      if (
        !p ||
        p.deleted ||
        p.by === me ||
        !Array.isArray(p.w) ||
        isBan(x, p.by) ||
        P.block.includes(p.by) ||
        (seen[p.by]?.at || 0) >= p.at
      )
        continue;
      seen[p.by] = p;
    }
  for (const p of Object.values(seen))
    for (const e of p.w.slice(0, 8)) {
      if (!Array.isArray(e) || typeof e[0] !== 'string' || !(e[3] > 0)) continue;
      const id = Object.hasOwn(GC, e[0]) ? e[0] : gId(e[0], e[1]);
      (o[id] = o[id] || { n: str(e[1], 60), l: [] }).l.push({
        u: p.by,
        w: Date.now() - p.at < 8 * 864e5 ? +e[2] || 0 : 0,
        t: +e[3] || 0,
      });
    }
  return o;
}

/* --- what to play next: friends first, then what resembles one's favourites --- */
function gameTips() {
  const mine = logTop(),
    tot = mine.reduce((a, e) => a + e.s, 0) || 1,
    like = {},
    fr = friendGames(),
    lists = new Set([...S.values()].flatMap(x => (x.D.games?.list || []).map(n => gId('', n))));
  for (const e of mine) for (const t of gTags(e.id)) like[t] = (like[t] || 0) + e.s / tot;
  const played = Object.fromEntries(mine.map(e => [e.id, e.s])),
    ids = new Set([...Object.keys(GC), ...Object.keys(fr)]);
  const out = [];
  for (const id of ids) {
    if ((played[id] || 0) > 3600 || (gFlag(id, 'Z') && !fr[id])) continue;
    const f = fr[id]?.l || [],
      tags = gTags(id),
      sim = tags.reduce((a, t) => a + (like[t] || 0), 0) / Math.max(2, tags.length),
      group = tags.some(t => ['coop', 'party', 'talk'].includes(t)) ? 0.15 : 0,
      sc = f.length * 1.2 + Math.min(1, f.reduce((a, e) => a + e.w, 0) / 600) + sim * 1.6 + group + (lists.has(id) ? 0.5 : 0);
    let why = '';
    if (f.length) {
      const b = [...f].sort((a, c) => c.w - a.w || c.t - a.t)[0];
      why = `${nameOf(b.u)}${f.length > 1 ? ` ほか${f.length - 1}人` : ''}が${b.w ? '今週' + mins(b.w) : '合計' + mins(b.t)}遊んでいます`;
    } else if (sim > 0.05) {
      const t = tags.reduce((a, c) => ((like[c] || 0) > (like[a] || 0) ? c : a), tags[0]),
        s = mine.find(e => gTags(e.id).includes(t));
      why = `「${gName(s.id)}」が好きな人に。同じ「${GTAG[t]}」です`;
    } else if (lists.has(id)) why = 'たまり場のゲームリストに入っています';
    else if (group) why = `みんなで遊びやすい「${GTAG[tags.find(t => ['party', 'talk', 'coop'].includes(t))]}」です`;
    if (why)
      out.push({
        id,
        n: fr[id] && !Object.hasOwn(GC, id) ? fr[id].n : gName(id),
        sc: sc + (hash(id + dayKey()) % 100) / 1000,
        why,
      });
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, 6);
}

/* --- screens --- */
const gBar = (id, n, sec, max, extra = '') =>
  `<div class="gb"><div class="row" style="justify-content:space-between;flex-wrap:nowrap;gap:10px"><b style="overflow-wrap:anywhere">${esc(n)}</b><span style="white-space:nowrap">${mins(Math.round(sec / 60))}</span></div><div class="meter"><i style="width:${Math.max(2, (sec / max) * 100)}%"></i></div>${extra}</div>`;
function logHTML() {
  const wk = logTop(7),
    all = logTop(),
    l = V.lgAll ? all : wk,
    sum = a => a.reduce((s, e) => s + e.s, 0),
    g = G(),
    fr = friendGames(),
    tips = gameTips(),
    days = Array.from({ length: 7 }, (_, i) => {
      const d = dayAgo(6 - i);
      return [d, Object.entries(g.gd || {}).reduce((a, [k, s]) => a + (k.startsWith(d + '|') ? s : 0), 0)];
    }),
    top = Math.max(3600, ...days.map(d => d[1]));
  const now = helpOk() && HP.now;
  return `<div class="lead"><span>今週のゲーム時間</span><div style="font:34px/1.2 'DotGothic16',monospace;color:var(--sun)">${mins(Math.round(sum(wk) / 60))}</div>${now ? `<span class="cd">いま「${esc(gName(now.id))}」を計測中</span>` : ''}
    <div class="wk7" role="img" aria-label="7日間のゲーム時間">${days
      .map(
        ([d, s]) =>
          `<div><i style="height:${s ? Math.max(4, (s / top) * 72) : 0}px"></i><small>${s >= 60 ? (s >= 3600 ? (s / 3600).toFixed(1) + '時間' : Math.round(s / 60) + '分') : ''}</small><span>${+d.slice(8)}日</span></div>`,
      )
      .join('')}</div></div>
  ${l.length || helpOk() ? '' : helpCard()}
  <div class="card"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">遊んだゲーム</h3><div class="row" style="gap:6px"><button class="${V.lgAll ? '' : 'go'}" data-act="lgV" data-v="">今週</button><button class="${V.lgAll ? 'go' : ''}" data-act="lgV" data-v="1">全部</button></div></div>${
    l.length
      ? l
          .slice(0, 20)
          .map(e => gBar(e.id, gName(e.id), e.s, l[0].s))
          .join('')
      : '<p class="mute" style="margin:0">まだ記録がありません。下の方法で測ると、ここにゲームごとの時間が出ます。</p>'
  }</div>
  <div class="card"><h3>次に遊ぶなら</h3><p class="mute" style="margin-top:0">友達が遊んでいるゲームと、あなたがよく遊ぶゲームの種類から選んでいます。</p>${tips
    .map(
      t =>
        `<div class="gl"><div style="flex:1 1 190px"><b>${esc(t.n)}</b>${gFlag(t.id, 'F') ? ' <span class="cd">基本無料</span>' : ''}${gFlag(t.id, 'S') ? ' <span class="cd">Switch</span>' : ''}<br><span class="mute">${esc(t.why)}</span></div></div>`,
    )
    .join(
      '',
    )}<p class="mute" style="margin-bottom:0">無料かどうかや対象年齢は変わることがあるので、始める前に公式のページで確かめてね。</p></div>
  <div class="card"><h3>友達が遊んでいるゲーム</h3>${
    Object.keys(fr).length
      ? Object.entries(fr)
          .sort((a, b) => b[1].l.reduce((s, e) => s + e.w * 10 + e.t, 0) - a[1].l.reduce((s, e) => s + e.w * 10 + e.t, 0))
          .slice(0, 10)
          .map(
            ([id, e]) =>
              `<div class="gl"><div style="flex:1 1 190px"><b>${esc(Object.hasOwn(GC, id) ? gName(id) : e.n)}</b><br><span class="mute">${e.l
                .sort((a, b) => b.w - a.w || b.t - a.t)
                .slice(0, 5)
                .map(q => `${esc(nameOf(q.u))} ${q.w ? '今週' + mins(q.w) : '合計' + mins(q.t)}`)
                .join('、')}</span></div></div>`,
          )
          .join('')
      : '<p class="mute" style="margin:0">友達が記録を見せる設定にすると、ここに出ます。</p>'
  }<label class="belc"><input type="checkbox" id="gshChk" ${P.gsh ? 'checked' : ''}> 自分の記録も、たまり場の人に見せる（遊んだゲームと時間、いま遊んでいるゲーム）</label></div>
  ${l.length || helpOk() ? helpCard() : ''}
  <div class="card"><h3>スマホ・Switchなどのゲーム</h3><p class="mute" style="margin-top:0">ゲームの名前を入れて始めると、アプリを閉じていても時間を測ります（3時間まで）。</p>${gaming() && !P.st.auto ? `<p style="margin:0 0 8px"><b>${esc(P.st.t || 'ゲーム')}</b> を計測中</p><button class="end2" data-act="plGo" data-v="">終わる</button>` : '<button class="go" data-act="gmNew">ゲームを始める</button>'}</div>`;
}
function helpCard() {
  const on = helpOk();
  if (TOUCH || !/Win/.test(navigator.platform + navigator.userAgent))
    return on
      ? ''
      : '<div class="card"><h3>パソコンのゲームを自動で測る</h3><p class="mute" style="margin:0">Windowsのパソコンでたまり場を開くと、ここから準備できます。記録は、同じアカウントのスマホでも見られます。</p></div>';
  if (on)
    return `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">パソコンの自動計測</h3><span class="cd">つながっています</span></div><p class="mute" style="margin:8px 0">いちばん前に出ているゲームの時間を測っています。</p>
    <details><summary>ゲームなのに数えられない・ゲームじゃないのに数えられる</summary>${HP.now ? `<div class="gl"><div style="flex:1 1 160px"><b>${esc(HP.now.n)}</b><br><span class="mute">いまゲームとして計測中</span></div><button data-act="hpOff" data-id="${esc(HP.now.raw)}">ゲームじゃない</button></div>` : ''}${HP.recent
      .filter(e => e && typeof e.id === 'string')
      .map(
        e =>
          `<div class="gl"><div style="flex:1 1 160px"><b>${esc(str(e.n, 60))}</b><br><span class="mute">最近前に出したソフト</span></div><button data-act="hpAdd" data-id="${esc(str(e.id, 60))}">これはゲーム</button></div>`,
      )
      .join(
        '',
      )}<p class="mute">この一覧は、このパソコンの中だけのものです。友達には見えません。</p></details>${PC ? '' : '<button class="x" data-act="hpStop" style="margin-top:8px">つなぐのをやめる</button>'}</div>`;
  if (PC && pcSet?.timer === false)
    return '<div class="card"><h3>パソコンのゲームを自動で測る</h3><p class="mute" style="margin-top:0">いまはOFFです。ONにすると、いちばん前に出ているソフトの名前を見て、ゲームの時間を記録します。画面や入力した文字は見ません。</p><button class="go" data-act="pcTm">ONにする</button></div>';
  if (PC) return '<div class="card"><h3>パソコンの自動計測</h3><p class="mute" style="margin:0">準備しています…</p></div>';
  return `<div class="card"><h3>パソコンのゲームを自動で測る</h3><p style="margin-top:0">小さな補助アプリを動かしておくと、どのゲームをどれだけ遊んだかを自動で記録します。無料です。</p>${hasExe ? '<p><b>「パソコンのアプリ」を入れると、下の準備をしなくても自動で測れます。</b></p><button class="go" data-act="inst" style="margin-bottom:10px">アプリを見る</button>' : ''}<ol class="stp"><li>下のボタンで補助アプリをダウンロードする</li><li>ダウンロードしたファイルをダブルクリックする。「WindowsによってPCが保護されました」や「発行元を確認できません」と出たら、<b>詳細情報</b>→<b>実行</b></li><li>黒い窓に「動いています」と出たら、ここに戻って「つなぐ」を押す</li><li>ブラウザに「このデバイス上の他のアプリへのアクセス」などと聞かれたら、<b>許可</b>を押す</li></ol><div class="row"><a class="abtn" href="helper/tamariba-game-timer.bat" download="tamariba-game-timer.bat">補助アプリをダウンロード</a><button class="go" data-act="hpOn">つなぐ</button></div>${HP.err ? `<p style="color:var(--acc)">${esc(HP.err)}</p>` : ''}<p class="mute" style="margin-bottom:0">見るのは、いちばん前に出ているソフトの名前だけです。画面や入力した文字は見ません。記録は自分のパソコンに置かれ、たまり場のページにだけ渡します。中身はメモ帳で開いて読めます。やめるときは、黒い窓を閉じるだけです。</p></div>`;
}
async function helpAct(a, id) {
  if (a === 'hpOn') {
    toast('補助アプリを探しています…');
    lsSet('tamariba:pc', 1);
    HP.err = '';
    if (await helpTick()) {
      toast('つながりました！');
      if (P.gsh === undefined) askShare();
    } else {
      lsSet('tamariba:pc', 0);
      let st = '';
      for (const n of ['loopback-network', 'local-network-access'])
        try {
          st = st || (await navigator.permissions.query({ name: n })).state;
        } catch (e) {}
      HP.err =
        st === 'denied'
          ? 'ブラウザが、補助アプリへの接続を止めています。アドレスの左のマークを押して、ローカルネットワークやデバイス上のアプリへのアクセスを「許可」にしてね。'
          : '補助アプリが見つかりません。黒い窓に「動いています」と出ているか確かめて、もう一度押してね。';
    }
  } else if (a === 'hpStop') {
    lsSet('tamariba:pc', 0);
    HP = { ...HP, on: false, now: null };
    helpSta();
    toast('つなぐのをやめました。補助アプリも止めるなら、黒い窓を閉じてね');
  } else {
    await helpTick((a === 'hpAdd' ? '/add' : '/off') + '?x=' + encodeURIComponent(id));
    toast(a === 'hpAdd' ? 'ゲームとして数えます' : 'もう数えません');
  }
  if (X === FUN) renderMain();
}
function askShare() {
  pop(
    '友達に見せる？',
    `<p style="margin-top:0">遊んだゲームと時間、いま遊んでいるゲームを、たまり場の人に見せますか？見せると、友達への「おすすめ」にも役立ちます。</p><button class="wb go" data-act="gshSet" data-v="1">見せる</button><button class="wb" data-act="gshSet" data-v="">自分だけで見る</button><p class="mute" style="margin-bottom:0">あとから変えられます。</p>`,
    'gsh',
  );
}
function setShare(v) {
  P.gsh = v ? 1 : 0;
  saveP();
  logShare(true);
  helpSta();
}
/* starting a game by name, for phones and consoles */
function gameStartPop() {
  const l = [...new Set([...logTop().map(e => gName(e.id)), ...[...S.values()].flatMap(x => x.D.games?.list || [])])].slice(
    0,
    10,
  );
  pop(
    'ゲームを始める',
    `<form id="gmForm"><label class="fl2">ゲームの名前<input id="gmN" maxlength="20" required autocomplete="off" placeholder="例：スプラトゥーン3"></label>${l.length ? `<div class="ckl" style="margin-bottom:12px">${l.map(n => `<button type="button" data-act="gmPick" data-v="${esc(str(n, 20))}">${esc(str(n, 20))}</button>`).join('')}</div>` : ''}<button class="go wide">はじめる</button><p class="mute" style="margin-bottom:0">友達には「ゲーム中」とゲームの名前が見えます。</p></form>`,
    'gm',
  );
}
document.addEventListener('submit', e => {
  if (e.target.id !== 'gmForm') return;
  e.preventDefault();
  const n = $('#gmN').value.trim().slice(0, 20);
  if (!n) return;
  setSta('game', n);
  if (X.fun) renderMain();
});
document.addEventListener('change', e => {
  if (e.target.id !== 'gshChk') return;
  setShare(e.target.checked);
  toast(P.gsh ? 'たまり場の人に見えるようにしました' : '自分だけに見えるようにしました');
});

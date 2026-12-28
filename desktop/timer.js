// ゲームの時間を測る。見るのは、いちばん前に出ている窓のソフト名だけ。
// 記録は %LOCALAPPDATA%\Tamariba\play.json（黒い窓の補助アプリと同じ場所・同じ形）。
const fs = require('node:fs'),
  path = require('node:path'),
  http = require('node:http'),
  crypto = require('node:crypto');

const PORT = 47821,
  STEP = 5000;
const list = s => new Set(s.split(','));
const KNOWN = list(
  'valorant-win64-shipping,fortniteclient-win64-shipping,r5apex,r5apex_dx12,minecraft.windows,robloxplayerbeta,genshinimpact,starrail,zenlesszonezero,overwatch,rocketleague,cs2,dota2,terraria,pubg,tslgame,osu!,ffxiv_dx11,umamusume,nikke,league of legends,efootball,gta5,tekken8,palworld-win64-shipping,escapefromtarkov,bf2042,cod,helldivers2,geometrydash,eurotrucks2,fc25,fc26,fc27,blackdesert64,toram,maplestory,dragonnest,pso2,dqx,ddda,diablo iv,hearthstone,wow,sc2,heroesofthestorm,lostark',
);
const NOT_GAME = list(
  'steam,steamwebhelper,steamservice,epicgameslauncher,battle.net,riotclientservices,riotclientux,riotclient,leagueclient,leagueclientux,eadesktop,ealauncher,origin,upc,ubisoftconnect,galaxyclient,playnite.desktopapp,wallpaper32,wallpaper64,wallpaperservice32,ui32,blender,aseprite,krita,obs64,obs32,vtube studio,vrserver,vrmonitor,vrdashboard,soundpad,lossless scaling,unitycrashhandler64,unitycrashhandler32,crashreportclient,robloxstudiobeta,curseforge,lunar client,tamariba',
);
const PLACES = [
  'steamapps\\common',
  'Epic Games',
  'Riot Games',
  'XboxGames',
  'GOG Galaxy\\Games',
  'GOG Games',
  'EA Games',
  'Ubisoft Game Launcher\\games',
  'HoYoPlay\\games',
].map(p => new RegExp('\\\\' + p.replace(/\\/g, '\\\\') + '\\\\([^\\\\]+)\\\\', 'i'));

function whatGame(f, more = [], off = []) {
  if (!f?.path) return null;
  const exe = f.path.split(/[\\/]/).pop().replace(/\.exe$/i, ''),
    low = exe.toLowerCase();
  if (off.includes(low)) return null;
  if (low === 'javaw' || low === 'java') {
    if (
      /Minecraft|Lunar Client|Badlion|Feather|Forge|Fabric|NeoForge/i.test(f.title || '') ||
      /\\\.minecraft\\|\\\.lunarclient\\|\\curseforge\\minecraft\\|\\PrismLauncher\\|\\ModrinthApp\\/i.test(f.path)
    )
      return { id: 'minecraft', n: 'Minecraft' };
    if (!more.includes(low)) return null;
  }
  if (NOT_GAME.has(low)) return null;
  const place = PLACES.map(p => f.path.match(p)).find(Boolean)?.[1];
  if (!place && !KNOWN.has(low) && !more.includes(low)) return null;
  return { id: low, n: (place || f.desc || exe).slice(0, 60) };
}

const dayOf = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

class Timer {
  // front(): {path, title, desc} | null
  constructor({ dir, site, front }) {
    Object.assign(this, { dir, site, front, file: path.join(dir, 'play.json'), now: null, recent: [], server: null });
    this.load();
  }
  load() {
    this.data = { h: '', g: {}, more: [], off: [] };
    let o;
    try {
      o = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch (e) {
      // こわれた記録は別の名前で残して、新しくはじめる
      if (e.code !== 'ENOENT')
        try {
          fs.copyFileSync(this.file, this.file + '.broken');
        } catch {}
    }
    const strs = l => (Array.isArray(l) ? l : l ? [l] : []).filter(s => typeof s === 'string');
    if (o && typeof o === 'object') {
      this.data.h = /^[a-z0-9]{6,20}$/.test(o.h) ? o.h : '';
      this.data.more = strs(o.more);
      this.data.off = strs(o.off);
      for (const [k, g] of Object.entries(o.g || {})) if (g && +g.t >= 0) this.data.g[k] = { n: String(g.n), t: +g.t, d: { ...g.d } };
    }
    if (!this.data.h) {
      this.data.h = crypto.randomBytes(6).toString('hex');
      this.save();
    }
  }
  save() {
    this.dirty = false;
    this.savedAt = Date.now();
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      fs.writeFileSync(this.file + '.new', JSON.stringify(this.data));
      fs.renameSync(this.file + '.new', this.file);
    } catch {}
  }
  tick(t = Date.now()) {
    const sec = (t - (this.last ?? t)) / 1000;
    this.last = t;
    let f = null;
    try {
      f = this.front();
    } catch {}
    const w = whatGame(f, this.data.more, this.data.off);
    if (f?.path && !w) {
      const e = f.path.split(/[\\/]/).pop().replace(/\.exe$/i, ''),
        id = e.toLowerCase();
      if (id !== 'tamariba') this.recent = [{ id, n: (f.desc || e).slice(0, 60) }, ...this.recent.filter(r => r.id !== id)].slice(0, 8);
    }
    // スリープから戻ったときなど、長くあいた時間は数えない
    if (w && this.now?.id === w.id && sec > 0 && sec < 30) {
      const g = (this.data.g[w.id] ||= { n: w.n, t: 0, d: {} }),
        day = dayOf(t);
      g.n = w.n;
      g.t += sec;
      g.d[day] = (g.d[day] || 0) + sec;
      for (const k of Object.keys(g.d).sort().slice(0, -60)) delete g.d[k];
      this.dirty = true;
    }
    this.now = w;
    if (this.dirty && t - (this.savedAt || 0) > 30e3) this.save();
  }
  answer(url) {
    const [p, q = ''] = url.split('?');
    let x = '';
    try {
      x = decodeURIComponent(q.match(/^x=([^&]{1,200})$/)?.[1] || '').toLowerCase();
    } catch {}
    const d = this.data;
    if ((p === '/add' || p === '/off') && x) {
      const [to, from] = p === '/add' ? ['more', 'off'] : ['off', 'more'];
      d[from] = d[from].filter(e => e !== x);
      if (!d[to].includes(x) && d[to].length < 100) d[to].push(x);
      this.save();
    } else if (p !== '/play') return null;
    const since = dayOf(Date.now() - 14 * 864e5),
      floor = o => Object.fromEntries(Object.entries(o).filter(([k]) => k >= since).map(([k, v]) => [k, Math.floor(v)]));
    return {
      app: 'tamariba-timer',
      v: 1,
      h: d.h,
      now: this.now,
      g: Object.entries(d.g).map(([id, g]) => ({ id, n: g.n, t: Math.floor(g.t), d: floor(g.d) })),
      recent: this.recent,
      off: d.off,
    };
  }
  // 同じ入り口を使うので、補助アプリと二重に数えることはない。ブラウザで開いたたまり場にも答えられる
  listen(port = PORT) {
    return new Promise(ok => {
      const s = http.createServer((q, r) => {
        const send = (code, body) => {
          r.writeHead(code, {
            'Access-Control-Allow-Origin': this.site,
            'Access-Control-Allow-Private-Network': 'true',
            'Access-Control-Allow-Methods': 'GET',
            Vary: 'Origin',
            'Cache-Control': 'no-store',
            'Content-Type': 'application/json; charset=utf-8',
          });
          r.end(body ? JSON.stringify(body) : undefined);
        };
        if (q.headers.origin !== this.site || !new RegExp(`^(127\\.0\\.0\\.1|localhost):${port}$`).test(q.headers.host || '')) return send(403);
        if (q.method === 'OPTIONS') return send(204);
        if (q.method !== 'GET') return send(405);
        const a = this.answer(q.url);
        send(a ? 200 : 404, a);
      });
      s.on('error', () => ok(false));
      s.listen(port, '127.0.0.1', () => {
        this.server = s;
        ok(true);
      });
    });
  }
  // 補助アプリが先に動いているときは、測るのはそちらにまかせて、記録だけもらう
  async ask(url) {
    if (this.server) return this.answer(url);
    const r = await fetch(`http://127.0.0.1:${PORT}${url}`, { headers: { Origin: this.site }, signal: AbortSignal.timeout(4000) });
    return r.json();
  }
  async start() {
    const go = async () => {
      if (this.server) return this.tick();
      if (Date.now() - (this.tried || 0) < 30e3) return;
      this.tried = Date.now();
      if (await this.listen()) this.load();
    };
    await go();
    this.loop = setInterval(go, STEP);
  }
  stop() {
    clearInterval(this.loop);
    if (this.dirty) this.save();
    this.server?.close();
    // もう一度はじめられるように
    this.server = this.now = null;
    this.last = undefined;
    this.recent = [];
    this.tried = 0;
  }
}

module.exports = { Timer, whatGame, dayOf };

// Windows に「いちばん前の窓は、どのソフト？」と聞く
let api;
function load() {
  const koffi = require('koffi'),
    user = koffi.load('user32.dll'),
    kernel = koffi.load('kernel32.dll'),
    ver = koffi.load('version.dll');
  return {
    koffi,
    front: user.func('void* __stdcall GetForegroundWindow()'),
    key: user.func('int16_t __stdcall GetAsyncKeyState(int k)'),
    give: user.func('bool __stdcall SetForegroundWindow(void* h)'),
    cursor: user.func('bool __stdcall GetCursorInfo(_Inout_ uint8_t* b)'),
    pidOf: user.func('uint32 __stdcall GetWindowThreadProcessId(void* h, _Out_ uint32* pid)'),
    textOf: user.func('int __stdcall GetWindowTextW(void* h, _Out_ uint16_t* s, int n)'),
    open: kernel.func('void* __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)'),
    close: kernel.func('bool __stdcall CloseHandle(void* h)'),
    nameOf: kernel.func('bool __stdcall QueryFullProcessImageNameW(void* h, uint32 f, _Out_ uint16_t* s, _Inout_ uint32* n)'),
    verSize: ver.func('uint32 __stdcall GetFileVersionInfoSizeW(str16 f, void* z)'),
    verGet: ver.func('bool __stdcall GetFileVersionInfoW(str16 f, uint32 z, uint32 n, _Out_ uint8_t* b)'),
  };
}
const text = (b, n) => b.toString('utf16le', 0, n * 2);
const descs = new Map();
// ファイルの説明（例：notepad.exe → メモ帳）。版の情報の中から FileDescription を探す
function descOf(path) {
  if (descs.has(path)) return descs.get(path);
  let d = '';
  try {
    const n = api.verSize(path, null);
    if (n > 0 && n < 1e6) {
      const b = Buffer.alloc(n);
      if (api.verGet(path, 0, n, b)) {
        const key = Buffer.from('FileDescription\0', 'utf16le'),
          i = b.indexOf(key);
        if (i > 0) {
          let p = i + key.length;
          while (p % 4) p += 2;
          let e = p;
          while (e + 1 < n && b.readUInt16LE(e)) e += 2;
          d = b.toString('utf16le', p, e).trim();
        }
      }
    }
  } catch {}
  if (descs.size > 200) descs.clear();
  descs.set(path, d);
  return d;
}
function front() {
  if (process.platform !== 'win32') return null;
  api ||= load();
  const w = api.front();
  if (!w) return null;
  const pid = [0];
  api.pidOf(w, pid);
  if (!pid[0]) return null;
  const h = api.open(0x1000, false, pid[0]); // 名前を聞くだけの、いちばん弱い許可
  if (!h) return null;
  const b = Buffer.alloc(2048),
    n = [1024],
    ok = api.nameOf(h, 0, b, n);
  api.close(h);
  if (!ok) return null;
  const path = text(b, n[0]),
    t = Buffer.alloc(600);
  return { path, title: text(t, api.textOf(w, t, 300)), desc: descOf(path) };
}
/* 窓 w をつかんで動かすと、Windows は w を手前の窓にして、遊んでいるゲームからキーをうばう。
   マウスが w の上に来たときに手前だった窓を覚えておき、動かし終わったら返す。返り値は、テストで見る記録 */
function giveBack(w) {
  if (process.platform !== 'win32') return null;
  api ||= load();
  const me = w.getNativeWindowHandle().readBigUInt64LE(),
    at = h => (h ? api.koffi.address(h) : 0n),
    log = [];
  let was = null,
    moving = false;
  const see = () => {
    const h = api.front();
    if (h && at(h) !== me) was = h;
  };
  const held = () => (api.key(1) | api.key(2)) & 0x8000;
  const back = why => {
    if (!was || moving || w.isDestroyed()) return;
    // ふちや上をつかんだ直後に返すと、つかむのが取り消される。はなすまで待つ
    if (held()) return void setTimeout(() => back(why), 50);
    const now = at(api.front());
    if (now && now !== me) return; // もう、ほかの窓が選ばれている
    log.push([why, api.give(was), at(api.front()) === at(was)]);
    if (log.length > 40) log.shift();
  };
  w.hookWindowMessage(0x84, () => !moving && see()); // WM_NCHITTEST：押される前に、上を通っただけで来る
  w.hookWindowMessage(0x231, () => (moving = true)); // WM_ENTERSIZEMOVE
  w.hookWindowMessage(0x232, () => {
    moving = false; // WM_EXITSIZEMOVE
    for (const ms of [0, 60, 200]) setTimeout(() => !moving && back('moved'), ms);
  });
  w.on('focus', () => setTimeout(() => !moving && back('focus'), 0));
  return log;
}
/* 枠のない窓 w の、左右と下のふちの内側をつかんで、大きさを変えられるようにする。
   Windows にまかせると、つかめるのは窓の外がわだけで、キーもうばう。ここでは窓を手前にしないまま変える */
const EDGE = 7,
  CORNER = 20;
function edges(w, screen) {
  if (process.platform !== 'win32') return;
  api ||= load();
  const wc = w.webContents,
    [minW, minH] = w.getMinimumSize();
  let look = '',
    css = Promise.resolve(null),
    pulling = null;
  const zone = (x, y) => {
    const [W, H] = w.getContentSize(),
      r = W - 1 - x,
      b = H - 1 - y;
    if (Math.min(x, r, b) >= EDGE) return '';
    const v = b < (Math.min(x, r) < EDGE ? CORNER : EDGE) ? 's' : '',
      h = x < (b < EDGE ? CORNER : EDGE) ? 'w' : r < (b < EDGE ? CORNER : EDGE) ? 'e' : '';
    return v + h;
  };
  // マウスの形を ↔ などに変える
  const show = z => {
    if (z === look) return;
    look = z;
    css = css.then(async old => {
      if (w.isDestroyed()) return null;
      if (old) await wc.removeInsertedCSS(old);
      return z ? wc.insertCSS(`*{cursor:${z}-resize!important}`) : null;
    }).catch(() => null);
  };
  const stop = () => {
    clearInterval(pulling);
    pulling = null;
  };
  w.on('closed', stop);
  wc.on('before-mouse-event', (e, m) => {
    if (pulling) return e.preventDefault();
    if (m.type === 'mouseLeave') return show('');
    if (m.type !== 'mouseMove' && m.type !== 'mouseDown') return;
    const z = zone(m.x, m.y);
    show(z);
    if (!z || m.type !== 'mouseDown' || m.button !== 'left') return;
    e.preventDefault(); // 下のボタンは押さない
    const from = w.getBounds(),
      p = screen.getCursorScreenPoint();
    pulling = setInterval(() => {
      if (w.isDestroyed()) return stop();
      const q = screen.getCursorScreenPoint(),
        dx = q.x - p.x,
        dy = q.y - p.y,
        n = { ...from };
      if (z.includes('e')) n.width = Math.max(minW, from.width + dx);
      if (z.includes('w')) {
        n.width = Math.max(minW, from.width - dx);
        n.x = from.x + from.width - n.width;
      }
      if (z.includes('s')) n.height = Math.max(minH, from.height + dy);
      w.setBounds(n);
      if (!((api.key(1) | api.key(2)) & 0x8000)) stop(); // はなした
    }, 15);
  });
}
/* ゲームがマウスを使っている間は、見えないマウスが画面の中を動いている。小窓の上に来ると、動きもクリックも小窓が取ってしまう。
   マウスが見えない間は、小窓をすりぬけさせる。見えるようになったら、また押せる */
function hiddenMouse() {
  const b = Buffer.alloc(24); // CURSORINFO：大きさ、見えているか、形、場所
  b.writeUInt32LE(24, 0);
  if (!api.cursor(b)) return false;
  const seen = b.readUInt32LE(4); // 0＝かくれている、1＝見えている（形がなければ見えない）、2＝指でさわっている
  return seen === 0 || (seen === 1 && b.readBigUInt64LE(8) === 0n);
}
function through(w) {
  if (process.platform !== 'win32') return null;
  api ||= load();
  const o = { on: true, now: false },
    t = setInterval(() => {
      if (w.isDestroyed()) return clearInterval(t);
      const want = o.on && hiddenMouse();
      if (want === o.now) return;
      w.setIgnoreMouseEvents((o.now = want));
    }, 80);
  w.on('closed', () => clearInterval(t));
  return o;
}
module.exports = { front, giveBack, edges, through };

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
    give: user.func('bool __stdcall SetForegroundWindow(void* h)'),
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
   押される前に手前だった窓を覚えておき、動かし終わったら返す */
function giveBack(w) {
  if (process.platform !== 'win32') return;
  api ||= load();
  let was = null,
    moving = false;
  const back = () => {
    if (was && !w.isDestroyed() && w.isFocused()) api.give(was);
  };
  w.hookWindowMessage(0x21, () => !w.isFocused() && (was = api.front())); // WM_MOUSEACTIVATE
  w.hookWindowMessage(0x231, () => (moving = true)); // WM_ENTERSIZEMOVE
  w.hookWindowMessage(0x232, () => {
    moving = false; // WM_EXITSIZEMOVE
    setTimeout(back, 0);
  });
  w.on('focus', () => setTimeout(() => !moving && back(), 0));
}
module.exports = { front, giveBack };

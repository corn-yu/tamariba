// たまり場の Windows アプリ。中身はいつも公開中のページなので、ページの更新はそのまま届く。
const { app, BrowserWindow, Tray, Menu, Notification, desktopCapturer, globalShortcut, ipcMain, powerMonitor, nativeImage, session, shell } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  { execFileSync } = require('node:child_process');
const { Timer } = require('./timer'),
  { front } = require('./front');

const SITE = 'https://corn-yu.github.io/tamariba/',
  ORIGIN = new URL(SITE).origin,
  SMOKE = process.argv.find(a => a.startsWith('--smoke='))?.slice(8), // 組み立てたときの自動テスト
  asset = f => path.join(__dirname, 'assets', f);

app.setAppUserModelId('io.github.corn-yu.tamariba');
if (SMOKE) app.setPath('userData', path.join(SMOKE, 'user'));
// 隠れている間も、友達とのつながりを保つ
app.commandLine.appendSwitch('disable-features', 'IntensiveWakeUpThrottling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (SMOKE && !process.env.REAL_SOUND) app.commandLine.appendSwitch('use-fake-device-for-media-stream');

let win = null,
  tray = null,
  timer = null,
  quitting = false,
  inCall = false,
  keyOk = true;

/* ---------- 設定 ---------- */
const setFile = () => path.join(app.getPath('userData'), 'settings.json');
const KEYS = ['', 'F6', 'F8', 'F9', 'F10', 'Control+Shift+M', 'Alt+M', 'Pause'];
// timer：前に出ているソフトの名前を見るので、はじめての人は自分でONにするまで動かさない。前から使っている人は、これまでどおり
const set = { key: 'Control+Shift+M', tray: true, told: false, box: null, timer: !!SMOKE };
function loadSet() {
  try {
    const o = JSON.parse(fs.readFileSync(setFile(), 'utf8'));
    if (KEYS.includes(o.key)) set.key = o.key;
    if (typeof o.tray === 'boolean') set.tray = o.tray;
    set.told = !!o.told;
    set.timer = o.timer !== false;
    if (o.box && [o.box.width, o.box.height].every(n => n > 300 && n < 9000)) set.box = o.box;
  } catch {}
}
const saveSet = () => {
  try {
    fs.writeFileSync(setFile(), JSON.stringify(set));
  } catch {}
};
const loginArgs = { args: ['--hidden'] };
const state = () => ({
  key: set.key,
  keyOk,
  tray: set.tray,
  timer: set.timer,
  auto: app.getLoginItemSettings(loginArgs).openAtLogin,
  ver: app.getVersion(),
});

/* マイクのキーは通話の間だけ使う。ふだんは、ほかのソフトのキーをじゃましない */
function hotkey() {
  globalShortcut.unregisterAll();
  if (!set.key) return void (keyOk = true);
  try {
    keyOk = globalShortcut.register(set.key, () => inCall && win?.webContents.send('mic'));
  } catch {
    keyOk = false;
  }
  if (!inCall) globalShortcut.unregisterAll();
}

/* ---------- 窓 ---------- */
const isOurs = u => {
  try {
    const x = new URL(u);
    return x.origin === ORIGIN && x.pathname.startsWith('/tamariba/');
  } catch {
    return false;
  }
};
const outside = u => /^https?:\/\//i.test(u) && shell.openExternal(u);
function show() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}
function makeWin(hidden) {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    ...set.box,
    minWidth: 380,
    minHeight: 480,
    show: false,
    title: 'たまり場',
    icon: asset('icon.ico'),
    backgroundColor: '#2a1730',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  if (!hidden) win.once('ready-to-show', () => win.show());
  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url, frameName }) => {
    // 通話の小窓。ほかの窓やゲームの上に出しつづける
    if (url === 'about:blank' && frameName === 'tamariba-mini')
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          alwaysOnTop: true,
          focusable: false, // 押しても、遊んでいるゲームからキーをうばわない（ボタンはそのまま押せる）
          frame: false, // つかむ所と閉じるボタンはページの中にある
          minWidth: 200,
          minHeight: 160,
          show: true,
          minimizable: false,
          maximizable: false,
          fullscreenable: false,
          skipTaskbar: true,
          autoHideMenuBar: true,
          icon: asset('icon.ico'),
          backgroundColor: '#120c15',
          webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
        },
      };
    outside(url);
    return { action: 'deny' };
  });
  wc.on('did-create-window', w => {
    w.setAlwaysOnTop(true, 'screen-saver');
    try {
      const f = require('./front');
      w.gaveBack = f.giveBack(w);
      f.edges(w, require('electron').screen);
      w.through = f.through(w);
    } catch {}
    w.removeMenu();
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', e => e.preventDefault());
  });
  wc.on('will-navigate', (e, url) => {
    if (isOurs(url) || url.startsWith('file:')) return;
    e.preventDefault();
    outside(url);
  });
  // 開けないとき（ネットがないなど）は、少し待ってやり直す
  wc.on('did-fail-load', (e, code, d, url, main) => {
    if (!main || code === -3 || url.startsWith('file:')) return;
    win.loadFile(path.join(__dirname, 'offline.html'));
    setTimeout(() => win && !isOurs(wc.getURL()) && win.loadURL(SITE), 8000);
  });
  wc.on('render-process-gone', (e, d) => d.reason !== 'clean-exit' && !quitting && setTimeout(() => win?.loadURL(SITE), 1000));
  wc.on('context-menu', (e, p) => {
    const f = p.editFlags,
      m = [];
    if (p.isEditable) m.push({ label: '切り取り', role: 'cut', enabled: f.canCut });
    if (p.selectionText) m.push({ label: 'コピー', role: 'copy' });
    if (p.isEditable) m.push({ label: '貼り付け', role: 'paste', enabled: f.canPaste });
    if (m.length) Menu.buildFromTemplate(m).popup({ window: win });
  });
  win.on('close', e => {
    set.box = win.getNormalBounds();
    saveSet();
    if (quitting || !set.tray) return;
    e.preventDefault();
    win.hide();
    if (!set.told) {
      set.told = true;
      saveSet();
      tell({ title: 'たまり場は右下で動いています', body: '呼び出しや通知が届きます。終わらせるときは、右下のアイコンを右クリック→「終了」' });
    }
  });
  win.on('closed', () => {
    win = null;
    if (!quitting) app.quit();
  });
  win.loadURL(SITE);
}

/* ---------- お知らせ ---------- */
const live = new Map();
function tell({ title, body, tag, data }) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: title.slice(0, 120), body: body.slice(0, 300), icon: asset('icon.png'), silent: true });
  const key = tag || title;
  live.get(key)?.close();
  live.set(key, n);
  n.on('click', () => {
    show();
    if (data && typeof data.key === 'string') win?.webContents.send('open', { key: data.key, ch: String(data.ch || '') });
  });
  n.on('close', () => live.get(key) === n && live.delete(key));
  n.show();
}

/* ---------- 画面共有：どの画面を見せるか選ぶ窓 ----------
   通話に入ったときに隠して用意しておき、押されたらすぐ出す。名前は一瞬でわかるので先に並べ、時間のかかる縮小写真はあとから入れる */
let picker = null;
function readyPicker() {
  if (picker || !win) return picker;
  const w = new BrowserWindow({
    parent: win,
    modal: true,
    show: false,
    width: 780,
    height: 580,
    title: '見せる画面を選ぶ',
    icon: asset('icon.ico'),
    backgroundColor: '#2a1730',
    autoHideMenuBar: true,
    minimizable: false,
    webPreferences: { preload: path.join(__dirname, 'pick-preload.js'), contextIsolation: true, sandbox: true },
  });
  // looking for the windows takes longest the first time, so that is done ahead as well
  picker = { w, loaded: new Promise(ok => w.webContents.once('did-finish-load', ok)), early: sources(['screen', 'window'], NONE).catch(() => []) };
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.on('closed', () => {
    if (picker?.w === w) picker = null;
    if (inCall && !quitting) setTimeout(readyPicker, 500);
  });
  w.loadFile(path.join(__dirname, 'pick.html'));
  return picker;
}
const NONE = { width: 0, height: 0 };
const sources = (types, size) => desktopCapturer.getSources({ types, thumbnailSize: size, fetchWindowIcons: false });
async function pickScreen() {
  const p = readyPicker();
  if (!p) return null;
  const w = p.w;
  w.show();
  let got = null,
    all = new Map();
  const over = new Promise(ok => {
    const h = (e, id) => {
      if (e.sender !== w.webContents) return;
      got = all.get(id) || null;
      w.close();
    };
    ipcMain.on('picked', h);
    w.once('closed', () => {
      ipcMain.off('picked', h);
      ok();
    });
  });
  const send = async (l, whole) => {
    await p.loaded;
    if (w.isDestroyed()) return;
    const many = l.filter(s => s.id.startsWith('screen')).length > 1,
      own = [w.getTitle()];
    const o = l
      .filter(s => !own.includes(s.name))
      .map(s => ({
        id: s.id,
        name: s.id.startsWith('screen') ? (many ? `画面全体（${s.name}）` : '画面全体') : s.name,
        img: s.thumbnail.isEmpty() ? '' : 'data:image/jpeg;base64,' + s.thumbnail.toJPEG(70).toString('base64'),
      }));
    for (const s of l) all.set(s.id, s);
    w.webContents.send('sources', o, !!whole);
  };
  (async () => {
    await send(await p.early);
    await send(await sources(['screen', 'window'], NONE), true);
    const size = { width: 240, height: 150 };
    await send(await sources(['screen'], size));
    await send(await sources(['window'], size));
  })().catch(() => {});
  await over;
  return got;
}

/* ---------- アプリの更新 ----------
   新しい版は裏で受け取っておく。ページの「更新する」を押すと、入れ替えて開き直す。押すまでは入れ替えない */
let updater = null;
const upd = { v: '', st: '', pct: 0 }; // st: '' なし / get 受け取り中 / ready 入れ替えられる / bad 失敗
function updSay(o) {
  Object.assign(upd, o);
  if (win && !win.isDestroyed()) win.webContents.send('upd', upd);
}
function updates() {
  updater = require('electron-updater').autoUpdater;
  // 終わらせたときに裏で入れ替えると、すぐ開き直した人のアプリを途中で閉じてしまう。入れ替えるのは「更新する」を押したときだけ
  updater.autoInstallOnAppQuit = false;
  if (SMOKE) {
    const w = k => m => fs.appendFileSync(path.join(SMOKE, 'updater.txt'), `${k} ${m?.stack || m}\n`);
    updater.logger = { info: w('i'), warn: w('w'), error: w('e'), debug: w('d') };
  }
  updater.on('update-available', i => updSay({ v: String(i.version), st: 'get', pct: 0 }));
  updater.on('download-progress', p => Math.floor(p.percent) !== upd.pct && updSay({ pct: Math.floor(p.percent) }));
  updater.on('update-downloaded', i => (updFile = i.downloadedFile || '') + updSay({ v: String(i.version), st: 'ready', pct: 100 }));
  updater.on('error', () => {
    if (upd.st !== 'get') return;
    updSay({ st: 'bad' });
    clearTimeout(updAgain);
    updAgain = setTimeout(updLook, 120e3);
  });
  setTimeout(updLook, SMOKE ? 100 : 8e3);
  setInterval(updLook, 3600e3);
}
let updAgain = 0,
  updFile = '';
const updLook = async () => {
  if (updater && upd.st !== 'get' && upd.st !== 'ready')
    await updater.checkForUpdates().catch(() => {
      // ネットの調子が悪かっただけかもしれないので、少しあとでもう一度
      clearTimeout(updAgain);
      updAgain = setTimeout(updLook, 120e3);
    });
  return upd;
};
function updNow() {
  if (upd.st !== 'ready') return false;
  // セットアップ（installer.nsh）は、この目印があるときだけ、入れ替えたあとにアプリを開く
  const dir = path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'Tamariba');
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'reopen'), '1');
  } catch {}
  // 入れ替えの途中でパソコンが切れたりすると、アプリが消えたままになる。そのときは次にパソコンをつけたときに、もう一度入れる
  // （入れ終わると installer.nsh がこの予約を消す）
  if (process.platform === 'win32' && updFile)
    try {
      const cmd = `"${updFile}" /S --updated`;
      execFileSync('reg.exe', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\RunOnce', '/v', 'TamaribaRepair', '/t', 'REG_SZ', '/d', cmd, '/f'], {
        windowsHide: true,
        stdio: 'ignore',
      });
      if (SMOKE) fs.writeFileSync(path.join(SMOKE, 'repair.txt'), cmd);
    } catch {}
  quitting = true;
  setTimeout(() => updater.quitAndInstall(true, false), 200);
  return true;
}

/* ---------- ページとのやりとり ---------- */
const fromPage = e => e.sender === win?.webContents && isOurs(e.senderFrame?.url || '');
const on = (k, f) => ipcMain.on(k, (e, d) => fromPage(e) && f(d));
const handle = (k, f) =>
  ipcMain.handle(k, (e, ...a) => {
    if (!fromPage(e)) throw new Error('not allowed');
    return f(...a);
  });
handle('get', state);
function timerOn(v) {
  if (v === set.timer) return;
  set.timer = v;
  if (v) timer.start();
  else timer.stop();
}
handle('set', (k, v) => {
  if (k === 'key' && KEYS.includes(v)) {
    set.key = v;
    hotkey();
  } else if (k === 'tray') set.tray = !!v;
  else if (k === 'timer') timerOn(!!v);
  else if (k === 'auto') app.setLoginItemSettings({ openAtLogin: !!v, ...loginArgs });
  saveSet();
  return state();
});
handle('updGet', () => upd);
handle('updLook', updLook);
handle('updNow', updNow);
handle('timer', p => (/^\/(play|add\?x=[^&]{1,300}|off\?x=[^&]{1,300})$/.test(p) && set.timer ? timer.ask(p) : null));
on('notify', d => tell(d));
on('call', v => {
  inCall = v;
  hotkey();
  if (v) setTimeout(readyPicker, 1500);
  else picker?.w.close();
});
let soundAsk = 0;
on('sound', back => {
  soundAsk = Date.now() + 5e3;
  // 更新のあとに自動で続けるときも始められるように、「押した」ことにして呼ぶ
  win?.webContents.executeJavaScript(`window.tbSound?.(${!!back}), 0`, true).catch(() => {});
});
on('badge', n => {
  tray?.setToolTip(n ? `たまり場（新着${n}）` : 'たまり場');
  win.setOverlayIcon(n > 0 ? nativeImage.createFromPath(asset(`badge${Math.min(10, Math.floor(n))}.png`)) : null, n ? `新着${n}` : '');
});
on('attention', () => {
  if (!win.isVisible()) win.showInactive();
  win.flashFrame(true);
});

/* ---------- はじめる ---------- */
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', show);
  app.on('before-quit', () => {
    quitting = true;
    timer?.stop();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(async () => {
    loadSet();
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: 'たまり場',
          submenu: [
            { label: '読み込み直す', role: 'reload' },
            { label: '大きく', role: 'zoomIn', accelerator: 'Control+;' },
            { label: '小さく', role: 'zoomOut' },
            { label: '元の大きさ', role: 'resetZoom' },
            { label: '全画面', role: 'togglefullscreen' },
          ],
        },
      ]),
    );
    const ses = session.defaultSession,
      may = ['media', 'notifications', 'fullscreen', 'clipboard-sanitized-write', 'clipboard-read', 'speaker-selection', 'display-capture', 'persistent-storage', 'mediaKeySystem'];
    ses.setPermissionRequestHandler((wc, p, ok, d) => ok(may.includes(p) && isOurs(d.requestingUrl || wc?.getURL() || '')));
    ses.setPermissionCheckHandler((wc, p, org) => may.includes(p) && org.replace(/\/$/, '') === ORIGIN);
    ses.setDisplayMediaRequestHandler((q, ok) => {
      // 「パソコンの音も流す」。このアプリ自身の音（友達の声）を除いた、パソコンの音ぜんぶ。画面は使わないが、渡さないと断られる
      if (Date.now() < soundAsk && q.audioRequested) {
        soundAsk = 0;
        return sources(['screen'], NONE)
          .then(l => ok({ video: l[0], audio: { id: 'loopbackWithoutChrome', name: 'System audio' } }))
          .catch(() => ok({}));
      }
      pickScreen()
        .then(s => ok(s ? { video: s } : {}))
        .catch(() => ok({}));
    });
    timer = new Timer({ dir: SMOKE || path.join(process.env.LOCALAPPDATA || app.getPath('userData'), 'Tamariba'), site: ORIGIN, front });
    if (set.timer) timer.start();
    powerMonitor.on('resume', () => win?.webContents.send('wake'));
    tray = new Tray(asset(process.platform === 'win32' ? 'icon.ico' : 'icon.png'));
    tray.setToolTip('たまり場');
    tray.setContextMenu(
      Menu.buildFromTemplate([
        { label: '開く', click: show },
        { type: 'separator' },
        { label: '終了', click: () => app.quit() },
      ]),
    );
    tray.on('click', show);
    makeWin(process.argv.includes('--hidden'));
    const updTest = process.argv.includes('--smoke-update');
    if (app.isPackaged && (!SMOKE || updTest)) updates();
    if (SMOKE) return require('./smoke')[updTest ? 'update' : 'all']({ app, win, dir: SMOKE, timer, front, state });
  });
}

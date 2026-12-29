// 組み立てたアプリを本物の Windows で動かして確かめる（GitHub の中だけで使う）
const fs = require('node:fs'),
  path = require('node:path'),
  { spawn } = require('node:child_process'),
  { BrowserWindow, globalShortcut } = require('electron');
const zz = ms => new Promise(r => setTimeout(r, ms));
exports.all = async ({ app, win, dir, timer, front, state }) => {
  const out = { ver: app.getVersion(), electron: process.versions.electron, os: require('node:os').release(), errors: [] },
    js = c => win.webContents.executeJavaScript(c, true),
    shot = async (w, n) => fs.writeFileSync(path.join(dir, n + '.png'), (await w.webContents.capturePage()).toPNG()),
    step = async (n, f) => {
      try {
        out[n] = await Promise.race([f(), zz(45e3).then(() => 'timeout')]);
      } catch (e) {
        out[n] = 'error ' + e.message;
      }
      fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(out, null, 1));
    },
    until = async c => {
      for (let i = 0; i < 80; i++) {
        if (await js(c).catch(() => false)) return true;
        await zz(500);
      }
      return false;
    };
  setTimeout(() => app.exit(1), 240e3);
  win.webContents.on('console-message', e => e.level === 'error' && out.errors.push(String(e.message).slice(0, 200)));
  await step('page', () => until("!!window.tbPC&&!!document.querySelector('#sName')"));
  await step('noNode', () => js("typeof require==='undefined'&&typeof process==='undefined'"));
  await step('begin', async () => {
    await js("document.querySelector('#sName').value='テスト';document.querySelector('[data-act=begin]').click()");
    return until("!!document.querySelector('.rl.me')");
  });
  await step('settings', async () => {
    await js("document.querySelector('.rl.me').click();document.querySelector('[data-fold=app]').open=true");
    const r = await until("!!document.querySelector('#pcKey')");
    await js("document.querySelector('[data-fold=app]').scrollIntoView()");
    await zz(500);
    await shot(win, 'settings');
    await js("document.querySelector('[data-act=acctX]').click()");
    return r;
  });
  await step('autostart', async () => {
    const a = (await js("tbPC.set('auto',true)")).auto,
      b = (await js("tbPC.set('auto',false)")).auto;
    return [a, b];
  });
  await step('front', async () => {
    const p = spawn('notepad.exe', { stdio: 'ignore' });
    p.on('error', () => {});
    await zz(4000);
    const f = front();
    p.kill();
    return f;
  });
  await step('timer', () => js("tbPC.timer('/play')"));
  await step('timerOff', () => js("(async()=>{const a=await tbPC.set('timer',false),n=await tbPC.timer('/play'),b=await tbPC.set('timer',true),p=await tbPC.timer('/play');return a.timer===false&&n===null&&b.timer&&!!p})()"));
  await step('csp', () => js("new Promise(r=>{const s=document.createElement('script');s.textContent='window.__evil=1';document.body.append(s);setTimeout(()=>r(!window.__evil&&!!document.querySelector('meta[http-equiv]')),200)})"));
  await step('timerOther', () => js("tbPC.timer('/x').then(x=>x===null)"));
  await step('server', async () => (await fetch('http://127.0.0.1:47821/play', { headers: { Origin: 'https://corn-yu.github.io' } })).status);
  await step('call', async () => {
    await js("document.querySelector('[data-act=addSrv]').click()");
    await js("document.querySelector('#sTitle').value='テスト部屋';document.querySelector('[data-act=create]').click()");
    await zz(1000);
    await js("document.querySelector('[data-go=call]').click();document.querySelector('#main [data-act=joinCall]').click()");
    const r = await until("!!document.querySelector('.callbar')&&document.querySelector('#vids video')?.videoWidth>0");
    await zz(1000);
    await shot(win, 'call');
    return r;
  });
  await step('hotkey', async () => [state().keyOk, globalShortcut.isRegistered('Control+Shift+M')]);
  await step('micKey', async () => {
    const mic = "document.querySelector('.callbar [data-act=mic]').textContent",
      a = await js(mic);
    win.webContents.send('mic');
    await zz(500);
    return [a, await js(mic)];
  });
  // パソコンの音：ほかのソフトの 1000Hz は送られて、このアプリが鳴らす 440Hz（友達の声のかわり）は送られない。ふつうの自動テストは、にせのマイクを使うので無音になる。本物の音は sound.yml（REAL_SOUND）で見る
  await step('sound', async () => {
    await js(`(()=>{const P=AudioContext.prototype,o=P.createMediaStreamDestination;P.createMediaStreamDestination=function(){const d=o.call(this);window.__out=d.stream;return d};
      const c=window.__own=new AudioContext(),s=c.createOscillator(),g=c.createGain();s.frequency.value=440;g.gain.value=.3;s.connect(g).connect(c.destination);s.start();
      const m=document.querySelector('.callbar [data-act=mic]');if(m.textContent==='マイクON')m.click();document.querySelector('.callbar [data-act=callMore]').click();document.querySelector('.cmore [data-act=pcsnd]').click()})()`);
    const on = await until("!!document.querySelector('#sndVol')");
    const r = on
      ? await js(`(async()=>{const c=new AudioContext(),a=c.createAnalyser();a.fftSize=8192;c.createMediaStreamSource(__out).connect(a);await new Promise(r=>setTimeout(r,2500));
      const f=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(f);const at=h=>{const i=Math.round(h*8192/c.sampleRate);return Math.round(Math.max(...f.slice(i-2,i+3)))};return {own440:at(440),other1000:at(1000),mic:document.querySelector('.callbar [data-act=mic]').textContent}})()`)
      : null;
    await shot(win, 'sound');
    await js(`__own.close();document.querySelector('.cmore [data-act=pcsnd]')?.click();document.querySelector('.callbar [data-act=callMore]').click()`);
    return r;
  });
  await step('mini', async () => {
    await js("document.querySelector('.callbar [data-act=callMore]').click()");
    await js("document.querySelector('[data-act=pip]').click()");
    await zz(3000);
    const w = BrowserWindow.getAllWindows().find(w => w !== win);
    if (!w) return false;
    await shot(w, 'mini');
    return { frameless: w.getSize().join() === w.getContentSize().join(), top: w.isAlwaysOnTop(), video: await w.webContents.executeJavaScript("document.querySelector('#pv video').videoWidth"), pc: await w.webContents.executeJavaScript('typeof window.tbPC') };
  });
  // 小窓は、ゲームの手前で開いても押しても、ゲームからキーをうばわない。本物のマウスで押し、うばう作り（old）とくらべる
  await step('miniKeys', async () => {
    const w = BrowserWindow.getAllWindows().find(w => w !== win && w.isAlwaysOnTop());
    if (!w) return false;
    const user = require('koffi').load('user32.dll'),
      to = user.func('bool __stdcall SetCursorPos(int x, int y)'),
      press = user.func('void __stdcall mouse_event(uint32 f, uint32 x, uint32 y, uint32 d, uintptr_t e)'),
      click = async (x, y) => {
        to(Math.round(x), Math.round(y));
        await zz(200);
        press(2, 0, 0, 0, 0);
        await zz(60);
        press(4, 0, 0, 0, 0);
        await zz(500);
      },
      game = new BrowserWindow({ x: 0, y: 0, width: 300, height: 220, title: 'game' }),
      mj = c => w.webContents.executeJavaScript(c),
      mic = "document.querySelector('#pbar [data-p=mic]').textContent",
      button = async () => {
        const b = w.getContentBounds(),
          p = await mj("(()=>{const q=document.querySelector('#pbar [data-p=mic]').getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2]})()");
        await click(b.x + p[0], b.y + p[1]);
      },
      round = async () => {
        await click(150, 150);
        const before = game.isFocused(),
          a = await mj(mic);
        await button();
        return { before, kept: game.isFocused(), works: a !== (await mj(mic)) };
      };
    await zz(1000);
    w.setBounds({ x: 420, y: 60, width: 360, height: 320 });
    await zz(500);
    const now = await round();
    // 上のつまみで、今までどおり動かせる
    const from = w.getBounds();
    to(from.x + from.width / 2, from.y + 8);
    await zz(200);
    press(2, 0, 0, 0, 0);
    for (let i = 1; i <= 8; i++) {
      await zz(40);
      to(from.x + from.width / 2 + i * 10, from.y + 8 + i * 5);
    }
    await zz(100);
    press(4, 0, 0, 0, 0);
    await zz(500);
    const moved = w.getBounds().x - from.x,
      drag = { moved, kept: game.isFocused(), log: w.gaveBack?.slice() };
    w.setFocusable(true);
    w.removeAllListeners('focus'); // もとの作りにもどして、くらべる
    const old = await round();
    w.setFocusable(false);
    w.setAlwaysOnTop(true, 'screen-saver');
    // 閉じて開き直したときも、うばわない
    w.close();
    await zz(800);
    await click(150, 150);
    await js("document.querySelector('[data-act=pip]')||document.querySelector('.callbar [data-act=callMore]').click()");
    await js("document.querySelector('[data-act=pip]').click()");
    await zz(2500);
    const n = BrowserWindow.getAllWindows().find(x => x !== win && x !== game && x.isAlwaysOnTop()),
      opened = { shown: !!n && n.isVisible(), kept: game.isFocused() };
    game.destroy();
    return { now, drag, old, opened, ok: now.before && now.kept && now.works && moved > 40 && drag.kept && opened.shown && opened.kept };
  });
  // 小窓のふちを本物のマウスで引っぱって、大きさを変えられるか
  await step('miniSize', async () => {
    const w = BrowserWindow.getAllWindows().find(w => w !== win && w.isAlwaysOnTop());
    if (!w) return false;
    const user = require('koffi').load('user32.dll'),
      to = user.func('bool __stdcall SetCursorPos(int x, int y)'),
      press = user.func('void __stdcall mouse_event(uint32 f, uint32 x, uint32 y, uint32 d, uintptr_t e)'),
      game = new BrowserWindow({ x: 0, y: 0, width: 300, height: 220, title: 'game' }),
      pull = async (side, inset, hold) => {
        w.setBounds({ x: 420, y: 60, width: 360, height: 320 });
        to(150, 150);
        await zz(120);
        press(2, 0, 0, 0, 0);
        await zz(40);
        press(4, 0, 0, 0, 0);
        await zz(200);
        const a = game.isFocused(),
          x = side === 'bottom' ? 600 : side === 'left' ? 420 + inset : 779 - inset,
          y = side === 'corner' || side === 'bottom' ? 379 - inset : 220,
          sx = side === 'left' ? -1 : side === 'bottom' ? 0 : 1,
          sy = side === 'corner' || side === 'bottom' ? 1 : 0;
        to(x, y);
        await zz(120);
        press(2, 0, 0, 0, 0);
        await zz(hold);
        for (let i = 1; i <= 6; i++) {
          to(x + sx * i * 10, y + sy * i * 10);
          await zz(25);
        }
        press(4, 0, 0, 0, 0);
        await zz(350);
        const b = w.getBounds();
        return { side, inset, hold, a, grew: [b.width - 360, b.height - 320].join(), ok: sx * sx * 40 <= b.width - 360 && sy * 40 <= b.height - 320, kept: game.isFocused() };
      },
      all = async () => {
        const l = [];
        for (const side of ['right', 'corner', 'left', 'bottom']) for (const [inset, hold] of [[1, 0], [3, 120], [5, 400]]) l.push(await pull(side, inset, hold));
        return l;
      };
    await zz(800);
    const now = await all();
    // 押さずに上を通ると、マウスの形が変わる
    w.setBounds({ x: 420, y: 60, width: 360, height: 320 });
    const shape = async (x, y) => {
      to(x, y);
      await zz(400);
      return w.webContents.executeJavaScript('getComputedStyle(document.body).cursor');
    };
    const cursor = [await shape(776, 220), await shape(776, 376), await shape(600, 220)].join();
    game.destroy();
    return { now, cursor, ok: now.every(x => x.a && x.ok && x.kept) && cursor === 'e-resize,se-resize,auto' };
  });
  // ゲームがマウスを固定している間、見えないマウスが小窓の上に来ても、動きとクリックがゲームに届くか。前の作り（old）とくらべる
  await step('miniThrough', async () => {
    const w = BrowserWindow.getAllWindows().find(w => w !== win && w.isAlwaysOnTop());
    if (!w) return false;
    const user = require('koffi').load('user32.dll'),
      to = user.func('bool __stdcall SetCursorPos(int x, int y)'),
      mouse = user.func('void __stdcall mouse_event(uint32 f, int32 x, int32 y, uint32 d, uintptr_t e)'),
      game = new BrowserWindow({ x: 0, y: 0, width: 960, height: 660, title: 'game' }),
      gj = c => game.webContents.executeJavaScript(c, true),
      click = async () => {
        mouse(2, 0, 0, 0, 0);
        await zz(60);
        mouse(4, 0, 0, 0, 0);
        await zz(250);
      };
    await game.loadURL('data:text/html,' + encodeURIComponent('<body style="margin:0;background:#355;height:100vh"><script>x=0;n=0;d=0;onpointerdown=()=>{d++;document.body.requestPointerLock()};onpointermove=e=>{if(document.pointerLockElement){x+=Math.abs(e.movementX);n++}}</script>'));
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setBounds({ x: 380, y: 220, width: 260, height: 240 });
    await zz(600);
    const round = async on => {
      w.through.on = on;
      await gj('document.exitPointerLock()');
      to(200, 330);
      await zz(400);
      await click();
      await zz(700);
      const locked = await gj('!!document.pointerLockElement');
      await gj('x=0;n=0;d=0');
      const p = require('electron').screen.getCursorScreenPoint();
      mouse(1, 480 - p.x, 340 - p.y, 0, 0); // 小窓の真ん中へ
      await zz(200);
      await gj('x=0;n=0;d=0');
      for (let i = 0; i < 40; i++) {
        mouse(1, i % 10 < 5 ? 6 : -6, 0, 0, 0);
        await zz(20);
      }
      await click();
      return { locked, ...(await gj('({x,n,d})')), through: w.through.now, focus: game.isFocused() };
    };
    const old = await round(false),
      now = await round(true);
    // 固定をはずすと、また小窓を押せる
    await gj('document.exitPointerLock()');
    to(200, 330);
    await zz(500);
    const mic = "document.querySelector('#pbar [data-p=mic]')",
      q = await w.webContents.executeJavaScript('(()=>{const r=' + mic + '.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,' + mic + '.textContent]})()'),
      b = w.getContentBounds();
    to(Math.round(b.x + q[0]), Math.round(b.y + q[1]));
    await zz(300);
    await click();
    const again = (await w.webContents.executeJavaScript(mic + '.textContent')) !== q[2];
    game.destroy();
    return { old, now, again, ok: now.locked && now.x > 150 && now.d > 0 && now.through && again };
  });
  await step('oldWay', async () => {
    const t = Date.now();
    const l = await require('electron').desktopCapturer.getSources({ types: ['screen', 'window'], thumbnailSize: { width: 320, height: 200 } });
    return [l.length, Date.now() - t];
  });
  await step('screen', async () => {
    const t = Date.now(),
      find = () => BrowserWindow.getAllWindows().find(w => w.getTitle() === '見せる画面を選ぶ' && w.isVisible()),
      r = {};
    js("document.querySelector('.callbar [data-act=screen]').click()").catch(() => {});
    let w;
    while (!(w = find()) && Date.now() - t < 20e3) await zz(10);
    r.window = Date.now() - t;
    const pj = c => w.webContents.executeJavaScript(c);
    while (!(await pj("document.querySelectorAll('#l button').length")) && Date.now() - t < 20e3) await zz(10);
    r.names = Date.now() - t;
    r.n = await pj("document.querySelectorAll('#l button').length");
    while ((await pj("document.querySelectorAll('#l img:not([src])').length")) && Date.now() - t < 12e3) await zz(50);
    r.pictures = Date.now() - t;
    await shot(w, 'picker');
    pj("document.querySelector('#l button').click()").catch(() => {});
    await zz(3000);
    r.on = await js("document.querySelector('#vids .tile.me').classList.contains('screen')");
    return r;
  });
  await step('notify', () => js("tbPC.notify('テスト',{body:'とどいた？'});tbPC.badge(3);true"));
  await step('tray', async () => {
    win.close();
    await zz(1500);
    const h = [win.isDestroyed(), win.isVisible(), await js('document.hidden')];
    win.show();
    return h;
  });
  out.done = out.miniKeys?.ok === true && out.miniSize?.ok === true; // だめなら配らない
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(out, null, 1));
  timer.stop();
  app.exit(0);
};

/* 「更新する」を押すだけで、新しい版に入れ替わって開き直すか。新しい版は GitHub の中の仮の置き場から来る */
exports.update = async ({ app, win, dir }) => {
  const out = { ver: app.getVersion(), log: [] },
    js = c => win.webContents.executeJavaScript(c, true),
    keep = () => fs.writeFileSync(path.join(dir, 'update.json'), JSON.stringify(out, null, 1));
  setTimeout(() => app.exit(1), 200e3);
  for (let i = 0; i < 300; i++) {
    const t = await js("[document.querySelector('#sName')?(document.querySelector('#sName').value='テスト',document.querySelector('[data-act=begin]').click(),'start'):'',document.querySelector('#upd')?.innerText||''].join()").catch(e => 'x');
    if (out.log.at(-1) !== t) out.log.push(t);
    out.upd = await js('tbPC.updGet()').catch(e => String(e));
    keep();
    if (/更新する/.test(t)) {
      fs.writeFileSync(path.join(dir, 'updbar.png'), (await win.webContents.capturePage()).toPNG());
      out.pressed = true;
      keep();
      js("document.querySelector('#upd [data-act=update]').click()").catch(() => {});
      return;
    }
    await zz(500);
  }
};

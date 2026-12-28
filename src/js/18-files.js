/* ---------- files ---------- */
const FLIM = 100 * 1024 * 1024,
  IMG = /^image\/(png|jpeg|gif|webp)$/,
  VID = /^video\/(mp4|webm)$/,
  AUD = /^audio\/(mpeg|mp4|wav|ogg|webm)$/;
const F = { urls: {}, prog: {}, checked: new Set(), asked: new Set() };
const idb = (() => {
  let p;
  const open = () =>
    (p =
      p ||
      new Promise((res, rej) => {
        const r = indexedDB.open('tamariba-files', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('f');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }));
  const tx = (mode, fn) =>
    open().then(
      db =>
        new Promise((res, rej) => {
          const t = db.transaction('f', mode);
          const q = fn(t.objectStore('f'));
          t.oncomplete = () => res(q && q.result);
          t.onerror = () => rej(t.error);
        }),
    );
  return {
    get: k => tx('readonly', s => s.get(k)),
    put: (k, v) => tx('readwrite', s => s.put(v, k)),
    count: k => tx('readonly', s => s.count(k)),
    del: k => tx('readwrite', s => s.delete(k)),
  };
})();
const fsize = n =>
  n < 1024
    ? n + 'B'
    : n < 1048576
      ? (n / 1024).toFixed(0) + 'KB'
      : n < 1073741824
        ? (n / 1048576).toFixed(1) + 'MB'
        : (n / 1073741824).toFixed(2) + 'GB';
const fidOk = f => typeof f === 'string' && /^[a-z0-9]{6,40}$/.test(f);
/* A file from someone else must never open as a page: a page made from it would run as part of this app and could read everything.
   Only plain pictures, films and sounds keep the kind the sender gave them. */
const plainFile = b => ([IMG, VID, AUD].some(r => r.test(b.type)) ? b : b.slice(0, b.size, b.type && 'application/octet-stream'));
const RUNS =
  /\.(exe|msi|msix|appx|bat|cmd|com|scr|pif|cpl|ps1|vbs|vbe|js|jse|wsf|hta|jar|lnk|url|reg|html?|svg|iso|img|apk|dll|docm|xlsm|pptm)\s*$/i;
/* signs that turn the writing direction can make "photo[gpj].exe" look like a picture */
const fileName = s => str(s, 100).replace(/[\u0000-\u001f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '') || 'ファイル';
const runsNote = n =>
  RUNS.test(n)
    ? '<span class="mute" style="color:var(--acc)">パソコンやスマホで動くプログラムかもしれません。知っている人からでも、本人に確かめてから開いてね。</span>'
    : '';
function haveFile(fid, blob) {
  if (!F.urls[fid]) F.urls[fid] = URL.createObjectURL(plainFile(blob));
  delete F.prog[fid];
  renderChatList();
  if (V.view === 'stall') renderMain();
}
function checkFile(m) {
  if (F.urls[m.fid] || F.checked.has(m.fid)) return;
  F.checked.add(m.fid);
  idb
    .get(m.fid)
    .then(b => {
      if (b) haveFile(m.fid, b);
      else {
        const x = X;
        if ((IMG.test(m.type || '') && !LITE && (+m.size || 0) < 8e6) || (+m.voice && (+m.size || 0) < 2e6)) askFile(m, true);
        if (+m.voice && x.dm && m.by !== me) voiceGet(x, m);
      }
    })
    .catch(() => {});
}
function askFile(m, auto) {
  if (!fidOk(m.fid) || F.urls[m.fid]) return;
  const x = X,
    rs = x.dm ? routes(x.uid) : null;
  if (x.dm ? !rs.length : !x.online.size) {
    F.checked.delete(m.fid);
    if (!auto) toast('持っている人がオンラインのときに受け取れます');
    return;
  }
  if (auto && F.asked.has(m.fid)) return;
  F.asked.add(m.fid);
  fetchFile(x, m);
  if (!auto) renderChatList();
}
const hasFid = (x, fid) => !!x && Object.values(x.D.msgs).some(m => m && !m.deleted && m.fid === fid);
function setupFiles(s) {
  const A = s.A;
  A.file.onReceive(
    ({ byteLength, userId, metadata }) =>
      byteLength <= FLIM && (!P.block.includes(userId) || F.asked.has(metadata && metadata.fid)),
  );
  A.file.onReceiveProgress((pct, { metadata }) => {
    if (metadata?.part !== undefined) return partProg(metadata, pct);
    const f = metadata && metadata.fid;
    if (fidOk(f) && !F.urls[f]) {
      const w = PULL.get(f);
      if (w) w.at = Date.now();
      const old = F.prog[f];
      F.prog[f] = Math.round(pct * 100);
      if (old !== F.prog[f]) updProg(f);
    }
  });
  A.file.onMessage((bytes, c) => {
    const md = c.metadata || {};
    if (md.part !== undefined) return takePart(s, bytes, md, c.userId);
    const f = md.fid;
    if (!fidOk(f) || F.urls[f]) return;
    const blob = new Blob([bytes], { type: typeof md.type === 'string' ? md.type.slice(0, 80) : '' });
    idb.put(f, blob).catch(() => {});
    haveFile(f, blob);
  });
  A.freq.onMessage((d, c) => {
    if (d?.ord) return giveWare(s, d, c);
    if (d?.offer) return offered(s, d.offer, c);
    if (!d || !fidOk(d.fid)) return;
    /* a DM file goes only to the person in that DM */ if (
      !hasFid(s, d.fid) &&
      !hasFid(P.block.includes(c.userId) ? null : DM.get(c.userId), d.fid)
    )
      return;
    idb
      .get(d.fid)
      .then(b => {
        if (!b) return;
        if (d.near && typeof d.near === 'object') lendNear(b, d).catch(() => {});
        else lendFar(s, b, c.peerId, d.fid);
      })
      .catch(() => {});
  });
}
function updProg(f) {
  const e = document.querySelector(`[data-prog="${f}"]`);
  if (e) e.textContent = F.prog[f] + '%';
  else renderChatList();
}
async function sendFiles(list, o = {}) {
  if (!me) {
    toast('接続の準備中…');
    return;
  }
  const x = o.x || X,
    ch = o.ch || V.ch;
  if (x.dm && P.block.includes(x.uid)) {
    toast('ブロック中の相手には送れません');
    return;
  }
  for (let file of list) {
    if (LITE) file = await shrink(file);
    if (file.size > FLIM) {
      toast(`「${file.name}」は大きすぎます（100MBまで）`);
      continue;
    }
    const fid = nid();
    try {
      await idb.put(fid, file);
    } catch (e) {
      toast('ファイルを保存できませんでした');
      continue;
    }
    F.urls[fid] = URL.createObjectURL(file);
    post(
      {
        kind: 'file',
        ch,
        fid,
        name: str(file.name, 100) || 'ファイル',
        size: file.size,
        type: str(file.type, 80),
        ...(o.voice ? { voice: o.voice } : {}),
      },
      x,
    );
    if (o.voice && x.dm && !routes(x.uid).length) voicePut(x, fid, file);
    const to = holders(x, { by: '' });
    if (to.length) {
      F.prog[fid] = 0;
      for (const [s, p] of to)
        if (s.nf?.has(p)) s.A.freq.send({ offer: fid }, { target: p }).catch(() => {});
        else lendSlow(s, p, file, fid);
      // nobody fetched it: they have it already, or will ask later
      setTimeout(() => F.prog[fid] === 0 && lendProg(fid, 1), 25e3);
    }
  }
}
function lendSlow(s, p, file, fid) {
  LEND.set(p + fid, Date.now());
  s.A.file
    .send(file, {
      target: p,
      metadata: { fid, type: str(file.type, 80) },
      onProgress: v => {
        LEND.set(p + fid, Date.now());
        lendProg(fid, v);
      },
    })
    .catch(() => lendProg(fid, 1))
    .finally(() => LEND.delete(p + fid));
}
/* somebody has just posted it: fetch it now, whether its chat is open or not */
function offered(s, fid, c, n = 0) {
  if (!fidOk(fid) || F.urls[fid] || PULL.has(fid) || P.block.includes(c.userId)) return;
  const dm = DM.get(c.userId),
    x = [dm, s.pair ? null : s].find(x => x && hasFid(x, fid)),
    m = x && Object.values(x.D.msgs).find(m => m && m.fid === fid && !m.deleted);
  if (!m) return void (n < 4 && setTimeout(() => offered(s, fid, c, n + 1), 700));
  if (LITE && !+m.voice) return;
  F.asked.add(fid);
  fetchFile(x, m);
}
function fileHTML(m) {
  if (!fidOk(m.fid)) return '<span class="bub">（壊れたファイル）</span>';
  checkFile(m);
  const u = F.urls[m.fid],
    t = str(m.type, 80),
    nm = fileName(m.name),
    sz = fsize(+m.size || 0),
    pr = F.prog[m.fid];
  const prog = pr !== undefined ? ` <span class="mute" data-prog="${esc(m.fid)}">${pr}%</span>` : '';
  if (u && IMG.test(t))
    return `<a class="fimg" href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(nm)}"></a><div class="mute">${esc(nm)}${m.by === me && prog ? ' 送信中' + prog : ''}</div>`;
  if (u && VID.test(t))
    return `<video class="fvid" controls preload="metadata" src="${esc(u)}"></video><div class="mute">${esc(nm)}</div>`;
  if (+m.voice) {
    return u
      ? `<span class="vm"><b>ボイスメッセージ（${Math.min(60, +m.voice | 0)}秒）</b><audio controls preload="metadata" src="${esc(u)}"></audio></span>`
      : `<span class="vm"><b>ボイスメッセージ（${Math.min(60, +m.voice | 0)}秒）</b><button data-act="getFile" data-id="${esc(m.id)}">${pr !== undefined ? '受け取り中' + prog : '受け取る'}</button></span>`;
  }
  if (u && AUD.test(t)) return `<audio controls preload="metadata" src="${esc(u)}"></audio><div class="mute">${esc(nm)}</div>`;
  return `<span class="fcard"><b>📎 ${esc(nm)}</b><span class="mute">${esc(sz)}${m.by === me && u && prog ? ' ・送信中' + prog : ''}</span>${u ? `<a href="${esc(u)}" download="${esc(nm)}">保存する</a>` : pr !== undefined ? `<span>受け取り中${prog}</span>` : `<button data-act="getFile" data-id="${esc(m.id)}">受け取る</button>`}${m.by === me ? '' : runsNote(nm)}</span>`;
}
document.addEventListener('input', e => {
  const u = e.target.dataset?.vol;
  if (!u) return;
  P.vol = P.vol || {};
  P.vol[u] = +e.target.value;
  e.target.nextElementSibling.textContent = e.target.value + '%';
  syncBoost();
});
document.addEventListener('change', e => {
  if (e.target.dataset?.vol) saveP();
  else if (e.target.id === 'icIn' && e.target.files[0]) setIcon(e.target.files[0]);
  else if (e.target.id === 'lockChk') {
    const v = e.target.checked;
    setMeta(m => ({ ...m, lock: v }));
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'fileIn') {
    sendFiles([...e.target.files]);
    e.target.value = '';
  }
});
document.addEventListener('dragover', e => {
  if (V.view === 'chat' && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) {
    e.preventDefault();
    document.body.classList.add('drop');
  }
});
document.addEventListener('dragleave', e => {
  if (!e.relatedTarget) document.body.classList.remove('drop');
});
document.addEventListener('drop', e => {
  document.body.classList.remove('drop');
  if (V.view !== 'chat' || !e.dataTransfer?.files?.length) return;
  e.preventDefault();
  sendFiles([...e.dataTransfer.files]);
});
document.addEventListener('paste', e => {
  if (V.view !== 'chat') return;
  const fs = [...(e.clipboardData?.files || [])];
  if (fs.length) {
    e.preventDefault();
    sendFiles(fs);
  }
});

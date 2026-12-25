/* ---------- your own music ----------
   Songs stay on this device: they are never sent to friends or put in the backup.
   One player for the background music, another for the ringtones, so that a call can ring while the music waits. */
const MU_KEY = 'tamariba:music',
  MU_LIM = 80 * 1024 * 1024,
  MU_MAX = 60;
const MU = (() => {
  let d = {};
  try {
    d = JSON.parse(localStorage[MU_KEY] || '{}') || {};
  } catch (e) {}
  return {
    l: Array.isArray(d.l) ? d.l.filter(s => s && typeof s.id === 'string' && typeof s.n === 'string').slice(0, MU_MAX) : [],
    v: Number.isFinite(d.v) ? Math.min(100, Math.max(0, d.v)) : 40, // volume of the background music
    on: d.on === true,
    now: d.now || '',
    one: d.one === true, // repeat one song
    sh: d.sh === true, // shuffle
    inc: d.inc === true, // also during calls
    call: d.call || '',
    bell: d.bell || '',
    msg: d.msg || '',
  };
})();
const muSave = () => {
  try {
    localStorage[MU_KEY] = JSON.stringify(MU);
  } catch (e) {}
};
const muDb = (() => {
  let p;
  const run = (mode, fn) =>
    (p =
      p ||
      new Promise((ok, no) => {
        const r = indexedDB.open('tamariba-music', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('m');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => {
          p = null;
          no(r.error);
        };
      })).then(
      db =>
        new Promise((ok, no) => {
          const t = db.transaction('m', mode, { durability: 'strict' }),
            q = fn(t.objectStore('m'));
          t.oncomplete = () => ok(q.result);
          t.onerror = t.onabort = () => no(t.error);
        }),
    );
  return {
    get: k => run('readonly', s => s.get(k)),
    put: (k, v) => run('readwrite', s => s.put(v, k)),
    del: k => run('readwrite', s => s.delete(k)),
    keys: () => run('readonly', s => s.getAllKeys()),
  };
})();
const muUrl = {};
async function muSrc(id) {
  if (muUrl[id]) return muUrl[id];
  const b = await muDb.get(id).catch(() => null);
  return b ? (muUrl[id] = URL.createObjectURL(b)) : '';
}
const muOfId = id => MU.l.find(s => s.id === id);
const mmss = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');

/* --- background music --- */
const muP = new Audio(),
  muR = new Audio();
let muWait = false, // on, but quiet for the moment: a call, a ringtone
  muTry = 0;
muP.preload = muR.preload = 'auto';
async function muPlay(id) {
  const s = muOfId(id) || muOfId(MU.now) || MU.l[0];
  if (!s) return;
  const n = ++muTry,
    u = await muSrc(s.id);
  if (n !== muTry) return;
  if (!u) {
    toast('「' + s.n + '」がこの機械に見つかりません。もう一度入れてね');
    MU.on = false;
    muSave();
    muDraw();
    return;
  }
  if (muP.src !== u) muP.src = u;
  MU.now = s.id;
  MU.on = true;
  muSave();
  muP.volume = MU.v / 100;
  muP.loop = MU.one || MU.l.length < 2;
  if (!muBusy())
    await muP.play().catch(() => {}); // refused before the first touch: tried again then
  else muWait = true;
  try {
    if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: s.n, artist: 'たまり場' });
  } catch (e) {}
  muDraw();
}
function muStop() {
  muTry++;
  MU.on = muWait = false;
  muP.pause();
  muSave();
  muDraw();
}
function muNext(d = 1) {
  const l = MU.l,
    i = l.findIndex(s => s.id === MU.now);
  if (!l.length) return;
  let j = (i + d + l.length) % l.length;
  if (MU.sh && l.length > 2)
    do j = Math.floor(Math.random() * l.length);
    while (j === i);
  muP.currentTime = 0;
  muPlay(l[j].id);
}
muP.addEventListener('ended', () => MU.on && muNext());
muP.addEventListener('error', () => {
  if (MU.on && muP.src) {
    toast('この曲は再生できませんでした');
    muStop();
  }
});
const muBusy = () => (!MU.inc && !!C.local) || !muR.paused || !!bellIn;
/* waits during calls and ringtones, and goes on afterwards */
setInterval(() => {
  if (!MU.on) return;
  if (muBusy()) {
    if (!muP.paused) {
      muP.pause();
      muWait = true;
      muDraw();
    }
  } else if (muWait) {
    muWait = false;
    muP.play().catch(() => {});
    muDraw();
  }
}, 500);
/* browsers play sound only after a touch. The ringtone player is woken up then as well, so that it may ring later by itself. */
const MU_HUSH = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function muWake() {
  if (MU.on && muP.paused && !muBusy()) muPlay(MU.now);
  if ((MU.call || MU.bell || MU.msg) && !muR.src) {
    muR.src = MU_HUSH;
    muR.play().catch(() => {});
  }
}
for (const t of ['pointerup', 'keydown']) addEventListener(t, muWake, { once: true });
try {
  navigator.mediaSession?.setActionHandler('nexttrack', () => muNext());
  navigator.mediaSession?.setActionHandler('previoustrack', () => muNext(-1));
} catch (e) {}

/* --- ringtones: false when there is none or it may not play, then the usual sound is used --- */
let muRn = 0;
async function muRing(kind) {
  const s = muOfId(MU[kind]),
    n = ++muRn;
  if (!s) return false;
  try {
    const u = await muSrc(s.id);
    if (!u || n !== muRn) return false;
    muR.src = u;
    muR.loop = true;
    muR.volume = 1;
    muR.currentTime = s.at || 0;
    await muR.play();
    if (n !== muRn) {
      if (!muRk) muR.pause();
      return false;
    }
    muRk = kind;
    return true;
  } catch (e) {
    return false;
  }
}
let muRk = ''; // what is ringing: 'call', 'bell' or 'try'
function muHush() {
  muRn++;
  muRk = '';
  muR.pause();
}

/* --- a message has come: three soft but clear tones, or the first seconds of an own song --- */
const pingVol = () => (Number.isFinite(P.pingV) ? Math.max(0, Math.min(100, P.pingV)) : 70);
let pingAt = 0;
function pingTone(call) {
  try {
    tone = tone || new AudioContext();
    if (tone.state !== 'running') tone.resume().catch(() => {});
    const t = tone.currentTime + 0.03,
      out = tone.createGain();
    out.gain.value = (pingVol() / 100) * 0.9;
    out.connect(tone.destination);
    (call ? [784, 1047, 1319, 784, 1047, 1319] : [784, 1047, 1319]).forEach((f, i) => {
      const s = t + i * 0.13 + (i > 2 ? 0.25 : 0);
      for (const [m, v] of [
        [1, 0.5],
        [2, 0.16],
      ]) {
        const o = tone.createOscillator(),
          g = tone.createGain();
        o.frequency.value = f * m;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(v, s + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
        o.connect(g).connect(out);
        o.start(s);
        o.stop(s + 0.52);
      }
    });
  } catch (e) {}
}
async function ping(call) {
  // many messages at once ring once
  if (!pingVol() || Date.now() - pingAt < (call ? 600 : 1500)) return;
  pingAt = Date.now();
  if (muOfId(MU.msg) && !muRk && (await muRing('msg'))) {
    const n = muRn;
    muR.volume = pingVol() / 100;
    setTimeout(() => n === muRn && muHush(), 4000);
    return;
  }
  pingTone(call);
}

/* --- adding songs --- */
const muItem = (id, f, len) => ({
  id,
  n: (f.name || '').replace(/\.[a-z0-9]{2,4}$/i, '').slice(0, 80) || '曲',
  d: Math.round(len),
  at: 0,
});
/* The songs are written at once, but the list of them a few seconds later. When the device is switched off in between,
   the song is there and the list doesn't know it: such songs are put back into the list. */
async function muFind() {
  let n = 0;
  for (const id of await muDb.keys().catch(() => [])) {
    if (muOfId(id) || MU.l.length >= MU_MAX) continue;
    const f = await muDb.get(id).catch(() => null),
      len = f && (await muLen(f));
    if (!len || muOfId(id) || !(await muDb.keys().catch(() => [])).includes(id)) continue; // removed meanwhile
    MU.l.push(muItem(id, f, len));
    n++;
  }
  if (!n) return;
  muSave();
  muDraw();
}
setTimeout(muFind, 2500);
async function muAdd(files) {
  let n = 0,
    bad = '';
  for (const f of files) {
    if (MU.l.length >= MU_MAX) {
      bad = `曲は${MU_MAX}曲までです`;
      break;
    }
    if (f.size > MU_LIM) {
      bad = `「${f.name}」は大きすぎます（1曲80MBまで）`;
      continue;
    }
    const len = await muLen(f);
    if (!len) {
      bad = `「${f.name}」は、この機械では再生できない形式です`;
      continue;
    }
    const id = rnd(10);
    try {
      await muDb.put(id, f);
    } catch (e) {
      bad = '保存する場所が足りません';
      break;
    }
    MU.l.push(muItem(id, f, len));
    n++;
  }
  if (n) navigator.storage?.persist?.().catch(() => {});
  muSave();
  muDraw();
  toast([n ? `${n}曲入れました` : '', bad].filter(Boolean).join('。'));
}
const muLen = f =>
  new Promise(ok => {
    const a = new Audio(),
      u = URL.createObjectURL(f),
      end = v => {
        clearTimeout(t);
        a.removeAttribute('src');
        URL.revokeObjectURL(u);
        ok(v);
      },
      t = setTimeout(() => end(0), 15e3);
    a.preload = 'metadata';
    a.onloadedmetadata = () => end(Number.isFinite(a.duration) ? Math.max(1, a.duration) : 1);
    a.onerror = () => end(0);
    a.src = u;
  });
function muDel(id) {
  const s = muOfId(id);
  if (!s || !confirm(`「${s.n}」を消しますか？`)) return;
  if (MU.now === id) {
    muStop();
    muP.removeAttribute('src');
    MU.now = '';
  }
  for (const k of ['call', 'bell', 'msg']) if (MU[k] === id) MU[k] = '';
  MU.l = MU.l.filter(q => q.id !== id);
  muDb.del(id).catch(() => {});
  if (muUrl[id]) URL.revokeObjectURL(muUrl[id]);
  delete muUrl[id];
  muSave();
  muDraw();
}

/* --- the card in the settings, and the line at the bottom of the side list --- */
const muPick = (k, t) =>
  `<label class="fl2">${t}<span class="row" style="flex-wrap:nowrap"><select data-muk="${k}" style="flex:1;min-width:0"><option value="">いつもの音</option>${MU.l.map(s => `<option value="${s.id}" ${MU[k] === s.id ? 'selected' : ''}>${esc(s.n)}</option>`).join('')}</select><button type="button" data-act="muTry" data-id="${k}" ${MU[k] ? '' : 'disabled'}>${muRk === 'try' && muTryK === k ? '止める' : '試す'}</button></span></label>${
    MU[k]
      ? `<label class="fl2">鳴り始めるところ <b>${mmss(muOfId(MU[k])?.at || 0)}</b><input type="range" min="0" max="${Math.max(1, (muOfId(MU[k])?.d || 1) - 5)}" value="${muOfId(MU[k])?.at || 0}" data-muat="${esc(MU[k])}"></label>`
      : ''
  }`;
let muTryK = '';
function musicCard() {
  const s = muOfId(MU.now),
    l = MU.l;
  return `<div class="card" id="muCard"><h3>好きな音楽</h3><p class="mute" style="margin-top:0">自分の音楽ファイル（mp3・m4aなど）を入れて、アプリの中で流したり、着信の音にしたりできます。曲はこの機械にだけ保存され、友達には送られません。</p>
  <button type="button" class="wb go" data-act="muAdd">＋ 曲を入れる</button><input type="file" id="muIn" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.flac" multiple hidden>
  ${
    l.length
      ? `<div class="munow"><b>${s ? esc(s.n) : '曲を選んでね'}</b><div class="row"><button type="button" data-act="muPrev" aria-label="前の曲">⏮</button><button type="button" class="go" data-act="muTog">${MU.on ? '止める' : '流す'}</button><button type="button" data-act="muNext" aria-label="次の曲">⏭</button></div>
    ${MU.on && muWait ? '<p class="mute">通話の間は、お休みしています</p>' : ''}</div>
  ${isIOS ? '' : `<label class="fl2">流す音の大きさ<input type="range" min="0" max="100" step="5" value="${MU.v}" id="muVol"></label>`}
  <label class="muc"><input type="checkbox" data-mub="one" ${MU.one ? 'checked' : ''}>同じ曲をくり返す</label><label class="muc"><input type="checkbox" data-mub="sh" ${MU.sh ? 'checked' : ''}>順番をまぜる</label><label class="muc"><input type="checkbox" data-mub="inc" ${MU.inc ? 'checked' : ''}>通話中も流す（イヤホンがおすすめ）</label>
  <div class="mul">${l.map(q => `<div class="${q.id === MU.now && MU.on ? 'on' : ''}"><button type="button" data-act="muOne" data-id="${q.id}">${esc(q.n)}<span class="mute">${q.d ? mmss(q.d) : ''}</span></button><button type="button" data-act="muDel" data-id="${q.id}" aria-label="${esc(q.n)}を消す">×</button></div>`).join('')}</div>
  <h3 style="margin-top:18px">着信の音</h3>${muPick('call', '通話がかかってきたとき')}${muPick('bell', '呼び出されたとき')}${muPick('msg', 'メッセージが来たとき（はじめの4秒）')}<p class="mute" style="margin-bottom:0">アプリを開いている間の音です。閉じているときの通知の音は、スマホやパソコンの決まりで変えられません。</p>`
      : '<p class="mute" style="margin-bottom:0">SpotifyやApple Musicの中の曲は入れられません。ファイルとして持っている曲だけです。</p>'
  }</div>`;
}
const muBar = () =>
  MU.on && muOfId(MU.now)
    ? `<div id="muBar"><button data-act="muOpen" title="音楽の設定">♪ ${esc(muOfId(MU.now).n)}</button><button data-act="muNext" aria-label="次の曲">⏭</button><button data-act="muTog">止める</button></div>`
    : '';
function muDraw() {
  const c = $('#muCard');
  if (c) c.outerHTML = musicCard();
  $('#muBox').innerHTML = muBar();
}
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-act^=mu]');
  if (!b) return;
  const a = b.dataset.act,
    id = b.dataset.id;
  if (a === 'muAdd') $('#muIn').click();
  else if (a === 'muTog') MU.on ? muStop() : muPlay(MU.now);
  else if (a === 'muNext') muNext();
  else if (a === 'muPrev') muNext(-1);
  else if (a === 'muOne') {
    muP.currentTime = 0;
    muPlay(id);
  } else if (a === 'muDel') muDel(id);
  else if (a === 'muOpen') {
    foldsOpen.add('mu');
    showAcct();
    $('#acct [data-fold=mu]')?.scrollIntoView();
  } else if (a === 'muTry') {
    const same = muRk === 'try' && muTryK === id;
    muHush();
    muTryK = '';
    if (same) muDraw();
    else
      muRing(id).then(ok => {
        if (ok) {
          muRk = 'try';
          muTryK = id;
          const n = muRn;
          setTimeout(() => {
            if (n !== muRn) return;
            muHush();
            muDraw();
          }, 12e3);
        } else toast('この曲は再生できませんでした');
        muDraw();
      });
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'pingV') t.closest('label').querySelector('b').textContent = +t.value ? t.value + '%' : '鳴らさない';
  else if (t.id === 'muVol') {
    MU.v = +t.value;
    muP.volume = MU.v / 100;
  } else if (t.dataset?.muat) t.parentElement.querySelector('b').textContent = mmss(+t.value);
});
document.addEventListener('change', e => {
  const t = e.target,
    k = t.dataset || {};
  if (t.id === 'pingV') {
    P.pingV = +t.value;
    saveP();
    pingAt = 0;
    ping();
  } else if (t.id === 'muIn') {
    const f = [...t.files];
    t.value = '';
    if (f.length) muAdd(f);
  } else if (t.id === 'muVol') muSave();
  else if (k.muat) {
    const s = muOfId(k.muat);
    if (s) s.at = +t.value;
    muSave();
    if (muRk === 'try') muR.currentTime = +t.value;
  } else if (['call', 'bell', 'msg'].includes(k.muk)) {
    MU[k.muk] = muOfId(t.value) ? t.value : '';
    muSave();
    muDraw();
  } else if (['one', 'sh', 'inc'].includes(k.mub)) {
    MU[k.mub] = t.checked;
    muP.loop = MU.one || MU.l.length < 2;
    muSave();
  }
});

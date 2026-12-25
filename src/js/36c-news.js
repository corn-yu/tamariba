/* ---------- what is new ----------
   The app may have changed while it was closed. When it is opened next, it says what is different since the last time here. */
const NEWS = 'tamariba:seenver';
const knownHere = !!P.name; // not someone who starts just now
if (!knownHere) lsSet(NEWS, { v: APP_VER, a: '' });
async function newsLook() {
  if (location.protocol === 'file:' || !knownHere) return;
  const was = lsGet(NEWS) || {},
    app = PC ? (await PC.get().catch(() => null))?.ver || '' : '';
  const old = typeof was.v === 'string' ? was.v : '',
    appOld = typeof was.a === 'string' ? was.a : '';
  const page = P.name && old !== APP_VER && old < APP_VER,
    shell = !!P.name && !!app && !!appOld && app !== appOld;
  if (!page && !shell) return lsSet(NEWS, { v: APP_VER, a: app || appOld });
  let log = [];
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    log = (await r.json()).log || [];
  } catch (e) {
    return; // no network: told next time
  }
  // someone who has never been told only hears about this version, not about everything before
  const l = (Array.isArray(log) ? log : []).filter(
    e => e && typeof e.v === 'string' && Array.isArray(e.notes) && (old ? e.v > old : e.v === APP_VER) && e.v <= APP_VER,
  );
  // not in the middle of something else
  for (let i = 0; i < 200 && (C.local || bellIn || busyHands() || !$('#pop').hidden || !$('#ring').hidden); i++)
    await new Promise(r => setTimeout(r, 3000));
  if (C.local || !$('#pop').hidden) return;
  lsSet(NEWS, { v: APP_VER, a: app || appOld });
  const notes = [...new Set(l.flatMap(e => e.notes.filter(n => typeof n === 'string')))];
  if (!notes.length && !shell) return;
  pop(
    'アップデートしました',
    `<p class="mute" style="margin-top:0">前に開いてから、新しくなったところです。</p><ul class="insl">${notes
      .slice(0, 10)
      .map(n => `<li>${esc(n)}</li>`)
      .join(
        '',
      )}${shell ? `<li>パソコンのアプリが ${esc(app)} になりました</li>` : ''}</ul>${notes.length > 10 ? `<p class="mute">ほか${notes.length - 10}件</p>` : ''}<p class="mute" style="margin-bottom:10px">版：${old ? esc(old) + ' → ' : ''}${esc(APP_VER)}</p><button class="wb go" data-act="popX">わかった</button>`,
    'news',
  );
}
setTimeout(() => newsLook().catch(() => {}), 2500);

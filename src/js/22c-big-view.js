/* ---------- big view: tap someone's picture in a call to fill the whole screen ----------
   Drawn as a layer of the page, because iPhones do not let a page put anything but a plain video in full screen. */
const BIG = { u: null, turn: false, hide: 0 };
const hasPicture = s => !!s?.getVideoTracks().some(t => t.readyState === 'live' && t.enabled !== false);
const isScreenOf = u => u === 'me' && !!C.screen;

function openBig(u) {
  const s = callList().find(x => x[0] === u)?.[1];
  if (!hasPicture(s)) {
    toast(u === 'me' ? 'カメラがオフです' : `${callName(u)} の映像は、いま届いていません`);
    return;
  }
  BIG.u = u;
  BIG.turn = false;
  const w = $('#big');
  w.innerHTML = `<video autoplay playsinline muted></video><div class="bgb"><b></b><button data-act="bigTurn">横向き</button><button data-act="mic"></button><button data-act="bigX">閉じる</button></div>`;
  w.hidden = false;
  syncBig();
  showBar();
  // hides the browser's own bars where that is possible
  if (TOUCH && w.requestFullscreen) w.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
function closeBig() {
  const w = $('#big');
  if (w.hidden) return;
  BIG.u = null;
  w.hidden = true;
  w.innerHTML = '';
  if (document.fullscreenElement === w) document.exitFullscreen().catch(() => {});
}
function syncBig() {
  if (!BIG.u) return;
  const s = C.local && callList().find(x => x[0] === BIG.u)?.[1];
  if (!hasPicture(s)) {
    closeBig();
    toast('映像が終わりました');
    return;
  }
  const w = $('#big'),
    v = w.querySelector('video'),
    vs = part(s, 'v');
  if (v.srcObject !== vs) {
    v.srcObject = vs;
    v.play().catch(() => {});
  }
  w.classList.toggle('flip', BIG.u === 'me' && !isScreenOf('me') && C.face === 'user');
  w.classList.toggle('turn', BIG.turn);
  w.querySelector('b').textContent = callName(BIG.u) + callTag(BIG.u);
  w.querySelector('[data-act=bigTurn]').textContent = BIG.turn ? '縦に戻す' : '横向き';
  const t = C.local.getAudioTracks()[0],
    m = w.querySelector('[data-act=mic]'),
    off = !!t && !t.enabled;
  m.textContent = off ? 'マイクOFF' : 'マイクON';
  m.classList.toggle('off', off);
}
setInterval(syncBig, 500);
/* the buttons fade so they do not cover the picture; a tap brings them back */
function showBar() {
  const w = $('#big');
  w.classList.remove('calmbar');
  clearTimeout(BIG.hide);
  BIG.hide = setTimeout(() => w.classList.add('calmbar'), 3500);
}
$('#big').addEventListener('click', e => {
  const w = $('#big');
  if (e.target.closest('button')) showBar();
  else if (w.classList.contains('calmbar')) showBar();
  else w.classList.add('calmbar');
});
document.addEventListener('click', e => {
  const t = e.target.closest('#vids .tile');
  if (t) openBig(t.dataset.u);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeBig();
  else if (e.key === 'Enter' && e.target.matches?.('#vids .tile')) openBig(e.target.dataset.u);
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && BIG.full) closeBig();
  BIG.full = !!document.fullscreenElement;
});

/* ---------- pop-up panel ---------- */
function pop(title, html, k = '') {
  const e = $('#pop');
  e.dataset.k = k;
  e.hidden = false;
  const draw = () =>
    (e.innerHTML = `<div class="acbox"><div class="row" style="margin-bottom:12px;flex-wrap:nowrap"><b style="flex:1;font:22px/1.2 'DotGothic16',monospace">${title}</b><button data-act="popX">閉じる</button></div><div id="popB">${html}</div></div>`);
  stay(e, () => k + '|' + title, draw);
}
const popX = () => {
  const e = $('#pop');
  e.hidden = true;
  e.innerHTML = '';
  e.dataset.k = '';
  e.__at = '';
};
/* A panel with something to fill in closes only by its own button: a slip of the finger must not throw the entries away. */
const popForm = () => !$('#pop').hidden && !!$('#pop form, #pop textarea, #pop input:not([type=checkbox]):not([type=radio])');
const popIs = k => !$('#pop').hidden && $('#pop').dataset.k === k;

/* Asks for a short text. The browser's own prompt() does not exist in the Windows app. */
let askGo = null;
function askText(title, hint, val, max, go) {
  pop(
    title,
    `<form id="askForm"><p class="mute" style="margin-top:0">${esc(hint)}</p><input id="askIn" maxlength="${max}" value="${esc(val)}" autocomplete="off" aria-label="${esc(title)}" style="width:100%"><div class="row" style="margin-top:12px"><button class="go">決定</button></div></form>`,
    'ask',
  );
  askGo = go;
  $('#askIn').focus();
  $('#askIn').select();
}
function askEnd() {
  const t = $('#askIn').value.trim().slice(0, +$('#askIn').maxLength),
    go = askGo;
  if (!t) return $('#askIn').focus();
  askGo = null;
  popX();
  go?.(t);
}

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

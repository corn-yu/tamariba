/* ---------- pop-up panel ---------- */
function pop(title, html, k = '') {
  const e = $('#pop');
  e.dataset.k = k;
  e.hidden = false;
  e.innerHTML = `<div class="acbox"><div class="row" style="margin-bottom:12px;flex-wrap:nowrap"><b style="flex:1;font:22px/1.2 'DotGothic16',monospace">${title}</b><button data-act="popX">閉じる</button></div><div id="popB">${html}</div></div>`;
}
const popX = () => {
  const e = $('#pop');
  e.hidden = true;
  e.innerHTML = '';
  e.dataset.k = '';
};
const popIs = k => !$('#pop').hidden && $('#pop').dataset.k === k;

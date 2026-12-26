/* ---------- drawing anew without losing the place ----------
   The pages are drawn as a whole, which would throw every scrollable part back to its start (and shut what was unfolded)
   with each press or each message from a friend. As long as it is still the same page, all of it is put back. */
const NOT_CHAT = '*:not(#msgs, #msgs *)'; // the conversation has its own rules, below
const partsOf = (root, want) => {
  const n = {},
    o = {};
  for (const e of [root, ...root.querySelectorAll(NOT_CHAT)]) {
    const s =
        e.id ||
        (e.tagName === 'DETAILS' && e.querySelector('summary')?.textContent.replace(/\d+/g, '')) ||
        e.classList[0] ||
        e.tagName,
      k = s + '|' + (n[s] = (n[s] || 0) + 1);
    if (want ? want[k] : e.scrollTop || e.scrollLeft || (e.tagName === 'DETAILS' && e.open))
      o[k] = want ? e : { y: e.scrollTop, x: e.scrollLeft, o: e.open };
  }
  return o;
};
function stay(root, key, draw) {
  const at = root.__at,
    old = at ? partsOf(root) : {},
    l0 = at && root.querySelector('#msgs'),
    up = l0 && l0.scrollHeight - l0.scrollTop - l0.clientHeight >= 90 ? l0.scrollTop : -1;
  draw();
  root.__at = key();
  if (!at || root.__at !== at) return;
  const now = Object.entries(partsOf(root, old));
  for (const [k, e] of now) if (old[k].o === true && e.tagName === 'DETAILS') e.open = true;
  for (const [k, e] of now) {
    if (e.scrollTop !== old[k].y) e.scrollTop = old[k].y;
    if (e.scrollLeft !== old[k].x) e.scrollLeft = old[k].x;
    // some parts are filled in a moment later: too short to reach the place until then
    const got = e.scrollTop;
    if (got < old[k].y - 1)
      for (const ms of [60, 250, 700])
        setTimeout(() => e.isConnected && root.__at === at && Math.abs(e.scrollTop - got) < 2 && (e.scrollTop = old[k].y), ms);
  }
  const l = root.querySelector('#msgs');
  if (l && up >= 0 && !V.at) l.scrollTop = up; // reading older messages
}

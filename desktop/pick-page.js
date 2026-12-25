const at = new Map(); // id -> 並べたもの
pick.on((l, whole) => {
  if (whole)
    for (const [id, b] of at)
      if (!l.some(s => s.id === id)) {
        b.remove();
        at.delete(id);
      }
  if (l.length) document.getElementById('w').hidden = true;
  for (const s of l) {
    let b = at.get(s.id);
    if (!b) {
      b = document.createElement('button');
      const t = document.createElement('span');
      t.textContent = s.name;
      b.append(document.createElement('img'), t);
      b.onclick = () => pick.choose(s.id);
      at.set(s.id, b);
      document.getElementById('l').append(b);
    }
    if (s.img) b.firstChild.src = s.img;
  }
});
addEventListener('keydown', e => e.key === 'Escape' && window.close());

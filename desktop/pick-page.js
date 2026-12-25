pick.on(l => {
  for (const s of l) {
    const b = document.createElement('button'),
      i = document.createElement('img'),
      t = document.createElement('span');
    if (s.img) i.src = s.img;
    t.textContent = s.name;
    b.append(i, t);
    b.onclick = () => pick.choose(s.id);
    document.getElementById('l').append(b);
  }
});
addEventListener('keydown', e => e.key === 'Escape' && window.close());

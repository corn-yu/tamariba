/* たまり場: shows notifications while the app is closed. */
const idb = () =>
  new Promise((ok, no) => {
    const r = indexedDB.open('tamariba-push', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('kv');
      r.result.createObjectStore('inbox', { autoIncrement: true });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
const tx1 = async (st, mode, f) => {
  const db = await idb();
  try {
    return await new Promise((ok, no) => {
      const t = db.transaction(st, mode),
        q = f(t.objectStore(st));
      t.oncomplete = () => ok(q && q.result);
      t.onerror = () => no(t.error);
    });
  } finally {
    db.close();
  }
};
/* iPhones now and then lose the database right after waking up; a moment later it is there again */
const tx = async (...a) => {
  for (let i = 0; ; i++)
    try {
      return await tx1(...a);
    } catch (x) {
      if (i > 2) throw x;
      await new Promise(r => setTimeout(r, 150 * (i + 1)));
    }
};
self.addEventListener('install', () => self.skipWaiting());
/* Opens the app without a network, or when the network is too slow: the last page is kept. A newer page always comes first. */
const SHELL = 'tamariba-shell',
  EXTRA = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'badge.png'];
self.addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      await self.clients.claim();
      const c = await caches.open(SHELL);
      for (const u of ['./', ...EXTRA]) if (!(await c.match(u))) await c.add(u).catch(() => {});
    })(),
  ),
);
self.addEventListener('fetch', e => {
  const q = e.request,
    base = self.registration.scope;
  if (q.method !== 'GET' || !q.url.startsWith(base)) return;
  const f = q.url.slice(base.length).split(/[?#]/)[0],
    page = q.mode === 'navigate' && (f === '' || f === 'index.html');
  if (!page && !EXTRA.includes(f)) return;
  const key = page ? './' : f;
  e.respondWith(
    (async () => {
      const c = await caches.open(SHELL),
        old = await c.match(key);
      const net = fetch(q).then(async r => {
        if (r.ok && r.type === 'basic') await c.put(key, r.clone());
        else if (old) throw 0;
        return r;
      });
      if (!old) return net;
      e.waitUntil(net.catch(() => {}));
      return Promise.race([net.catch(() => old), new Promise(r => setTimeout(() => r(old), 4000))]);
    })(),
  );
});
self.addEventListener('push', e =>
  e.waitUntil(
    (async () => {
      let d = {},
        st = {};
      try {
        d = e.data.json();
      } catch (x) {}
      try {
        await tx('kv', 'readwrite', s => s.put(Date.now(), 'last'));
      } catch (x) {}
      try {
        st = (await tx('kv', 'readonly', s => s.get('state'))) || {};
      } catch (x) {}
      const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
      // a DM must carry the token given to that person; a hangout message must carry that hangout's secret
      const dm = d.dm === true,
        room = !dm && st.rooms && st.rooms[d.s];
      const ok = dm ? !!(d.tk && st.tk && st.tk[d.f] === d.tk) : !!(room && room.secret === d.k);
      if (!ok) {
        /* Cannot be checked here. It used to be thrown away, and the message was missing until the app was opened anew. Now the page
           gets it: that one knows all keys itself, takes what is genuine, and otherwise asks the friends for what it lacks. */
        const raw = {
          raw: !d.f ? 'empty' : !st.rooms ? 'state' : dm ? 'dm' : room ? 'secret' : 'room',
          dm,
          from: str(d.f, 40),
          s: str(d.s, 40),
          k: str(dm ? d.tk : d.k, 60),
          m: d.m && !d.bell ? d.m : null,
        };
        let kept = true;
        try {
          await tx('inbox', 'readwrite', s => s.add(raw));
        } catch (x) {
          kept = false;
        }
        for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
          c.postMessage({ t: 'inbox', ...(kept ? {} : { raw }) });
        return self.registration.showNotification('たまり場', {
          body: '新しいお知らせがあります',
          icon: 'icon-192.png',
          tag: 'tamariba-other',
        });
      }
      const key = dm ? 'tamariba:dm:' + d.f : 'tamariba:' + d.s,
        ch = dm ? 'dm' : str(d.ch, 40);
      if (d.m)
        try {
          await tx('inbox', 'readwrite', s => s.add({ dm, from: str(d.f, 40), s: str(d.s, 40), m: d.m }));
        } catch (x) {}
      const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      /* A friend is calling us over. It comes again every few seconds until someone stops it, so each one has to make a sound:
         a new name every time, and the one before is taken away. Late ones and refused ones stay quiet. */
      if (d.bell) {
        const old = (await self.registration.getNotifications().catch(() => [])).filter(
            n => n.data && n.data.bell && n.data.key === key,
          ),
          id = str(d.o, 40),
          gone = st.nobell || Math.abs(Date.now() - d.at) > 180e3 || cs.some(c => c.focused);
        await self.registration.showNotification(
          `${str(d.n, 24) || '名無し'} が${dm ? '呼んでいます！' : 'みんなを呼んでいます！（' + str(room.title, 30) + '）'}`,
          {
            body: str(d.b, 200) + (d.loop ? '\nタップすると止まります' : ''),
            icon: 'icon-192.png',
            badge: 'badge.png',
            tag: gone ? key + 'bell' : key + 'bell' + Date.now(),
            silent: gone,
            requireInteraction: !gone,
            ...(gone ? {} : { vibrate: [600, 200, 600, 200, 600, 200, 600] }),
            data: { key, ch, bell: id || '1' },
          },
        );
        old.forEach(n => n.close());
        return;
      }
      cs.forEach(c => c.postMessage({ t: 'inbox' }));
      /* Every push must show something: browsers cancel the registration of apps that stay silent (iPhones after a few times). */
      const tag = key + ch,
        id = str(d.i, 60) || str(d.m && d.m.id, 60),
        seen = cs.some(c => c.focused),
        dup = !!id && (await self.registration.getNotifications({ tag }).catch(() => [])).some(n => n.data && n.data.id === id),
        quiet = seen || dup;
      /* The open page has just shown this very message, with its sound. Showing it again silently would cut the sound off; it is still
         visible, which is what browsers ask for. iPhones want one for every push all the same. */
      if (dup && !/iPhone|iPad|Macintosh/.test(self.navigator.userAgent)) return;
      await self.registration.showNotification(
        `${str(d.n, 24) || '名無し'}（${dm ? 'ダイレクトメッセージ' : str(room.title, 30) + (d.c ? ' #' + str(d.c, 24) : '')}）`,
        {
          body: str(d.b, 200),
          icon: 'icon-192.png',
          badge: 'badge.png',
          tag,
          renotify: !quiet,
          silent: quiet,
          ...(quiet ? {} : { vibrate: [120, 60, 120] }),
          data: { key, ch, id },
        },
      );
      if (seen) {
        await new Promise(r => setTimeout(r, 1500));
        (await self.registration.getNotifications({ tag })).forEach(n => {
          if (n.data && n.data.id === id) n.close();
        });
      }
    })(),
  ),
);
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data;
  e.waitUntil(
    (async () => {
      const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const c = cs.find(x => x.url.startsWith(self.registration.scope));
      if (c) {
        if (d) c.postMessage({ t: 'open', key: d.key, ch: d.ch, bell: d.bell });
        return c.focus();
      }
      return self.clients.openWindow(
        './' +
          (d
            ? '#o=' +
              encodeURIComponent(d.key) +
              '~' +
              encodeURIComponent(d.ch) +
              (d.bell ? '~' + encodeURIComponent(d.bell) : '')
            : ''),
      );
    })(),
  );
});

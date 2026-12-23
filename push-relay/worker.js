// 1) Forwards an already encrypted Web Push message to the browser vendor's push service.
// 3) GET /turn hands the app the relay login kept in this Worker's settings (TURN_HOST, TURN_USER, TURN_PASS).
// 2) Keeps encrypted backups (KV binding "B"). The key never reaches this server, so it cannot read them.
const ORIGIN = 'https://corn-yu.github.io';
const HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^jmt17\.google\.com$/,
  /\.push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
  /\.push\.apple\.com$/,
];
export default {
  async fetch(q, env) {
    const h = {
      'Access-Control-Allow-Origin': ORIGIN,
      'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE',
      'Access-Control-Allow-Headers': 'x-e,x-a,x-w,x-d,x-t',
      'Access-Control-Max-Age': '86400',
      'Cache-Control': 'no-store',
    };
    const out = (s, t = '') => new Response(t, { status: s, headers: h });
    if (q.headers.get('Origin') !== ORIGIN) return out(403, 'tamariba relay');
    if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (q.method === 'GET' && new URL(q.url).pathname === '/turn')
      return env.TURN_PASS
        ? new Response(JSON.stringify({ h: env.TURN_HOST, u: env.TURN_USER, p: env.TURN_PASS }), { headers: h })
        : out(404);
    const m = new URL(q.url).pathname.match(/^\/b\/([0-9a-f]{40})$/);
    if (m) {
      const w = q.headers.get('x-w') || '',
        d = (q.headers.get('x-d') || '').slice(0, 40);
      if (!/^[0-9a-f]{40}$/.test(w)) return out(400);
      const k = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(w))), x =>
        x.toString(16).padStart(2, '0'),
      ).join('');
      try {
        const c = await env.B.getWithMetadata(m[1], 'arrayBuffer');
        if (c.value && c.metadata.w !== k) return out(403);
        if (q.method === 'GET') return c.value ? new Response(c.value, { headers: h }) : out(404);
        if (q.method === 'DELETE') {
          await env.B.delete(m[1]);
          return out(200);
        }
        if (q.method !== 'PUT') return out(405);
        if (c.value && c.metadata.d !== d && !q.headers.get('x-t')) return out(409);
        const b = await q.arrayBuffer();
        if (!b.byteLength || b.byteLength > 2000000) return out(413);
        await env.B.put(m[1], b, { metadata: { w: k, d } });
        return out(200);
      } catch {
        return out(503);
      }
    }
    if (q.method !== 'POST') return out(405);
    let u;
    try {
      u = new URL(q.headers.get('x-e'));
    } catch {
      return out(400);
    }
    if (u.protocol !== 'https:' || u.port || !HOSTS.some(r => r.test(u.hostname))) return out(400);
    const body = await q.arrayBuffer();
    if (!body.byteLength || body.byteLength > 4096) return out(413);
    const r = await fetch(u, {
      method: 'POST',
      redirect: 'manual',
      body,
      headers: {
        Authorization: q.headers.get('x-a') || '',
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: '604800',
        Urgency: 'high',
      },
    });
    return out(r.status >= 200 && r.status < 600 && ![204, 205, 304].includes(r.status) ? r.status : 200);
  },
};

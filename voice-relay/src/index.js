// たまり場の声の中継。通話している人どうしの声を、近くの Cloudflare で受け渡しするだけ。
// 映像、写真、ファイルも同じように通す。どれも機種の中で暗号化されていて、鍵はここには届かない。だから中身は見聞きできない。何も保存しない。
import { DurableObject } from 'cloudflare:workers';

const ORIGIN = 'https://corn-yu.github.io';
// how many may be in one room, how big one message may be, and how many a second from one person (a voice needs 25)
const KIND = { v: [12, 1400, 70], f: [2, 61000, 600], p: [12, 61000, 220] };

/* The free plan gives the whole account two million messages and 13,000 GB-s (some 28 hours of one room awake) a day, and another
   app of ours lives on the same account: this one keeps to half. One object ('day') adds up what all the rooms report. */
const SHARE = { msgs: 1e6, pics: 400e3, secs: 50e3 },
  REPORT = [1e4, 3e5]; // messages, ms
const none = () => ({ v: 0, p: 0, f: 0, s: 0 });

export default {
  async fetch(q, env) {
    const m = new URL(q.url).pathname.match(/^\/([vfp])\/([0-9a-f]{40})$/);
    if (!m) return new Response('tamariba voice', { status: q.method === 'GET' ? 200 : 405 });
    if (q.headers.get('Upgrade') !== 'websocket') return new Response(null, { status: 426 });
    if (q.headers.get('Origin') !== (env.ORIGIN || ORIGIN)) return new Response(null, { status: 403 });
    /* Voice and pictures of a call share one room: the free plan counts how long rooms are awake. */
    try {
      return await env.CALL.get(env.CALL.idFromName(m[1] === 'f' ? 'f' + m[2] : m[2])).fetch(q);
    } catch (e) {
      // 4429: the free share of today is used up. The app says so and takes the usual way until it is back.
      const [mine, theirs] = Object.values(new WebSocketPair());
      theirs.accept();
      theirs.close(/free tier|exceeded/i.test(e.message) ? 4429 : 1013, 'room');
      return new Response(null, { status: 101, webSocket: mine });
    }
  },
};

export class Call extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.n = new Map();
    this.u = none(); // not reported yet
    this.from = this.last = 0;
    // how far away we are is measured with this; it costs nothing and wakes nobody
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));
  }
  /* Only the object 'day': adds to today and says what is used up. It starts anew at 00:00 UTC, as the free plan does. */
  async add(u) {
    const d = new Date().toISOString().slice(0, 10),
      was = await this.ctx.storage.get('day'),
      o = was?.d === d ? was : { d, ...none() };
    for (const k in none()) o[k] += u[k] || 0;
    await this.ctx.storage.put('day', o);
    const lim = k => +this.env[k] || SHARE[k],
      all = o.v + o.p + o.f >= lim('msgs') || o.s >= lim('secs');
    return { all, pics: all || o.p >= lim('pics') };
  }
  /* tells 'day' what this room used and closes what has had its share */
  async report() {
    const u = this.u;
    this.u = none();
    this.from = 0;
    let over;
    try {
      over = await this.env.CALL.get(this.env.CALL.idFromName('day')).add(u);
    } catch {
      return {}; // counting must never stop a call
    }
    for (const k of over.all ? ['v', 'p'] : over.pics ? ['p'] : [])
      // a file under way may finish
      for (const o of this.ctx.getWebSockets(k))
        try {
          o.send('x'); // the closing itself can take two seconds to arrive
          o.close(4429, 'share');
        } catch {}
    return over;
  }
  async fetch(q) {
    const k = new URL(q.url).pathname[1];
    if (this.ctx.getWebSockets(k).length >= KIND[k][0]) return new Response(null, { status: 503 });
    const [mine, theirs] = Object.values(new WebSocketPair());
    this.u[k] += 40; // coming in and the report are a request each, as much as 20 messages
    const over = await this.report();
    if (k === 'p' ? over.pics : over.all) {
      theirs.accept();
      theirs.close(4429, 'share');
      return new Response(null, { status: 101, webSocket: mine });
    }
    this.ctx.acceptWebSocket(theirs, [k]);
    theirs.serializeAttachment(k);
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, m) {
    const k = ws.deserializeAttachment(),
      [, bytes, rate] = KIND[k] || KIND.v;
    if (typeof m === 'string' || m.byteLength > bytes) return ws.close(1008);
    const now = Date.now(),
      c = this.n.get(ws) || { t: now, n: 0 };
    if (now - c.t > 1000) ((c.t = now), (c.n = 0));
    this.n.set(ws, c);
    const u = this.u;
    u[k]++;
    u.s += Math.min(now - (this.last || now), 1e4) / 1e3;
    this.last = now;
    this.from ||= now;
    if (u.v + u.p + u.f >= (+this.env.report || REPORT[0]) || now - this.from > REPORT[1]) this.ctx.waitUntil(this.report());
    // a voice or a picture may lose a packet, a file may not
    if (++c.n > rate) return void (k === 'f' && ws.close(1008));
    for (const o of this.ctx.getWebSockets(k))
      if (o !== ws)
        try {
          o.send(m);
        } catch {}
  }
  async webSocketClose(ws) {
    this.n.delete(ws);
    // a file needs both: do not leave the other one waiting
    if (ws.deserializeAttachment() === 'f') for (const o of this.ctx.getWebSockets('f')) if (o !== ws) o.close(1000);
    try {
      ws.close();
    } catch {}
    if (this.from) await this.report();
  }
  webSocketError(ws) {
    this.n.delete(ws);
  }
}

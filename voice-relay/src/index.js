// たまり場の声の中継。通話している人どうしの声を、近くの Cloudflare で受け渡しするだけ。
// 映像、写真、ファイルも同じように通す。どれも機種の中で暗号化されていて、鍵はここには届かない。だから中身は見聞きできない。何も保存しない。
import { DurableObject } from 'cloudflare:workers';

const ORIGIN = 'https://corn-yu.github.io';
// how many may be in one room, how big one message may be, and how many a second from one person (a voice needs 25)
const KIND = { v: [12, 1400, 70], f: [2, 61000, 600], p: [12, 61000, 220] };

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
    // how far away we are is measured with this; it costs nothing and wakes nobody
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));
  }
  async fetch(q) {
    const k = new URL(q.url).pathname[1];
    if (this.ctx.getWebSockets(k).length >= KIND[k][0]) return new Response(null, { status: 503 });
    const [mine, theirs] = Object.values(new WebSocketPair());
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
    // a voice or a picture may lose a packet, a file may not
    if (++c.n > rate) return void (k === 'f' && ws.close(1008));
    for (const o of this.ctx.getWebSockets(k))
      if (o !== ws)
        try {
          o.send(m);
        } catch {}
  }
  webSocketClose(ws) {
    this.n.delete(ws);
    // a file needs both: do not leave the other one waiting
    if (ws.deserializeAttachment() === 'f') for (const o of this.ctx.getWebSockets('f')) if (o !== ws) o.close(1000);
    try {
      ws.close();
    } catch {}
  }
  webSocketError(ws) {
    this.n.delete(ws);
  }
}

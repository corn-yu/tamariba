// たまり場の声の中継。通話している人どうしの声を、近くの Cloudflare で受け渡しするだけ。
// 声は機種の中で暗号化されていて、鍵はここには届かない。だから中身は聞けない。何も保存しない。
import { DurableObject } from 'cloudflare:workers';

const ORIGIN = 'https://corn-yu.github.io';
const MOST = 12, // people in one call
  BYTES = 1400,
  RATE = 70; // packets a second from one person; a voice needs 25

export default {
  async fetch(q, env) {
    const m = new URL(q.url).pathname.match(/^\/v\/([0-9a-f]{40})$/);
    if (!m) return new Response('tamariba voice', { status: q.method === 'GET' ? 200 : 405 });
    if (q.headers.get('Upgrade') !== 'websocket') return new Response(null, { status: 426 });
    if (q.headers.get('Origin') !== (env.ORIGIN || ORIGIN)) return new Response(null, { status: 403 });
    return env.CALL.get(env.CALL.idFromName(m[1])).fetch(q);
  },
};

export class Call extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.n = new Map();
    // how far away we are is measured with this; it costs nothing and wakes nobody
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));
  }
  async fetch() {
    if (this.ctx.getWebSockets().length >= MOST) return new Response(null, { status: 503 });
    const [mine, theirs] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(theirs);
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, m) {
    if (typeof m === 'string' || m.byteLength > BYTES) return ws.close(1008);
    const now = Date.now(),
      c = this.n.get(ws) || { t: now, n: 0 };
    if (now - c.t > 1000) (c.t = now), (c.n = 0);
    this.n.set(ws, c);
    if (++c.n > RATE) return;
    for (const o of this.ctx.getWebSockets())
      if (o !== ws)
        try {
          o.send(m);
        } catch {}
  }
  webSocketClose(ws) {
    this.n.delete(ws);
    try {
      ws.close();
    } catch {}
  }
  webSocketError(ws) {
    this.n.delete(ws);
  }
}

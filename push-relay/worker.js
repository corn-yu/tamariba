// Forwards an already encrypted Web Push message to the browser vendor's push service.
// Stores nothing, logs nothing, and cannot read the message.
const ORIGIN = "https://corn-yu.github.io";
const HOSTS = [/^fcm\.googleapis\.com$/, /^jmt17\.google\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];
export default {
  async fetch(q) {
    const h = { "Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "x-e,x-a", "Access-Control-Max-Age": "86400" };
    const out = (s, t = "") => new Response(t, { status: s, headers: h });
    if (q.headers.get("Origin") !== ORIGIN) return out(403, "tamariba push relay");
    if (q.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (q.method !== "POST") return out(405);
    let u;
    try { u = new URL(q.headers.get("x-e")); } catch { return out(400); }
    if (u.protocol !== "https:" || u.port || !HOSTS.some((r) => r.test(u.hostname))) return out(400);
    const body = await q.arrayBuffer();
    if (!body.byteLength || body.byteLength > 4096) return out(413);
    const r = await fetch(u, { method: "POST", redirect: "manual", body, headers: { Authorization: q.headers.get("x-a") || "", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "604800", Urgency: "high" } });
    return out(r.status >= 200 && r.status < 600 && ![204, 205, 304].includes(r.status) ? r.status : 200);
  },
};

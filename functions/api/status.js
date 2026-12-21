// GET /api/status: is the Unova Online server up, and how many trainers play (the home page's "Online"
// line, and status.html). A Cloudflare Pages Function: it asks the game server what the launcher asks ({"t":"status"},
// framed "<byte length> <json>") over TCP, and answers only the public numbers, cached 30 seconds.
import { connect } from 'cloudflare:sockets';

const HOST = 'play.unovaonline.nibi.rest';
const PORT = 7777;
const TIMEOUT_MS = 4000;

function frame(obj) {
  const body = new TextEncoder().encode(JSON.stringify(obj));
  const head = new TextEncoder().encode(`${body.length} `);
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0);
  out.set(body, head.length);
  return out;
}

// the first whole message in the bytes so far, or null
function firstMessage(bytes) {
  const space = bytes.indexOf(0x20);
  if (space < 0) return null;
  const len = Number(new TextDecoder().decode(bytes.subarray(0, space)));
  if (!Number.isInteger(len) || len < 0 || len > 256 * 1024) throw new Error('bad frame');
  if (bytes.length < space + 1 + len) return null;
  return new TextDecoder().decode(bytes.subarray(space + 1, space + 1 + len));
}

export async function askServer() {
  const socket = connect({ hostname: HOST, port: PORT });
  const timer = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS));
  const talk = (async () => {
    const writer = socket.writable.getWriter();
    await writer.write(frame({ t: 'status' }));
    writer.releaseLock();
    const reader = socket.readable.getReader();
    let buf = new Uint8Array(0);
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('closed');
      const joined = new Uint8Array(buf.length + value.length);
      joined.set(buf, 0);
      joined.set(value, buf.length);
      buf = joined;
      const msg = firstMessage(buf);
      if (msg) return JSON.parse(msg);
    }
  })();
  try { return await Promise.race([talk, timer]); } finally { try { socket.close(); } catch { /* gone */ } }
}

export async function onRequestGet(context) {
  const cache = caches.default;
  const key = new Request(new URL('/api/status', context.request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  let body;
  try {
    const s = await askServer();
    const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    body = { up: s.t === 'status', online: Number(s.online) || 0, max: Number(s.max) || null, maintenance: !!s.maintenance,
      // status.html: the maintenance words, the server's message of the day, the build players are offered
      ...(s.maintenance ? { notice: text(s.maintenance, 300) } : {}), ...(s.motd ? { motd: text(s.motd, 300) } : {}),
      ...(s.latest ? { latest: text(s.latest, 60) } : {}), serverTime: Number(s.serverTime) || null };
  } catch {
    body = { up: false };
  }
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=30' } });
  context.waitUntil(cache.put(key, res.clone()));
  return res;
}

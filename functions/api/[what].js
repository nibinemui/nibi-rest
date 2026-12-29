// GET /api/events, /api/leaderboards and /api/pokenav: the website's live pages (events.html, leaderboards.html).
// A Cloudflare Pages Function, like status.js: it asks the game server over TCP what the launcher
// and the C-Gear show ({"t":"status"} for the events calendar, {"t":"tower_board"} for the Battle
// Tower season, {"t":"ranked_board"} for the ranked ladders, {"t":"tourney_board"} for the newest
// tournament's bracket), framed "<byte length> <json>", and
// answers only public things (trainer names, never trainer numbers), cached 60 seconds.
// A server that doesn't know a message yet answers an error instead: that part is then null, and the
// page says "not available yet".
import { connect } from 'cloudflare:sockets';

const HOST = 'play.unovaonline.nibi.rest';
const PORT = 7777;
const TIMEOUT_MS = 5000;
const CACHE_SECONDS = 60;

const enc = new TextEncoder(), dec = new TextDecoder();
function frame(obj) {
  const body = enc.encode(JSON.stringify(obj));
  const head = enc.encode(`${body.length} `);
  const out = new Uint8Array(head.length + body.length);
  out.set(head, 0);
  out.set(body, head.length);
  return out;
}

// Ask several things on one connection; the server answers in order, one message each.
async function ask(questions) {
  const socket = connect({ hostname: HOST, port: PORT });
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS); });
  const talk = (async () => {
    const writer = socket.writable.getWriter();
    for (const q of questions) await writer.write(frame(q));
    writer.releaseLock();
    const reader = socket.readable.getReader();
    const answers = [];
    let buf = new Uint8Array(0);
    while (answers.length < questions.length) {
      const { value, done } = await reader.read();
      if (done) throw new Error('closed');
      const joined = new Uint8Array(buf.length + value.length);
      joined.set(buf, 0);
      joined.set(value, buf.length);
      buf = joined;
      for (;;) {
        const space = buf.indexOf(0x20);
        if (space < 0) break;
        const len = Number(dec.decode(buf.subarray(0, space)));
        if (!Number.isInteger(len) || len < 0 || len > 512 * 1024) throw new Error('bad frame');
        if (buf.length < space + 1 + len) break;
        answers.push(JSON.parse(dec.decode(buf.subarray(space + 1, space + 1 + len))));
        buf = buf.slice(space + 1 + len);
      }
    }
    return answers;
  })();
  try { return await Promise.race([talk, timeout]); } finally { clearTimeout(timer); try { socket.close(); } catch { /* gone */ } }
}

const str = (v, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

// the Battle Tower season (seasons.js view() without an account): names and wins only
function tower(t) {
  if (!t || t.t !== 'tower_board') return null;
  const brief = (s) => (s ? { name: str(s.name, 40), start: num(s.start), end: num(s.end) } : null);
  const c = t.current;
  return {
    current: c ? { ...brief(c), daysLeft: num(c.daysLeft), players: num(c.players),
      board: (c.board || []).slice(0, 10).map((r) => ({ place: num(r.place), name: str(r.name, 20), best: num(r.best), wins: num(r.wins) })) } : null,
    next: brief(t.next),
    past: (t.past || []).slice(0, 5).map((s) => ({ ...brief(s), players: num(s.players), top: (s.top || []).slice(0, 3).map((r) => ({ place: num(r.place), name: str(r.name, 20), best: num(r.best) })) })),
  };
}

// the ranked ladders (ranked.js board())
function ranked(r) {
  if (!r || r.t !== 'ranked_board') return null;
  const formats = {};
  for (const [id, f] of Object.entries(r.formats || {})) {
    formats[id] = { name: str(f.name, 20), players: num(f.players),
      top: (f.top || []).slice(0, 20).map((l) => ({ rank: num(l.rank), name: str(l.name, 20), tier: str(l.tier, 20), tierId: str(l.tierId, 12), rating: num(l.rating), wins: num(l.wins), losses: num(l.losses) })) };
  }
  return {
    on: r.on !== false,
    season: r.season ? { n: num(r.season.n), start: num(r.season.start), end: num(r.season.end) } : null,
    tiers: (r.tiers || []).map((t) => ({ id: str(t.id, 12), name: str(t.name, 20), from: num(t.from) })),
    champion: r.champion ? { top: num(r.champion.top), min: num(r.champion.min) } : null,
    placement: num(r.placement),
    formats,
  };
}

// the newest tournament (tournaments.js publicView()): its bracket as rows, a round's name { h } or
// a match { a, b, w: 1 = a won / 2 = b won, s: score or BYE / NO-SHOW / STAFF }; names only
function tournament(b) {
  if (!b || b.t !== 'tourney_board' || !b.tournament) return null;
  const t = b.tournament;
  return { name: str(t.name, 40), state: str(t.state, 12), format: str(t.format, 20), level: str(t.level, 20), bestOf: num(t.bestOf),
    players: num(t.players), max: num(t.max), start: num(t.start), closes: num(t.closes), champion: str(t.champion, 20) || null,
    bracket: (t.bracket || []).slice(0, 140).map((r) => (r.h ? { h: str(r.h, 30) } : { a: str(r.a, 20), b: str(r.b, 20), w: num(r.w) || 0, s: str(r.s, 12) })) };
}

// the events players may see coming, and what's running (staffkit.js upcoming())
function events(s) {
  return (s.upcoming || []).slice(0, 12).map((e) => ({ title: str(e.title, 80), message: str(e.message, 240), kind: str(e.kind, 20),
    start: num(e.start), end: num(e.end), running: !!e.running, where: str(e.where, 200) }));
}

// where every wild Pokemon lives now (pokeplaces.js): { species: [[place, way, min, max, %, versions, seasons, after the game, event now]] }
function places(p) {
  if (!p || p.t !== 'pokenav_places' || !p.ok) return null;
  const wild = {};
  for (const [id, rows] of Object.entries(p.wild || {})) {
    if (!/^\d{1,4}$/.test(id) || !Array.isArray(rows)) continue;
    wild[id] = rows.slice(0, 80).map((r) => [str(r[0], 60), num(r[1]), num(r[2]), num(r[3]), num(r[4]), str(r[5], 2), str(r[6], 4), r[7] ? 1 : 0, r[8] ? 1 : 0]);
  }
  return wild;
}

const PAGES = {
  pokenav: async () => {
    const [p] = await ask([{ t: 'pokenav_places' }]);
    return { up: true, at: num(p && p.at), wild: places(p) };
  },
  events: async () => {
    const [s, t, r] = await ask([{ t: 'status' }, { t: 'tower_board' }, { t: 'ranked_board', limit: 1 }]);
    if (!s || s.t !== 'status') return { up: false };
    const rk = ranked(r);
    return { up: true, maintenance: !!s.maintenance, serverTime: num(s.serverTime) || Date.now(), events: events(s),
      tower: tower(t), ranked: rk ? { on: rk.on, season: rk.season } : null };
  },
  leaderboards: async () => {
    const [s, t, r, b] = await ask([{ t: 'status' }, { t: 'tower_board' }, { t: 'ranked_board', limit: 20 }, { t: 'tourney_board' }]);
    if (!s || s.t !== 'status') return { up: false };
    return { up: true, maintenance: !!s.maintenance, serverTime: num(s.serverTime) || Date.now(), tower: tower(t), ranked: ranked(r),
      tournament: tournament(b), tournaments: !!(b && b.t === 'tourney_board') };
  },
};

export async function onRequestGet(context) {
  const what = String(context.params.what || '');
  const page = Object.prototype.hasOwnProperty.call(PAGES, what) ? PAGES[what] : null;
  if (!page) return new Response('Not found', { status: 404 });
  const cache = caches.default;
  const key = new Request(new URL(`/api/${what}`, context.request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  let body;
  try { body = await page(); } catch { body = { up: false }; }
  const res = new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${CACHE_SECONDS}` } });
  context.waitUntil(cache.put(key, res.clone()));
  return res;
}

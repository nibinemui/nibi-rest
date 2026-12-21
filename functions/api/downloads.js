// GET /api/downloads: the newest game builds for downloads.html. A Cloudflare Pages Function: it reads
// what the release tool publishes on the download site (deploy/release.ps1 in the server repo):
// latest.json for the PC game (the launcher's own update check reads the same file) and, once there is
// one, latest-android.json for the Android app ({ version, url, size? }). Read here, server side, because
// the download site sends no CORS headers. Only https links on that site are passed on; cached 5 minutes.
const SITE = 'https://downloads.unovaonline.nibi.rest';

// one read; a hiccup (the download site busy, a release mid-upload) is tried again up to 3 times
async function read(name) {
  for (let i = 0; i < 3; i++) {
    const got = await readOnce(name, i > 0);
    if (got !== undefined) return got;
    await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
  return null;
}
// undefined: failed (try again); null: there is no such file (Android before it was published)
async function readOnce(name, fresh) {
  try {
    const r = await fetch(`${SITE}/${name}`, fresh ? { cache: 'no-store' } : { cf: { cacheTtl: 60 } });
    if (r.status === 404) return null;
    if (!r.ok) return undefined;
    const j = await r.json();
    const url = typeof j.url === 'string' ? j.url : '';
    if (!url.startsWith(`${SITE}/`)) return undefined;
    return { version: String(j.version || '').slice(0, 60), url, size: Number(j.size) || null, published: typeof j.published === 'string' ? j.published.slice(0, 40) : null };
  } catch { return undefined; }
}

export async function onRequestGet() {
  const [pc, android] = await Promise.all([read('latest.json'), read('latest-android.json')]);
  // a missing PC build is never kept by browsers (it was a hiccup: the next look asks again)
  return new Response(JSON.stringify({ pc, android }), { headers: { 'content-type': 'application/json', 'cache-control': pc ? 'public, max-age=120' : 'no-store' } });
}

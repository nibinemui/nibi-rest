// GET /api/downloads: the newest game builds for downloads.html. A Cloudflare Pages Function: it reads
// what the release tool publishes on the download site (deploy/release.ps1 in the server repo):
// latest.json for the PC game (the launcher's own update check reads the same file) and, once there is
// one, latest-android.json for the Android app ({ version, url, size? }). Read here, server side, because
// the download site sends no CORS headers. Only https links on that site are passed on; cached 5 minutes.
const SITE = 'https://downloads.unovaonline.nibi.rest';

async function read(name) {
  try {
    const r = await fetch(`${SITE}/${name}`, { cf: { cacheTtl: 60 } });
    if (!r.ok) return null;
    const j = await r.json();
    const url = typeof j.url === 'string' ? j.url : '';
    if (!url.startsWith(`${SITE}/`)) return null;
    return { version: String(j.version || '').slice(0, 60), url, size: Number(j.size) || null, published: typeof j.published === 'string' ? j.published.slice(0, 40) : null };
  } catch { return null; }
}

export async function onRequestGet() {
  const [pc, android] = await Promise.all([read('latest.json'), read('latest-android.json')]);
  return new Response(JSON.stringify({ pc, android }), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } });
}

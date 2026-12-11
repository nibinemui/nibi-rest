// Shared bits for the inner pages: the phone menu, and small helpers the live pages use
// (events.js, leaderboards.js, status.js read these from window.UO).
(function () {
  const menu = document.getElementById('menu'), nav = document.getElementById('nav');
  if (menu && nav) {
    menu.addEventListener('click', () => { const o = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', o); });
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); }));
  }
  // el('p', 'class', 'text', child...) builds an element; text is always plain text (never HTML)
  function el(tag, cls, text, ...kids) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    for (const k of kids) if (k) e.append(k);
    return e;
  }
  const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const dayFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  // "in 3 hours", "in 2 days", "5 hours left"
  function span(ms) {
    const h = Math.round(Math.abs(ms) / 3600000);
    if (h < 1) return 'less than an hour';
    if (h < 48) return `${h} hour${h === 1 ? '' : 's'}`;
    const d = Math.round(h / 24);
    return `${d} days`;
  }
  async function getJSON(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }
  // a whole box's words when the server can't be asked
  function trouble(box, data) {
    box.textContent = '';
    box.append(el('div', 'notice off', data && data.maintenance
      ? 'The server is down for maintenance right now. Try again later.'
      : 'The game server can\'t be reached right now, so this can\'t be shown. Try again in a minute, or check the server status page.'));
  }
  window.UO = { el, dateFmt, dayFmt, span, getJSON, trouble };
})();

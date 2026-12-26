// status.html: /api/status (functions/api/status.js, the same answer the home page's "Online" line
// uses) -> up / maintenance / down, trainers playing, the build players are offered, notices.
(function () {
  const { el, getJSON } = window.UO;
  const box = document.getElementById('state'), notes = document.getElementById('notes');
  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const set = (id, text) => { document.getElementById(id).textContent = text; };
  // "Playtest-V1.11-121026" -> "Playtest V1.11"
  // "Release-V1.1e-122626" -> "V1.1e (26 Dec 2026)": it follows every update by itself
  const buildName = (v) => {
    const m = /(V\d+(?:\.\d+)*[a-z]?)-(\d\d)(\d\d)(\d\d)((?:-\d+)?)$/i.exec(v || '');
    const month = m && 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m[2] - 1];
    return month ? `${m[1]}${m[5]} (${Number(m[3])} ${month} 20${m[4]})` : (v || '–').replace(/-/g, ' ');
  };

  function render(s) {
    const up = s && s.up, maint = up && s.maintenance;
    box.className = `state ${maint ? 'maint' : up ? 'up' : 'down'}`;
    box.textContent = '';
    box.append(el('span', 'light'), el('div', null, null,
      el('h2', null, maint ? 'Maintenance' : up ? 'Online' : 'Offline'),
      el('p', null, maint ? 'The server is down for maintenance. It’ll be back soon.'
        : up ? 'The game server is up and letting trainers in.'
        : 'The game server isn’t answering right now. If this lasts more than a few minutes, check the Discord.')));
    notes.textContent = '';
    if (maint && s.notice) notes.append(el('div', 'notice', s.notice));
    if (up && s.motd) notes.append(el('div', 'notice ok', s.motd));
    set('s-online', up && !maint ? String(s.online) : '–');
    set('s-build', up && s.latest ? buildName(s.latest) : '–');
    set('s-checked', timeFmt.format(new Date()));
  }
  const load = () => getJSON('/api/status').then(render).catch(() => render(null));
  load();
  setInterval(load, 60_000);
})();

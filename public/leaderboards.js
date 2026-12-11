// leaderboards.html: /api/leaderboards (functions/api/[what].js) -> the ranked ladders per format
// (tabs) and the Battle Tower season's board. Trainer names only.
(function () {
  const { el, dayFmt, span, getJSON, trouble } = window.UO;
  const rankedBox = document.getElementById('ranked'), towerBox = document.getElementById('tower');
  let chosen = 'battle-single';

  function table(head, rows) {
    const thead = el('thead', null, null, el('tr', null, null, ...head.map(([t, cls]) => el('th', cls || null, t))));
    return el('div', 'tablewrap', null, el('table', null, null, thead, el('tbody', null, null, ...rows)));
  }
  const td = (text, cls) => el('td', cls || null, text == null ? '' : String(text));

  function renderRanked(r, serverTime) {
    rankedBox.textContent = '';
    if (!r) {
      rankedBox.append(el('div', 'notice', 'The ranked ladders aren’t available on the website yet: they arrive with the next server update. Until then, the C-Gear’s Battle, Ranked page shows them in the game.'));
      return;
    }
    if (!r.on) rankedBox.append(el('div', 'notice', 'Ranked battles are switched off for now. The last standings are below.'));
    const ids = Object.keys(r.formats || {});
    if (!ids.includes(chosen)) chosen = ids[0];
    const intro = r.season ? `Season ${r.season.n}${r.season.end ? `, ends ${dayFmt.format(new Date(r.season.end))} (in ${span(r.season.end - serverTime)})` : ''}.` : '';
    rankedBox.append(el('p', 'muted', `${intro} Players show up after ${r.placement || 5} placement games; the top ${r.champion ? r.champion.top : 10} of a format with at least ${r.champion ? r.champion.min : 1750} rating are Champions.`));
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    const panel = el('div');
    panel.setAttribute('role', 'tabpanel');
    const show = (id) => {
      chosen = id;
      tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === id)));
      const f = r.formats[id];
      panel.textContent = '';
      if (!f.top.length) { panel.append(el('p', 'empty', `No one has finished their placement games in ${f.name} yet this season. Be the first!`)); return; }
      const rows = f.top.map((l) => el('tr', l.rank === 1 ? 'top1' : null, null, td(l.rank, 'rank'), td(l.name, 'name'),
        el('td', null, null, el('span', `tier t-${l.tierId || 'trio'}`, l.tier || '')), td(l.rating, 'num'), td(`${l.wins}–${l.losses}`, 'num hide-sm')));
      panel.append(table([['#'], ['Trainer'], ['Tier'], ['Rating', 'num'], ['Won–lost', 'num hide-sm']], rows),
        el('p', 'small', `${f.players} ranked trainer${f.players === 1 ? '' : 's'} in ${f.name}${f.players > f.top.length ? `; the top ${f.top.length} are shown` : ''}.`));
    };
    for (const id of ids) {
      const b = el('button', null, r.formats[id].name);
      b.type = 'button';
      b.dataset.id = id;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => show(id));
      tabs.append(b);
    }
    rankedBox.append(tabs, panel);
    show(chosen);
    if (r.tiers && r.tiers.length) {
      const legend = el('div', 'tiers');
      for (const t of r.tiers) legend.append(el('span', `tier t-${t.id}`, `${t.name} ${t.from ? `${t.from}+` : ''}`.trim()));
      legend.append(el('span', 'tier t-champion', 'Champion'));
      rankedBox.append(el('h3', 'kicker', 'Badge tiers by rating'), legend);
    }
  }

  function renderTower(t) {
    towerBox.textContent = '';
    if (!t) { towerBox.append(el('div', 'notice', 'The Battle Tower board isn’t available right now.')); return; }
    const c = t.current;
    if (c) {
      towerBox.append(el('p', 'muted', `${c.name}: ${c.daysLeft} day${c.daysLeft === 1 ? '' : 's'} left, ends ${dayFmt.format(new Date(c.end))}. Your best streak this season counts; top places win prizes.`));
      if (!c.board.length) towerBox.append(el('p', 'empty', 'No streaks yet this season. The board is wide open.'));
      else towerBox.append(table([['#'], ['Trainer'], ['Best streak', 'num'], ['Wins', 'num hide-sm']],
        c.board.map((r) => el('tr', r.place === 1 ? 'top1' : null, null, td(r.place, 'rank'), td(r.name, 'name'), td(r.best, 'num'), td(r.wins, 'num hide-sm')))));
    } else {
      towerBox.append(el('p', 'empty', t.next ? `No season is running right now. Next: ${t.next.name}, from ${dayFmt.format(new Date(t.next.start))}.` : 'No Battle Tower season is running right now. The Tower is still open for streaks and coins.'));
    }
    if (t.past && t.past.length) {
      towerBox.append(el('h3', 'kicker', 'Past seasons'));
      const grid = el('div', 'grid3');
      for (const s of t.past.slice(0, 3)) {
        const box = el('div', 'box', null, el('h3', null, s.name), el('p', 'small', `Ended ${dayFmt.format(new Date(s.end))} · ${s.players || 0} trainers`));
        for (const r of s.top || []) box.append(el('p', null, `${r.place}. ${r.name} (streak ${r.best})`));
        grid.append(box);
      }
      towerBox.append(grid);
    }
  }

  function render(d) {
    if (!d || !d.up) { trouble(rankedBox, d); trouble(towerBox, d); return; }
    renderRanked(d.ranked, d.serverTime || Date.now());
    renderTower(d.tower);
  }
  const load = () => getJSON('/api/leaderboards').then(render).catch(() => render(null));
  load();
  setInterval(load, 2 * 60_000);
})();

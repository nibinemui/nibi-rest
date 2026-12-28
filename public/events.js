// events.html: /api/events (functions/api/[what].js) -> what's running now, what's coming up, and the
// Battle Tower and ranked seasons.
(function () {
  const { el, dateFmt, dayFmt, span, getJSON, trouble } = window.UO;
  const KINDS = { swarm: 'Swarm', wild: 'Wild Pokémon', shiny: 'Shiny odds', coins: 'Coin bonus', npc: 'Boss trainer',
    news: 'News', code: 'Gift code', gift: 'Gift', tower: 'Battle Tower season', exp: 'EXP bonus', goal: 'Community goal',
    yule: 'Yule calendar', contest: 'Catching contest', tournament: 'Tournament' };
  const evBox = document.getElementById('events'), seasonBox = document.getElementById('seasons');

  function eventCard(e, now) {
    const running = e.running || (e.start <= now && now < e.end);
    const when = el('div', 'when',
      null,
      el('span', running ? 'chip live' : 'chip', running ? 'On now' : `In ${span(e.start - now)}`),
      el('b', null, running ? `${span(e.end - now)} left` : dateFmt.format(new Date(e.start))),
      el('small', null, running ? `Ends ${dateFmt.format(new Date(e.end))}` : `Until ${dateFmt.format(new Date(e.end))}`));
    const what = el('div', 'what', null, el('span', 'tag', (KINDS[e.kind] || 'Event').toUpperCase()), el('h3', null, e.title));
    if (e.message) what.append(el('p', null, e.message));
    else if (e.where) what.append(el('p', null, `Where: ${e.where}.`));
    return el('article', `event k-${(e.kind || '').replace(/[^a-z]/g, '')}`, null, when, what);
  }

  function render(d) {
    const now = Date.now();
    evBox.textContent = '';
    seasonBox.textContent = '';
    if (!d || !d.up) { trouble(evBox, d); seasonBox.append(el('p', 'empty', 'Not available while the server can’t be reached.')); return; }
    if (d.maintenance) evBox.append(el('div', 'notice', 'The server is down for maintenance right now; events carry on when it’s back.'));
    // the server's clock: count "in 3 hours" from it, in case this computer's clock is off
    const skew = d.serverTime ? Date.now() - d.serverTime : 0;
    const list = (d.events || []).map((e) => ({ ...e, start: e.start + skew, end: e.end + skew }));
    const on = list.filter((e) => e.running), soon = list.filter((e) => !e.running).sort((a, b) => a.start - b.start);
    if (!list.length) evBox.append(el('p', 'empty', 'Nothing announced right now. Events are announced in the game, on the C-Gear’s Events page and in the Discord, usually a day or two ahead.'));
    if (on.length) evBox.append(el('h2', 'month', 'Running now'), el('div', 'evlist', null, ...on.map((e) => eventCard(e, now))));
    if (soon.length) evBox.append(el('h2', 'month', 'Coming up'), el('div', 'evlist', null, ...soon.map((e) => eventCard(e, now))));

    // seasons
    const t = d.tower;
    const tower = el('div', 'box', null, el('div', 'kicker', 'Battle Tower'));
    if (!t) tower.append(el('h3', null, 'Not available yet'), el('p', null, 'The Battle Tower season will show here soon.'));
    else if (t.current) {
      tower.append(el('h3', null, t.current.name),
        el('p', null, `${t.current.daysLeft} day${t.current.daysLeft === 1 ? '' : 's'} left (ends ${dayFmt.format(new Date(t.current.end))}). ${t.current.players || 0} trainer${t.current.players === 1 ? '' : 's'} on the board so far.`));
      if (t.next) tower.append(el('p', null, `Next: ${t.next.name}, from ${dayFmt.format(new Date(t.next.start))}.`));
    } else if (t.next) tower.append(el('h3', null, t.next.name), el('p', null, `Starts ${dayFmt.format(new Date(t.next.start))}.`));
    else tower.append(el('h3', null, 'Between seasons'), el('p', null, 'No Battle Tower season is running right now. The Tower is still open for streaks and coins.'));
    const lb = el('p', null); const a = el('a', null, 'See the season board'); a.href = 'leaderboards.html#tower'; lb.append(a); tower.append(lb);

    const r = d.ranked;
    const ranked = el('div', 'box', null, el('div', 'kicker', 'Ranked battles'));
    if (!r) ranked.append(el('h3', null, 'Not available yet'), el('p', null, 'The ranked season will show here after the next server update. In the game, the C-Gear’s Battle, Ranked page has it.'));
    else if (!r.on) ranked.append(el('h3', null, 'Paused'), el('p', null, 'Ranked battles are switched off for now.'));
    else {
      ranked.append(el('h3', null, `Season ${r.season ? r.season.n : ''}`),
        el('p', null, r.season && r.season.end ? `Ends ${dayFmt.format(new Date(r.season.end))} (in ${span(r.season.end - d.serverTime)}). Every player gets rewards for their best badge tier.` : 'Every player gets rewards for their best badge tier when the season ends.'));
      const lb2 = el('p', null); const a2 = el('a', null, 'See the ladders'); a2.href = 'leaderboards.html'; lb2.append(a2); ranked.append(lb2);
    }
    seasonBox.append(tower, ranked);
  }

  const load = () => getJSON('/api/events').then(render).catch(() => render(null));
  load();
  setInterval(load, 3 * 60_000);
})();

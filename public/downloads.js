// downloads.html: the newest PC and Android builds (/api/downloads reads the download site's latest.json
// and latest-android.json). No build yet for a device: it says so instead of a button.
(function () {
  const { getJSON } = window.UO;
  const mb = (n) => (n ? ` · ${Math.round(n / 1048576)} MB` : '');
  function show(kind, b, none) {
    const ver = document.getElementById(`${kind}-ver`), link = document.getElementById(`${kind}-link`);
    if (b && b.url) {
      ver.textContent = `Newest build: ${b.version.replace(/-\d{6}$/, '').replace(/-/g, ' ')}${mb(b.size)}`;
      link.href = b.url;
      link.hidden = false;
    } else { ver.textContent = none; link.hidden = true; }
  }
  // tried again by itself a few times: a hiccup shouldn't need a reload
  function load(tries) {
    const url = '/api/downloads' + (tries < 3 ? `?t=${Date.now()}` : '');
    getJSON(url).then((d) => {
      if (!d.pc && tries > 0) { setTimeout(() => load(tries - 1), 2500); return; }
      show('pc', d.pc, 'The PC download can\'t be found right now. Try again in a minute, or ask in the Discord.');
      show('android', d.android, 'Coming soon. Watch the Discord for the Android release.');
    }).catch(() => {
      if (tries > 0) { setTimeout(() => load(tries - 1), 2500); return; }
      show('pc', null, 'The download list can\'t be loaded right now. Try again in a minute, or ask in the Discord.');
      show('android', null, 'Android: ask in the Discord.');
    });
  }
  load(3);
})();

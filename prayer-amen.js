/* Keep the published prayer, including its closing Amen, intact for the reader.
   Each complete prayer card and each novena day has its own ending. */
(async () => {
  // Browser translation can change the document language after app.js
  // checked the published route. Localized editions still wait for review.
  if (/^\/[a-z]{2}(?:-[A-Za-z]+)?\//.test(location.pathname)) return;
  const main = document.querySelector('main');
  if (!main) return;
  const style = document.createElement('link');
  style.rel = 'stylesheet'; style.href = '/prayer-amen.css';
  const loaded = new Promise(resolve => { style.onload = style.onerror = resolve; });
  document.head.append(style);
  // Native buttons still work without their stylesheet. A lost or stuck
  // catalog gets three more requests, each after its own eight seconds or
  // failure. The first good answer wins, whichever request it belongs to.
  async function read(suffix) {
    const catalog = await fetch('/locales/en/prayer-well.json' + suffix);
    if (catalog.ok) return catalog.json();
    throw new Error();
  }
  const late = new Promise(resolve => { setTimeout(resolve, 8000); });
  const words = await new Promise(resolve => {
    let n = 0, timer;
    (function ask() {
      const turn = n++;
      timer = turn < 3 && setTimeout(ask, 8000);
      read(turn ? '?retry=' + turn : '').then(answer => {
        n = 4;
        clearTimeout(timer);
        resolve(answer);
      }, () => {
        if (n > 3 || turn < n - 1) return;
        clearTimeout(timer);
        timer = setTimeout(ask, 1500 * n);
      });
    })();
  });
  await Promise.race([loaded, late]);
  if (!words?.['well.amen'] || !words['well.return'] || !words['well.back']) return;
  let replies;
  function answer() {
    try {
      replies?.close();
      replies = new BroadcastChannel('scPrayerWell:' + location.pathname);
      replies.onmessage = e => {
        if (e.data !== 'return') return;
        try {
          const saved = JSON.parse(sessionStorage.getItem('scPrayerWell'));
          if (saved?.page.split('#')[0] === location.pathname) replies.postMessage(saved);
        } catch {}
      };
    } catch {}
  }
  addEventListener('pagehide', () => replies?.close());
  addEventListener('pageshow', e => { if (e.persisted && replies) answer(); });
  const days = [...main.querySelectorAll('.prayer-card[id^="day-"]')];
  const litany = [...main.querySelectorAll('#the-litany .card p')].at(-1);
  const grid = [...main.querySelectorAll('.prayer-grid > .prayer-card')];
  const endings = days.length ? days.map(day => day.querySelector('p:last-of-type')) :
    litany ? [litany] : grid.length ? grid.map(card => card.querySelector(':scope > p:last-of-type')) :
    [...main.querySelectorAll('.card.story')].map(card =>
      [...card.querySelectorAll('p > em:only-child')].at(-1)?.parentElement);
  for (const end of endings) {
    if (!end || end.nextElementSibling?.classList.contains('prayer-amen')) continue;
    const wrap = document.createElement('div'), button = document.createElement('button');
    const result = document.createElement('div');
    wrap.className = 'prayer-amen';
    button.type = 'button'; button.textContent = words['well.amen'];
    result.setAttribute('role', 'status');
    wrap.append(button, result);
    end.after(wrap);
    button.addEventListener('click', () => {
      const day = end.closest('[id^="day-"]')?.id;
      const value = { date: new Date().toDateString(), page: location.pathname + (day ? '#' + day : '') };
      const key = 'scPrayerWell';
      let saved = false;
      try {
        const entry = JSON.stringify(value);
        sessionStorage.setItem(key, entry);
        saved = sessionStorage.getItem(key) === entry;
      } catch {}
      if (saved) answer();
      try {
        const local = new BroadcastChannel(key);
        local.postMessage(value); local.close();
      } catch {}
      const link = document.createElement('a');
      link.href = '/prayer-library#blessing';
      link.lang = 'en';
      link.textContent = words[saved ? 'well.return' : 'well.back'];
      result.replaceChildren(link);
      if (navigator.connection?.saveData || window.scMotion?.('read').matches ||
          matchMedia('(prefers-reduced-motion:reduce),(forced-colors:active)').matches) return;
      for (const el of [button, document.querySelector('.prayer-room')]) {
        el?.animate?.([{ filter: 'none' }, { filter: 'brightness(1.22) sepia(.26) drop-shadow(0 0 14px #efad4299)', offset: .33 }, { filter: 'none' }], 1600);
      }
    });
  }
})().catch(() => {});

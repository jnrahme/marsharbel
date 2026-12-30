/* Keep the published prayer, including its closing Amen, intact for the reader.
   A page with several intentions has one conclusion. Each novena day has its own. */
(async () => {
  const lang = document.documentElement.lang;
  if (lang !== 'en') return; // Also guard a tab that loaded an earlier app.js.
  const style = document.createElement('link');
  style.rel = 'stylesheet'; style.href = '/prayer-amen.css';
  const loaded = new Promise(resolve => { style.onload = style.onerror = resolve; });
  document.head.append(style);
  const catalog = await fetch('/locales/' + lang + '/prayer-well.json');
  if (!catalog.ok) return;
  const words = await catalog.json();
  if (!words['well.amen'] || !words['well.return'] || !words['well.back']) return;
  await loaded;
  const days = document.querySelectorAll('main .prayer-card[id^="day-"]');
  const last = selector => [...document.querySelectorAll(selector)].at(-1);
  const endings = days.length ? [...days].map(day => day.querySelector('p:last-of-type')) :
    [last('#the-litany .card p') || last('main .prayer-grid .prayer-card > p') || last('main .card.story p > em:only-child')?.parentElement];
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

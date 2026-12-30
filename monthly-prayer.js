(async () => {
  'use strict';

  const section = document.getElementById('monthly-prayer');
  if (!section) return;

  const config = document.getElementById('sc-home-labels');
  let labels = config ? JSON.parse(config.textContent) : null;
  if (!config) {
    // The English page already contains the monthly invitation and dates.
    // Keep those words and the local calendar behavior on a failed request.
    const response = await fetch('/locales/en/home-copy.json').catch(() => null);
    if (response?.ok) labels = await response.json().catch(() => null);
  }
  const message = key => {
    const value = labels['home.runtime.monthly.' + key];
    if (typeof value !== 'string') throw new Error('HOME_MESSAGE_MISSING:' + key);
    return value;
  };
  const guide = section.querySelector('details');
  const status = section.querySelector('[data-prayer-status]');
  const timing = section.querySelector('[data-prayer-timing]');
  let previousDay = '';

  // Use the visitor's local calendar, including when a tab stays open overnight.
  // Only set the disclosure on a new day so manual open/close choices are respected.
  function updatePrayerDay() {
    const now = new Date();
    const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (dayKey === previousDay) return;
    const firstLook = !previousDay;
    previousDay = dayKey;

    const day = now.getDate();
    const active = day === 21 || day === 22;
    section.classList.toggle('is-prayer-day', active);
    // On arrival the prayer is only ever opened: a link into the fold may have opened it already.
    if (active || !firstLook) guide.open = active;
    if (!labels) return;
    status.textContent = active ? message('active') : message('invitation');

    if (active) {
      timing.textContent = day === 21
        ? message('prepare')
        : message('today');
    } else {
      const nextGathering = new Date(now.getFullYear(), now.getMonth() + (day > 22 ? 1 : 0), 21);
      const month = new Intl.DateTimeFormat(document.documentElement.lang || 'en', { day: 'numeric', month: 'long' }).formatToParts(nextGathering).find(part => part.type === 'month').value;
      timing.textContent = message('next').replace('{month}', month);
    }
  }

  updatePrayerDay();
  window.setInterval(updatePrayerDay, 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updatePrayerDay();
  });
})();

// Saint of the Day: today first (the date of New York, like the card on the homepage), then the days
// to come, then the days gone by, newest first. Without this the page opens at its oldest day.
const saintDays = document.querySelector('.news-list > li > [id^="saint-day-"]')?.closest('.news-list'); // Firefox knows :has() only from 121 on
if (saintDays) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const dayOf = row => row.querySelector('[id^="saint-day-"]').id.slice(-10);
  const rows = [...saintDays.children].sort((a, b) => dayOf(a).localeCompare(dayOf(b)));
  saintDays.append(...rows.filter(row => dayOf(row) >= today), ...rows.filter(row => dayOf(row) < today).reverse());
  const card = document.getElementById(`saint-day-${today}`);
  if (card) {
    // The browser's own word for today, in the language of the page.
    const locale = document.documentElement.lang || 'en';
    const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(0, 'day');
    const mark = document.createElement('strong');
    mark.className = 'saint-day-now';
    mark.textContent = word.charAt(0).toLocaleUpperCase(locale) + word.slice(1);
    card.querySelector('.news-lead-kicker').prepend(mark, ' ');
    card.classList.add('is-today');
  }
  // Who comes for one day of the archive stays with it.
  const wanted = location.hash.startsWith('#saint-day-') && document.getElementById(location.hash.slice(1));
  // After a reload or on the way back the browser returns to the place of the reader by itself.
  if (wanted && performance.getEntriesByType('navigation')[0]?.type === 'navigate') wanted.scrollIntoView();
}

const observer = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('on');
      }
    });
  },
  { threshold: 0.15 }
);

const revealElements = [...document.querySelectorAll('.reveal')];
// Measure before adding classes to avoid repeated layout recalculations.
// Keep initial content visible; animate only content below the viewport.
const belowFoldReveals = revealElements.filter(el => el.getBoundingClientRect().top >= window.innerHeight);
belowFoldReveals.forEach(el => el.classList.add('reveal-pending'));
revealElements.forEach(el => {
  observer.observe(el);
});

const counters = document.querySelectorAll('[data-count]');
const animateCounter = el => {
  const target = Number(el.dataset.count || 0);
  // A year has no thousands separator: 1965, not 1,965.
  const isYear = !el.dataset.suffix && target >= 1000 && target <= 2100;
  const written = value => value.toLocaleString(undefined, { useGrouping: !isYear });
  const duration = 1100;
  const start = performance.now();

  const step = now => {
    const progress = document.documentElement.hasAttribute('data-sc-still') ? 1 : Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = Math.floor(target * eased);
    el.textContent = `${written(value)}${el.dataset.suffix || ''}`;

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  };

  requestAnimationFrame(step);
};

const counterObserver = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !entry.target.dataset.animated) {
        animateCounter(entry.target);
        entry.target.dataset.animated = 'true';
      }
    });
  },
  { threshold: 0.3 }
);

// The page itself holds the true number. It goes to zero only just before it scrolls into view and counts up,
// so readers without scripts, and search and answer engines, never meet a zero.
const counterStart = new IntersectionObserver(
  entries => {
    entries.forEach(({ isIntersecting, boundingClientRect, target }) => {
      if (!isIntersecting) return;
      if (boundingClientRect.top > window.innerHeight && !target.dataset.animated) target.textContent = `0${target.dataset.suffix || ''}`;
      counterStart.unobserve(target);
    });
  },
  { rootMargin: '40%' }
);

counters.forEach(el => {
  counterObserver.observe(el);
  counterStart.observe(el);
});

const lentElements = {
  date: document.getElementById('lent-countdown-date'),
  days: document.getElementById('lent-days'),
  hours: document.getElementById('lent-hours'),
  minutes: document.getElementById('lent-minutes'),
  seconds: document.getElementById('lent-seconds')
};

const hasLentCountdown = Object.values(lentElements).every(Boolean);

const getGregorianEaster = year => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
};

const getMaroniteLentStart = year => {
  const easter = getGregorianEaster(year);
  const lentStart = new Date(easter);
  lentStart.setUTCDate(lentStart.getUTCDate() - 48);
  return lentStart;
};

const getNextLentStart = now => {
  const thisYear = now.getUTCFullYear();
  const current = getMaroniteLentStart(thisYear);
  return now < current ? current : getMaroniteLentStart(thisYear + 1);
};

const getLentWindow = year => {
  const start = getMaroniteLentStart(year);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 40);
  return { start, end };
};

const pad = value => String(value).padStart(2, '0');
const padDayCounter = value => (value > 99 ? String(value) : pad(value));

if (hasLentCountdown) {
  const updateCountdown = () => {
    const now = new Date();
    const thisYearWindow = getLentWindow(now.getUTCFullYear());
    const inActiveLent = now >= thisYearWindow.start && now < thisYearWindow.end;
    const target = inActiveLent ? thisYearWindow.end : getNextLentStart(now);
    const diffMs = Math.max(0, target.getTime() - now.getTime());

    const totalSeconds = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    lentElements.days.textContent = padDayCounter(days);
    lentElements.hours.textContent = pad(hours);
    lentElements.minutes.textContent = pad(minutes);
    lentElements.seconds.textContent = pad(seconds);

    const formatted = target.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC'
    });

    lentElements.date.textContent = inActiveLent
      ? `Lent ends: ${formatted}`
      : `Next Lent starts: ${formatted}`;
  };

  updateCountdown();
  setInterval(updateCountdown, 1000);
}

// The well is available only on the English library while the translated wording is in review.
if (document.documentElement.lang === 'en' && /^\/(?:saint-charbel-prayer-for-(?:the-sick|healing|anxiety|depression|family|a-miracle|students|pregnancy|addiction)|saint-charbel-(?:novena|chaplet)|litany-of-saint-charbel|novena)(?:\.html)?\/?$/.test(location.pathname)) {
  const amen = document.createElement('script');
  amen.src = '/prayer-amen.js';
  document.head.append(amen);
}

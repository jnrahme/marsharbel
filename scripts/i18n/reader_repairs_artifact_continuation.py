"""Exact inverse of the reader repairs that followed the story shelves: reading aloud, the saved page, slow lines, Arabic buttons.

EDITS holds every change of the five sealed files as (before, now). reader_repairs_preimage() takes them back.
A file that differs in anything else passes as it is and fails at the seal that is asked next.
"""
import hashlib

SUMS = {  # file: (before, now)
    'storybook.js': ('8c417e413cf28bf33cbc276ba6e14c7276afe4ed38d58a43eb3ee6f2984c0ad9',
                     '4ba87524ca31a295a6e8b0bc4c448a88fb579ae60059b00e78c61205234a051e'),
    'storybook.css': ('2d4cf7b71d9b4fa7ede37b9a61cc6ff13c77d33d0c711df41c69fc886ed4df8c',
                      '4eeb19feb7b14181ce0dab1df64a97d9137fa04c78efbabdd9de32de407092bb'),
    'storybook-stage.css': ('69aecf1a1a2c32f52b827818bd17504bf52b7bfcf48d44bfa09b30e4ea9734e0',
                            '469c1ae5b28dbb9b5ed24003bea75180926b9d3808546325473e62edbd3725bc'),
    'storybook-stage.js': ('2a0391b2092c53d7c67d91d8c7aa77d0634eb8c385193bc3ade4c7ed54c6ef4d',
                           '28cc99228bc2d1d07c88217e6868533462a1d30d1d7d31d64b2509b939e0340d'),
    'locales/hi/veronica-story-ui.json': ('777a537508792c724480ac158dbc2240a481d04cfe3ce54f54198a60cc3a6ad0',
                                          '011e206a282ccacc7d91cf959135f6ad0b4a9541441c03534bcf7354c4e41052'),
}
EDITS = {
    'storybook.js': (
        (r"""  const setReadingVisual = (active, isPaused) => {
""",
         r"""  const readingWord = el.readingLabel ? el.readingLabel.textContent : ''; // The page says it in its own language.
  const setReadingVisual = (active, isPaused) => {
"""),
        (r"""        el.readingLabel.textContent = isPaused ? 'Paused' : 'Reading…';
""",
         r"""        el.readingLabel.textContent = isPaused ? (UI.pausedLabel || 'Paused') : readingWord;
"""),
        (r"""        UI.read = messages.listen;
""",
         r"""        UI.read = messages.listen;
        UI.pausedLabel = messages.pausedLabel;
"""),
        (r"""    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    reading = false;
""",
         r"""    if ('speechSynthesis' in window) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) brokenOff = Date.now();
      window.speechSynthesis.cancel();
    }
    reading = false;
"""),
        (r"""    window.speechSynthesis.speak(utterance);
""",
         r"""    // Safari ends a text at once if the one before it was broken off a moment ago.
    const speak = () => {
      if (activeUtterance !== utterance) return;
      started = Date.now();
      window.speechSynthesis.speak(utterance);
    };
    const wait = brokenOff + 250 - Date.now();
    if (wait > 0) setTimeout(speak, wait); else speak();
"""),
        (r"""  const stopReading = () => {
    if (activeClip) {
""",
         r"""  let request = 0, asking = false; // asking: the book looks whether there is a recording of the page.
  let brokenOff = 0; // When the voice of the device was last stopped in the middle.
  const stopReading = () => {
    request += 1;
    asking = false;
    // Pausing and cancelling report an end too. A page that was broken off has not been read, so nothing may follow it.
    if (activeUtterance) activeUtterance.onend = activeUtterance.onerror = null;
    if (activeClip) {
      activeClip.onended = activeClip.onerror = null;
"""),
        (r"""    const hasClip = await checkClipAvailability(clipUrl);

    stopReading();
""",
         r"""    const mine = ++request;
    asking = true;
    const hasClip = await checkClipAvailability(clipUrl);
    if (mine !== request) return; // The visitor has turned or stopped in the meantime. Another page is open now.

    stopReading();
"""),
        (r"""    const wasReading = reading;
    stopReading();
""",
         r"""    const wasReading = reading || asking;
    stopReading();
"""),
        (r"""      try {
        const clip = new Audio(clipUrl);
""",
         r"""      const clip = new Audio(clipUrl);
      try {
"""),
        (r"""        clip.onerror = () => onPageReadingFinished();
""",
         r"""        clip.onerror = () => stopReading();
"""),
        (r"""        await clip.play();
        return;
      } catch (_) {
        activeClip = null;
      }
""",
         r"""        await clip.play();
        return;
      } catch (_) {
        clip.onended = clip.onerror = null;
        if (activeClip !== clip) return; // The visitor has stopped or turned while the recording was on its way.
        activeClip = null;
      }
"""),
        (r"""    utterance.voice = selectPreferredBrowserVoice();
    utterance.onend = () => onPageReadingFinished();
    utterance.onerror = () => onPageReadingFinished();
""",
         r"""    utterance.voice = selectPreferredBrowserVoice(utterance.lang);
    let started = Date.now();
    // A device without a usable voice is ready at once. It has read nothing and must not run through the book.
    utterance.onend = () => (Date.now() - started < 1000 ? stopReading() : onPageReadingFinished());
    utterance.onerror = () => stopReading();
"""),
        (r"""  const selectPreferredBrowserVoice = () => {
    if (!('speechSynthesis' in window)) {
      return null;
    }
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) {
      return null;
    }

    try {
      const pref = JSON.parse(localStorage.getItem(BROWSER_VOICE_PREF_KEY) || '{}');
      if (pref?.name) {
        const match = voices.find(voice => voice.name === pref.name && (!pref.lang || voice.lang === pref.lang));
        if (match) {
          return match;
        }
      }
    } catch (_) {
      // no-op
    }

    const normalized = voices.map(voice => ({
      voice,
      name: (voice.name || '').toLowerCase(),
      lang: (voice.lang || '').toLowerCase()
    }));

    const preferred = normalized.find(item =>
      item.name.includes('google uk english female') || item.name.includes('uk english female')
    );
    if (preferred) return preferred.voice;

    const enGbFemale = normalized.find(item =>
      item.lang.startsWith('en-gb') && (item.name.includes('female') || item.name.includes('woman'))
    );
    if (enGbFemale) return enGbFemale.voice;

    const enGbAny = normalized.find(item => item.lang.startsWith('en-gb'));
    if (enGbAny) return enGbAny.voice;

    const enAny = normalized.find(item => item.lang.startsWith('en'));
    return (enAny && enAny.voice) || voices[0];
  };

""",
         r"""  // A voice reads its own language only. Without one the device follows the language of the text.
  const selectPreferredBrowserVoice = language => {
    if (!('speechSynthesis' in window)) {
      return null;
    }
    const wanted = language.toLowerCase(), family = wanted.split('-')[0];
    const tag = voice => (voice.lang || '').toLowerCase().replace('_', '-');
    const voices = (window.speechSynthesis.getVoices() || []).filter(voice => tag(voice).split('-')[0] === family);
    if (!voices.length) {
      return null;
    }

    try {
      const pref = JSON.parse(localStorage.getItem(BROWSER_VOICE_PREF_KEY) || '{}');
      if (pref?.name) {
        const match = voices.find(voice => voice.name === pref.name && (!pref.lang || voice.lang === pref.lang));
        if (match) {
          return match;
        }
      }
    } catch (_) {
      // no-op
    }
    if (family !== 'en') {
      return voices.find(voice => tag(voice) === wanted) || voices[0];
    }

    const normalized = voices.map(voice => ({
      voice,
      name: (voice.name || '').toLowerCase(),
      lang: tag(voice)
    }));

    const preferred = normalized.find(item =>
      item.name.includes('google uk english female') || item.name.includes('uk english female')
    );
    if (preferred) return preferred.voice;

    const enGbFemale = normalized.find(item =>
      item.lang.startsWith('en-gb') && (item.name.includes('female') || item.name.includes('woman'))
    );
    if (enGbFemale) return enGbFemale.voice;

    const enGbAny = normalized.find(item => item.lang.startsWith('en-gb'));
    return (enGbAny && enGbAny.voice) || voices[0];
  };

"""),
        (r"""  const UI = storyId === 'veronica' ? Object.assign({}, COPY[contentLang] || COPY.en) : (COPY[contentLang] || COPY.en);
""",
         r"""  const UI = storyId === 'veronica' ? Object.assign({}, COPY[contentLang] || COPY.en) : (COPY[contentLang] || COPY.en);
  // The words of the other languages come in a file. Until it is there, and if it never comes, the words that stand in the page hold.
  if (!COPY[contentLang]) {
    const word = id => document.getElementById(id)?.textContent.trim();
    const step = (word('story-step') || '').match(/^(.*?)\s*\d+\s*(.*?)\s*\d+/) || [];
    const own = { prev: word('story-prev'), next: word('story-next'), read: word('story-read'), stop: word('story-read'), paused: word('story-read'),
      evidenceTitle: word('story-evidence-title'), pagePrefix: step[1], pageConnector: step[2] };
    Object.keys(own).forEach(key => { if (own[key]) UI[key] = own[key]; });
  }
"""),
        (r"""    let storyMessages = null;
    try {
""",
         r"""    let storyMessages = null;
    // A file with words may be lost on the way. The book opens after four seconds without it.
    const late = new Promise((_, giveUp) => setTimeout(giveUp, 4000));
    const inTime = address => Promise.race([fetch(address), late]);
    try {
"""),
        (r"""await fetch(`/locales/${contentLang}/veronica-story-ui.json`)""",
         r"""await inTime(`/locales/${contentLang}/veronica-story-ui.json`)"""),
        (r"""await fetch(`/locales/${contentLang}/storybook.json`)""",
         r"""await inTime(`/locales/${contentLang}/storybook.json`)"""),
        (r"""        bannerBtn.addEventListener('click', () => {
          index = lastPage;
          render();
          scrollToReader();
          banner.hidden = true;
          settingsRowFit();
        });
""",
         r"""        bannerBtn.addEventListener('click', () => {
          banner.hidden = true; // First: the place of the book is measured without the question above it.
          settingsRowFit();
          index = lastPage;
          render();
          scrollToReader();
        });
"""),
        (r"""        banner.hidden = false;
        settingsRowFit();
""",
         r"""        banner.hidden = false;
        settingsRowFit();
        // After a reload the browser goes back to where the open book stood. The question would be out of sight there, above the
        // window, and the next turn would take the place of the saved page. Who reads far below the book stays where he is.
        // Safari goes back some time after the page is complete: the question is kept in sight until the visitor moves the page.
        const askInSight = () => {
          const top = readerHeader?.getBoundingClientRect().height || 0, box = banner.getBoundingClientRect();
          if (banner.hidden || box.top >= top || el.panel.getBoundingClientRect().bottom < 0) return;
          window.scrollTo({ top: Math.max(0, window.scrollY + box.top - top - 12), behavior: 'instant' });
        };
        const hands = ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown'];
        const settled = () => {
          if (!settling) return;
          settling = false;
          window.removeEventListener('scroll', askInSight);
          hands.forEach(type => window.removeEventListener(type, settled, true));
          fetchNextPicture();
        };
        window.addEventListener('scroll', askInSight);
        hands.forEach(type => window.addEventListener(type, settled, true));
        const complete = () => { requestAnimationFrame(askInSight); setTimeout(settled, 2000); };
        askInSight();
        if (document.readyState === 'complete') complete(); else window.addEventListener('load', complete, { once: true });
"""),
        (r"""    render();

    // Resume reading banner
""",
         r"""    // Safari goes back to its old place when the last picture has come. The one of the next page waits until the question has its place.
    settling = savedLastPage > 0 && savedLastPage < pages.length && Boolean(document.getElementById('story-resume-banner'));
    render();

    // Resume reading banner
"""),
        (r"""  const scrollToReader = () => {
    updateReaderInsets();
""",
         r"""  const scrollToReader = () => {
    document.body.classList.add('is-in-the-book'); // On a phone the book has the window from now on: same-page-switcher.css.
    updateReaderInsets();
"""),
        (r"""    const sameScene = currentPhoto && currentPhoto.getAttribute('src') === illustration
""",
         r"""    const sameScene = currentPhoto && absUrl(currentPhoto.getAttribute('src')) === illustration
"""),
        (r"""    if (!sameScene) el.art.innerHTML = sceneMarkup(page.scene, illustration);
""",
         r"""    if (!sameScene) showScene(page.scene, illustration);
"""),
        (r"""  const render = (withMotion = true) => {
""",
         r"""  // On a slow line the book keeps the height of the last picture until the new one is there, and the picture of the
  // next page comes while this one is read.
  const showScene = (scene, illustration) => {
    const height = getComputedStyle(el.art).height;
    el.art.innerHTML = sceneMarkup(scene, illustration);
    const photo = el.art.querySelector('.scene-photo');
    el.art.style.minHeight = photo.complete ? '' : height;
    const release = () => { if (el.art.contains(photo)) el.art.style.minHeight = ''; };
    photo.addEventListener('load', release, { once: true });
    photo.addEventListener('error', release, { once: true });
  };
  const pictureOf = page => absUrl(page.illustration || SCENE_IMAGES[page.scene] || './gallery/charbel-portrait.jpg');
  const fetchNextPicture = () => {
    const next = pages[index + 1], photo = el.art.querySelector('.scene-photo');
    if (settling || !next || !photo || pictureOf(next) === pictureOf(pages[index]) || navigator.connection?.saveData) return;
    const fetchIt = () => { new Image().src = pictureOf(next); };
    if (photo.complete) fetchIt(); else photo.addEventListener('load', fetchIt, { once: true });
  };

  let opened = false;
  let settling = false; // The question for the saved page is looking for its place.
  const render = (withMotion = true) => {
"""),
        (r"""    writeLastPage(index);
""",
         r"""    if (opened) writeLastPage(index); // Opening a book is no turn: page 1 would take the place of the saved page.
    opened = true;
    fetchNextPicture();
"""),
        (r"""    const target = window.scrollY + el.panel.getBoundingClientRect().top - inset - controls.getBoundingClientRect().height - 12;
""",
         r"""    const bar = controls.getBoundingClientRect().height, box = el.panel.getBoundingClientRect();
    // On a phone, and in a low window, the book needs the room above it for itself.
    const above = window.matchMedia('(max-width:740px)').matches ? 12 : Math.max(12, Math.min(inset + bar + 12, window.innerHeight - box.height - bar - 24));
    const target = window.scrollY + box.top - above;
    if (above < inset) window.dispatchEvent(new Event('sc-own-way')); // No room for the site bar. It stays away while the book takes its place: nav.js.
"""),
        (r"""          bannerDismiss.addEventListener('click', () => { banner.hidden = true; settingsRowFit(); });
""",
         r"""          bannerDismiss.addEventListener('click', () => { banner.hidden = true; settingsRowFit(); writeLastPage(index); });
"""),
    ),
    'storybook.css': (
        (r"""  padding-right: 0.7rem;
}

.storybook.is-rtl .storybook-controls {
  justify-content: flex-start;
  flex-direction: row-reverse;
}

@keyframes drift {
""",
         r"""  padding-right: 0.7rem;
}

@keyframes drift {
"""),
        (r""".story-resume-banner {
  display: flex;
  align-items: center;
""",
         r""".story-resume-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
"""),
    ),
    'storybook-stage.css': (
        (r"""body.is-story-page .storybook-text #story-body{color:#3a2b1e;""",
         r"""body.is-story-page .storybook-text :is(#story-body,.st-body){color:#3a2b1e;"""),
        (r"""body.is-story-page .storybook-text #story-body:not(.is-reflection)::first-letter{""",
         r"""body.is-story-page .storybook-text :is(#story-body,.st-body):not(.is-reflection)::first-letter{"""),
        (r"""body.is-story-page .storybook-text.is-reading #story-body{""",
         r"""body.is-story-page .storybook-text.is-reading :is(#story-body,.st-body){"""),
        (r"""body.is-story-page .storybook.is-rtl #story-body:not(.is-reflection)::first-letter{""",
         r"""body.is-story-page .storybook.is-rtl :is(#story-body,.st-body):not(.is-reflection)::first-letter{"""),
        (r"""body.is-story-page .storybook-panel.is-reflection-page #story-body{""",
         r"""body.is-story-page .storybook-panel.is-reflection-page :is(#story-body,.st-body){"""),
        (r"""body.is-story-page .storybook-text #story-body{font-size:clamp(1rem,1.2vw,1.12rem);""",
         r"""body.is-story-page .storybook-text :is(#story-body,.st-body){font-size:clamp(1rem,1.2vw,1.12rem);"""),
        (r"""body.is-story-page .storybook.is-reader-mode .storybook-text #story-body{""",
         r"""body.is-story-page .storybook.is-reader-mode .storybook-text :is(#story-body,.st-body){"""),
        (r"""body.is-story-page .storybook-page .storybook-controls .btn#story-read:hover:not(:disabled){color:#2a1a0a;background:linear-gradient(180deg,#f0cd8a,#c99650)}
""",
         r"""body.is-story-page .storybook-page .storybook-controls .btn#story-read:hover:not(:disabled){color:#fff4da;background:linear-gradient(180deg,#6e4618,#4f300d)}
"""),
        (r"""color:#cdbb9c;border-radius:12px}
body.is-story-page .story-evidence a{color:#f0cd8a}
""",
         r"""color:#cdbb9c;border-radius:12px;padding-inline:.9rem}
body.is-story-page .story-evidence a{color:#f0cd8a}
/* The book of Veronica had a light panel here while the page around it was still cream. */
body.is-story-page[data-story="veronica"] .story-evidence{background:rgba(255,236,190,.05);border-color:rgba(227,191,122,.22)}
body.is-story-page[data-story="veronica"] .story-evidence :is(h3,li,.story-evidence-type,.story-evidence-links),
body.is-story-page[data-story="veronica"] .storybook>.story-evidence summary{color:#e4d5b8}
body.is-story-page[data-story="veronica"] .storybook>.story-evidence .story-evidence-links a{color:#f0cd8a}
"""),
    ),
    'storybook-stage.js': (
        (r"""    Array.prototype.forEach.call(c.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
""",
         r"""    Array.prototype.forEach.call(c.querySelectorAll('[id]'), function (n) { if (n.id === 'story-body') n.classList.add('st-body'); n.removeAttribute('id'); });
"""),
        (r"""    var read = place;
""",
         r"""    var read = place;
    if (last && p.n !== last && flipEnd) endFlip(); // A key turns without a leaf. One that is still in the air goes.
"""),
        (r"""      var b = dx < 0 ? next : prev; if (!b.disabled) b.click();
""",
         r"""      // A page is pulled the way the book is read: to the left, in Arabic to the right.
      var b = (dx < 0) !== (getComputedStyle(panel).direction === 'rtl') ? next : prev; if (!b.disabled) b.click();
"""),
    ),
    'locales/hi/veronica-story-ui.json': (
        (r"""  "pageConnector": "में से",
""",
         r"""  "pageConnector": "/",
"""),
    ),
}


def reader_repairs_preimage(rel, raw):
    """The file as it was before the repairs. Any other file comes back unchanged."""
    from i18n.label_in_name_artifact_continuation import label_in_name_preimage
    raw = label_in_name_preimage(rel, raw)
    if rel not in SUMS or hashlib.sha256(raw).hexdigest() != SUMS[rel][1]:
        return raw
    text = raw.decode('utf-8')
    for before, now in EDITS[rel]:
        if text.count(now) != 1:
            raise ValueError('Reader repairs: an edit is missing or stands twice in ' + rel)
        text = text.replace(now, before)
    original = text.encode('utf-8')
    if hashlib.sha256(original).hexdigest() != SUMS[rel][0]:
        raise ValueError('Reader repairs: the edits do not lead back to the sealed ' + rel)
    return original

const mysteries = window.ROSARY_MYSTERIES || {};
const params = new URLSearchParams(window.location.search);
// Per-page settings come from data attributes on this script tag (no inline script, CSP-safe).
const scriptConfig = (document.currentScript && document.currentScript.dataset) || {};
const key = window.MYSTERY_KEY || scriptConfig.mysteryKey || params.get('m') || 'luminous_1';
const basePath = window.MYSTERY_BASE || scriptConfig.mysteryBase || './';
const audioVersion = window.ROSARY_AUDIO_VERSION || scriptConfig.audioVersion || '20261008-prayer-revoice';
const mystery = mysteries[key] || mysteries.luminous_1;
const textLibrary = window.ROSARY_MYSTERY_LIBRARY || {};
const mysteryText = textLibrary[key] || null;
const clipManifestPath = `${basePath}media/rosary/manifest.json`;

const orderedKeys = [
  'joyful_1', 'joyful_2', 'joyful_3', 'joyful_4', 'joyful_5',
  'luminous_1', 'luminous_2', 'luminous_3', 'luminous_4', 'luminous_5',
  'sorrowful_1', 'sorrowful_2', 'sorrowful_3', 'sorrowful_4', 'sorrowful_5',
  'glorious_1', 'glorious_2', 'glorious_3', 'glorious_4', 'glorious_5'
];
const mysterySets = {
  joyful: ['joyful_1', 'joyful_2', 'joyful_3', 'joyful_4', 'joyful_5'],
  luminous: ['luminous_1', 'luminous_2', 'luminous_3', 'luminous_4', 'luminous_5'],
  sorrowful: ['sorrowful_1', 'sorrowful_2', 'sorrowful_3', 'sorrowful_4', 'sorrowful_5'],
  glorious: ['glorious_1', 'glorious_2', 'glorious_3', 'glorious_4', 'glorious_5']
};
const mysterySetLabel = {
  joyful: 'Joyful Mysteries',
  luminous: 'Luminous Mysteries',
  sorrowful: 'Sorrowful Mysteries',
  glorious: 'Glorious Mysteries'
};
const ROSARY_SESSION_KEY = 'rosary_full_session';
const currentSet = key.split('_')[0];

const detectTodaySet = () => {
  const day = new Date().getDay();
  if (day === 1 || day === 6) return 'joyful';
  if (day === 2 || day === 5) return 'sorrowful';
  if (day === 4) return 'luminous';
  return 'glorious';
};

const readRosarySession = () => {
  try {
    return JSON.parse(localStorage.getItem(ROSARY_SESSION_KEY) || 'null');
  } catch (_) {
    return null;
  }
};

const writeRosarySession = data => {
  try {
    localStorage.setItem(ROSARY_SESSION_KEY, JSON.stringify(data));
  } catch (_) {
    // no-op
  }
};

const clearRosarySession = () => {
  try {
    localStorage.removeItem(ROSARY_SESSION_KEY);
  } catch (_) {
    // no-op
  }
};

let rosarySession = readRosarySession();

const keyToSlug = mysteryKey => mysteryKey.replace('_', '-');
const mysteryUrl = mysteryKey => `${basePath}mysteries/${keyToSlug(mysteryKey)}`;
const activeIndex = Math.max(0, orderedKeys.indexOf(key));
const getActiveLang = () => {
  const lang = (new URLSearchParams(window.location.search).get('lang') || '').toLowerCase();
  return lang && lang !== 'en' ? lang : '';
};
const normalizeReflectionText = value =>
  {
    let text = String(value || '')
      .replace(/^Pause(?:\s+for)?\s+[^.?!]*[.?!]\s*/i, '')
      .replace(/^(See|Picture|Watch|Imagine|Notice)\s+/i, 'Reflect on ')
      .replace(/^Hear\s+/i, 'Reflect on the words: ')
      .trim();

    const replacements = [
      [/\bJesus enter\b/g, 'Jesus enters'],
      [/\bJesus receive\b/g, 'Jesus receives'],
      [/\bJesus lead\b/g, 'Jesus leads'],
      [/\bJesus handed over\b/g, 'Jesus being handed over'],
      [/\bJesus stripped and nailed\b/g, 'Jesus being stripped and nailed'],
      [/\bGabriel arrive\b/g, 'Gabriel arriving'],
      [/\bHim ask\b/g, 'Jesus asks'],
      [/\bHim fall and rise\b/g, 'Jesus falls and rises'],
      [/\bHim entrust\b/g, 'Jesus entrusts'],
      [/\bHim cry\b/g, 'Jesus cries'],
      [/\bHim bow\b/g, 'Jesus bows'],
      [/\bHim bound\b/g, 'Jesus bound'],
      [/\bHim pray\b/g, 'Jesus prays'],
      [/\bsurrender His spirit\b/g, 'surrenders His spirit'],
      [/\bthe angel strengthen\b/g, 'the angel strengthens'],
      [/\bMary meet\b/g, 'Mary meets'],
      [/\bVeronica offer\b/g, 'Veronica offers'],
      [/\bHis face shine\b/g, 'His face shines'],
      [/\bthem press\b/g, 'soldiers press'],
      [/\bthe words:\s*Him\b/g, 'the words: Jesus']
    ];

    replacements.forEach(([pattern, next]) => {
      text = text.replace(pattern, next);
    });

    text = text
      .replace(/\bthe words:\s*the blows and feel the violence of sin\b/i, 'the words: the blows and the violence of sin')
      .replace(/\bReflect on soldiers mock\b/i, 'Reflect on soldiers mocking');

    return text;
  };

const titleEl = document.getElementById('mystery-main-title');
const subEl = document.getElementById('mystery-main-sub');
const imageEl = document.getElementById('mystery-hero-image');
const heroSection = document.querySelector('.meditation-hero');
const stageBadge = document.getElementById('stage-badge');
const stageTitle = document.getElementById('stage-title');
const stageText = document.getElementById('stage-text');
const stepCounter = document.getElementById('step-counter');
const progressEl = document.getElementById('bead-progress');
const lessMotion = window.matchMedia('(prefers-reduced-motion:reduce)');

const prevMysteryButton = document.getElementById('prev-mystery');
const nextMysteryButton = document.getElementById('next-mystery');
const mysteryPicker = document.getElementById('mystery-picker');
const topMysteryControls = mysteryPicker?.closest('.meditation-top-controls') || null;
const backToListButton = topMysteryControls?.querySelector('a.btn[href*="rosary-visual-guide"]') || null;

if (backToListButton) {
  backToListButton.remove();
}

// Pages ship the meta card in their HTML so it has its place before this
// script runs (no layout shift); build it only for pages that lack it.
const existingHeroMeta = heroSection?.querySelector('.mystery-hero-meta') || null;
const heroMeta = existingHeroMeta || document.createElement('article');
if (!existingHeroMeta) {
heroMeta.className = 'card mystery-hero-meta';
heroMeta.innerHTML = `
  <p class="mystery-hero-progress" id="mystery-hero-progress">Mystery 1 of ${orderedKeys.length}</p>
  <p class="mystery-hero-ref" id="mystery-hero-ref">Scripture focus</p>
`;
}
if (heroSection && !existingHeroMeta) {
  const controlsStart = heroSection.querySelector('.meditation-top-controls');
  if (controlsStart) {
    heroSection.insertBefore(heroMeta, controlsStart);
  } else {
    heroSection.appendChild(heroMeta);
  }
}
const mysteryHeroProgressEl = document.getElementById('mystery-hero-progress');
const mysteryHeroRefEl = document.getElementById('mystery-hero-ref');

const prevButton = document.getElementById('prev-step');
const nextButton = document.getElementById('next-step');
const playButton = document.getElementById('play-audio');
const pauseButton = document.getElementById('pause-audio');
const stopButton = document.getElementById('stop-audio');
const studioPlayButton = document.getElementById('play-studio');
const studioPauseButton = document.getElementById('pause-studio');
const soundButton = document.getElementById('toggle-sound');
const soundStatus = document.getElementById('sound-status');
const studioAudio = document.getElementById('studio-audio');
const autoTimerSeconds = document.getElementById('auto-timer-seconds');
const autoTimerToggle = document.getElementById('auto-timer-toggle');
const meditationContent = document.querySelector('.meditation-content');
const meditationActions = document.querySelector('.meditation-actions');

// The page is bright above and below, and the room for the prayer is dark. While the room lies under the
// bar of the site, the bar is dark as well: nav.js reads data-act on <html>.
const roomUnderBar = new Set();
const roomWatch = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
      const root = document.documentElement;
      entries.forEach(entry => roomUnderBar[entry.isIntersecting ? 'add' : 'delete'](entry.target));
      if (roomUnderBar.size) root.dataset.act = 'night';
      else if (root.dataset.act === 'night') delete root.dataset.act;
    }, { rootMargin: ['-5%', '0px', '-94%', '0px'].join(' ') })
  : null;
if (meditationContent) roomWatch?.observe(meditationContent);

const contextPanel = document.createElement('section');
contextPanel.className = 'mystery-source-panel';
contextPanel.innerHTML = `
  <p class="mystery-source-kicker">Mystery Text Companion</p>
  <h3 class="mystery-source-heading">Explanation, Full Reading, and Reflection</h3>
  <article class="mystery-source-card">
    <h4>Explanation</h4>
    <p id="mystery-explanation"></p>
  </article>
  <article class="mystery-source-card">
    <h4 id="mystery-reading-title">Full Reading</h4>
    <p id="mystery-reading"></p>
  </article>
  <article class="mystery-source-card mystery-source-reflection">
    <h4>Reflection</h4>
    <p id="mystery-reflection"></p>
  </article>
  <a class="btn subtle mystery-source-link" href="${basePath}rosary-minibook">Open Rosary Minibook</a>
`;
meditationContent?.appendChild(contextPanel);
const mysteryExplanationEl = document.getElementById('mystery-explanation');
const mysteryReadingTitleEl = document.getElementById('mystery-reading-title');
const mysteryReadingEl = document.getElementById('mystery-reading');
const mysteryReflectionEl = document.getElementById('mystery-reflection');

if (!mystery) {
  stageTitle.textContent = 'Mystery not found';
  stageText.textContent = 'Please return to the Rosary guide and choose a mystery.';
} else {
  // The name stands on a line of its own and breaks only before its last words ("of the Kingdom"). The dash
  // before it stays in the text, for those who listen and for copying, but is not painted at the end of a
  // line. Where the browser cannot do that, it is seen. The pages carry the same text, so nothing jumps.
  const titleText = mystery.title
    .replace(' - ', ' -\n')
    .replace(/ (?:of|in|at|with) .*$/, end => ` ${end.slice(1).replace(/ /g, '\u00a0')}`);
  if (titleEl.textContent !== titleText) titleEl.textContent = titleText;
  const dashAt = titleText.indexOf('-\n');
  if (dashAt > 0 && window.Highlight && window.CSS?.highlights) {
    const dash = new Range();
    dash.setStart(titleEl.firstChild, dashAt);
    dash.setEnd(titleEl.firstChild, dashAt + 1);
    const mark = new window.Highlight(dash);
    const unpainted = () => window.CSS.highlights.set('mystery-dash', mark);
    const dashStyle = document.createElement('style');
    dashStyle.textContent = '::highlight(mystery-dash){color:transparent}';
    document.head.appendChild(dashStyle);
    unpainted();
    // On paper the title is one running line, and its dash is printed as ever.
    window.addEventListener('beforeprint', () => window.CSS.highlights.delete('mystery-dash'));
    window.addEventListener('afterprint', unpainted);
  }
  subEl.textContent = `${mystery.day} | Fruit: ${mystery.fruit}`;
  imageEl.src = mystery.image;
  imageEl.alt = mystery.title;
  if (mystery.imageWidth && mystery.imageHeight) {
    imageEl.width = mystery.imageWidth;
    imageEl.height = mystery.imageHeight;
  }
  imageEl.loading = 'lazy';
  imageEl.decoding = 'async';
  const creditEl = document.getElementById('mystery-art-credit');
  if (creditEl && mystery.imageCredit && mystery.imageCreditUrl) {
    creditEl.textContent = '';
    const marker = 'Wikimedia Commons';
    const idx = mystery.imageCredit.lastIndexOf(marker);
    if (idx >= 0) {
      creditEl.append(document.createTextNode(mystery.imageCredit.slice(0, idx)));
      const creditLink = document.createElement('a');
      creditLink.href = mystery.imageCreditUrl;
      creditLink.target = '_blank';
      creditLink.rel = 'noopener';
      creditLink.textContent = marker;
      creditEl.append(creditLink);
    } else {
      creditEl.textContent = mystery.imageCredit;
    }
  }
}

const setKeys = mysterySets[currentSet] || [];
const mysteryNumInSet = setKeys.indexOf(key) + 1;
const setLabel = mysterySetLabel[currentSet] || currentSet;
if (mysteryHeroProgressEl) {
  mysteryHeroProgressEl.textContent = `Mystery ${mysteryNumInSet} of ${setKeys.length} — ${setLabel}`;
}
if (mysteryHeroRefEl) {
  const scriptureRef = mysteryText?.readingTitle || '';
  mysteryHeroRefEl.textContent = scriptureRef ? `Scripture focus: ${scriptureRef}` : 'Scripture focus: Rosary meditation';
}

const scriptureRef = mysteryText?.readingTitle || 'Gospel reading';
const scriptureReading = mysteryText?.reading || 'Remain in silence and attention before the Lord.';

const lectureText = mystery
  ? `Reflect on ${mystery.title}. ${scriptureReading} Ask for the grace of ${mystery.fruit.replace(/\.$/, '')}.`
  : 'Meditate on the mystery with attention and peace.';

const initialStage = params.get('stage');
const isLastMysteryInActiveSession = Boolean(
  rosarySession?.active
  && Array.isArray(rosarySession.sequence)
  && rosarySession.sequence.length
  && rosarySession.sequence[rosarySession.sequence.length - 1] === key
);
const includeEndPrayersStage = initialStage === 'end' || isLastMysteryInActiveSession;

const baseStages = [
  {
    kind: 'intro_prayers',
    clipStep: null,
    badge: 'Intro Prayers',
    title: 'Begin The Rosary',
    text: "Pray the Apostles' Creed, one Our Father, three Hail Marys for faith, hope, and charity, and one Glory Be."
  },
  {
    kind: 'lecture',
    clipStep: 1,
    badge: 'Lecture',
    title: 'Receive The Mystery',
    text: lectureText
  },
  {
    kind: 'our_father',
    clipStep: 2,
    badge: 'Scripture Prompt',
    title: 'Listen To The Word',
    text: `Scripture reading: ${scriptureRef}. ${scriptureReading} Pray one Our Father with attention.`
  },
  ...(mystery
    ? mystery.steps.map((text, index) => ({
        kind: 'hail_mary',
        clipStep: index + 3,
        badge: `Meditation ${index + 1}`,
        title: `Meditation`,
        text: `Meditation ${index + 1}. ${normalizeReflectionText(text)} Speak to Christ now about what you need in this mystery.`
      }))
    : []),
  {
    kind: 'decade_closing',
    clipStep: 13,
    badge: 'Decade Closing',
    title: 'Complete This Decade',
    text: 'Pray the Glory Be and the Fatima Prayer.'
  }
];

const endPrayersStage = {
    kind: 'end_prayers',
    clipStep: null,
    badge: 'End Prayers',
    title: 'Close The Rosary',
    text: 'Pray the Hail Holy Queen and the concluding Rosary prayer, then finish with the Sign of the Cross.'
};

const stages = includeEndPrayersStage
  ? [...baseStages, endPrayersStage]
  : baseStages;

// Default to the first mystery step. Intro/end are explicit via URL params.
let stageIndex = 1;
// The step of this decade is kept for a reload and for the way back from another page, two hours long and in this tab only.
// Another mystery, and one that was prayed to its end, begin with the first step.
const STEP_KEY = 'rosary_step';
const keepStep = () => {
  try { sessionStorage.setItem(STEP_KEY, JSON.stringify({ mystery: key, step: stageIndex, at: Date.now() })); } catch (_) { /* no-op */ }
};
const keptStep = () => {
  try {
    const kept = JSON.parse(sessionStorage.getItem(STEP_KEY) || 'null');
    const fits = kept && kept.mystery === key && Date.now() - kept.at < 7200000 && kept.step > 1 && kept.step < stages.length - 1;
    return fits ? kept.step : 1;
  } catch (_) { return 1; }
};
if (initialStage === 'intro') {
  stageIndex = 0;
} else if (initialStage === 'end') {
  stageIndex = Math.max(0, stages.length - 1);
} else {
  stageIndex = keptStep();
}
let autoTimerId = null;
let autoRunning = false;
let autoRemainingSeconds = 0;
let autoTimerDuration = 0;
let autoCountdownStageIndex = -1;
let dotsTimerId = null;
let dotsFrame = 0;
let autoPrayerVoiceEnabled = false;
let churchMusicEnabled = false;
let clipManifest = null;
let clipAvailable = false;
const INTER_CLIP_PAUSE_MS = 200; // ~0.4s clip trail + 0.2s coded + ~0.4s next lead = ~1s speech-to-speech, consistent; no dead air, no overlap
const prayerWarmCache = {};
let rebuildLiveSteps = null;
let clipAudio = null;
let clipPreload = null;
let prayerClipAudio = null;
let activeNarrationMode = 'prerendered';
let hasUserStartedPlayback = false;
let playbackStartedViaVoiceButton = false;
let playbackRequestId = 0;
let playbackPending = false;
let pendingSince = 0;
let stepSounded = false; // Something of this step could be heard.
let prayersSaid = false; // The prayers of this step are over.
let lineWatch = 0;
const STARTING = 'Starting...';
const TIMER_OFF = 'Auto timer is off.';
const PRAYER_PAUSED = 'Prayer audio paused.';
const TO_BEGIN = 'Press Play Guided Audio to begin.';
let resting = false; // The short rest between two recordings. The buttons keep their words meanwhile.

const prayerTexts = {
  apostles_creed: "I believe in God, the Father almighty, Creator of Heaven and earth, and in Jesus Christ, His only Son, our Lord; who was conceived by the Holy Spirit, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died, and was buried. He descended into hell; on the third day He rose again from the dead; He ascended into Heaven, and sits at the right hand of God the Father almighty; from thence He shall come to judge the living and the dead. I believe in the Holy Spirit, the holy Catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen.",
  hail_mary: "Hail Mary, full of grace, the Lord is with thee. Blessed art thou among women, and blessed is the fruit of thy womb, Jesus. Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.",
  our_father: "Our Father, who art in heaven, hallowed be Thy name; Thy kingdom come; Thy will be done on earth as it is in heaven. Give us this day our daily bread; and forgive us our trespasses, as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen.",
  glory_be: "Glory be to the Father, and to the Son, and to the Holy Spirit. As it was in the beginning, is now, and ever shall be, world without end. Amen.",
  fatima: "O my Jesus, forgive us our sins, save us from the fires of hell. Lead all souls to heaven, especially those in most need of Thy mercy.",
  hail_holy_queen: "Hail, Holy Queen, Mother of mercy, our life, our sweetness, and our hope. To thee do we cry, poor banished children of Eve. To thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious advocate, thine eyes of mercy toward us, and after this our exile show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary. Pray for us, O Holy Mother of God, that we may be made worthy of the promises of Christ.",
  rosary_concluding_prayer: "O God, whose only-begotten Son, by His life, death and resurrection, has purchased for us the rewards of eternal life; grant, we beseech Thee, that by meditating on these mysteries of the most holy Rosary of the Blessed Virgin Mary, we may imitate what they contain and obtain what they promise, through the same Christ our Lord. Amen."
};
const RB_TAG_LIBRARY = 'library prayer';
const prayerLabels = {
  apostles_creed: "Apostles' Creed",
  our_father: 'Our Father',
  hail_mary: 'Hail Mary',
  glory_be: 'Glory Be',
  fatima: 'Fatima Prayer',
  hail_holy_queen: 'Hail Holy Queen',
  rosary_concluding_prayer: 'Concluding Rosary Prayer'
};
const prayerAudioPaths = {
  apostles_creed: `${basePath}media/rosary/prayers/apostles_creed.mp3`,
  hail_mary: `${basePath}media/rosary/prayers/hail_mary.mp3`,
  our_father: `${basePath}media/rosary/prayers/our_father.mp3`,
  glory_be: `${basePath}media/rosary/prayers/glory_be.mp3`,
  fatima: `${basePath}media/rosary/prayers/fatima.mp3`,
  hail_holy_queen: `${basePath}media/rosary/prayers/hail_holy_queen.mp3`,
  rosary_concluding_prayer: `${basePath}media/rosary/prayers/rosary_concluding_prayer.mp3`
};

const livePanel = document.createElement('div');
livePanel.className = 'prayer-live-panel';
livePanel.innerHTML = `
  <p class="prayer-live-label">Prayer In Progress</p>
  <p id="prayer-live-text" class="prayer-live-text">Listen to the mystery</p>
  <p id="prayer-live-timer" class="prayer-live-timer">Hands-free timer: off</p>
  <p class="prayer-live-timer">Praying<span id="prayer-live-dots" class="prayer-live-dots">.</span></p>
`;
meditationContent?.appendChild(livePanel);
const livePrayerText = document.getElementById('prayer-live-text');
const liveTimerText = document.getElementById('prayer-live-timer');
const liveDots = document.getElementById('prayer-live-dots');

const prayerAssistPanel = document.createElement('section');
prayerAssistPanel.className = 'prayer-assist-panel';
prayerAssistPanel.innerHTML = `
  <p class="prayer-assist-kicker">Prayer + Music Controls</p>
  <div class="prayer-assist-grid">
    <label class="prayer-assist-row">
      <span>Auto Prayer Sequence (Full Rosary Flow)</span>
      <input id="auto-prayer-toggle" type="checkbox" />
    </label>
    <label class="prayer-assist-row">
      <span>Church Music In Background</span>
      <input id="church-music-toggle" type="checkbox" />
    </label>
  </div>
  <p class="source-meta">When enabled: opening prayers + decade prayers play automatically and advance continuously through the full sequence.</p>
`;
meditationContent?.appendChild(prayerAssistPanel);
const autoPrayerToggle = document.getElementById('auto-prayer-toggle');
const churchMusicToggle = document.getElementById('church-music-toggle');

const dots = stages.map(() => {
  const dot = document.createElement('span');
  dot.className = 'bead-dot';
  progressEl.appendChild(dot);
  return dot;
});
if (progressEl) {
  progressEl.style.setProperty('--bead-count', String(stages.length));
}

if (playButton) {
  playButton.remove();
}
if (stopButton) {
  stopButton.remove();
}
if (studioPauseButton) {
  studioPauseButton.remove();
}

const startGuidedAudioButton = document.createElement('button');
startGuidedAudioButton.id = 'start-guided-audio';
startGuidedAudioButton.type = 'button';
startGuidedAudioButton.className = 'btn primary start-guided-audio-btn';
startGuidedAudioButton.setAttribute('data-testid', 'start-guided-audio');
startGuidedAudioButton.textContent = 'Play Guided Audio';
if (meditationActions) {
  meditationActions.prepend(startGuidedAudioButton);
}

const startPrayerButton = document.createElement('button');
startPrayerButton.id = 'start-prayer';
startPrayerButton.type = 'button';
startPrayerButton.className = 'btn primary';
startPrayerButton.textContent = 'Start Prayer';
startPrayerButton.setAttribute('data-testid', 'start-prayer');
// Pages reserve the button's slot in HTML (an invisible same-size
// placeholder) so inserting it causes no layout shift.
const startPrayerSlot = heroSection?.querySelector('.start-prayer-slot') || null;
if (startPrayerSlot) {
  startPrayerSlot.replaceChildren(startPrayerButton);
} else {
  const startPrayerAction = document.createElement('p');
  startPrayerAction.className = 'notranslate';
  startPrayerAction.appendChild(startPrayerButton);
  if (heroSection && topMysteryControls) {
    heroSection.insertBefore(startPrayerAction, topMysteryControls);
  }
}
// Whoever begins to pray is led to the words in the dark room below, and so is the keyboard: the button that
// pauses the voice stands there. Pausing from up here moves nothing.
startPrayerButton.addEventListener('click', () => {
  const sounding = playbackPending || resting || (hasActiveNarration() && !isNarrationPaused());
  startGuidedAudioButton.click();
  if (sounding) return;
  showStage();
  startGuidedAudioButton.focus({ preventScroll: true });
});

const nextPlaybackRequest = () => {
  playbackRequestId += 1;
  resting = false;
  return playbackRequestId;
};

const isActivePlaybackRequest = requestId => requestId === playbackRequestId;

const rest = (goOn, requestId = playbackRequestId) => {
  resting = true;
  setTimeout(() => {
    if (!isActivePlaybackRequest(requestId)) return;
    resting = false;
    goOn();
  }, INTER_CLIP_PAUSE_MS);
};

const renderMysteryTextCompanion = () => {
  if (!mysteryText) {
    if (mysteryExplanationEl) mysteryExplanationEl.textContent = 'Explanation text will appear here.';
    if (mysteryReadingTitleEl) mysteryReadingTitleEl.textContent = 'Full Reading';
    if (mysteryReadingEl) mysteryReadingEl.textContent = 'Reading text will appear here.';
    if (mysteryReflectionEl) mysteryReflectionEl.textContent = 'Reflection text will appear here.';
    return;
  }
  if (mysteryExplanationEl) mysteryExplanationEl.textContent = mysteryText.explanation;
  if (mysteryReadingTitleEl) mysteryReadingTitleEl.textContent = `Full Reading - ${mysteryText.readingTitle}`;
  if (mysteryReadingEl) mysteryReadingEl.textContent = mysteryText.reading;
  if (mysteryReflectionEl) mysteryReflectionEl.textContent = mysteryText.reflection;
};

const getPrayerLabel = () => {
  const s = stages[stageIndex];
  if (!s) return '';
  switch (s.kind) {
    case 'intro_prayers': return 'Intro Prayers';
    case 'lecture': return 'Mystery Reflection';
    case 'our_father': return 'Our Father';
    case 'hail_mary': {
      const n = parseInt((s.badge || '').replace('Meditation ', ''), 10) || 0;
      return `Hail Mary ${n} of 10`;
    }
    case 'decade_closing': return 'Glory Be & Fatima Prayer';
    case 'end_prayers': return 'Closing Prayers';
    default: return s.badge || 'Prayer';
  }
};

const syncGlobalAudioContext = extra => {
  const payload = {
    source: 'rosary',
    title: stages[stageIndex]?.title || 'Meditation',
    subtitle: stages[stageIndex]?.badge || 'Meditation',
    stage: stages[stageIndex]?.badge || 'Meditation',
    url: window.location.href,
    autoPrayerVoiceEnabled,
    autoTimerEnabled: autoRunning,
    autoTimerCountdown: autoRemainingSeconds,
    autoTimerDuration,
    stageKind: stages[stageIndex]?.kind || '',
    stepIndex: stageIndex,
    totalSteps: stages.length,
    mysteryKey: key,
    mysteryNum: mysteryNumInSet,
    totalMysteries: setKeys.length,
    mysterySetLabel: setLabel,
    prayerLabel: getPrayerLabel(),
    ...extra
  };

  if (window.RosaryAudioContext?.set) {
    window.RosaryAudioContext.set(payload);
  } else {
    try {
      const prev = JSON.parse(localStorage.getItem('rosary_audio_context') || '{}');
      localStorage.setItem('rosary_audio_context', JSON.stringify({ ...prev, ...payload }));
    } catch (_) {
      // no-op
    }
    window.dispatchEvent(new CustomEvent('rosary-audio-context-updated'));
  }
};

const readAudioContext = () => {
  try {
    return JSON.parse(localStorage.getItem('rosary_audio_context') || '{}');
  } catch (_) {
    return {};
  }
};

const initialAudioContext = readAudioContext();
if (typeof initialAudioContext.autoPrayerVoiceEnabled === 'boolean') {
  autoPrayerVoiceEnabled = initialAudioContext.autoPrayerVoiceEnabled;
  if (autoPrayerToggle) {
    autoPrayerToggle.checked = autoPrayerVoiceEnabled;
  }
}
if (params.get('auto') === '1') {
  autoPrayerVoiceEnabled = true;
  if (autoPrayerToggle) {
    autoPrayerToggle.checked = true;
  }
}

const stageClipStep = index => {
  const step = Number(stages[index]?.clipStep || 0);
  return step > 0 ? step : null;
};
const stageStepKey = index => {
  const step = stageClipStep(index);
  return step ? `step-${String(step).padStart(2, '0')}` : null;
};
const stagePrayerClipPath = index => {
  const kind = stages[index]?.kind;
  if (kind === 'intro_prayers') {
    return `${basePath}media/rosary/prayers/intro_prayers.mp3`;
  }
  if (kind === 'end_prayers') {
    // Revoiced instruction clip (rosary rebuild rail): plays first, then the
    // runtime chains the individual closing prayers - same shape as intro.
    return `${basePath}media/rosary/prayers/end_prayers.mp3`;
  }
  return null;
};
const normalizeClipPath = clipPath => {
  if (!clipPath) return '';
  const appendVersion = path =>
    `${path}${path.includes('?') ? '&' : '?'}v=${encodeURIComponent(audioVersion)}`;
  if (/^https?:\/\//i.test(clipPath) || /^file:\/\//i.test(clipPath)) {
    return appendVersion(clipPath);
  }
  if (clipPath.startsWith('/') && window.location.protocol === 'file:') {
    return appendVersion(`${basePath}${clipPath.slice(1)}`);
  }
  return appendVersion(clipPath);
};

const fallbackClipForStage = index => {
  if (index < 0 || index >= stages.length) return null;
  const prayerClip = stagePrayerClipPath(index);
  if (prayerClip) return { path: prayerClip, duration_sec: 0 };
  const stepKey = stageStepKey(index);
  if (!stepKey) return null;
  const path = `${basePath}media/rosary/${key}/${stepKey}.mp3`;
  return { path, duration_sec: 0 };
};

const clipForStage = index => {
  const prayerClip = stagePrayerClipPath(index);
  if (prayerClip) {
    return { path: prayerClip, duration_sec: 0 };
  }
  const stepKey = stageStepKey(index);
  if (!stepKey) return null;
  const mysteryClips = clipManifest?.mysteries?.[key];
  return mysteryClips?.[stepKey] || fallbackClipForStage(index);
};

const loadClipManifest = async () => {
  try {
    const response = await fetch(clipManifestPath, { cache: 'no-store' });
    if (!response.ok) {
      clipAvailable = false;
      return;
    }
    clipManifest = await response.json();
    // Rosary rebuild rail (PR #666): overlay re-recorded narration for any
    // decade marked live in the rebuild manifest. Library prayers still play
    // via the auto-prayer sequence; mysteries not yet re-recorded are untouched.
    try {
      const rebuildResponse = await fetch(`${basePath}media/rosary-rebuild/manifest.json`, { cache: 'no-store' });
      if (rebuildResponse.ok) {
        const rebuildManifest = await rebuildResponse.json();
        Object.entries(rebuildManifest?.mysteries || {}).forEach(([mysteryKey, entry]) => {
          if (entry?.status !== 'live' || !entry?.steps) return;
          if (mysteryKey === key) {
            rebuildLiveSteps = entry.steps;
          }
          const overlay = {};
          Object.entries(entry.steps).forEach(([stepKey, clip]) => {
            if (clip?.path) {
              overlay[stepKey] = { path: clip.path, duration_sec: clip.duration_sec || 0 };
            }
          });
          if (Object.keys(overlay).length) {
            clipManifest.mysteries = clipManifest.mysteries || {};
            clipManifest.mysteries[mysteryKey] = overlay;
          }
        });
      }
    } catch (_) {
      // Rebuild overlay is optional; the library manifest alone still plays.
    }
    clipAvailable = Boolean(clipForStage(stageIndex));
  } catch (_) {
    clipManifest = null;
    clipAvailable = Boolean(fallbackClipForStage(stageIndex));
  }
};

const ensureClipPlayers = () => {
  if (!clipAudio) {
    clipAudio = new Audio();
    clipAudio.preload = 'auto';
  }
  if (!clipPreload) {
    clipPreload = new Audio();
    clipPreload.preload = 'auto';
  }
};

const stopVoice = () => {
  nextPlaybackRequest();
  clearInterval(lineWatch);
  playbackPending = false;
  playbackStartedViaVoiceButton = false;
  clearAutoCountdown();
  if (clipAudio) {
    clipAudio.onended = null;
    clipAudio.onpause = null;
    clipAudio.onplaying = null;
    clipAudio.onerror = null;
    clipAudio.pause();
    clipAudio.currentTime = 0;
  }
  if (prayerClipAudio) {
    prayerClipAudio.onended = null;
    prayerClipAudio.onpause = null;
    prayerClipAudio.onplaying = null;
    prayerClipAudio.onerror = null;
    prayerClipAudio.pause();
    prayerClipAudio.currentTime = 0;
  }
};

const clearAutoCountdown = (resetRemaining = true) => {
  if (autoTimerId) {
    clearInterval(autoTimerId);
    autoTimerId = null;
  }
  autoCountdownStageIndex = -1;
  if (resetRemaining) {
    autoRemainingSeconds = 0;
    autoTimerDuration = 0;
  }
  if (autoRunning) autoTimerToggle.textContent = `Auto: ${autoTimerSeconds.value}s`;
};

// Safari says nothing more when the line breaks off near the beginning of a recording: it stands still for ever and counts as playing.
const watchLine = (audio, lost) => {
  let at = -1;
  clearInterval(lineWatch);
  lineWatch = setInterval(() => {
    if (audio.paused || audio.ended) {
      at = -1;
      return;
    }
    if (audio.currentTime === at) {
      clearInterval(lineWatch);
      audio.onpause = null;
      audio.pause();
      audio.currentTime = 0;
      lost();
      return;
    }
    at = audio.currentTime;
  }, 15000);
};

// The player that has the word: it sounds, or it was paused in the middle. One that is over, or whose recording is lost, has not.
const voiceNow = () => [prayerClipAudio, clipAudio].find(audio => audio && !audio.error && !audio.ended && (!audio.paused || audio.currentTime > 0)) || null;
const hasActiveNarration = () => Boolean(voiceNow());
const isNarrationPaused = () => Boolean(voiceNow()?.paused);

const updateVoiceButtonLabel = () => {
  if (!pauseButton) {
    return;
  }
  if (playbackPending && playbackStartedViaVoiceButton) {
    pauseButton.textContent = STARTING;
    return;
  }
  if (resting) return;
  const voice = voiceNow();
  if (!playbackStartedViaVoiceButton || !voice) {
    pauseButton.textContent = 'Play Voice';
    return;
  }
  pauseButton.textContent = voice.paused ? 'Resume Voice' : 'Pause Voice';
};

const updateStartGuidedAudioButton = () => {
  if (!startGuidedAudioButton) return;
  if (playbackPending) {
    startGuidedAudioButton.textContent = startPrayerButton.textContent = STARTING;
    return;
  }
  if (resting) return;
  if (isNarrationPaused()) {
    startGuidedAudioButton.textContent = 'Resume Guided Audio';
    startPrayerButton.textContent = 'Resume Prayer';
    return;
  }
  if (hasActiveNarration()) {
    startGuidedAudioButton.textContent = 'Pause Guided Audio';
    startPrayerButton.textContent = 'Pause Prayer';
    return;
  }
  startGuidedAudioButton.textContent = hasUserStartedPlayback ? 'Replay Guided Audio' : 'Play Guided Audio';
  startPrayerButton.textContent = hasUserStartedPlayback ? 'Replay Prayer' : 'Start Prayer';
};

const speakPrayer = (prayerKey, onComplete = null, requestId = playbackRequestId) => {
  const prayerLabel = prayerLabels[prayerKey] || prayerKey;
  const prayerClip = prayerAudioPaths[prayerKey];
  if (prayerClip) {
    if (!prayerClipAudio) {
      prayerClipAudio = new Audio();
      prayerClipAudio.preload = 'auto';
    }
    prayerClipAudio.src = normalizeClipPath(prayerClip);
    prayerClipAudio.onplaying = () => {
      if (!isActivePlaybackRequest(requestId) || prayerClipAudio.ended) {
        return; // Safari can say it after a very short recording is over.
      }
      playbackPending = false;
      stepSounded = true;
      watchLine(prayerClipAudio, () => { if (typeof onComplete === 'function') onComplete(); });
      clearAutoCountdown();
      soundStatus.textContent = `Praying ${prayerLabel}...`;
      syncGlobalAudioContext({
        mode: 'prerendered',
        playing: true,
        paused: false,
        completed: false,
        stage: prayerLabel,
        subtitle: prayerLabel,
        text: prayerTexts[prayerKey] || '',
        startedAt: Date.now() - Math.round(prayerClipAudio.currentTime * 1000),
        pausedAt: null,
        totalPausedMs: 0,
        estimatedDurationMs: Math.round((Number(prayerClipAudio.duration) || 0) * 1000)
      });
      updateVoiceButtonLabel();
      updateStartGuidedAudioButton();
    };
    prayerClipAudio.onpause = () => {
      if (!isActivePlaybackRequest(requestId) || prayerClipAudio.ended) {
        return; // Its end comes right after this and says what follows.
      }
      syncGlobalAudioContext({ mode: 'prerendered', playing: true, paused: true, pausedAt: Date.now() });
      updateVoiceButtonLabel();
      updateStartGuidedAudioButton();
    };
    prayerClipAudio.onended = () => {
      if (!isActivePlaybackRequest(requestId)) {
        return;
      }
      if (!autoPrayerVoiceEnabled) syncGlobalAudioContext({ mode: 'prerendered', playing: false, paused: false, completed: true });
      if (typeof onComplete === 'function') {
        onComplete();
      }
      updateVoiceButtonLabel();
      updateStartGuidedAudioButton();
    };
    prayerClipAudio.onerror = () => {
      if (!isActivePlaybackRequest(requestId)) {
        return;
      }
      playbackPending = false;
      if (typeof onComplete === 'function') {
        onComplete();
      }
      updateStartGuidedAudioButton();
    };
    prayerClipAudio.play().catch(error => {
      if (!isActivePlaybackRequest(requestId) || !['NotAllowedError', 'AbortError'].includes(error?.name)) {
        return; // A lost recording: onerror goes on with the next prayer.
      }
      playbackPending = false;
      // Do not auto-skip prayers when autoplay is blocked.
      // Keep the sequence pending so a user Play click can resume correctly.
      soundStatus.textContent = `Press Play to begin ${prayerLabel}.`;
      syncGlobalAudioContext({
        mode: 'prerendered',
        playing: false,
        paused: false,
        completed: false,
        stage: prayerLabel,
        subtitle: prayerLabel
      });
      updateVoiceButtonLabel();
      updateStartGuidedAudioButton();
    });
    return;
  }

  soundStatus.textContent = `Missing recorded prayer audio for ${prayerLabel}.`;
  if (typeof onComplete === 'function') {
    onComplete();
  }
};

const speakPrayerSequence = (sequence, onComplete = null, requestId = playbackRequestId) => {
  const list = Array.isArray(sequence) ? sequence.filter(Boolean) : [];
  if (!list.length) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  let idx = 0;
  const next = () => {
    if (!isActivePlaybackRequest(requestId)) {
      return;
    }
    if (idx >= list.length) {
      if (typeof onComplete === 'function') onComplete();
      return;
    }
    const prayerKey = list[idx++];
    rest(() => speakPrayer(prayerKey, next, requestId), requestId);
  };
  next();
};

const prayerSequenceForStage = currentStageIndex => {
  const kind = stages[currentStageIndex]?.kind;
  if (kind === 'intro_prayers') {
    return ['apostles_creed', 'our_father', 'hail_mary', 'hail_mary', 'hail_mary', 'glory_be'];
  }
  if (kind === 'end_prayers') {
    return ['hail_holy_queen', 'rosary_concluding_prayer'];
  }
  if (!autoPrayerVoiceEnabled) {
    return [];
  }
  if (kind === 'our_father') {
    return ['our_father'];
  }
  if (kind === 'hail_mary') {
    return ['hail_mary'];
  }
  if (kind === 'decade_closing') {
    return ['glory_be', 'fatima'];
  }
  return [];
};

// Nothing sounds, so nothing will end. A step of silence gets the seconds of the timer, twelve in the automatic prayer: nobody
// is rushed through the decade and nobody waits for ever.
const goOnInSilence = () => {
  if (autoRunning || !autoPrayerVoiceEnabled) {
    startAutoCountdown(stageIndex);
    return;
  }
  const requestId = playbackRequestId;
  setTimeout(() => {
    if (isActivePlaybackRequest(requestId) && autoPrayerVoiceEnabled) nextStage();
  }, (Number(autoTimerSeconds.value) || 12) * 1000);
};

const prayersOver = () => {
  prayersSaid = true;
  if (autoPrayerVoiceEnabled) {
    if (stepSounded) rest(nextStage); else goOnInSilence();
    return;
  }
  soundStatus.textContent = 'Prayer complete. Press Next when ready.';
  updateVoiceButtonLabel();
  updateStartGuidedAudioButton();
  startAutoCountdown(stageIndex);
};

const handleNarrationComplete = currentStageIndex => {
  if (currentStageIndex !== stageIndex) {
    return;
  }
  soundStatus.textContent = 'Voice complete. Continue in silence or press Next.';
  // In the automatic prayer something follows at once: the player goes on and says nothing of an end.
  if (!autoPrayerVoiceEnabled) syncGlobalAudioContext({ mode: activeNarrationMode, playing: false, paused: false, completed: true });

  const stagePrayerSequence = prayerSequenceForStage(currentStageIndex);
  if (autoPrayerVoiceEnabled && stagePrayerSequence.length) {
    soundStatus.textContent = 'Praying auto sequence...';
    speakPrayerSequence(stagePrayerSequence, prayersOver);
    return;
  }

  if (autoPrayerVoiceEnabled) {
    rest(nextStage);
    return;
  }

  if (autoRunning) {
    startAutoCountdown(currentStageIndex);
    return;
  }

  soundStatus.textContent = 'Voice complete. Press Next when ready.';
  updateVoiceButtonLabel();
};

// The recording of the words is lost: the prayers of the step follow, if it has any here.
const withoutRecording = (currentStageIndex, requestId) => {
  playbackPending = false;
  const stagePrayerSequence = prayerSequenceForStage(currentStageIndex);
  if (stagePrayerSequence.length) {
    soundStatus.textContent = 'Praying sequence...';
    speakPrayerSequence(stagePrayerSequence, prayersOver, requestId);
    return;
  }
  soundStatus.textContent = 'Recorded audio is unavailable for this step. No browser voice fallback.';
  syncGlobalAudioContext({
    mode: 'prerendered',
    playing: false,
    paused: false,
    completed: false
  });
  updateVoiceButtonLabel();
  updateStartGuidedAudioButton();
  goOnInSilence();
};

const warmPrayerClips = index => {
  (prayerSequenceForStage(index) || []).forEach(prayerKey => {
    const clip = prayerAudioPaths[prayerKey];
    if (!clip || prayerWarmCache[prayerKey]) {
      return;
    }
    const warm = new Audio();
    warm.preload = 'auto';
    warm.src = normalizeClipPath(clip);
    prayerWarmCache[prayerKey] = true;
  });
};

const preloadNextClip = index => {
  if (!clipAvailable || !clipPreload) {
    return;
  }
  const next = clipForStage(index + 1);
  if (next?.path) {
    clipPreload.src = next.path;
    clipPreload.load();
  }
};

const playClipIfAvailable = async (currentStageIndex, narrationText, requestId) => {
  if (!clipAvailable) {
    return false;
  }
  const clip = clipForStage(currentStageIndex);
  if (!clip?.path) {
    return false;
  }

  ensureClipPlayers();
  activeNarrationMode = 'prerendered';
  clipAudio.src = normalizeClipPath(clip.path);
  clipAudio.onended = () => {
    if (!isActivePlaybackRequest(requestId)) {
      return;
    }
    handleNarrationComplete(currentStageIndex);
    updateVoiceButtonLabel();
    updateStartGuidedAudioButton();
  };
  clipAudio.onpause = () => {
    if (!isActivePlaybackRequest(requestId) || clipAudio.ended) {
      return;
    }
    syncGlobalAudioContext({ mode: 'prerendered', playing: true, paused: true, pausedAt: Date.now() });
    updateVoiceButtonLabel();
    updateStartGuidedAudioButton();
  };
  clipAudio.onerror = () => {
    // The line broke in the middle of the words. Before the first sound play() says it below.
    if (isActivePlaybackRequest(requestId) && stepSounded) withoutRecording(currentStageIndex, requestId);
  };
  clipAudio.onplaying = () => {
    if (!isActivePlaybackRequest(requestId) || clipAudio.ended) {
      return;
    }
    playbackPending = false;
    stepSounded = true;
    watchLine(clipAudio, () => withoutRecording(currentStageIndex, requestId));
    clearAutoCountdown();
    syncGlobalAudioContext({
      mode: 'prerendered',
      playing: true,
      paused: false,
      completed: false,
      text: narrationText,
      startedAt: Date.now() - Math.round(clipAudio.currentTime * 1000),
      pausedAt: null,
      totalPausedMs: 0,
      estimatedDurationMs: Math.round(Number(clip.duration_sec || 0) * 1000)
    });
    updateVoiceButtonLabel();
    updateStartGuidedAudioButton();
  };

  try {
    await clipAudio.play();
    if (!isActivePlaybackRequest(requestId)) {
      return false;
    }
    playbackPending = false;
    soundStatus.textContent = 'Audio clip playing.';
    preloadNextClip(currentStageIndex);
    updateStartGuidedAudioButton();
    return true;
  } catch (error) {
    if (isActivePlaybackRequest(requestId)) {
      playbackPending = false;
      updateStartGuidedAudioButton();
    }
    return error?.name === 'AbortError'; // Paused before the first sound. That recording is not lost.
  }
};

const playVoice = ({ userInitiated = false } = {}) => {
  if (userInitiated) {
    hasUserStartedPlayback = true;
  }
  if (!hasUserStartedPlayback) {
    soundStatus.textContent = TO_BEGIN;
    updateVoiceButtonLabel();
    updateStartGuidedAudioButton();
    return;
  }
  if (playbackPending) {
    return;
  }
  playbackPending = true;
  pendingSince = Date.now();
  stepSounded = prayersSaid = false;
  soundStatus.textContent = STARTING;
  const requestId = nextPlaybackRequest();
  clearAutoCountdown();
  updateLivePrayerPanel();
  if (clipAudio) {
    clipAudio.pause();
    clipAudio.currentTime = 0;
  }
  if (prayerClipAudio) {
    prayerClipAudio.pause();
    prayerClipAudio.currentTime = 0;
  }
  const current = stages[stageIndex];
  const currentStageIndex = stageIndex;
  const narrationText = current.text;
  updateVoiceButtonLabel();
  updateStartGuidedAudioButton();
  playClipIfAvailable(currentStageIndex, narrationText, requestId).then(played => {
    if (isActivePlaybackRequest(requestId) && !played) withoutRecording(currentStageIndex, requestId);
  });
};

// The visitor stops what begins, or the rest between two recordings.
const holdStill = () => {
  stopVoice();
  soundStatus.textContent = PRAYER_PAUSED;
  syncGlobalAudioContext({ mode: 'prerendered', playing: false, paused: false, completed: false });
  updateVoiceButtonLabel();
  updateStartGuidedAudioButton();
};

const togglePauseVoice = () => {
  if (playbackPending || resting) {
    if (resting || Date.now() - pendingSince > 1000) holdStill(); // Sooner it is a double tap.
    return;
  }
  const voice = voiceNow();
  if (!hasUserStartedPlayback || !voice) {
    playVoice({ userInitiated: true });
    return;
  }
  const prayer = voice === prayerClipAudio;
  if (!voice.paused) {
    voice.pause();
    soundStatus.textContent = prayer ? PRAYER_PAUSED : 'Audio clip paused.';
    syncGlobalAudioContext({ mode: 'prerendered', playing: true, paused: true, pausedAt: Date.now() });
    updateVoiceButtonLabel();
    updateStartGuidedAudioButton();
    return;
  }
  voice.play().then(() => {
    soundStatus.textContent = prayer ? 'Prayer audio resumed.' : 'Audio clip resumed.';
    syncGlobalAudioContext({ mode: 'prerendered', playing: true, paused: false, pausedAt: null });
    updateVoiceButtonLabel();
    updateStartGuidedAudioButton();
  }).catch(() => {});
};

// The title of the step comes to one and the same place below the bar. styles.css keeps so much room around
// it (scroll-margin) that its words are in view as well.
const showStage = () => {
  stageTitle.scrollIntoView({ behavior: lessMotion.matches ? 'instant' : 'smooth', block: 'nearest' });
};

const render = (userInitiated) => {
  if (userInitiated) render.hasInteracted = true;
  const current = stages[stageIndex];
  clipAvailable = Boolean(clipForStage(stageIndex));
  stageBadge.textContent = current.badge;
  stageTitle.textContent = current.title;
  stageText.textContent = current.text;
  const currentKind = current.kind;
  if (currentKind === 'intro_prayers' || currentKind === 'end_prayers') {
    stepCounter.textContent = current.badge;
  } else {
    stepCounter.textContent = `Step ${stageIndex + 1} of ${stages.length}`;
  }

  dots.forEach((dot, idx) => {
    dot.classList.toggle('on', idx <= stageIndex);
  });

  prevButton.disabled = stageIndex === 0;
  nextButton.textContent = stageIndex === stages.length - 1 ? 'Next Mystery' : 'Next';
  keepStep();
  updateLivePrayerPanel();
  updateVoiceButtonLabel();
  updateStartGuidedAudioButton();
  syncGlobalAudioContext();
  preloadNextClip(stageIndex);
  warmPrayerClips(stageIndex);
  if (render.hasInteracted) {
    showStage();
  }
  window.dispatchEvent(new CustomEvent('sc:content-updated'));
};

const prayerCueForStage = () => {
  const kind = stages[stageIndex]?.kind;
  if (kind === 'intro_prayers') {
    return "Pray: Apostles' Creed, Our Father, 3 Hail Marys, Glory Be";
  }
  if (kind === 'lecture') {
    return 'Listen and enter the mystery.';
  }
  if (kind === 'our_father') {
    return 'Pray: Our Father';
  }
  if (kind === 'decade_closing') {
    return 'Pray: Glory Be, then Fatima Prayer';
  }
  if (kind === 'end_prayers') {
    return 'Pray: Hail Holy Queen and concluding Rosary prayer';
  }
  return 'Pray: Hail Mary';
};

const updateLivePrayerPanel = () => {
  if (livePrayerText) {
    livePrayerText.textContent = prayerCueForStage();
  }
  if (liveTimerText) {
    liveTimerText.textContent = autoRunning
      ? (autoRemainingSeconds > 0
        ? `Hands-free timer: next step in ${autoRemainingSeconds}s`
        : 'Hands-free timer armed: starts after narration')
      : 'Hands-free timer: off';
  }
  syncGlobalAudioContext();
};

const startAutoCountdown = currentStageIndex => {
  // The seconds are the visitor's choice. They were read from the last countdown, which every start of the
  // voice clears, so the hands-free timer never counted.
  const duration = Number(autoTimerSeconds.value || 0);
  if (!autoRunning || !duration || currentStageIndex !== stageIndex || resting || voiceNow()) {
    return; // Never over a voice. When it ends, this is asked again.
  }

  clearAutoCountdown(false);
  autoTimerDuration = duration;
  autoCountdownStageIndex = currentStageIndex;
  autoRemainingSeconds = duration;
  autoTimerToggle.textContent = `Auto: ${duration}s`;
  soundStatus.textContent = `Prayer time: ${autoRemainingSeconds}s before next step.`;
  updateLivePrayerPanel();

  autoTimerId = setInterval(() => {
    if (!autoRunning || autoCountdownStageIndex !== stageIndex) {
      clearAutoCountdown();
      updateLivePrayerPanel();
      return;
    }

    autoRemainingSeconds -= 1;
    if (autoRemainingSeconds <= 0) {
      clearAutoCountdown();
      updateLivePrayerPanel();
      nextStage();
      return;
    }

    autoTimerToggle.textContent = `Auto: ${autoRemainingSeconds}s`;
    soundStatus.textContent = `Prayer time: ${autoRemainingSeconds}s before next step.`;
    updateLivePrayerPanel();
  }, 1000);
};

const startDotsAnimation = () => {
  if (dotsTimerId || !liveDots) {
    return;
  }
  dotsTimerId = setInterval(() => {
    if (lessMotion.matches) return;
    dotsFrame = (dotsFrame % 3) + 1;
    liveDots.textContent = '.'.repeat(dotsFrame);
  }, 500);
};

const stopDotsAnimation = () => {
  if (dotsTimerId) {
    clearInterval(dotsTimerId);
    dotsTimerId = null;
  }
  dotsFrame = 0;
  if (liveDots) {
    liveDots.textContent = '.';
  }
};

const navigateToKey = mysteryKey => {
  const url = new URL(mysteryUrl(mysteryKey), window.location.href);
  const autoMode = autoPrayerVoiceEnabled || Boolean(rosarySession?.autoPrayer);
  const lang = getActiveLang();
  if (lang) {
    url.searchParams.set('lang', lang);
  }
  if (autoMode) {
    url.searchParams.set('auto', '1');
  }
  window.location.href = url.toString();
};

const navigateMystery = index => {
  const clamped = Math.max(0, Math.min(index, orderedKeys.length - 1));
  navigateToKey(orderedKeys[clamped]);
};

const nextStage = () => {
  clearAutoCountdown();
  stopVoice();
  if (stageIndex < stages.length - 1) {
    stageIndex += 1;
    render(true);
    if (hasUserStartedPlayback) {
      playVoice();
    }
    return;
  }
  stopAutoTimer();
  if (rosarySession?.active && Array.isArray(rosarySession.sequence) && rosarySession.sequence.length) {
    const currentPos = rosarySession.sequence.indexOf(key);
    if (currentPos >= 0 && currentPos < rosarySession.sequence.length - 1) {
      const nextKey = rosarySession.sequence[currentPos + 1];
      rosarySession = { ...rosarySession, currentKey: nextKey };
      writeRosarySession(rosarySession);
      navigateToKey(nextKey);
      return;
    }
    clearRosarySession();
    rosarySession = null;
    window.location.href = `${basePath}rosary-visual-guide`;
    return;
  }
  navigateMystery((activeIndex + 1) % orderedKeys.length);
};

prevButton.addEventListener('click', () => {
  clearAutoCountdown();
  stopVoice();
  if (stageIndex > 0) {
    stageIndex -= 1;
    render(true);
    if (hasUserStartedPlayback) {
      playVoice();
    }
  }
});

nextButton.addEventListener('click', nextStage);
pauseButton.addEventListener('click', () => {
  playbackStartedViaVoiceButton = true;
  togglePauseVoice();
});

if (prevMysteryButton) {
  prevMysteryButton.addEventListener('click', () => navigateMystery(activeIndex - 1));
}
if (nextMysteryButton) {
  nextMysteryButton.addEventListener('click', () => navigateMystery(activeIndex + 1));
}
if (mysteryPicker) {
  Object.entries(mysterySets).forEach(([setKey, setItems]) => {
    const group = document.createElement('optgroup');
    group.label = mysterySetLabel[setKey] || setKey;

    const introOption = document.createElement('option');
    introOption.value = `intro:${setKey}`;
    introOption.textContent = `Intro Prayers (${mysterySetLabel[setKey] || setKey})`;
    if (initialStage === 'intro' && setKey === currentSet) {
      introOption.selected = true;
    }
    group.appendChild(introOption);

    setItems.forEach(mysteryKey => {
      const option = document.createElement('option');
      option.value = mysteryKey;
      option.textContent = mysteries[mysteryKey]?.title || mysteryKey;
      if (mysteryKey === key && initialStage !== 'intro' && initialStage !== 'end') {
        option.selected = true;
      }
      group.appendChild(option);
    });

    const endOption = document.createElement('option');
    endOption.value = `end:${setKey}`;
    endOption.textContent = `End Prayers (${mysterySetLabel[setKey] || setKey})`;
    if (initialStage === 'end' && setKey === currentSet) {
      endOption.selected = true;
    }
    group.appendChild(endOption);

    mysteryPicker.appendChild(group);
  });
  mysteryPicker.addEventListener('change', () => {
    const selected = mysteryPicker.value;
    if (selected.startsWith('intro:')) {
      const setName = selected.split(':')[1];
      startSetSession(setName, 'intro');
      return;
    }
    if (selected.startsWith('end:')) {
      const setName = selected.split(':')[1];
      const setItems = mysterySets[setName] || [];
      const lastKey = setItems[setItems.length - 1];
      if (lastKey) {
        const url = new URL(mysteryUrl(lastKey), window.location.href);
        const lang = getActiveLang();
        if (lang) {
          url.searchParams.set('lang', lang);
        }
        url.searchParams.set('stage', 'end');
        window.location.href = url.toString();
      }
      return;
    }
    navigateMystery(orderedKeys.indexOf(selected));
  });
}

const startSetSession = (setName, startStage = null) => {
  const sequence = mysterySets[setName] || [];
  if (!sequence.length) {
    return;
  }
  const first = sequence[0];
  rosarySession = {
    active: true,
    set: setName,
    sequence,
    currentKey: first,
    autoPrayer: true,
    startedAt: Date.now()
  };
  writeRosarySession(rosarySession);
  autoPrayerVoiceEnabled = true;
  if (autoPrayerToggle) {
    autoPrayerToggle.checked = true;
    autoPrayerToggle.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (startStage === 'intro') {
    const url = new URL(mysteryUrl(first), window.location.href);
    const lang = getActiveLang();
    if (lang) {
      url.searchParams.set('lang', lang);
    }
    url.searchParams.set('stage', 'intro');
    window.location.href = url.toString();
    return;
  }
  navigateToKey(first);
};

window.RosaryNarrationController = {
  play: () => playVoice({ userInitiated: true }),
  togglePause: togglePauseVoice,
  stop: () => {
    if (autoRunning) stopAutoTimer();
    stopVoice();
    soundStatus.textContent = TO_BEGIN;
    updateVoiceButtonLabel();
    updateStartGuidedAudioButton();
    syncGlobalAudioContext({ mode: activeNarrationMode, playing: false, paused: false, completed: false });
  },
  next: nextStage,
  previous: () => {
    if (stageIndex > 0) {
      stopVoice();
      stageIndex -= 1;
      render();
      if (hasUserStartedPlayback) {
        playVoice();
      }
    }
  }
};

if (startGuidedAudioButton) {
  startGuidedAudioButton.addEventListener('click', () => {
    playbackStartedViaVoiceButton = false;
    togglePauseVoice();
  });
}

let ambientContext;
let ambientNodes = [];
let ambientOn = false;

const makeAmbient = () => {
  if (ambientContext) {
    return;
  }

  ambientContext = new AudioContext();
  const master = ambientContext.createGain();
  master.gain.value = 0.04;
  master.connect(ambientContext.destination);

  const freqs = [130.81, 196, 261.63, 392];
  freqs.forEach((freq, i) => {
    const osc = ambientContext.createOscillator();
    const gain = ambientContext.createGain();
    osc.type = i === 0 ? 'sine' : 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = i === 0 ? 0.03 : 0.012;
    osc.connect(gain);
    gain.connect(master);
    osc.start();
    ambientNodes.push({ gain });
  });
};

const toggleAmbient = async () => {
  makeAmbient();
  if (ambientContext.state === 'suspended') {
    await ambientContext.resume();
  }

  ambientOn = !ambientOn;
  churchMusicEnabled = ambientOn;
  if (churchMusicToggle) {
    churchMusicToggle.checked = churchMusicEnabled;
  }
  ambientNodes.forEach(({ gain }, i) => {
    gain.gain.setTargetAtTime(ambientOn ? (i === 0 ? 0.03 : 0.012) : 0, ambientContext.currentTime, 0.35);
  });

  soundButton.textContent = `Church Music: ${ambientOn ? 'On' : 'Off'}`;
  if (ambientOn) {
    soundStatus.textContent = 'Church background music is on.';
  } else {
    soundStatus.textContent = 'Church background music is off.';
  }
};

soundButton.addEventListener('click', toggleAmbient);

if (autoPrayerToggle) {
  autoPrayerToggle.addEventListener('change', () => {
    autoPrayerVoiceEnabled = autoPrayerToggle.checked;
    if (rosarySession?.active) {
      rosarySession = { ...rosarySession, autoPrayer: autoPrayerVoiceEnabled };
      writeRosarySession(rosarySession);
    }
    if (autoPrayerVoiceEnabled && autoRunning) {
      stopAutoTimer();
    }
    soundStatus.textContent = autoPrayerVoiceEnabled
      ? 'Auto Prayer Sequence is on. The flow will continue automatically.'
      : 'Auto Prayer Sequence is off. Press Next when ready.';
    syncGlobalAudioContext({ autoPrayerVoiceEnabled });
    // Switched on when the words of the step are over it goes on from there: with the prayers of the step, then with the next one.
    if (!autoPrayerVoiceEnabled || !hasUserStartedPlayback || playbackPending || resting || voiceNow()) return;
    if (prayersSaid) rest(nextStage);
    else if (clipAudio?.ended || clipAudio?.error) speakPrayerSequence(prayerSequenceForStage(stageIndex), prayersOver);
  });
}

if (churchMusicToggle) {
  churchMusicToggle.addEventListener('change', () => {
    if (churchMusicToggle.checked !== ambientOn) {
      toggleAmbient();
    }
  });
}

const studioPath = `${basePath}audio/${key}.mp3`;
studioAudio.src = studioPath;
studioPlayButton.hidden = true;

studioPlayButton.addEventListener('click', async () => {
  if (studioAudio.paused) {
    try {
      await studioAudio.play();
      studioPlayButton.textContent = 'Pause Studio Track';
    } catch (_) {
      studioPlayButton.hidden = true;
    }
    return;
  }
  studioAudio.pause();
  studioPlayButton.textContent = 'Play Studio Track';
});
studioAudio.addEventListener('ended', () => {
  studioPlayButton.textContent = 'Play Studio Track';
});
studioAudio.addEventListener('error', () => {
  studioPlayButton.hidden = true;
});
studioAudio.addEventListener('loadedmetadata', () => {
  studioPlayButton.hidden = false;
});

const stopAutoTimer = () => {
  clearAutoCountdown();
  autoRunning = false;
  autoTimerToggle.textContent = 'Start Auto';
  autoTimerToggle.classList.remove('is-active');
  stopDotsAnimation();
  updateLivePrayerPanel();
};

const updateAutoTimerButton = () => {
  const seconds = Number(autoTimerSeconds.value || 0);
  if (autoRunning && seconds) { // Other seconds count at once.
    if (autoTimerId) startAutoCountdown(stageIndex);
    autoTimerToggle.textContent = `Auto: ${seconds}s`;
    return;
  }
  if (autoRunning) {
    stopAutoTimer();
    soundStatus.textContent = TIMER_OFF;
  }
  autoTimerToggle.disabled = !seconds;
  autoTimerToggle.textContent = 'Start Auto';
};

// The older part of styles.css lets this button pulse while the timer runs. Beside a prayer nothing pulses.
autoTimerToggle.style.animation = 'none';
autoTimerSeconds.addEventListener('change', updateAutoTimerButton);
updateAutoTimerButton();

autoTimerToggle.addEventListener('click', () => {
  if (autoPrayerVoiceEnabled && autoPrayerToggle) {
    autoPrayerToggle.checked = false;
    autoPrayerToggle.dispatchEvent(new Event('change', { bubbles: true }));
    soundStatus.textContent = 'Auto Prayer turned off. Hands-free timer is now active.';
  }

  const seconds = Number(autoTimerSeconds.value || 0);

  if (autoRunning) {
    stopAutoTimer();
    soundStatus.textContent = TIMER_OFF;
    return;
  }

  if (!seconds) {
    soundStatus.textContent = TIMER_OFF;
    return;
  }

  autoRunning = true;
  autoTimerDuration = seconds;
  autoRemainingSeconds = 0;
  autoTimerToggle.textContent = `Auto: ${seconds}s`;
  autoTimerToggle.classList.add('is-active');
  soundStatus.textContent = `Auto timer enabled (${seconds}s). Countdown starts after narration ends.`;
  startDotsAnimation();
  updateLivePrayerPanel();
  // The seconds run after the voice has ended. If none sounds nothing would ever end: then the prayer begins with the timer.
  if (playbackPending || resting) return;
  const voice = voiceNow();
  if (voice ? voice.paused : !clipAudio?.ended) startPrayerButton.click();
  else startAutoCountdown(stageIndex);
});
// A recording ends with its page. The player on the next page would count on as if it still sounded.
window.addEventListener('pagehide', () => {
  if (hasUserStartedPlayback) syncGlobalAudioContext({ mode: 'prerendered', playing: false, paused: false, completed: false });
});
// Coming back, the browser puts the last choice into the list, although this page is another mystery.
const ownChoice = mysteryPicker?.value;
window.addEventListener('pageshow', () => {
  if (mysteryPicker) mysteryPicker.value = ownChoice;
  updateVoiceButtonLabel();
  updateStartGuidedAudioButton();
});

render();
renderMysteryTextCompanion();
window.dispatchEvent(new CustomEvent('sc:content-updated'));
soundButton.textContent = 'Church Music: Off';
updateVoiceButtonLabel();
updateStartGuidedAudioButton();
ensureClipPlayers();
loadClipManifest()
  .finally(() => {
    soundStatus.textContent = TO_BEGIN;
    updateStartGuidedAudioButton();
    initRebuildTrackList();
  });

/* ---------- Decade track list (rosary rebuild rail, PR #666 preview) ----------
   Ported from the visual lane's SCMedTracks module (ui-mystery-tracklist patch)
   and wired to the CURRENT page: mounts after the meditation card, feeds from
   the rebuild manifest for status:live decades only, and adds the dimmed
   library prayer rows so the list shows the real narration -> prayer
   interleave. Taps fire a cancelable med:select; this page cancels it and does
   a direct stage-jump (the Next/Previous stepping fallback is not used).
   The look of the rows is inlined here, in the colors of the site's palette; the
   place of the list in the dark room is in styles.css. Nothing in it moves by
   itself: people pray beside it. */
const RB_TRACK_CSS = `
.med-tracks-head{display:flex;align-items:baseline;justify-content:space-between;gap:.2rem 1rem;flex-wrap:wrap;padding-top:1.4rem;border-top:1px solid rgba(211,178,110,.28)}
.med-tracks-head h2{margin:0;color:#fff7e3;font-size:1.6rem;line-height:1.15}
.med-tracks-meta{margin:0;color:#ddd0bd;font-size:.8rem;letter-spacing:.06em;text-transform:uppercase}
.med-tracks-now{margin:.4rem 0 .5rem;min-height:1.4em;font-style:italic;color:#d3b26e}
.med-tracks-bar{height:3px;border-radius:99px;background:rgba(255,247,227,.12);overflow:hidden;margin-bottom:.5rem}
.med-tracks-bar i{display:block;height:100%;width:100%;transform-origin:left;transform:scaleX(var(--med-progress,0));background:linear-gradient(90deg,#a98a66,#d3b26e)}
.med-tracklist{container-type:inline-size;list-style:none;margin:0;padding:0;display:grid;column-gap:2.4rem;grid-template-columns:repeat(auto-fill,minmax(min(100%,19rem),1fr))}
.med-track{display:grid;grid-template-columns:1.8rem minmax(0,1fr) auto;align-items:center;gap:.8rem;width:100%;min-height:50px;padding:.35rem .6rem .35rem .3rem;text-align:start;cursor:pointer;
  color:#f3ede3;background:none;border:0;border-bottom:1px solid rgba(211,178,110,.2);border-radius:0;font:inherit;font-size:.95rem}
@media (hover:hover) and (pointer:fine){.med-track:hover{background:rgba(255,247,227,.06)}}
.med-track-n::before{content:attr(data-n)}
.med-track-n{color:#ddd0bd;font-variant-numeric:tabular-nums;text-align:end;font-size:.82rem}
.med-track-title{overflow-wrap:break-word;line-height:1.3}
.med-track-tag{display:block;font-size:.74rem;letter-spacing:.05em;text-transform:uppercase;color:#ddd0bd;font-style:normal}
.med-track-dur{color:#ddd0bd;font-variant-numeric:tabular-nums;font-size:.82rem}
.med-track-n,.med-track-bars{grid-column:1;grid-row:1}
.med-track-title{grid-column:2;grid-row:1}.med-track-dur{grid-column:3;grid-row:1}
.med-track-bars{display:none;align-items:flex-end;justify-content:flex-end;gap:2px;height:14px}
.med-track-bars i{width:3px;height:45%;border-radius:2px;background:#d3b26e}
.is-playing .med-track-bars i{height:70%}.is-playing .med-track-bars i:nth-child(2){height:100%}
.med-track.rb-prayer{color:#ddd0bd}
.med-track.rb-prayer .med-track-title{font-style:italic}
.is-current .med-track{color:#fff7e3;background:rgba(211,178,110,.18);border-bottom-color:#d3b26e}
.is-current .med-track-n{display:none}.is-current .med-track-bars{display:flex}
.is-current .med-track-title{font-weight:600}
@container (max-width:16rem){.med-track{grid-template-columns:auto minmax(0,1fr);gap:.1rem .7rem}.med-track-dur{grid-column:2;grid-row:2}}
`;
let rbTrackMount = null;
let rbTrackRows = [];
let rbTrackLive = false;
const rbFmt = sec => {
  sec = Math.round(sec || 0);
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};
const rbStageNow = () => {
  const m = /(\d+)\s+of\s+\d+/i.exec(stepCounter.textContent || '');
  return m ? parseInt(m[1], 10) - 1 : -1;
};
const rbMarkTracks = () => {
  if (!rbTrackRows.length) return;
  const cur = rbStageNow();
  const playing = resting || hasActiveNarration();
  rbTrackRows.forEach(row => {
    const on = row.stage === cur;
    row.li.classList.toggle('is-current', on);
    row.li.classList.toggle('is-playing', on && playing);
    row.li.classList.toggle('is-played', !row.prayer && row.stage < cur);
    if (on) row.btn.setAttribute('aria-current', 'true');
    else row.btn.removeAttribute('aria-current');
  });
  if (rbTrackMount) {
    const ix = rbTrackRows.findIndex(row => row.stage === cur);
    const total = rbTrackRows.filter(row => !row.prayer).length;
    const done = rbTrackRows.filter(row => !row.prayer && row.stage < cur).length + (ix >= 0 ? 1 : 0);
    rbTrackMount.style.setProperty('--med-progress', total ? done / total : 0);
    const np = rbTrackMount.querySelector('[data-med-now]');
    if (np) np.textContent = ix < 0 ? '' : `${playing ? 'Now playing' : 'Selected'} - ${rbTrackRows[ix].title}`;
  }
};
const rbRenderTracks = tracks => {
  if (!tracks || !tracks.length) return;
  const host = document.querySelector('article.meditation-content') || document.querySelector('.meditation-content');
  if (!host) return;
  if (!document.getElementById('rb-track-styles')) {
    const style = document.createElement('style');
    style.id = 'rb-track-styles';
    style.textContent = RB_TRACK_CSS;
    document.head.appendChild(style);
  }
  if (rbTrackMount) {
    roomWatch?.unobserve(rbTrackMount);
    roomUnderBar.delete(rbTrackMount);
    rbTrackMount.remove();
  }
  rbTrackMount = document.createElement('section');
  rbTrackMount.className = 'med-tracks';
  rbTrackMount.setAttribute('aria-labelledby', 'med-tracks-h');
  let total = tracks.reduce((acc, t) => acc + (t.duration_sec || 0), 0);
  rbTrackMount.innerHTML = `<div class="med-tracks-head"><h2 id="med-tracks-h">In this decade</h2><p class="med-tracks-meta">${tracks.length} clips - ${rbFmt(total)}</p></div>` +
    '<p class="med-tracks-now" data-med-now aria-live="polite"></p><div class="med-tracks-bar" aria-hidden="true"><i></i></div><ol class="med-tracklist"></ol>';
  const ol = rbTrackMount.querySelector('ol');
  rbTrackRows = [];
  const prayerDurEls = {};
  tracks.forEach((t, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `med-track${t.prayer ? ' rb-prayer' : ''}`;
    b.innerHTML = `<span class="med-track-n" aria-hidden="true" data-n="${i + 1}"></span><span class="med-track-bars" aria-hidden="true"><i></i><i></i><i></i></span><span class="med-track-title"></span> <span class="med-track-dur"></span>`;
    const titleEl = b.querySelector('.med-track-title');
    titleEl.textContent = t.title;
    if (t.tag) {
      const tag = document.createElement('span');
      tag.className = 'med-track-tag';
      tag.textContent = t.tag;
      titleEl.append(' ', tag);
    }
    const durEl = b.querySelector('.med-track-dur');
    durEl.textContent = t.duration_sec ? rbFmt(t.duration_sec) : '';
    if (t.prayer && t.prayerKey) {
      (prayerDurEls[t.prayerKey] = prayerDurEls[t.prayerKey] || []).push(durEl);
    }
    // The spoken name holds the words on the button, in their order, so that saying them presses it.
    const nameButton = () => b.setAttribute('aria-label', `Play ${t.title}${t.tag ? ` ${t.tag}` : ''}${durEl.textContent ? `, ${durEl.textContent}` : ''}`);
    nameButton();
    durEl.rename = nameButton;
    b.addEventListener('click', () => {
      const ev = new CustomEvent('med:select', { detail: { stage: t.stage }, cancelable: true });
      document.dispatchEvent(ev);
    });
    li.appendChild(b);
    ol.appendChild(li);
    rbTrackRows.push({ stage: t.stage, title: t.title, prayer: Boolean(t.prayer), li, btn: b });
  });
  host.insertAdjacentElement('afterend', rbTrackMount);
  const meta = rbTrackMount.querySelector('.med-tracks-meta');
  roomWatch?.observe(rbTrackMount);
  Object.entries(prayerDurEls).forEach(([prayerKey, els]) => {
    const clip = prayerAudioPaths[prayerKey];
    if (!clip) return;
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(probe.duration)) {
        els.forEach(el => { el.textContent = rbFmt(probe.duration); el.rename(); });
        total += probe.duration * els.length; // The prayers belong to the decade as well.
        meta.textContent = `${tracks.length} clips - ${rbFmt(total)}`;
      }
    });
    probe.src = normalizeClipPath(clip);
  });
  rbMarkTracks();
};
const initRebuildTrackList = () => {
  if (!rebuildLiveSteps || typeof rebuildLiveSteps !== 'object') return;
  const tracks = [];
  Object.keys(rebuildLiveSteps).sort().forEach(stepKey => {
    const n = parseInt(stepKey.replace('step-', ''), 10);
    if (!Number.isFinite(n)) return;
    const clip = rebuildLiveSteps[stepKey] || {};
    tracks.push({ stage: n, title: clip.clip_title || `Meditation ${n}`, duration_sec: clip.duration_sec || 0 });
    if (n === 2) tracks.push({ stage: 2.5, title: prayerLabels.our_father, tag: RB_TAG_LIBRARY, prayer: true, prayerKey: 'our_father' });
    if (n >= 3 && n <= 12) tracks.push({ stage: n + 0.5, title: `${prayerLabels.hail_mary} ${n - 2}`, tag: RB_TAG_LIBRARY, prayer: true, prayerKey: 'hail_mary' });
    if (n === 13) {
      tracks.push({ stage: 13.5, title: prayerLabels.glory_be, tag: RB_TAG_LIBRARY, prayer: true, prayerKey: 'glory_be' });
      tracks.push({ stage: 13.6, title: prayerLabels.fatima, tag: RB_TAG_LIBRARY, prayer: true, prayerKey: 'fatima' });
    }
  });
  if (!tracks.length) return;
  rbRenderTracks(tracks);
  rbTrackLive = true;
};
document.addEventListener('med:select', ev => {
  if (!rbTrackLive) return;
  ev.preventDefault();
  const raw = Number(ev.detail && ev.detail.stage);
  if (!Number.isFinite(raw)) return;
  const target = Math.max(0, Math.min(stages.length - 1, Math.floor(raw)));
  stopVoice();
  stageIndex = target;
  render(true);
  startGuidedAudioButton.click();
});
new MutationObserver(() => rbMarkTracks()).observe(stepCounter, { childList: true, characterData: true, subtree: true });
setInterval(() => { if (rbTrackRows.length) rbMarkTracks(); }, 500);

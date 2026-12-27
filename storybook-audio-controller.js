/* Shared storybook playback controller.
   One owner for recorded clips and device speech across every storybook.

   Guarantees:
   - A single reused media element for recorded clips; the speech engine is a singleton.
   - A generation token invalidates every stale async continuation and terminal handler:
     page turns, channel (voice pack) switches, language switches and navigation can never
     resurrect superseded playback.
   - Explicit teardown before any new start and on pagehide (iOS bfcache-safe; beforeunload
     alone is not).
   - Terminal events are split: natural end -> host completion callback (auto-continue lives
     with the host); error/cancel/interruption -> stop in place, never auto-advance.
   - Device voices are selected scoped to the utterance language, cached from the first
     voiceschanged event so a cold start never builds the first utterance with voice null. */
(function () {
  var VOICE_PREF_KEY = 'storybook_browser_voice_by_lang';
  var voiceCache = [];
  var prefWriteQueue = {};

  function refreshVoices() {
    if (!('speechSynthesis' in window)) return;
    var list = window.speechSynthesis.getVoices() || [];
    if (list.length) voiceCache = list;
  }
  if ('speechSynthesis' in window) {
    refreshVoices();
    // Warm the voice list before the first Play; Chrome populates it asynchronously.
    var prevVoicesChanged = window.speechSynthesis.onvoiceschanged;
    window.speechSynthesis.onvoiceschanged = function (event) {
      refreshVoices();
      if (typeof prevVoicesChanged === 'function') prevVoicesChanged.call(window.speechSynthesis, event);
    };
  }

  function readVoicePrefs() {
    try { return JSON.parse(localStorage.getItem(VOICE_PREF_KEY) || '{}'); } catch (_) { return {}; }
  }
  function rememberVoice(lang, voice) {
    if (!lang || !voice || !voice.name) return;
    var key = (lang || '').toLowerCase();
    if (prefWriteQueue[key] === voice.name) return;
    prefWriteQueue[key] = voice.name;
    try {
      var prefs = readVoicePrefs();
      prefs[key] = { name: voice.name, lang: voice.lang || '' };
      localStorage.setItem(VOICE_PREF_KEY, JSON.stringify(prefs));
    } catch (_) { /* no-op */ }
  }

  // Language-scoped selection: never put a foreign-language voice on the text.
  // Optional lowercase hints come from the host runtime’s existing voice preferences.
  function selectVoice(lang, nameHints) {
    var voices = voiceCache;
    if (!voices.length) return null;
    var wanted = (lang || '').toLowerCase();
    var family = wanted.split('-')[0];
    var prefs = readVoicePrefs();
    var remembered = prefs[wanted] || prefs[family];
    if (remembered && remembered.name) {
      var hit = null;
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].name === remembered.name && (!remembered.lang || voices[i].lang === remembered.lang)) { hit = voices[i]; break; }
      }
      // A remembered choice is honored only inside its own language family.
      if (hit && ((hit.lang || '').toLowerCase().split('-')[0] === family)) return hit;
    }
    var exact = [], fam = [];
    voices.forEach(function (voice) {
      var vlang = (voice.lang || '').toLowerCase().replace('_', '-');
      if (vlang === wanted) exact.push(voice);
      else if (vlang.split('-')[0] === family) fam.push(voice);
    });
    var pool = exact.length ? exact : fam;
    if (!pool.length) return null; // let the engine honor utterance.lang instead of a mismatched voice
    if (family === 'en') {
      var lower = pool.map(function (v) { return (v.name || '').toLowerCase(); });
      var find = function (pred) {
        for (var i = 0; i < pool.length; i++) if (pred(lower[i], pool[i])) return pool[i];
        return null;
      };
      var hints = Array.isArray(nameHints) ? nameHints : [];
      return find(function (n) { return hints.some(function (hint) { return hint && n.indexOf(hint) !== -1; }); })
        || find(function (n, v) { return (v.lang || '').toLowerCase().indexOf('en-gb') === 0 && (n.indexOf('female') !== -1 || n.indexOf('woman') !== -1); })
        || find(function (n, v) { return (v.lang || '').toLowerCase().indexOf('en-gb') === 0; })
        || pool[0];
    }
    return pool[0];
  }

  var voicesWaiters = null;
  function voicesReady(timeoutMs) {
    refreshVoices();
    if (voiceCache.length || !('speechSynthesis' in window)) return Promise.resolve(voiceCache.length > 0);
    if (!voicesWaiters) {
      voicesWaiters = new Promise(resolve => {
        var done = function () { voicesWaiters = null; resolve(voiceCache.length > 0); };
        var timer = setTimeout(done, timeoutMs || 2000);
        var prev = window.speechSynthesis.onvoiceschanged;
        window.speechSynthesis.onvoiceschanged = function (event) {
          refreshVoices();
          if (voiceCache.length) { clearTimeout(timer); done(); }
          if (typeof prev === 'function') prev.call(window.speechSynthesis, event);
        };
      });
    }
    return voicesWaiters;
  }

  function createController(opts) {
    var generation = 0;
    var status = 'idle'; // idle | starting | playing | paused
    var mode = null;     // null | 'clips' | 'speech'
    var clip = null;     // the one reused media element
    var utterance = null;
    var lastError = null;
    var brokenOff = 0;   // when the voice of the device was last stopped in the middle
    var held = null;     // a text that was paused before its first word

    function emit(extra) {
      if (typeof opts.onState === 'function') {
        opts.onState(Object.assign({ status: status, mode: mode, error: lastError }, extra || {}));
      }
    }

    function detachUtterance(u) {
      if (!u) return;
      u.onstart = null; u.onend = null; u.onerror = null;
    }

    function hardStopEngine() {
      held = null;
      if (clip) {
        try { clip.pause(); } catch (_) { /* no-op */ }
        clip.onended = null; clip.onerror = null;
        try { clip.currentTime = 0; } catch (_) { /* no-op */ }
        clip.removeAttribute('src');
        if (typeof clip.load === 'function') { try { clip.load(); } catch (_) { /* no-op */ } }
      }
      if (utterance) { detachUtterance(utterance); utterance = null; }
      if ('speechSynthesis' in window) {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) brokenOff = Date.now();
        try { window.speechSynthesis.cancel(); } catch (_) { /* no-op */ }
      }
    }

    function mediaElement() {
      if (!clip) {
        clip = new Audio();
        clip.preload = 'auto';
      }
      return clip;
    }

    function naturalEnd() {
      if (status === 'idle') return;
      status = 'idle';
      emit({ completed: true });
      if (typeof opts.onNaturalEnd === 'function') opts.onNaturalEnd();
    }

    function fail(reason) {
      // Errors and interruptions stop in place; they never advance the book.
      status = 'idle';
      lastError = reason;
      emit({ error: reason });
      if (typeof opts.onError === 'function') opts.onError(reason);
    }

    function startClip(g, url) {
      var el = mediaElement();
      el.onended = null; el.onerror = null;
      el.src = url;
      el.playbackRate = typeof opts.getPlaybackRate === 'function' ? opts.getPlaybackRate() : 1;
      el.onended = function () { if (g === generation) naturalEnd(); };
      el.onerror = function () { if (g === generation) fail('clip-error'); };
      mode = 'clips';
      status = 'playing';
      lastError = null;
      emit({ startedAt: Date.now() });
      var played = el.play();
      if (played && typeof played.catch === 'function') {
        played.catch(function () { if (g === generation && status === 'playing') fail('clip-play-rejected'); });
      }
    }

    async function startSpeech(g, page) {
      if (!('speechSynthesis' in window)) { fail('speech-unsupported'); return; }
      var hasVoices = await voicesReady(2000);
      if (g !== generation) return; // superseded while the voice list loaded
      if (!hasVoices) { fail('voice-unavailable'); return; }
      var req = opts.speechRequest(page);
      var u = new SpeechSynthesisUtterance(req.text);
      u.rate = req.rate;
      u.pitch = req.pitch;
      u.volume = req.volume;
      u.lang = req.lang;
      u.voice = selectVoice(req.lang, opts.voiceNameHints);
      // A device without a usable voice is ready at once. It has read nothing and must not run through the book.
      var began = Date.now();
      u.onend = function () { if (g !== generation) return; if (Date.now() - began < 1000) fail('speech-silent'); else naturalEnd(); };
      u.onerror = function () { if (g === generation) fail('speech-error'); };
      utterance = u;
      mode = 'speech';
      status = 'playing';
      lastError = null;
      emit({ startedAt: Date.now() });
      // Safari ends a text at once if the one before it was broken off a moment ago.
      var speak = function () {
        if (g !== generation || utterance !== u) return;
        if (status === 'paused') { held = speak; return; } // Paused during the short rest. Safari cannot pause what begins in this moment.
        began = Date.now();
        try {
          window.speechSynthesis.speak(u);
        } catch (_) {
          fail('speech-error');
        }
      };
      var wait = brokenOff + 250 - Date.now();
      if (wait > 0) setTimeout(speak, wait); else speak();
    }

    async function play() {
      var g = ++generation;
      var tokenAtStart = opts.pageToken();
      // Silence the engine now; detached handlers mean nothing here can complete or error into the book.
      hardStopEngine();
      status = 'starting';
      lastError = null;
      var page = opts.getPage();
      if (!page) { status = 'idle'; return; }
      var clipUrl = typeof opts.resolveClipUrl === 'function' ? opts.resolveClipUrl(page) : null;
      var useClip = false;
      if (clipUrl && typeof opts.checkClipAvailability === 'function') {
        try { useClip = await opts.checkClipAvailability(clipUrl); } catch (_) { useClip = false; }
      }
      if (g !== generation) return;              // superseded while the availability probe was in flight
      if (opts.pageToken() !== tokenAtStart) return; // page, language or channel changed under the probe
      if (useClip && clipUrl) startClip(g, clipUrl);
      else startSpeech(g, page);
    }

    function pause() {
      if (status !== 'playing') return;
      if (mode === 'clips' && clip) { try { clip.pause(); } catch (_) { /* no-op */ } }
      if (mode === 'speech' && 'speechSynthesis' in window && window.speechSynthesis.speaking) {
        try { window.speechSynthesis.pause(); } catch (_) { /* no-op */ }
      }
      status = 'paused';
      emit();
    }

    function resume() {
      if (status !== 'paused') return;
      if (mode === 'clips' && clip) {
        var played = clip.play();
        if (played && typeof played.catch === 'function') played.catch(function () { /* stay paused; user can tap again */ });
      }
      if (mode === 'speech' && 'speechSynthesis' in window && window.speechSynthesis.paused) {
        try { window.speechSynthesis.resume(); } catch (_) { /* no-op */ }
      }
      status = 'playing';
      emit();
      if (held) { var begin = held; held = null; begin(); }
    }

    function toggle() {
      if (status === 'playing') pause();
      else if (status === 'paused') resume();
      else play();
    }

    // Live rate change on the single media element; speech keeps its start-of-page rate.
    function setRate(rate) {
      if (mode === 'clips' && clip && typeof rate === 'number' && !Number.isNaN(rate)) {
        clip.playbackRate = rate;
      }
    }

    function stop() {
      generation++;
      hardStopEngine();
      status = 'idle';
      mode = null;
      lastError = null;
      emit();
    }

    // pagehide covers iOS bfcache freezes that beforeunload misses.
    window.addEventListener('pagehide', function teardownOnHide() { stop(); });

    return {
      play: play,
      pause: pause,
      resume: resume,
      toggle: toggle,
      stop: stop,
      setRate: setRate,
      rememberVoice: rememberVoice,
      get status() { return status; },
      get mode() { return mode; },
      get error() { return lastError; }
    };
  }

  window.StorybookAudio = {
    createController: createController,
    selectVoice: selectVoice,
    refreshVoices: refreshVoices
  };
})();

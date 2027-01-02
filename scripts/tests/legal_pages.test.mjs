// The privacy policy says what the site really does. Whoever adds a host, a stored entry, a counted event or a service
// learns here that the policy has to say so too: locales/en/privacy-policy-copy.json. The owner reads such a sentence
// before it is published. A name in a table below without words in the policy needs its reason beside it.
import test from 'node:test';
import { parse } from 'acorn';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const htaccess = read('.htaccess');
// The folders that the server never hands out, read from the rules of the server itself.
const closed = [...htaccess.matchAll(/^RewriteRule \^\(\?:([^)]+)\)\(\?:\/\|\$\) - \[[FG],L\]$/gm)].map(m => new RegExp(`^(?:${m[1]})/`));
const tracked = execFileSync('git', ['ls-files', '-z', '*.html', '*.js', '*.css', '*.ts', '*.sql'], { encoding: 'utf8', maxBuffer: 1 << 28 }).split('\0').filter(Boolean);
const served = tracked.filter(f => !closed.some(rule => rule.test(f)));
const pages = served.filter(f => f.endsWith('.html')).map(f => [f, read(f)]);
const scripts = served.filter(f => f.endsWith('.js') && !/-data\.js$|^same-page-manifest\.js$/.test(f)).map(f => [f, read(f)]);
const words = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const policy = words(read('privacy-policy.html').match(/<main[\s\S]*<\/main>/)[0]);
const said = (name, sentence) => assert.ok(policy.includes(sentence), `${name}: the privacy policy no longer says "${sentence}"`);
const known = (table, name, where) => {
  assert.ok(name in table, `${where} uses ${name}. Say it in the privacy policy and enter it here.`);
  if (table[name]) said(name, table[name]);
};

const HOSTS = {
  'www.googletagmanager.com': 'Google Analytics', '*.google-analytics.com': 'Google Analytics', '*.analytics.google.com': 'Google Analytics',
  'www.youtube-nocookie.com': 'youtube-nocookie.com',
  'www.youtube.com': 'also loads a script from youtube.com', // The Music page asks it once more when a song is pressed.
  'cdn.jsdelivr.net': 'jsDelivr delivers one program file to the pages with letters and forms',
  'alxccoizzksyitxvqhpv.supabase.co': 'Supabase stores letters, feedback, the daily prayer list and accounts',
  'js.hcaptcha.com': 'hCaptcha', '*.hcaptcha.com': 'hCaptcha', 'api.hcaptcha.com': 'hCaptcha',
  'challenges.cloudflare.com': 'Cloudflare Turnstile',
  'aca2dx-ts.myshopify.com': 'The store runs on Shopify', '*.myshopify.com': 'Shopify', '*.shopify.com': 'Shopify', 'cdn.shopify.com': 'pictures from Shopify',
  'api.resend.com': 'Resend delivers the emails', 'api.openai.com': 'OpenAI also receives the text',
  'translate.googleapis.com': '' // Only a leftover in the security rules. No page asks this host.
};
const ownHost = host => /(?:^|\.)marsharbel\.com$/.test(host);

test('every host that a page loads by itself is in the policy', () => {
  assert.ok(closed.length === 2 && pages.length > 600 && scripts.length > 40, `${closed.length} rules, ${pages.length} pages, ${scripts.length} scripts`);
  let seen = 0;
  for (const [file, html] of pages) {
    for (const [tag, name] of html.matchAll(/<(script|iframe|img|source|video|audio|embed|object|input|link)\b[^>]*>/g)) {
      if (name === 'link' && !/rel=["'][^"']*(?:stylesheet|preload|preconnect|dns-prefetch|prefetch|icon|manifest)/.test(tag)) continue;
      for (const [, host] of tag.matchAll(/\s(?:src|srcset|href|data|poster)=["'](?:https?:)?\/\/([^/"'\s]+)/g)) if (!ownHost(host)) { known(HOSTS, host, file); seen++; }
    }
  }
  assert.ok(seen > 100, `only ${seen} foreign addresses found`);
});

test('every host that a script asks, that the security rules allow or that our functions write to is in the policy', () => {
  const asked = new Map();
  for (const [file, code] of scripts) for (const [, host] of code.matchAll(/(?:fetch\(|\.src\s*=|ENDPOINT\s*=|supabaseUrl:|[?:]\s(?=`))\s*[`'"]https:\/\/([a-z0-9.-]+)/g)) asked.set(host, file);
  for (const file of tracked.filter(f => /^supabase\/functions\/.*\.ts$/.test(f))) for (const [, host] of read(file).matchAll(/fetch\([^;]*?'https:\/\/([a-z0-9.-]+)[^']*'(?:\s*:\s*'https:\/\/([a-z0-9.-]+))?/g)) asked.set(host, file);
  for (const [, rules] of htaccess.matchAll(/Content-Security-Policy(?:-Report-Only)? "([^"]+)"/g)) for (const [, host] of rules.matchAll(/(?:https|wss):\/\/([a-z0-9.*-]+)/g)) asked.set(host, '.htaccess');
  for (const host of ['www.googletagmanager.com', 'aca2dx-ts.myshopify.com', 'js.hcaptcha.com', 'challenges.cloudflare.com', 'api.resend.com', 'api.openai.com', 'api.hcaptcha.com']) assert.ok(asked.has(host), `${host} is not found any more: is this test still reading?`);
  for (const [host, file] of asked) if (!ownHost(host)) known(HOSTS, host, file);
  assert.ok(!scripts.some(([, code]) => code.includes('translate.googleapis.com')), 'translate.googleapis.com is used: say it in the policy');
});

test('the spam check and provider list describe sign-in only when enabled', () => {
  said('letter verification', 'We use hCaptcha on the letter submission form and Cloudflare Turnstile on the feedback and daily prayer forms.');
  said('sign-in verification', 'Turnstile also checks account sign-in when it is enabled.');
  said('provider list', 'Cloudflare checks the feedback and daily prayer forms and, when enabled, account sign-in.');
  assert.ok(/submissionCaptchaProvider:\s*['"]hcaptcha['"]/.test(read('testimony-config.js')), 'letter verification provider changed');
  assert.ok(/action === 'submit_testimony' \? [^\n]+ : 'turnstile'/.test(read('testimony-client.js')), 'verify the provider for other forms');
  for (const [file, action] of [
    ['submit-testimony.js', 'submit_testimony'], ['daily-prayer.js', 'subscribe_prayer'],
    ['feedback.js', 'submit_feedback'], ['account.js', 'login']
  ]) {
    assert.ok(new RegExp("await captcha\\([^\\n]+, '" + action + "'\\)").test(read(file)), file + ' changed its verification action');
  }
  const account = read('account.js');
  const pause = account.indexOf('!config.accountsEnabled');
  assert.ok(pause >= 0 && pause < account.indexOf('await captcha('), 'check the account switch before loading verification');
});

test('the fonts come from our own server', () => {
  said('fonts', 'The fonts of this site come from our own server');
  for (const file of served.filter(f => f.endsWith('.css'))) assert.doesNotMatch(read(file).replace(/\/\*[\s\S]*?\*\//g, ''), /(?:@import|url\()\s*["']?(?:https?:)?\/\//, file);
  for (const [file, html] of pages) assert.doesNotMatch(html, /fonts\.(?:googleapis|gstatic)\.com/, file);
  for (const file of ['privacy-policy.html', 'terms-of-service.html']) assert.ok(!read(file).includes('Google Fonts'), file);
});

const TOTE_ENTRIES = {
  cartId: 'the number of your cart at Shopify', storeTote: 'the pieces in your tote', storeToteWaits: 'the pieces in your tote', storeCheckout: 'the number of your cart at Shopify',
  'storePiece:': 'the pieces in your tote', storeTote2: 'the pieces in your tote', 'storeOrder:': 'the number of your cart at Shopify', // One entry for each piece, one for each cart.
};
const ENTRIES = {
  scStill: 'your choice to stop moving scenes until you start them again',
  scPrayerWell: 'the prayer you finished last, so that the well can answer with a blessing; it is deleted when you close the tab',
  sc_lang_pref: 'your language', sc_last_explicit_language: 'your language', 'sc-search-recent': 'your last five searches',
  storybook_last_page: 'in the children’s books: your page', storybook_voice_pack_: 'the reading voice', storybook_voice_pack_explicit_: 'the reading voice',
  storybook_browser_voice_by_lang: 'the reading voice', storybook_auto_continue: 'and your settings', storybook_reader_mode: 'and your settings',
  rosary_full_session: 'in the Rosary and the audio player: where you stopped', rosary_audio_context: 'where you stopped', rosary_audio_voice_pref: 'your settings',
  rosary_audio_dock_state: 'your settings', rosary_audio_dock_position: 'the place of the player',
  ...TOTE_ENTRIES,
  saint_charbel_letter_draft: 'the draft you type on the homepage or the letter form',
  saint_charbel_letter_draft_language: 'the language you chose for that letter',
  saint_charbel_letter_sent: 'a marker that the letter was sent',
  'vg-place': 'your place on the homepage', rosary_step: 'your step in the Rosary',
  'st-charbel-pwa-': 'copies of pages, pictures and other files that you have opened',
  'sc-moderator-session': '', 'sc-moderator-remember': '' // The sign-in of the owner on his own page.
};

const NOT_KEPT = ['loadingAudio']; // The name of a sentence in the Rosary reader. It looks like the name of an entry.

// A JavaScript minifier can inline a new key or rename its variable. Check calls before minification,
// then compare the actual string declarations in both files. Cart keys never lose a version suffix.
const toteConstants = new Set(['PIECE', 'ORDER', 'NEW', 'COPY', 'KEY', 'WAITS', 'GONE']);
const toteAccess = new Set(['getItem', 'setItem', 'removeItem', 'stored', 'there', 'read', 'write',
  'put', 'keep', 'defer', 'drop', 'names', 'order']);

function cartNames(code, source) {
  const names = new Set();
  function visit(node) {
    if (node.type === 'VariableDeclarator' && node.init?.type === 'Literal' && typeof node.init.value === 'string') {
      // The only other string constant is the prefix of a Shopify cart ID.
      if (node.init.value !== 'gid://shopify/Cart/') {
        if (source) assert.ok(toteConstants.has(node.id.name), 'Review cart storage names in ' + node.id.name);
        names.add(node.init.value);
      }
    }
    if (source && node.type === 'CallExpression') {
      const fn = node.callee;
      const name = fn.name ?? (fn.computed ? fn.property?.value : fn.property?.name);
      if (toteAccess.has(name)) {
        const key = node.arguments[0];
        let prefix = key;
        while (prefix?.type === 'BinaryExpression' && prefix.operator === '+') prefix = prefix.left;
        // Only the piece and order prefixes take a suffix. The three lower-case names
        // pass an existing piece or order through a loop or a storage helper.
        const allowed = prefix?.type === 'Identifier' && (prefix === key
          ? toteConstants.has(key.name) || ['at', 'key', 'k'].includes(key.name)
          : ['PIECE', 'ORDER'].includes(prefix.name));
        assert.ok(allowed, 'Review cart storage argument in ' + code.slice(node.start, node.end));
      }
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach(item => { if (item?.type) visit(item); });
      else if (child?.type) visit(child);
    }
  }
  visit(parse(code, { ecmaVersion: 'latest' }));
  return names;
}

function toteKeys(source, bundle) {
  const names = cartNames(source, true);
  assert.deepEqual(names, new Set(Object.keys(TOTE_ENTRIES)), 'Review changes to cart storage names against the privacy policy');
  const assigned = cartNames(bundle, false);
  for (const name of names) assert.ok(assigned.has(name), `The cart download is missing ${name}`);
  for (const name of assigned) assert.ok(names.has(name), `Review the cart assignment ${name} for browser storage`);
  return names;
}

test('the cart storage check catches a missing, renamed or extra entry even after minification', () => {
  const source = read('scripts/store-tote.src.js'), bundle = read('store-tote.js');
  assert.throws(() => toteKeys(source.replace("PIECE = 'storePiece:'", "renamed = 'storePiece:'"), bundle), /storage names/);
  assert.throws(() => toteKeys(source.replace('storeOrder:', 'otherOrder:'), bundle.replaceAll('storeOrder:', 'otherOrder:')), /storage names/);
  assert.throws(() => toteKeys(source + "\nlocalStorage.setItem('unlisted', '1');", bundle), /storage argument/);
  assert.throws(() => toteKeys(source, bundle.replaceAll('"storeTote2"', '"anotherName"')), /storeTote2/);
  assert.throws(() => toteKeys(source, bundle + 'const x="unlisted"; localStorage.setItem(x, "1");'), /unlisted/);
  for (const edit of ["write('unlisted', '1')", "put('unlisted', 1)", "const nextKey = 'unlisted'; write(nextKey, '1')",
                      "localStorage.setItem('storeTotev2', '1')", "write(COPY + 'v2', '1')"]) {
    const changed = source.replace('return { load, lines,', edit + '; return { load, lines,');
    assert.notEqual(changed, source);
    assert.throws(() => toteKeys(changed, bundle), /storage (names|argument)/, edit);
  }
});

test('every entry that the site keeps in a browser is in the policy', () => {
  const found = new Set();
  for (const [file, code] of [...scripts, ...pages.filter(([, html]) => /(?:local|session)Storage\./.test(html))]) {
    if (file === 'store-tote.js') assert.match(code, /\blocalStorage\b/, 'Review how the cart is kept in the browser');
    if (!/(?:local|session)Storage\b|caches\.open|indexedDB|document\.cookie/.test(code)) continue;
    assert.doesNotMatch(code, /indexedDB|document\.cookie|cookieStore/, `${file} begins to keep cookies or a database of our own`);
    const keys = [
      /\b(?:get|set|remove)Item\(\s*['"`]([^'"`$]+)/g,
      /\b(?:local|session)Storage\.(?!(?:getItem|setItem|removeItem|key|clear|length)\b)(\w+)/g, // localStorage.scStill is an entry too.
      /\b(?:[A-Z_]*KEY|RK|MEMO|WAITS|GONE|PIECE|ORDER|NEW|COPY|CACHE_NAME|key|preference|entry)\s*=(?![=>])\s*(?:[^;,\n]*?\?\s*)?['"`]([^'"`$]+)/g
    ].flatMap(find => [...code.matchAll(find)].map(m => file === 'store-tote.js' ? m[1] : m[1].replace(/v\d+$/, '')));
    if (file === 'store-tote.js') {
      // Only read the original identifiers after proving that this is the exact build shipped to visitors.
      execFileSync(process.execPath, ['scripts/build-store-tote.mjs', '--check']);
      keys.push(...toteKeys(read('scripts/store-tote.src.js'), code));
    }
    if (file === 'letter-draft.js') {
      const base = code.match(/const key = '([^']+)'/)[1];
      const suffix = code.match(/const languageKey = key \+ '([^']+)'/)[1];
      assert.match(code, /sessionStorage\.setItem\(languageKey,/);
      keys.push(base + suffix);
    }
    assert.ok(keys.length, `${file} keeps something under a name that this test cannot read`);
    for (const key of keys) {
      if (NOT_KEPT.includes(key)) continue;
      if (file === 'assets/vendor/supabase-js-2.57.4.umd.js' && key === 'supabase.gotrue-js.locks.debug') {
        // The library reads an optional developer switch. It never sets this key.
        assert.match(code, /localStorage\.getItem\("supabase\.gotrue-js\.locks\.debug"\)/);
        assert.equal(code.split(key).length, 2);
        continue;
      }
      known(ENTRIES, key, file);
      found.add(key);
    }
  }
  assert.deepEqual(Object.keys(ENTRIES).filter(key => !found.has(key)), [], 'the policy speaks of entries that no script makes any more');
});

const COUNTED = {
  daily_prayer_signup: 'signed up for the daily prayer', testimony_submit: 'sent a letter', share: 'shared a page', outbound_youtube: 'which links to other websites you press', outbound_shopify: 'which links to other websites you press', calendar_download: 'which files you download',
  view_item_list: 'in the store, which pieces you look at', view_item: 'in the store, which pieces you look at',
  add_to_cart: 'what you put into the tote', remove_from_cart: 'what you put into the tote', view_cart: 'what you put into the tote', begin_checkout: 'what you put into the tote'
};

test('the cookies and the events of the visit statistics are in the policy', () => {
  const source = read('analytics-init.js'), id = source.match(/gtag\('config', 'G-([A-Z0-9]+)'/)[1];
  said('statistics', `Two cookies, _ga and _ga_${id},`);
  const names = [...source.match(/!\[([^\]]+)\]\.includes\(name\)/)[1].matchAll(/'(\w+)'/g), ...read('store.js').matchAll(/\bcount\('(\w+)'/g)].map(m => m[1]);
  assert.match(source, /privateLink\(location\.href\) \|\| privateLink\(document\.referrer\)/);
  said('statistics', 'a personal sign-in or subscription token');
  said('offline', 'keeps these personal links and the letter form out of its offline cache');
  assert.ok(names.length > 7, String(names));
  names.forEach(name => known(COUNTED, name, 'the visit statistics'));
});

// Google's tag fetches a script from youtube.com wherever a player can be steered by scripts, and with it come YouTube's own cookies.
test('YouTube sets its own cookies on the pages that the policy names, and nowhere else', () => {
  said('youtube', 'On our Videos and Music pages, Google Analytics also loads a script from youtube.com');
  const steered = pages.filter(([, html]) => /enablejsapi|video-playback\.js/.test(html));
  assert.ok(steered.length > 5);
  for (const [file, html] of steered) {
    assert.match(file, /^(?:[a-zA-Z-]+\/)?(?:videos|music)\.html$/, `${file} steers a YouTube player: YouTube's cookies come before anybody presses play`);
    assert.doesNotMatch(html, /no YouTube cookies/i, `${file} promises that YouTube sets no cookies`);
  }
});

test('nothing is deleted by itself that the policy says is deleted by hand', () => {
  const sql = tracked.filter(f => /^supabase\/migrations\/.*\.sql$/.test(f)).map(read).join('\n');
  const unsubscribe = sql.match(/function public\.prayer_unsubscribe[\s\S]*?end \$\$;/)[0];
  said('unsubscribe', 'your address stays on the list, marked as unsubscribed');
  assert.ok(/set status='unsubscribed'/.test(unsubscribe) && !/\bdelete\b/i.test(unsubscribe), 'unsubscribing now does something else than the policy says');
  said('letters', 'stay private until we delete them by hand');
  said('feedback', 'Messages are kept at Supabase until we delete them by hand');
  assert.doesNotMatch(sql.replace(/^\s*--.*$/gm, ''), /cron\.schedule\([^;]*(?:purge|delete)/i, 'a timetable deletes something: say so in the policy');
});

test('the three pages carry one date each, and their titles have room', () => {
  for (const file of ['privacy-policy.html', 'terms-of-service.html', 'accessibility.html']) {
    const html = read(file), dates = [...words(html).matchAll(/Last updated ([A-Z][a-z]+ \d{1,2}, \d{4})/g)].map(m => m[1]);
    assert.equal(dates.length, 2, `${file}: once at the top, once at the end`);
    assert.equal(dates[0], dates[1], file);
    // "marsharbel.co" and "m" stood on two lines of the great title.
    const title = words(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]).trim();
    assert.ok(title.split(' ').every(word => word.length < 14), `${file}: a word of the title breaks on a phone: ${title}`);
    // Two cards in one plain section touch each other: the second title stood on the last line of the list above.
    for (const [section] of html.matchAll(/<section class="section[^"]*">[\s\S]*?<\/section>/g)) assert.ok(section.includes('grid-2') || section.split('<article').length === 2, `${file}: two cards without a gap`);
  }
});

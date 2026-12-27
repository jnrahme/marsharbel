/* Site search core: folding, scoring, snippets. No DOM. Used by search.js in the browser and by node tests.
   Index rows are [url, title, description, headings, body, priority]. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SCSearchCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var EXTRA = { 'ß': 'ss', 'ł': 'l', 'đ': 'd', 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ı': 'i' };
  var ARABIC_MAP = { 'إ': 'ا', 'أ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي' };
  var STRIP = /[\u0300-\u036f\u064b-\u065f\u0670\u0640\u200c\u200d\u00ad]/;

  // Fold one string to a comparable form. When withMap is true also return the
  // original index of every folded char, so snippets can highlight original text.
  function fold(input, withMap) {
    var s = String(input == null ? '' : input);
    var out = '';
    var map = withMap ? [] : null;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (STRIP.test(c)) continue;
      var d = c.length === 1 && c.charCodeAt(0) > 127 ? c.normalize('NFD') : c;
      // Precomposed letters fold to their base letter. Standalone Indic and Thai
      // signs are separate characters and are kept as written.
      if (d.length > 1) d = d.charAt(0);
      d = d.toLowerCase();
      if (EXTRA[d]) d = EXTRA[d];
      else if (ARABIC_MAP[d]) d = ARABIC_MAP[d];
      out += d;
      if (map) for (var k = 0; k < d.length; k++) map.push(i);
    }
    return withMap ? { s: out, map: map } : out;
  }

  function tokens(query) {
    var q = fold(query);
    var m = q.match(/[\p{L}\p{N}\p{M}]+/gu) || [];
    var seen = Object.create(null);
    return m.filter(function (t) { if (seen[t]) return false; seen[t] = 1; return true; });
  }

  var HAN = /[\u3400-\u9fff]/;
  function minLen(t) { return HAN.test(t) || /[\u0e00-\u0e7f]/.test(t) ? 1 : 2; }

  function wordStart(hay, idx) {
    if (idx === 0) return true;
    return !/[\p{L}\p{N}\p{M}]/u.test(hay.charAt(idx - 1));
  }

  function wordEnd(hay, idx, len) {
    var e = idx + len;
    return e >= hay.length || !/[\p{L}\p{N}\p{M}]/u.test(hay.charAt(e));
  }

  // One-edit tolerance on title words, for tokens of 5+ letters.
  function oneEdit(a, b) {
    if (a === b) return true;
    var la = a.length, lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    var i = 0;
    while (i < la && i < lb && a.charAt(i) === b.charAt(i)) i++;
    if (la === lb) {
      if (a.slice(i + 1) === b.slice(i + 1)) return true;
      return a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i) && a.slice(i + 2) === b.slice(i + 2);
    }
    return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }

  function fuzzyInWords(token, text) {
    if (token.length < 5 || HAN.test(token)) return false;
    var words = text.match(/[\p{L}\p{N}]+/gu) || [];
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (oneEdit(token, w) || (w.length > token.length && oneEdit(token, w.slice(0, token.length)))) return true;
    }
    return false;
  }

  // The last part of an address, as words: "/saint-charbel-tomb" is the page about the tomb.
  function slugWords(url) { return ' ' + fold(String(url).replace(/[#?].*$/, '').replace(/\/+$/, '').split('/').pop()).replace(/-/g, ' ') + ' '; }

  // Prepare an index once: fold every field.
  function prepare(rows) {
    return rows.map(function (r) {
      return {
        url: r[0], title: r[1] || '', desc: r[2] || '', heads: r[3] || '', body: r[4] || '', pri: r[5] || 0.5,
        ft: fold(r[1]), fd: fold(r[2]), fh: fold(r[3]), fb: fold(r[4]), fu: slugWords(r[0])
      };
    });
  }

  // Other spellings of names, and everyday words for the subject of a page. The word on the left also finds the word on the right.
  var SAME = Object.assign(Object.create(null), {
    sharbel: 'charbel', sharbil: 'charbel', charbil: 'charbel', sarbel: 'charbel', sciarbel: 'charbel', xarbel: 'charbel', maklouf: 'makhlouf', makhluf: 'makhlouf', makluf: 'makhlouf',
    rafka: 'rafqa', kadisha: 'qadisha', bakhos: 'bacchus', maron: 'maroun', nouhad: 'nohad', chami: 'shami',
    alcohol: 'addiction', alcoholism: 'addiction', drinking: 'addiction', drugs: 'addiction', gambling: 'addiction', stress: 'anxiety', panic: 'anxiety', worry: 'anxiety', worried: 'anxiety', sadness: 'depression',
    marriage: 'family', husband: 'family', wife: 'family', divorce: 'family', infertility: 'pregnancy', baby: 'pregnancy', anger: 'forgiveness', children: 'kids', bedtime: 'kids', pictures: 'gallery', photos: 'gallery', songs: 'music'
  });
  // Little words of the languages of the site, folded, and the ways to say "saint". They never decide which page is right.
  var LITTLE = Object.create(null);
  ('a,an,the,is,are,was,were,be,do,does,did,of,to,in,on,at,for,from,with,by,and,or,my,his,her,your,our,me,i,you,he,she,it,we,who,what,when,where,which,why,how,can,this,that,get,' +
    'el,la,los,las,un,una,de,del,en,por,para,con,y,o,mi,su,sus,tu,quien,que,cuando,donde,como,cual,es,era,fue,le,les,une,des,du,au,aux,pour,par,avec,et,ou,mon,ma,mes,son,sa,ses,qui,quand,comment,est,quel,quelle,' +
    'der,die,das,den,dem,ein,eine,einen,einem,einer,im,am,auf,zu,zum,zur,fur,mit,und,oder,mein,meine,meinen,meiner,sein,seine,ist,war,wer,wann,wo,wie,warum,il,lo,gli,di,della,al,per,mio,mia,suo,sua,chi,che,dove,come,' +
    'os,as,um,uma,do,da,dos,das,em,no,na,com,meu,minha,seu,quem,onde,foi,w,z,i,dla,moj,moja,jego,jest,byl,kto,co,kiedy,gdzie,jak,в,на,с,о,и,для,мой,моя,его,кто,что,когда,где,как,был,это,من,في,علي,الي,عن,متي,اين,كيف,هو,ما,هل,' +
    'saint,sainte,st,sw,san,santo,santa,sao,mar,sankt,heilige,heiliger,heiligen,swiety,swietego,святой,святого,مار,القديس,قديس'
  ).split(',').forEach(function (w) { LITTLE[fold(w)] = 1; });

  // Where a word stands in a field: at the start of a word if possible. In alphabets with
  // spaces a short word inside another one ("is" in "this") is no hit.
  var LATIN = /^[a-z0-9\u0400-\u04ff]+$/;
  function place(hay, t) {
    var first = -1, at = -1;
    while ((at = hay.indexOf(t, at + 1)) >= 0) {
      if (wordStart(hay, at)) return { at: at, start: true, whole: wordEnd(hay, at, t.length) };
      if (first < 0) first = at;
    }
    return first < 0 || (t.length < 4 && LATIN.test(t)) ? null : { at: first, start: !LATIN.test(t), whole: false };
  }

  function inside(hay, at, t) { return t.length < 4 && LATIN.test(t) && !wordStart(hay, at); }

  // What one word is worth on one page. Inside another word it counts a quarter.
  function scoreWord(doc, t) {
    var s = 0, at = place(doc.ft, t);
    if (at) s += (at.start ? 32 + (at.whole ? 8 : 0) + (at.at === 0 ? 4 : 0) : 5);
    else if (fuzzyInWords(t, doc.ft)) s += 20;
    else if (fuzzyInWords(t, doc.fh)) s += 9;
    if (doc.fu.indexOf(' ' + t + ' ') >= 0) s += 14;
    var ah = place(doc.fh, t); if (ah) s += ah.start ? (ah.whole ? 10 : 8) : 2;
    var ad = place(doc.fd, t); if (ad) s += ad.start ? 5 : 1;
    var ab = place(doc.fb, t);
    if (ab) {
      s += ab.start ? (ab.whole ? 4 : 3) : 0.75;
      var n = 0, p = ab.at;
      while (n < 4 && (p = doc.fb.indexOf(t, p + t.length)) >= 0) n++;
      s += n * (ab.start ? 0.5 : 0.1);
    }
    return s;
  }

  // The words of the pages, only needed when somebody types a word that no page knows.
  function vocabulary(prepared) {
    if (prepared.words) return prepared.words;
    var words = Object.create(null);
    prepared.forEach(function (d) {
      [[d.ft, 6], [d.fh, 3], [d.fd, 2], [d.fb, 1]].forEach(function (f) {
        (f[0].match(/[\p{L}\p{N}\p{M}]+/gu) || []).forEach(function (w) { if (w.length > 3) words[w] = (words[w] || 0) + f[1]; });
      });
    });
    return (prepared.words = words);
  }

  function corrected(prepared, t) {
    if (t.length < 5 || HAN.test(t)) return t;
    var words = vocabulary(prepared), best = t, most = 0;
    for (var w in words) if (words[w] > most && oneEdit(t, w)) { best = w; most = words[w]; }
    return best;
  }

  // Who asks for nothing but his name wants the page about him: the one whose address says just that, the first page of a
  // language, the story of his life.
  var NAME = /^(?:s?charbel\w*|szarbel\w*|makhlouf|шарбел[а-я]*|махлуф[а-я]*|شربل|مخلوف|शरबेल|मख़लूफ़|ชาร์เบล|.*(?:沙贝尔|夏尔贝勒).*)$/;
  var SAINT = /^(?:saint|st|mar)$/;
  function bare(words) { return words.filter(function (w) { return w && !LITTLE[w]; }); }
  function about(doc, asked) {
    var slug = doc.fu.trim().split(' ').filter(function (w) { return !SAINT.test(w); }).join(' ');
    if (slug && slug === asked.join(' ')) return doc.url.indexOf('/en/') ? 30 : 0; // The pages under /en/ are the short guides.
    if (!asked.length || !asked.every(function (w) { return NAME.test(w); })) return 0;
    return /^\/(?:[a-z]{2}(?:-[A-Za-z]+)?\/)?$/.test(doc.url) ? 26 : /^biogra/.test(slug) ? 24 : 0;
  }

  function search(prepared, query, limit) {
    var toks = tokens(query).filter(function (t) { return t.length >= minLen(t); });
    if (!toks.length) return [];
    var few = 1 / Math.log(prepared.length + 1);
    var found = toks.map(function (t) {
      var word = t, score = function (w) { return prepared.map(function (d) { return scoreWord(d, w); }); };
      var row = score(t), any = row.some(Boolean);
      if (SAME[t]) { var also = score(SAME[t]); row = row.map(function (s, i) { return Math.max(s, also[i]); }); if (!any) word = SAME[t]; any = true; }
      // A word that stands nowhere like this is mistyped: the nearest word of the pages takes its place.
      else if (!prepared.some(function (d) { return place(d.ft, t) || place(d.fh, t) || place(d.fd, t) || place(d.fb, t); })) { word = corrected(prepared, t); if (word !== t) row = score(word); }
      var pages = row.filter(Boolean).length;
      // A word on few pages says more about the question than "is", "for" or "saint".
      return { word: word, row: row, weight: LITTLE[t] ? 0.02 : Math.max(0.04, Math.log((prepared.length + 1) / (pages + 0.5)) * few) };
    });
    // A word that no page knows says nothing about which page is right.
    var all = found.reduce(function (sum, f) { return sum + (f.row.some(Boolean) ? f.weight : 0); }, 0), phrase = fold(query).trim().replace(/\s+/g, ' ');
    if (!all) return [];
    var asked = bare(toks.map(function (t, i) { return LITTLE[t] ? '' : SAME[t] || found[i].word; }));
    var hits = [];
    prepared.forEach(function (doc, i) {
      var sum = 0, share = 0;
      found.forEach(function (f) { if (f.row[i]) { sum += f.row[i] * f.weight; share += f.weight; } });
      share /= all;
      if (!sum) return;
      if (found.length > 1 && phrase.length > 4) { if (doc.ft.indexOf(phrase) >= 0) sum += 12; else if (doc.fh.indexOf(phrase) >= 0) sum += 6; }
      sum += about(doc, asked);
      hits.push({ doc: doc, share: share, score: sum * share * share + doc.pri * 4 - doc.url.length * 0.01 });
    });
    // Pages that lack a word that matters stay only if none has them all, or if they come close.
    var top = hits.reduce(function (m, h) { return Math.max(m, h.share); }, 0);
    var full = hits.filter(function (h) { return h.share >= (asked.length > 1 ? 0.55 : 0.8) * top; });
    full.sort(function (a, b) { return b.score - a.score; });
    var shown = found.filter(function (f) { return f.weight > 0.02; }); if (!shown.length) shown = found;
    var words = shown.map(function (f) { return f.word; });
    return full.slice(0, limit || 20).map(function (h) { return { doc: h.doc, score: h.score, tokens: words }; });
  }

  // Returns {text, ranges:[[start,end]...]} where ranges index into text.
  function snippet(doc, toks, maxLen) {
    maxLen = maxLen || 150;
    var sources = [doc.desc, doc.body, doc.heads];
    var pick = null;
    for (var i = 0; i < sources.length && !pick; i++) {
      var src = sources[i];
      if (!src) continue;
      var f = fold(src, true);
      var best = -1;
      for (var j = 0; j < toks.length; j++) {
        var found = place(f.s, toks[j]), at = found ? found.at : -1;
        if (at >= 0 && (best < 0 || at < best)) best = at;
      }
      if (best >= 0) pick = { src: src, f: f, at: best };
    }
    if (!pick) {
      var base = doc.desc || doc.body || '';
      return { text: base.length > maxLen ? base.slice(0, maxLen).replace(/\s+\S*$/, '') + '…' : base, ranges: [] };
    }
    var origAt = pick.f.map[pick.at];
    var start = Math.max(0, origAt - Math.floor(maxLen * 0.3));
    if (start > 0) { var sp = pick.src.indexOf(' ', start); if (sp > -1 && sp < origAt) start = sp + 1; }
    var end = Math.min(pick.src.length, start + maxLen);
    if (end < pick.src.length) { var sp2 = pick.src.lastIndexOf(' ', end); if (sp2 > origAt) end = sp2; }
    var text = pick.src.slice(start, end);
    var prefix = start > 0 ? '… ' : '', suffix = end < pick.src.length ? ' …' : '';
    var ranges = [];
    for (var k = 0; k < toks.length; k++) {
      var from = 0, idx;
      while ((idx = pick.f.s.indexOf(toks[k], from)) >= 0 && ranges.length < 12) {
        if (inside(pick.f.s, idx, toks[k])) { from = idx + 1; continue; }
        var o1 = pick.f.map[idx], o2 = pick.f.map[idx + toks[k].length - 1] + 1;
        if (o1 >= start && o2 <= end) ranges.push([o1 - start + prefix.length, o2 - start + prefix.length]);
        from = idx + Math.max(1, toks[k].length);
        if (o1 > end) break;
      }
    }
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    ranges.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push(r);
    });
    return { text: prefix + text + suffix, ranges: merged };
  }

  function titleRanges(doc, toks) {
    var f = fold(doc.title, true), ranges = [];
    toks.forEach(function (t) {
      var found = place(f.s, t), at = found ? found.at : -1;
      if (at >= 0) ranges.push([f.map[at], f.map[at + t.length - 1] + 1]);
    });
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var merged = [];
    ranges.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else merged.push(r);
    });
    return merged;
  }

  return { fold: fold, tokens: tokens, prepare: prepare, search: search, snippet: snippet, titleRanges: titleRanges };
});

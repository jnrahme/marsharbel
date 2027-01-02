<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#191310">
<meta name="description" content="{{prayer}}">
<title>{{name}} · {{line}}</title>
<style>
* { box-sizing:border-box }
[hidden] { display:none !important }
html { color-scheme:dark }
body {
  margin:0; min-block-size:100svh; color:#fbf2e2; background:#191310;
  text-align:center; font:1rem/1.55 Georgia,serif;
  background-image:radial-gradient(ellipse 27rem 30rem at 50% 10rem,#483020,transparent);
}
header { display:flex; justify-content:end; padding:.65rem clamp(.8rem,3vw,2.5rem) .4rem }
select {
  max-inline-size:100%; border-radius:2rem; padding:.55rem 1rem; cursor:pointer;
  font:1rem system-ui; color:#f4dab2; min-block-size:44px; background:#261d18; border:1px solid #856749;
}
main { width:min(100% - 2.5rem,31rem); margin:auto; padding:.75rem 0 1.75rem; overflow-wrap:anywhere }
figure { margin:0 auto; position:relative; width:clamp(7.6rem,19svh,12rem) }
img {
  display:block; width:100%; height:auto; border-radius:50% 50% 5px 5px / 40% 40% 5px 5px;
  outline:1px solid #dab480; outline-offset:5px; filter:sepia(.13) brightness(.92);
  box-shadow:0 .75rem 2.5rem #10090799;
}
figure p { font-style:italic; color:#f4d6a7; margin:0 auto 1.5rem }
.flame { display:block; height:36px; width:26px; margin:-15px auto 0; position:relative; filter:drop-shadow(0 0 9px #ff9327); transform-origin:50% 100% }
@media (prefers-reduced-motion:no-preference) { .flame { animation:flicker 2.4s ease-in-out 2 alternate } }
@keyframes flicker { 32% { transform:rotate(-5deg) scaleY(.93) } 70% { transform:rotate(4deg) scaleY(1.05) } }
h1 { font-size:clamp(2rem,8vw,3rem); line-height:1.15; font-weight:400; margin:.6rem 0; color:#f4d6a7; text-wrap:balance }
p { margin:.6rem auto; text-wrap:pretty }
.prayer { font-size:clamp(1.28rem,5.5vw,1.65rem); line-height:1.52; text-wrap:balance }
<!--sourced-->img[src$="massabki.webp"] { border-radius:18% 18% 5px 5px / 14% 14% 5px 5px }
.citation { margin:.7rem auto 1.2rem; font: .9rem/1.55 system-ui; color:#cfbda9 }
.citation span,footer a { display:block }
footer a { font:inherit; text-wrap:balance }
#quiet { margin-bottom:.8rem }
<!--/sourced--><!--timer-->button { scroll-margin-block:.6rem }
<!--/timer-->.amen { font-size:1.4rem; font-style:italic; color:#f4d6a7 }
section {
  margin:1.2rem 0 .85rem; padding:1.15rem 0;
  border-block:1px solid; border-image:linear-gradient(to right,transparent,#aa8150,transparent) 1;
}
h2 { font:600 1rem/1.5 system-ui; color:#ebc08c; margin:0 }
.reflect { font-style:italic; font-size:1.2rem; margin:.45rem auto .9rem }
#choices,#running { display:flex; flex-wrap:wrap; gap:.55rem; align-items:center; justify-content:center }
button {
  color:#fbf2e2; font:1rem system-ui; border:1px solid #987551; background:#35261b;
  border-radius:2rem; padding:.6rem 1rem; min-block-size:46px; min-inline-size:4.6rem; cursor:pointer;
  max-inline-size:100%; overflow-wrap:anywhere; touch-action:manipulation;
}
:focus-visible { outline:3px solid #ffdb9e; outline-offset:3px }
@media (hover:hover) { button:hover,select:hover { background:#503621; border-color:#e7bd84 } }
button:active { background:#60452b }
time { font:1.35rem system-ui; font-variant-numeric:tabular-nums; min-width:4.1em }
#running { padding:.15rem 0; gap:.9rem }
.track { flex-basis:70%; height:3px; background:#59432c; overflow:hidden; border-radius:1rem }
.track span { display:block; height:100%; background:#f4c882; transform-origin:left }
[dir=rtl] .track span { transform-origin:right }
[data-message=done] { display:block; margin-top:.7rem; color:#f4d6a7 }
a { color:#f0c994; text-underline-offset:.3rem; display:inline-block; min-height:44px; padding:.65rem .15rem; font-size:1.06rem }
footer { margin:.6rem auto 0; font: .87rem/1.6 system-ui; color:#cfbda9; max-width:26rem; text-wrap:balance }
@media (min-width:58rem) {
  body { background-image:radial-gradient(ellipse 32rem 36rem at 50% 46%,#37271c,transparent) }
  main { width:min(100% - 6rem,67rem); min-height:calc(100svh - 6rem); display:grid; align-items:center; grid-template-columns:4fr 5fr; gap:clamp(2rem,6vw,6rem) }
  figure { width:88%; max-width:21rem; isolation:isolate }
  figure::before {
    content:""; position:absolute; z-index:-1; inset:-15% -20% -7%; border-radius:50%;
    background:radial-gradient(ellipse,#ffc2695e,#d4823930 53%,transparent 71%);
  }
  .flame { height:52px; width:36px; margin-top:-25px }
  article { min-width:0 }
  .prayer { margin-top:1.5rem }
}
@media print {
  body { color:black; background:white }
  header,.flame,#choices,#running,[role=status] { display:none }
  h1,h2,.amen,a,footer { color:inherit }
}
</style>
</head>
<body>
<header hidden><select id="sc-language-select" aria-label="{{language}}">{{options}}</select></header>
<main>
<figure>
<img src="{{art}}" width="480" height="600" alt="{{alt}}">
<svg class="flame" viewBox="0 0 24 34" aria-hidden="true">
<path fill="#ed8b36" d="M13 0C17 10 23 14 22 23A10 10 0 0 1 2 23C2 14 12 8 13 0"/>
<path fill="#fff1b2" d="M11 11Q26 32 12 32Q2 31 11 11"/>
</svg>
</figure>
<article>
<h1 data-message="name">{{name}}</h1>
<p class="prayer" data-message="prayer">{{prayer}}</p>
<!--original--><p class="amen" data-message="amen">{{amen}}</p><!--/original--><!--sourced--><p class="citation"><span data-message="line">{{line}}</span><span data-message="edition">{{edition}}</span></p>
<p class="amen" data-message="invocation">{{invocation}}</p>
<a class="citation" href="{{litanyUrl}}" data-message="litany">{{litany}}</a><!--/sourced-->
<section aria-labelledby="quiet">
<h2 id="quiet" data-message="silence">{{silence}}</h2>
<!--original--><p class="reflect" data-message="reflection">{{reflection}}</p>
<!--/original--><div id="choices" hidden>
<button data-min="1" data-message="minute">{{minute}}</button>
<button data-min="3" data-message="three">{{three}}</button>
<button data-min="5" data-message="five">{{five}}</button>
</div>
<div id="running" hidden>
<time dir="ltr" role="timer" aria-labelledby="quiet"></time>
<button data-message="stop">{{stop}}</button>
<div class="track" aria-hidden="true"><span></span></div>
</div>
<div role="status"><span hidden data-message="done">{{done}}</span></div>
</section>
<a href="{{href}}" data-message="novena">{{novena}}</a>
<!--original--><footer data-message="source">{{source}}</footer><!--/original--><!--sourced--><footer>
<a href="{{lectionary}}" data-message="source">{{source}}</a>
</footer><!--/sourced-->
</article>
</main>
<script type="application/json" id="translations">{{messages}}</script>
<script>
const find = selector => document.querySelector(selector);
// A stop pressed anywhere on the site holds here too, also while the flame still plays. It never begins anew.
const still = () => { try { if (localStorage.getItem('scStill') === '1') find('.flame').style.animation = 'none'; } catch {} };
still();
for (const news of ['storage', 'pageshow']) window.addEventListener(news, still);
const language = find('select');
const translations = JSON.parse(find('#translations').textContent);
const portrait = find('img');
function describePortrait() {
  if (portrait.hidden) return;
  const description = document.createElement('p');
  description.dataset.message = 'alt';
  description.textContent = portrait.alt;
  portrait.hidden = true;
  portrait.after(description);
}
portrait.addEventListener('error', describePortrait, {once:true});
if (portrait.complete && !portrait.naturalWidth) describePortrait();
function translate() {
  const copy = translations[language.value];
  document.documentElement.lang = language.value;
  document.documentElement.dir = copy.dir;
  document.title = [copy.name,copy.line].join(' · ');
  find('meta[name=description]').content = copy.prayer;
  find('img').alt = copy.alt;
  find('<!--original-->a<!--/original--><!--sourced-->[data-message=novena]<!--/sourced-->').href = copy.href;<!--sourced-->
  find('[data-message=novena]').hidden = !copy.href;
  find('[data-message=litany]').href = copy.litanyUrl;<!--/sourced-->
  language.setAttribute('aria-label', copy.language);
  for (const node of document.querySelectorAll('[data-message]')) node.textContent = copy[node.dataset.message];
}
language.addEventListener('change', translate);
window.addEventListener('pageshow', translate);
find('header').hidden = <!--original-->false<!--/original--><!--sourced-->language.options.length === 1<!--/sourced-->;
const choices = find('#choices'), running = find('#running'), done = find('[data-message=done]');
const stop = running.querySelector('button'), clock = find('time'), bar = find('.track span');
choices.hidden = false;
// Ask the browser to keep the screen on. A late grant is given back.
let refused;
function hold() {
  let request, lock;
  return on => {
    if (!on) {
      request = null;
      if (lock) lock.release().catch(() => {});
      lock = null;
    } else if (navigator.wakeLock && !request) try {
      const pending = request = navigator.wakeLock.request('screen');
      pending.then(grant => {
        if (request === pending) lock = grant;
        else grant.release().catch(() => {});
      }, () => { if (request === pending) refused = true; });
    } catch {}
  };
}
// While the prayer is in view, ten minutes at most. Who leaves and returns begins anew.
const lit = hold();
let seen, away, over, limit, touched;
function reading() {
  if (!seen || away || document.hidden) {
    clearTimeout(limit);
    limit = over = touched = refused = false;
    lit(false);
  } else if (!over) {
    lit(true);
    limit = limit || setTimeout(() => { over = true; lit(false); }, 600000);
  }
}
if (window.IntersectionObserver) {
  new IntersectionObserver(list => { seen = list[list.length - 1].isIntersecting; reading(); }).observe(find('.prayer'));
  for (const news of ['pagehide', 'pageshow']) window.addEventListener(news, () => { away = news === 'pagehide'; reading(); });
  document.addEventListener('visibilitychange', reading);
  // Some phones want a touch first. It gives one more request, not one for each touch.
  document.addEventListener('click', () => {
    if (!refused || touched || over || !limit) return;
    touched = true;
    lit(false);
    lit(true);
  });
}
for (const button of choices.children) button.onclick = () => {
  if (!running.hidden) return;
  const duration = Number(button.dataset.min) * 60;
  const end = Date.now() + duration * 1000;
  choices.hidden = done.hidden = true;
  running.hidden = false;
  <!--oldTimer-->stop.focus({preventScroll:true});<!--/oldTimer--><!--timer-->function focusTimer(control) {
    control.focus({preventScroll:true});
    control.scrollIntoView({block:'nearest', inline:'nearest'});
  }<!--/timer-->
  const quiet = hold(), rest = () => quiet(false), awake = () => quiet(!document.hidden && Date.now() < end);
  function finish(completed) {
    rest();
    document.removeEventListener('visibilitychange', awake);
    window.removeEventListener('pagehide', rest);
    window.removeEventListener('pageshow', awake);
    clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
    window.removeEventListener('pageshow', tick);
    const restore = document.activeElement === stop || document.activeElement === document.body;
    running.hidden = true;
    choices.hidden = false;
    done.hidden = !completed;
    if (restore) <!--oldTimer-->button.focus({preventScroll:true});<!--/oldTimer--><!--timer-->focusTimer(button);<!--/timer-->
  }
  function tick() {
    const seconds = Math.min(duration, Math.ceil((end - Date.now()) / 1000));
    if (seconds <= 0) return finish(true);
    clock.textContent = Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
    clock.dateTime = 'PT' + seconds + 'S';
    bar.style.transform = 'scaleX(' + seconds / duration + ')';
  }
  stop.onclick = () => finish(false);
  const timer = setInterval(tick, 500);
  document.addEventListener('visibilitychange', tick);
  window.addEventListener('pageshow', tick);
  document.addEventListener('visibilitychange', awake);
  window.addEventListener('pagehide', rest);
  window.addEventListener('pageshow', awake);
  tick();<!--timer-->
  focusTimer(stop);<!--/timer-->
  awake();
};
</script>
</body>
</html>

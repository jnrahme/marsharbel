# Joining the movement control
The mountain and clothing stands share the button beside Menu.
Load the scene after `translate.js`, then ask for the preference once.
```js
const motion = window.scMotion?.() || matchMedia('(prefers-reduced-motion: reduce)');
function sync() { if (motion.matches) finishAndStop(); else wakeIfVisible(); }
motion.addEventListener('change', sync, { signal });
sync();
```
Use the scene’s abort signal, cancel pending frames and timers on stop, and keep the finished picture on resize and return.

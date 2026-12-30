# Joining the movement control
The mountain and clothing stands share the button beside Menu.
Load the scene after `translate.js`. Read the preference before preparing any movement.
```js
const motion = window.scMotion?.('read') || matchMedia('(prefers-reduced-motion: reduce)');
function sync() { if (motion.matches) finishAndStop(); else wakeIfVisible(); }
motion.addEventListener('change', sync, { signal });
sync();
```
Call `window.scMotion?.()` to offer the shared control once the device can run the scene. A saved stop also needs that call so the visitor can choose Play. A still page or a one-time press effect needs only the read call.

Keep the preference listener alive across a stop. Use the renderer’s abort signal for its own listeners, cancel its frames and timers on stop, and keep the finished picture on resize and return.

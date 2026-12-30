"""Finite delta: the reviewed inline daily-prayer signup on four pinned English pages.

Pins stay on the original bytes. strip() removes only the exact reviewed block and the
exact script tags, once each and only together. Anything else passes through unchanged,
so an altered or repeated addition fails the old pin.
"""
_FRAME = '''<section class="section site-shell inline-signup" aria-labelledby="inline-signup-title">
  <article class="card form-card">
    <h2 id="inline-signup-title">Receive the daily prayer</h2>
    <p>Saint Charbel's daily prayer is a free email at 6 AM: one short prayer, the day's rosary, and a prayer asking his intercession. You confirm by email, and every message has a one-tap unsubscribe.</p>
    <div class="security-note" role="note"><strong>Free, always.</strong><span>No account, no password. Your email is used only for the daily prayer, and every email carries a one-tap unsubscribe.</span></div>
    <p id="subscribe-availability" class="submit-status warn" role="status" hidden></p>
    <form id="subscribe-form" class="testimony-form">
      <input type="text" name="website" class="hp-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
      <label>Your email address
        <input type="email" name="email" maxlength="254" autocomplete="email" required aria-describedby="email-help email-error" placeholder="you@example.com" />
      </label>
      <p id="email-help" class="source-meta">We send one confirmation email first. Your subscription begins only after you tap the link inside it.</p>
      <p id="email-error" class="submit-status warn" hidden></p>
      <div class="human-verification"><h3>Human verification</h3><p>Complete the security check, then subscribe.</p><div id="turnstile-slot"></div></div>
      <div id="submit-readiness" role="status" aria-live="polite" aria-atomic="true"></div>
      <div class="cta-row">
        <button id="subscribe-btn" aria-describedby="submit-readiness" class="btn primary" style="min-height:44px" type="submit" disabled>Send me the daily prayer</button>
      </div>
    </form>
    <p id="submit-status" class="submit-status" role="status" aria-live="polite" tabindex="-1"></p>
    <p class="cta-row"><a class="btn subtle" href="{{1}}"><strong>{{2}}</strong></a></p>
  </article>
</section>
'''
SCRIPTS = '''<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4" integrity="sha384-AkNSQdptcXlJ0/NBZc4qGk86cDVXcCevwoWgEKIpHOEfbvlXGLlIkimQtONt8KNf" crossorigin="anonymous"></script>
<script defer src="testimony-config.js?v=20260923-1"></script>
<script defer src="testimony-client.js?v=20261228-1"></script>
<script defer src="daily-prayer.js?v=20261008-1"></script>
'''


def _block(href, label):
    return _FRAME.replace('{{1}}', href).replace('{{2}}', label)


_SAINT = _block('/saint-of-the-day', 'Today&#x27;s Saint of the Day')
PATHS = {
    '22nd-of-the-month.html': _SAINT,
    'saint-charbel-christmas-week.html': _SAINT,
    'saint-charbel-prayer-for-healing.html': _SAINT,
    'saint-of-the-day.html': _block('/saint-charbel-prayers', 'Saint Charbel prayers'),
}


def strip(path, data):
    block = PATHS.get(path)
    if block is None:
        return data
    binary = isinstance(data, (bytes, bytearray))
    text = data.decode() if binary else data
    if text.count(block) != 1 or text.count(SCRIPTS) != 1:
        return data
    text = text.replace(block, '', 1).replace(SCRIPTS, '', 1)
    return text.encode() if binary else text

// One Python process adds the language control to all pages of a build. It gets
// one JSON line per page and answers with one JSON line. A process that dies,
// an unexpected line or an answer for another page throws and names the page.
import { spawn } from 'node:child_process';

// One answer takes about a second at most. A helper that is silent this long hangs.
const PATIENCE = 120_000;

export function samePageHelper({ patience = Number(process.env.SAME_PAGE_HELPER_PATIENCE_MS) || PATIENCE } = {}) {
  let run = null, id = 0, page = '';
  const fail = reason => new Error(`${page}: language-control composition failed: ${reason}`);

  function start() {
    const child = spawn('python3', ['scripts/inject-same-page-stdin.py', '--serve']);
    const state = { child, out: '', err: '', ended: null, wake: () => {} };
    const end = reason => { state.ended ??= reason; state.wake(); };
    child.stdout.setEncoding('utf8').on('data', chunk => { state.out += chunk; state.wake(); });
    child.stderr.setEncoding('utf8').on('data', chunk => { state.err += chunk; });
    child.stdin.on('error', () => {}); // The 'close' event reports why the process ended.
    child.on('error', error => end(error.message));
    child.on('close', (code, signal) => end(signal ? `signal ${signal}` : `exit code ${code}`));
    return state;
  }
  async function until(ready) {
    let late = false;
    const timer = setTimeout(() => { late = true; run.wake(); }, patience);
    try {
      while (!ready() && !late) await new Promise(resolve => { run.wake = resolve; });
    } finally { clearTimeout(timer); }
    if (ready()) return;
    run.child.kill('SIGKILL');
    throw fail(`the Python process did not answer within ${patience / 1000} seconds\n${run.err}`);
  }

  return {
    async compose(rel, text) {
      page = rel;
      run ??= start();
      run.err = '';
      const request = { id: ++id, page, text };
      run.child.stdin.write(JSON.stringify(request) + '\n');
      await until(() => run.out.includes('\n') || run.ended);
      const lineEnd = run.out.indexOf('\n');
      if (lineEnd < 0) throw fail(`the Python process ended without an answer (${run.ended})\n${run.err}`);
      const line = run.out.slice(0, lineEnd), extra = run.out.slice(lineEnd + 1);
      let answer = null;
      try { answer = JSON.parse(line); } catch {}
      if (extra || !answer?.text || typeof answer.text !== 'string' || answer.id !== request.id || answer.page !== page) {
        throw fail(`unexpected answer from the Python process: ${(extra || line).slice(0, 200)}\n${run.err}`);
      }
      run.out = '';
      return answer.text;
    },
    // Ends the process. The next compose() starts a new one, which reads the served pages again.
    async close() {
      if (!run) return;
      run.child.stdin.end();
      await until(() => run.ended);
      if (run.ended !== 'exit code 0' || run.out) throw fail(`the Python process ended badly after this page (${run.ended})\n${run.out.slice(0, 200)}${run.err}`);
      run = null;
    },
  };
}

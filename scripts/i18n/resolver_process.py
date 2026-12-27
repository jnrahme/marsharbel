"""What the language switcher offers on a page, answered by one Node process for all pages of a build.

same_page_injection.py asks the resolver of the browser, same-page-resolver.js: no second, weaker rule. It used to start
Node once for every page, more than a thousand times in one build. choices_for() keeps one process per manifest and
sends it one line per page. A page without an answer stops the build.

same_page_injection.py is pinned by the bytes it had before. restore() puts exactly its one changed line back.
"""
import atexit
import json
import os
import subprocess

NEW = b"    choices=resolver_process.choices_for(root,driver,manifest,href,lang)\n"
OLD = (b"    choices=json.loads(subprocess.check_output(['node','-e',driver,str(root/'same-page-resolver.js')],"
       b"input=json.dumps({'manifest':manifest,'href':href,'actual':lang}),text=True))\n")
IMPORT_NEW, IMPORT_OLD = b"import re,json\n", b"import re,json,subprocess\n"
MODULE_NEW = b"from i18n import resolver_process\n"
# The line of the driver in same_page_injection.py answers one question from its whole input. This one goes on reading.
LOOP = """const lines=require('readline').createInterface({input:process.stdin});const api=require(process.argv[1]);let manifest;
lines.on('line',line=>{const d=JSON.parse(line);if(!manifest){manifest=d;return;}
const out={};for(const lang of manifest.languages)out[lang]=api.resolve(manifest,d.href,lang,d.actual);process.stdout.write(JSON.stringify(out)+'\\n');});"""
_running = {}


def restore(raw):
    """The bytes of same_page_injection.py before it used this module."""
    if NEW not in raw:
        return raw
    if (raw.count(NEW), raw.count(IMPORT_NEW), raw.count(MODULE_NEW)) != (1, 1, 1):
        raise ValueError('Resolver process: its call stands somewhere else')
    return raw.replace(MODULE_NEW, b'').replace(IMPORT_NEW, IMPORT_OLD).replace(NEW, OLD)


def choices_for(root, driver, manifest, href, lang):
    """{language: the answer of the resolver}"""
    resolver = root / 'same-page-resolver.js'
    text = json.dumps(manifest)
    key = (os.getpid(), str(resolver), resolver.read_bytes(), text)
    if _running.get('key') != key:
        close()
        node = subprocess.Popen(['node', '-e', LOOP, str(resolver)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding='utf-8')
        _running.update(key=key, node=node)
        node.stdin.write(text + '\n')
    node = _running['node']
    try:
        node.stdin.write(json.dumps({'href': href, 'actual': lang}) + '\n')
        node.stdin.flush()
        answer = node.stdout.readline()
    except BrokenPipeError:
        answer = ''
    if not answer.endswith('\n'):
        close()
        raise ValueError(f'Language control: the resolver gave no answer for {href}')
    return json.loads(answer)


@atexit.register
def close():
    """A forked worker leaves the process of its parent alone."""
    node, key = _running.pop('node', None), _running.pop('key', None)
    if node and key[0] == os.getpid():
        for pipe in (node.stdin, node.stdout):
            try:
                pipe.close()
            except BrokenPipeError:
                pass
        node.wait()

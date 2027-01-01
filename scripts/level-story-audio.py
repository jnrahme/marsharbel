#!/usr/bin/env python3
"""The voices of the storybooks, all equally loud and easy to hear on a phone.

    python3 scripts/level-story-audio.py           measures every recording that a book plays
    python3 scripts/level-story-audio.py --write   levels those that are too quiet, too loud or uneven

The words, the speed, the length and the file names stay. Each page comes to about -17 LUFS. A page that was spoken more
softly than the rest of its book stays a little softer. Inside a page the quiet sentences come nearer to the loud ones.
A recording that does not come out right stays as it was and is named at the end. Needs ffmpeg and numpy. Afterwards: node scripts/build-storybook-audio-manifest.mjs, then npm run regen.
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TARGET, SOFTER = -17.0, 0.25               # LUFS; how much softer a soft page stays
LEVEL = (-18.8, -15.5)                    # LUFS; a page between these is left as it is
PEAK, LIMIT = -1.0, 0.794                 # dBTP of the finished file; the limiter works at -2 dB, because MP3 adds a little
EVEN = 7.0                                # LU between the quiet and the loud sentences of a page
REGISTRY = ROOT / 'scripts/data/audio-decoded-durations.json'


def recordings():
    """What the books play, by voice: {folder: [files]}."""
    books = json.loads((ROOT / 'storybook-audio-manifest.json').read_text(encoding='utf-8'))['books']
    voices = {}
    for book in books.values():
        for language in book['languages'].values():
            for voice in language['channels'].values():
                if voice['type'] == 'clips':
                    files = [page['src'] for page in voice['pages'].values()] + voice.get('unmapped', [])
                    voices.setdefault(voice['base'], set()).update(files)
    return {base: [ROOT / name for name in sorted(files)] for base, files in sorted(voices.items()) if files}


def fingerprint(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def renew_notes():
    """The books note the size, the fingerprint and the length of every recording. They follow the files."""
    for note in sorted((ROOT / 'content/books').glob('*/book.json')):
        book = json.loads(note.read_text(encoding='utf-8'))
        for asset in book['assets']:
            if asset['kind'] == 'audio':
                path = ROOT / asset['path']
                asset.update(bytes=path.stat().st_size, sha256=fingerprint(path))
                length = round(len(samples(path)) / 8)
                if abs(length - asset['durationMs']) > 250:   # Another recording, not only another loudness.
                    asset['durationMs'] = length
        fresh = json.dumps(book, ensure_ascii=False, indent=2) + '\n'
        if any(asset['kind'] == 'audio' for asset in book['assets']) and fresh != note.read_text(encoding='utf-8'):
            note.write_text(fresh, encoding='utf-8')


def ffmpeg(*args, binary=False):
    done = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-nostdin', *map(str, args)], capture_output=True, text=not binary)
    if done.returncode:
        raise RuntimeError(done.stderr if isinstance(done.stderr, str) else done.stderr.decode())
    return done.stdout if binary else done.stderr


def loudness(path, chain=''):
    """Loudness (LUFS), spread (LU) and true peak (dBTP), as it is or after a chain of filters."""
    text = ffmpeg('-i', path, '-af', f'{chain}{"," if chain else ""}ebur128=peak=true:framelog=quiet', '-f', 'null', '-')
    summary = text[text.rindex('Summary:'):]
    return [float(re.search(rf'\b{name}:\s+(-?[\d.]+)', summary).group(1)) for name in ('I', 'LRA', 'Peak')]


def samples(path):
    import numpy
    return numpy.frombuffer(ffmpeg('-i', path, '-ac', 1, '-ar', 8000, '-f', 's16le', '-', binary=True), dtype='<i2').astype('float64')


def same_recording(old, new):
    """The same words at the same time: where the new file lies against the old one (ms) and how alike they are (0 to 1)."""
    import numpy
    a, b = samples(old), samples(new)
    size = 1 << (len(a) + len(b)).bit_length()
    both = numpy.fft.irfft(numpy.fft.rfft(a, size) * numpy.conj(numpy.fft.rfft(b, size)), size)
    at = int(numpy.argmax(both))
    shift = at if at < size / 2 else at - size
    return shift / 8, float(both[at] / (numpy.linalg.norm(a) * numpy.linalg.norm(b))), abs(len(a) - len(b)) / 8


def outside(one):
    """True for a page that is too quiet, too loud, too near to the limit or too uneven."""
    return not LEVEL[0] <= one[0] <= LEVEL[1] or one[1] > EVEN or one[2] > PEAK + .3


def level(path, goal, now, fresh):
    """Writes the levelled recording to another place and returns its numbers."""
    rate = re.search(r'Audio: mp3.*?, (\d+) Hz', ffmpeg('-i', path, '-f', 'null', '-')).group(1)
    # Slow on purpose: it follows the sentences, not the syllables, so nobody hears it work.
    before = f'volume={-23 - now[0]:.2f}dB,acompressor=threshold=-30dB:ratio=1.7:knee=6:attack=40:release=600:detection=rms'
    gain = goal - loudness(path, before)[0]
    for _ in range(4):
        chain = f'{before},volume={gain:.2f}dB,aresample=192000,alimiter=limit={LIMIT}:attack=4:release=60:level=disabled,aresample={rate}'
        ffmpeg('-y', '-i', path, '-af', chain, '-ac', 1, '-c:a', 'libmp3lame', '-q:a', 1, '-map_metadata', -1, fresh)
        after = loudness(fresh)
        if abs(after[0] - goal) < .2:
            break
        gain += goal - after[0]
    return after


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('--write', action='store_true')
    args.add_argument('only', nargs='*', help='folders, for example media/storybook-pio/en')
    args = args.parse_args()
    wrong, renewed = [], []               # renewed: the fingerprints of each replaced file, before and after
    with tempfile.TemporaryDirectory() as work, ThreadPoolExecutor(6) as pool:
        def replace(path, goal, now):
            fresh = Path(work) / str(path.relative_to(ROOT)).replace('/', '-')
            after = level(path, goal, now, fresh)
            shift, alike, longer = same_recording(path, fresh)
            if abs(shift) > 15 or alike < .95 or longer > 60 or abs(after[0] - goal) > .5 or outside(after):
                return f'{path.relative_to(ROOT)}: left as it was (moved {shift:.0f} ms, alike {alike:.3f}, longer {longer:.0f} ms, {after})'
            renewed.append((fingerprint(path), fingerprint(fresh)))
            shutil.move(fresh, path)

        try:
            for base, files in recordings().items():
                if args.only and base not in args.only:
                    continue
                now = list(pool.map(loudness, files))
                middle = sum(one[0] for one in now) / len(now)
                if args.write and any(map(outside, now)):
                    todo = [(path, TARGET + max(-1.5, min(1, SOFTER * (one[0] - middle))), one) for path, one in zip(files, now) if outside(one)]
                    wrong += filter(None, pool.map(replace, *zip(*todo)))
                    now = list(pool.map(loudness, files))
                left = [f'{path.relative_to(ROOT)}: {one[0]:.1f} LUFS, spread {one[1]:.1f}, peak {one[2]:.1f}' for path, one in zip(files, now) if outside(one)]
                print(f'{base:46s} {len(files):2d} pages  {min(o[0] for o in now):6.1f} to {max(o[0] for o in now):6.1f} LUFS  spread up to {max(o[1] for o in now):4.1f}  peak {max(o[2] for o in now):5.1f}  to level: {len(left)}')
                wrong += left
        finally:                          # Also after an error or a stop: what is replaced is noted.
            pool.shutdown(cancel_futures=True)
            if renewed:
                registry = json.loads(REGISTRY.read_text(encoding='utf-8'))
                registry.update({new: registry[old] for old, new in renewed if old in registry})   # An approved length belongs to the recording.
                REGISTRY.write_text(json.dumps(registry, indent=2), encoding='utf-8')
            if args.write:
                renew_notes()
    print(f'{len(renewed)} recordings written')
    if wrong:
        sys.exit('\n'.join(wrong))


if __name__ == '__main__':
    main()

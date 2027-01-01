#!/usr/bin/env python3
"""The voices of the storybooks, all equally loud and easy to hear on a phone.

    python3 scripts/level-story-audio.py           measures every recording that a book plays
    python3 scripts/level-story-audio.py --write   levels those that are too quiet, too loud or uneven

The words, the speed, the length and the file names stay. Each page comes to about -17 LUFS. A page that was spoken more
softly than the rest of its book stays a little softer. Inside a page the quiet sentences come nearer to the loud ones.
Needs ffmpeg and numpy. Afterwards: node scripts/build-storybook-audio-manifest.mjs, then npm run regen.
"""
import argparse
import hashlib
import json
import re
import subprocess
import sys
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
    """The books note the size and the fingerprint of every recording. They follow the files."""
    for note in sorted((ROOT / 'content/books').glob('*/book.json')):
        book = json.loads(note.read_text(encoding='utf-8'))
        for asset in book['assets']:
            if asset['kind'] == 'audio':
                asset.update(bytes=(ROOT / asset['path']).stat().st_size, sha256=fingerprint(ROOT / asset['path']))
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


def level(path, goal, now):
    """Writes the levelled recording beside the old one and returns its path and its numbers."""
    rate = re.search(r'Audio: mp3.*?, (\d+) Hz', ffmpeg('-i', path, '-f', 'null', '-')).group(1)
    # Slow on purpose: it follows the sentences, not the syllables, so nobody hears it work.
    before = f'volume={-23 - now[0]:.2f}dB,acompressor=threshold=-30dB:ratio=1.7:knee=6:attack=40:release=600:detection=rms'
    gain = goal - loudness(path, before)[0]
    fresh = path.with_suffix('.level.mp3')
    for _ in range(4):
        chain = f'{before},volume={gain:.2f}dB,aresample=192000,alimiter=limit={LIMIT}:attack=4:release=60:level=disabled,aresample={rate}'
        ffmpeg('-y', '-i', path, '-af', chain, '-ac', 1, '-c:a', 'libmp3lame', '-q:a', 1, '-map_metadata', -1, fresh)
        after = loudness(fresh)
        if abs(after[0] - goal) < .2:
            break
        gain += goal - after[0]
    return fresh, after


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument('--write', action='store_true')
    args.add_argument('only', nargs='*', help='folders, for example media/storybook-pio/en')
    args = args.parse_args()
    registry, wrong, written = json.loads(REGISTRY.read_text(encoding='utf-8')), [], 0
    with ThreadPoolExecutor(6) as pool:
        for base, files in recordings().items():
            if args.only and base not in args.only:
                continue
            now = list(pool.map(loudness, files))
            middle = sum(one[0] for one in now) / len(now)
            goals = [TARGET + max(-1.5, min(1, SOFTER * (one[0] - middle))) for one in now]
            todo = [i for i, one in enumerate(now) if not LEVEL[0] <= one[0] <= LEVEL[1] or one[2] > PEAK + .3 or one[1] > EVEN]
            if args.write and todo:
                def work(i):
                    fresh, after = level(files[i], goals[i], now[i])
                    shift, alike, longer = same_recording(files[i], fresh)
                    if abs(shift) > 15 or alike < .95 or longer > 60 or abs(after[0] - goals[i]) > .5 or after[2] > PEAK + .3:
                        fresh.unlink()
                        return f'{files[i].relative_to(ROOT)}: not the same recording (moved {shift:.0f} ms, alike {alike:.3f}, longer {longer:.0f} ms, {after})'
                    old = registry.get(fingerprint(files[i]))
                    fresh.replace(files[i])
                    return old and (fingerprint(files[i]), old)
                for result in pool.map(work, todo):
                    if isinstance(result, str):
                        wrong.append(result)
                    else:
                        written += 1
                        if result:   # An approved length belongs to the recording, and the length is the same.
                            registry[result[0]] = result[1]
                now = list(pool.map(loudness, files))
                todo = []
            print(f'{base:46s} {len(files):2d} pages  {min(o[0] for o in now):6.1f} to {max(o[0] for o in now):6.1f} LUFS  spread up to {max(o[1] for o in now):4.1f}  peak {max(o[2] for o in now):5.1f}  to level: {len(todo)}')
            wrong += [f'{files[i].relative_to(ROOT)}: {now[i][0]:.1f} LUFS, spread {now[i][1]:.1f}, peak {now[i][2]:.1f}' for i in todo]
    if args.write:
        REGISTRY.write_text(json.dumps(registry, indent=2), encoding='utf-8')
        renew_notes()
    print(f'{written} recordings written')
    if wrong:
        sys.exit('\n'.join(wrong))


if __name__ == '__main__':
    main()

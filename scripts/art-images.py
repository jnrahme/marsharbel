"""Usage: python3 scripts/art-images.py SOURCE.png IMAGE-SLUG (Pillow 13)."""
import argparse
from io import BytesIO
import re
from pathlib import Path
from PIL import Image, ImageOps


def save_preview(frame, path, quality):
    """Find a quality that fits the site's per-file budget without changing dimensions."""
    low, high, best = 1, quality, None
    while low <= high:
        q = high if high == quality else (low + high) // 2
        output = BytesIO()
        if path.suffix == '.avif':
            frame.save(output, 'AVIF', quality=q, speed=7, max_threads=2)
        else:
            frame.save(output, 'WEBP', quality=q)
        if output.tell() <= 200 * 1024:
            best = output.getvalue()
            low = q + 1
        else:
            high = q - 1
    if best is None:
        raise ValueError(f'{path}: cannot fit 200 KiB')
    path.write_bytes(best)


def convert(source, slug):
    if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug):
        raise ValueError('Use a lowercase image slug with hyphens')
    with Image.open(source, formats=['PNG']) as image:
        ratio = 1.25 if image.width > image.height else 0.8
        if image.width < 1600 or image.height < round(1600 / ratio):
            raise ValueError(f'Too small: need at least 1600 x {round(1600 / ratio)} pixels')
        if abs(image.width / image.height - ratio) > .01:
            raise ValueError('Expected 4:5 or 5:4 artwork')
        folder = Path(__file__).resolve().parents[1] / 'media/art'
        folder.mkdir(parents=True, exist_ok=True)
        for width in (400, 800, 1600):
            size = width, round(width / ratio)
            frame = ImageOps.fit(image, size, method=Image.Resampling.LANCZOS)
            save_preview(frame, folder / f'{slug}-{width}.avif', 56)
            save_preview(frame, folder / f'{slug}-{width}.webp', 80)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('slug')
    args = parser.parse_args()
    convert(args.source, args.slug)

"""Usage: python3 scripts/art-images.py SOURCE.png IMAGE-SLUG (Pillow 13)."""
import argparse
import re
from pathlib import Path
from PIL import Image, ImageOps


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
            frame.save(folder / f'{slug}-{width}.avif', quality=65, speed=7, max_threads=2)
            frame.save(folder / f'{slug}-{width}.webp', quality=85)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('slug')
    args = parser.parse_args()
    convert(args.source, args.slug)

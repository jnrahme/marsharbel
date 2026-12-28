# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow==11.3.0", "qrcode==8.2", "zxing-cpp==2.3.0", "numpy==2.3.2"]
# ///
"""uv run scripts/candle-labels.py /path/to/Atelier (from repo root).
Use --store-preview only for website mockups. These codes never go to production."""
import json
from pathlib import Path

import numpy as np
import qrcode
import zxingcpp
from PIL import Image, ImageColor, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

CREAM, INK, GOLD, CLAY = '#f6efe3', '#2b211a', '#c08a3e', '#c9774a'


def label(art, fonts, copy, words, url, mask):
    result = Image.new('RGB', (900, 600), CREAM)
    strip = np.asarray(ImageOps.fit(art, (300, 600), centering=(.5, 1))).astype(float)
    paper = np.percentile(strip, 90, axis=(0, 1))
    on_paper = paper.min() > 200
    if on_paper:
        # Ink drawings: turn their white paper into the label's own cream and fade the right edge.
        cream = np.array(ImageColor.getrgb(CREAM))
        strip = np.minimum(strip/paper, 1)*cream
        fade = np.clip((300-np.arange(300))/36, 0, 1)[None, :, None]
        strip = strip*fade + cream*(1-fade)
    result.paste(Image.fromarray(strip.round().astype('uint8')))
    draw = ImageDraw.Draw(result)
    if not on_paper:
        draw.rectangle((300, 0, 304, 599), GOLD)
    heights = []

    def line(text, family, size, y):
        while size > 0:
            font = ImageFont.truetype(str(fonts / (family + '.ttf')), size)
            if font.getlength(text) <= 464:
                break
            size -= 1
        heights.append(font.getmask('H').getbbox()[3])
        if heights[-1] < 27:
            raise ValueError(f'Capital too small: {text}')
        draw.text((586, y), text, font=font, anchor='mm', fill=INK)

    line(words['name'], 'Gloock-Regular', 69, 65)
    line(words['line'], 'CrimsonPro-Italic', 49, 136)
    code = qrcode.QRCode(mask_pattern=mask, error_correction=qrcode.constants.ERROR_CORRECT_Q, box_size=9, border=4)
    code.add_data(url)
    stamp = code.make_image(fill_color=INK, back_color=CREAM).convert('RGB')
    if not 240 <= stamp.width <= 369:
        raise ValueError(url)
    result.paste(stamp, (500-stamp.width//2, 345-stamp.height//2))
    for x in (756,):
        draw.line((x, 221, x, 469), fill=GOLD, width=3)
        draw.line((x-33, 310, x+33, 310), fill=GOLD, width=4)
        draw.polygon([(x,330),(x+7,345),(x,360),(x-7,345)], CLAY)
    line(copy['instruction'], 'WorkSans-Bold', 44, 550)
    print(url, 'QR px', stamp.width, 'min cap px', min(heights))
    return result


def wrap(jar, print_file):
    # Inverse cylindrical projection onto the photographed white label.
    pixels = np.asarray(jar.resize((1400,2000))).astype(float)
    y, x = np.indices(pixels.shape[:2])/2
    v = (y-429)/350
    dx = (x-348)/(225-4*v)
    cosine = np.sqrt(np.maximum(0, 1-dx**2))
    u = np.arcsin(np.clip(dx, -1, 1))/2.36 + .5
    v = (y-429+30*(1-cosine))/(350-28*(1-cosine))
    area = (u>=0)&(u<1)&(v>=0)&(v<1)&(pixels.min(axis=2)>160)
    sample = np.asarray(print_file)[(600*v[area]).astype(int), (900*u[area]).astype(int)]
    pixels[area] *= sample/255
    return Image.fromarray(pixels.astype("uint8")).resize(jar.size, Image.Resampling.LANCZOS)


def verify(path, url):
    original = Image.open(path).convert('RGB')
    for name, image in [
        ('original', original), ('blur', original.filter(ImageFilter.GaussianBlur(1.2))),
        ('dim', ImageEnhance.Brightness(original).enhance(.32)),
        ('tilt', original.rotate(19, Image.Resampling.BICUBIC, expand=True, fillcolor=CREAM)),
        ('half', original.resize(tuple(n//2 for n in original.size), Image.Resampling.LANCZOS))
    ]:
        if [r.text for r in zxingcpp.read_barcodes(image)] != [url]:
            raise ValueError(f'{path}: {name} failed')


def main(atelier, store_preview=False):
    base = atelier / 'Candles'
    out = base / 'fulfillment' / 'public' if store_preview else base / 'prayer'
    out.mkdir(parents=True, exist_ok=True)
    copy = json.loads(Path('locales/en/candles.json').read_text())
    records = json.loads(Path('content/candles/candles.json').read_text())['candles']
    jar = Image.open(base / 'jar.jpg').convert('RGB')
    sheet = Image.new('RGB', (700*len(records), 1450), 'white')
    for i, item in enumerate(records):
        key = item['id']
        url = 'https://marsharbel.com' + ('/store#candles' if store_preview else item['address'])
        art = Image.open(atelier / item['picture']).convert('RGB')
        if not store_preview:
            art.resize((480,600), Image.Resampling.LANCZOS).save(f'content/candles/{key}.webp', quality=84)
        # Try standard QR masks against the same optical checks for every design.
        for mask in range(8):
            flat = label(art, base/'fonts', copy, copy[key], url, mask)
            mock = wrap(jar, flat)
            try:
                for kind, image in [('label', flat), ('jar', mock)]:
                    path = out / f'{kind}-{key}.png'
                    image.save(path, dpi=(300,300))
                    verify(path, url)
                print(key, 'mask', mask)
                break
            except ValueError:
                if mask == 7:
                    raise
        sheet.paste(mock, (700*i, 0))
        sheet.paste(flat.resize((660,440)), (700*i+20, 960))
    sheet.save(out/'sheet.png')
    print(len(records)*10, 'decodes passed')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('atelier', type=Path)
    parser.add_argument('--store-preview', action='store_true')
    args = parser.parse_args()
    main(args.atelier, args.store_preview)

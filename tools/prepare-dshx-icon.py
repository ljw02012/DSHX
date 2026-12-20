#!/usr/bin/env python3
"""Build the DSHX launcher icon assets from the selected source artwork."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / 'app/src/main/res'
SOURCE = ROOT / 'tools/icon/dshx-icon-source.jpg'
BACKGROUND = (12, 57, 140)


def rounded_icon(size):
    image = Image.open(SOURCE).convert('RGB')
    w, h = image.size
    side = min(w, h)
    image = image.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    image = image.resize((size, size), Image.Resampling.LANCZOS).convert('RGBA')
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1),
                                           radius=round(size * 0.047), fill=255)
    image.putalpha(mask)
    return image


def adaptive_foreground(size=512):
    inner = rounded_icon(round(size * 0.80))
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    offset = (size - inner.width) // 2
    canvas.alpha_composite(inner, (offset, offset))
    return canvas


def main():
    icon = rounded_icon(1024)
    brand = RES / 'drawable-nodpi/dsha_brand.png'
    brand.parent.mkdir(parents=True, exist_ok=True)
    icon.resize((512, 512), Image.Resampling.LANCZOS).save(brand, optimize=True)
    fg = RES / 'drawable-nodpi/dshx_launcher_foreground.png'
    adaptive_foreground(512).save(fg, optimize=True)
    for density, size in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96),
                          ('xxhdpi', 144), ('xxxhdpi', 192)]:
        for name in ('ic_launcher.png', 'ic_launcher_v137.png', 'ic_launcher_round_v137.png'):
            target = RES / f'mipmap-{density}/{name}'
            target.parent.mkdir(parents=True, exist_ok=True)
            icon.resize((size, size), Image.Resampling.LANCZOS).save(target, optimize=True)
    print('DSHX icon generated from tools/icon/dshx-icon-source.jpg')


if __name__ == '__main__':
    main()

"""Texture ban 1.4: ngoc khảm, linh thach, thu cung, cong/an phong an, bay ban.

Chay:  python3 tools/gen_textures_v3.py [duong-dan-client.jar]
"""
import math
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from gen_textures import ITEM, ENTITY, lerp, rgba  # noqa: E402
from gen_textures_v2 import BLOCK, mask, noise, smooth, edge, stone_tile  # noqa: E402


def gem_icon(name, hi, mid, dark, shape):
    im = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            dx, dy = x - 7.5, y - 7.5
            if shape == 'diamond':
                inside = abs(dx) / 6.5 + abs(dy) / 7.5 <= 1
            elif shape == 'hex':
                inside = abs(dy) <= 6.5 and abs(dx) <= 6.5 - max(0, abs(dy) - 3) * 0.6
            elif shape == 'drop':
                inside = (dx * dx + (dy - 2) ** 2 <= 30) or (abs(dx) <= (dy + 7) * 0.45 and dy < 0 and dy > -7.5)
            elif shape == 'star':
                inside = math.sqrt(abs(dx)) + math.sqrt(abs(dy)) <= 3.5
            elif shape == 'bolt':
                inside = abs(dx + dy * 0.45 - (2 if abs(dy) < 1.5 else 0)) <= 3.0 and abs(dy) <= 7
            else:  # oval
                inside = dx * dx / 40 + dy * dy / 52 <= 1
            if not inside:
                continue
            f = (dx + dy + 11) / 22
            c = lerp(hi, mid, f)
            if (x + y) % 5 == 0:
                c = lerp(c, hi, 0.5)
            im.putpixel((x, y), rgba(c))
    # vien toi
    px = im.load()
    out = []
    for y in range(16):
        for x in range(16):
            if px[x, y][3] == 0:
                continue
            for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + ddx, y + ddy
                if not (0 <= nx < 16 and 0 <= ny < 16) or px[nx, ny][3] == 0:
                    out.append((x, y))
                    break
    for (x, y) in out:
        px[x, y] = rgba(dark)
    px[5, 5] = (255, 255, 255, 255)
    px[6, 5] = (255, 255, 255, 200)
    im.save(os.path.join(ITEM, name + '.png'))


def gems():
    gem_icon('blood_gem', (255, 120, 130), (170, 10, 30), (60, 0, 10), 'drop')
    gem_icon('ember_gem', (255, 230, 120), (240, 100, 20), (90, 25, 0), 'diamond')
    gem_icon('frost_gem', (230, 255, 255), (80, 190, 240), (10, 50, 100), 'hex')
    gem_icon('storm_gem', (255, 255, 180), (240, 200, 40), (90, 70, 0), 'bolt')
    gem_icon('venom_gem', (200, 255, 150), (60, 170, 40), (10, 50, 5), 'oval')
    gem_icon('fury_gem', (255, 200, 255), (190, 70, 230), (60, 10, 80), 'star')


def stones():
    cols = {'fire_imp_stone': ((255, 210, 120), (230, 80, 30)), 'frost_fox_stone': ((235, 250, 255), (90, 170, 230)),
            'spirit_bee_stone': ((240, 255, 180), (110, 190, 60))}
    for name, (hi, mid) in cols.items():
        im = Image.new('RGBA', (16, 16))
        for y in range(16):
            for x in range(16):
                dx, dy = x - 7.5, y - 8.0
                if dx * dx / 42 + dy * dy / 49 <= 1:
                    c = lerp((150, 150, 170), (70, 70, 90), (dx + dy + 12) / 24)
                    r = math.hypot(dx, dy)
                    if r < 3.6:
                        c = lerp(hi, mid, r / 3.6)
                    elif abs(math.sin(math.atan2(dy, dx) * 2 + r)) < 0.25 and r < 6:
                        c = lerp(c, mid, 0.6)
                    im.putpixel((x, y), rgba(c))
        im.putpixel((6, 6), (255, 255, 255, 255))
        im.save(os.path.join(ITEM, name + '.png'))


def blocks():
    gate = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            n = smooth(x, y, 3, 41)
            c = lerp((40, 10, 70), (140, 60, 220), n)
            if abs(math.sin(x * 0.8 + y * 0.6)) < 0.18 or abs(math.sin(x * 0.5 - y * 0.9)) < 0.15:
                c = (230, 180, 255)
            if x in (0, 15) or y in (0, 15):
                c = (30, 6, 50)
            gate.putpixel((x, y), rgba(c))
    gate.save(os.path.join(BLOCK, 'seal_gate.png'))
    for lit in (False, True):
        top = stone_tile((50, 46, 60), (24, 20, 32), (90, 84, 110), 50)
        col = (255, 230, 120) if lit else (110, 80, 150)
        for y in range(16):
            for x in range(16):
                r = math.hypot(x - 7.5, y - 7.5)
                a = math.degrees(math.atan2(y - 7.5, x - 7.5)) % 90
                if 4.0 < r < 5.4 or (r < 2.4) or (5.4 <= r < 6.8 and a < 14):
                    top.putpixel((x, y), rgba(col))
        top.save(os.path.join(BLOCK, f'seal_rune_top{"_lit" if lit else ""}.png'))
    side = stone_tile((60, 54, 70), (28, 24, 34), (110, 100, 130), 52)
    for x in range(16):
        side.putpixel((x, 3), rgba((150, 110, 210)))
    side.save(os.path.join(BLOCK, 'seal_rune_side.png'))
    tside = stone_tile((74, 70, 78), (36, 32, 40), (120, 116, 130), 60)
    tside.save(os.path.join(BLOCK, 'trap_turret_side.png'))
    for name, col in (('fire', (255, 110, 30)), ('frost', (100, 220, 255)), ('nature', (110, 220, 80))):
        f = stone_tile((74, 70, 78), (36, 32, 40), (120, 116, 130), 61)
        for y in range(16):
            for x in range(16):
                r = math.hypot(x - 7.5, y - 7.5)
                if r < 3.2:
                    f.putpixel((x, y), rgba((10, 8, 12)))
                elif r < 4.6:
                    f.putpixel((x, y), rgba(col))
        f.save(os.path.join(BLOCK, f'trap_turret_front_{name}.png'))


def pets():
    # Hoa Linh (khuon vex 32x32)
    w, h, m = mask('entity/illager/vex.png')
    im = Image.new('RGBA', (w, h))
    for y in range(h):
        for x in range(w):
            if not m[y][x]:
                continue
            c = lerp((255, 220, 90), (220, 60, 20), smooth(x, y, 2, 70))
            if noise(x, y, 71) < 0.1:
                c = (255, 250, 200)
            if edge(m, x, y):
                c = lerp(c, (120, 20, 0), 0.5)
            im.putpixel((x, y), rgba(c))
    # mat
    for (x, y) in [(2, 3), (5, 3)]:
        if 0 <= x < w and m[y][x]:
            im.putpixel((x, y), rgba((255, 255, 255)))
    im.save(os.path.join(ENTITY, 'fire_imp.png'))
    # Cao Bang (khuon cao 48x32)
    w, h, m = mask('entity/fox/snow_fox.png')
    im = Image.new('RGBA', (w, h))
    for y in range(h):
        for x in range(w):
            if not m[y][x]:
                continue
            c = lerp((215, 240, 255), (150, 200, 240), smooth(x, y, 2.5, 72))
            if noise(x, y, 73) < 0.07:
                c = (120, 230, 255)
            if edge(m, x, y):
                c = lerp(c, (60, 110, 170), 0.35)
            im.putpixel((x, y), rgba(c))
    for (x, y) in [(2, 5), (5, 5)]:  # mat (mat truoc dau o vung 1..7, 3..8)
        if m[y][x]:
            im.putpixel((x, y), rgba((40, 200, 255)))
    im.save(os.path.join(ENTITY, 'frost_fox.png'))
    # Ong Tinh Linh (khuon ong 64x64)
    w, h, m = mask('entity/bee/bee.png')
    im = Image.new('RGBA', (w, h))
    for y in range(h):
        for x in range(w):
            if not m[y][x]:
                continue
            if y < 20:  # than
                c = (120, 200, 70) if (x // 3) % 2 == 0 else (60, 120, 40)
                c = lerp(c, (240, 230, 120), smooth(x, y, 3, 74) * 0.3)
            else:  # canh, chan, ngoi
                c = (210, 255, 220) if y < 30 else (90, 70, 40)
            if edge(m, x, y):
                c = lerp(c, (20, 40, 10), 0.4)
            im.putpixel((x, y), rgba(c, 255 if y >= 30 or y < 20 else 190))
    im.save(os.path.join(ENTITY, 'spirit_bee.png'))


if __name__ == '__main__':
    gems()
    stones()
    blocks()
    pets()
    print('done')

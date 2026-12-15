"""Texture cho ban 1.3: vu khi boss, boss, giap, khoi cau do, loi nguyen to.

Chay:  python3 tools/gen_textures_v2.py [duong-dan-client.jar]
File client.jar (Minecraft 1.20.1) chi dung de lay "khuon" (vi tri UV) cua mo hinh vanilla:
boss va giap duoc to mau hoan toan moi tren khuon do.
"""
import io
import math
import os
import sys
import zipfile

from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from gen_textures import (Canvas, ITEM, ENTITY, ROOT, SQ2, diag_coords, lerp, rgba, seg_dist,  # noqa: E402
                          chrono_bow, CHRONO_PAL)

JAR = sys.argv[1] if len(sys.argv) > 1 else '/root/.gradle/caches/minecraftforge/forgegradle/mavenizer/caches/minecraft_tasks/1.20.1/client.jar'
BLOCK = os.path.join(ROOT, 'block')
ARMOR = os.path.join(ROOT, 'models', 'armor')
os.makedirs(BLOCK, exist_ok=True)
os.makedirs(ARMOR, exist_ok=True)
_jar = zipfile.ZipFile(JAR)


def mask(path):
    """Khuon alpha (True = pixel duoc dung) tu texture vanilla."""
    im = Image.open(io.BytesIO(_jar.read('assets/minecraft/textures/' + path))).convert('RGBA')
    w, h = im.size
    return w, h, [[im.getpixel((x, y))[3] > 0 for x in range(w)] for y in range(h)]


def noise(x, y, s=0):
    n = (x * 374761393 + y * 668265263 + s * 2147483647) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535.0


def smooth(x, y, scale, s=0):
    fx, fy = x / scale, y / scale
    x0, y0 = int(math.floor(fx)), int(math.floor(fy))
    tx, ty = fx - x0, fy - y0
    a, b = noise(x0, y0, s), noise(x0 + 1, y0, s)
    c, d = noise(x0, y0 + 1, s), noise(x0 + 1, y0 + 1, s)
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def edge(m, x, y):
    h, w = len(m), len(m[0])
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if nx < 0 or ny < 0 or nx >= w or ny >= h or not m[ny][nx]:
            return True
    return False


# ---------------------------------------------------------------- Ky hieu an ky (8x8)
SYMBOLS = {
    0: (["..#..#..", "...##...", "#.####.#", ".######.", ".######.", "#.####.#", "...##...", "..#..#.."], (255, 200, 60)),   # Mat Troi
    1: (["..####..", ".##.....", "##......", "##......", "##......", "##......", ".##.....", "..####.."], (220, 225, 255)),  # Mat Trang
    2: (["...##...", "...##...", "...##...", "########", "########", "...##...", "...##...", "...##..."], (110, 240, 255)),  # Ngoi Sao
    3: (["........", "..####..", ".#....#.", "#..##..#", "#..##..#", ".#....#.", "..####..", "........"], (215, 120, 255)),  # Con Mat
}


def stone_tile(base, dark, light, seed=0, size=16):
    im = Image.new('RGBA', (size, size))
    for y in range(size):
        for x in range(size):
            n = smooth(x, y, 3, seed)
            c = lerp(dark, base, n * 1.4)
            if x in (0, size - 1) or y in (0, size - 1):
                c = lerp(c, dark, 0.6)
            elif x == 1 or y == 1:
                c = lerp(c, light, 0.35)
            im.putpixel((x, y), rgba(c))
    return im


def draw_symbol(im, sym, ox=4, oy=4, glow=True):
    rows, col = SYMBOLS[sym]
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == '#':
                im.putpixel((ox + x, oy + y), rgba(col))


def blocks():
    side = stone_tile((70, 66, 82), (36, 32, 44), (120, 112, 140), 1)
    # vach khac ngang tren than be
    for x in range(2, 14):
        side.putpixel((x, 5), rgba((140, 120, 200)))
        side.putpixel((x, 10), rgba((140, 120, 200)))
    side.save(os.path.join(BLOCK, 'rune_pedestal_side.png'))
    for s in range(4):
        top = stone_tile((50, 46, 60), (24, 20, 32), (90, 84, 110), 2 + s)
        draw_symbol(top, s)
        top.save(os.path.join(BLOCK, f'rune_pedestal_top_{s}.png'))
        tab = stone_tile((88, 80, 70), (44, 38, 34), (140, 130, 116), 9 + s)
        draw_symbol(tab, s)
        tab.save(os.path.join(BLOCK, f'rune_tablet_{s}.png'))
    aside = stone_tile((60, 54, 70), (28, 24, 34), (110, 100, 130), 20)
    for x in range(16):
        aside.putpixel((x, 2), rgba((200, 170, 90)))
        aside.putpixel((x, 13), rgba((200, 170, 90)))
    aside.save(os.path.join(BLOCK, 'summon_altar_side.png'))
    cols = {'fire': (255, 120, 30), 'frost': (100, 220, 255), 'nature': (110, 230, 90), 'used': (70, 64, 80)}
    for name, col in cols.items():
        top = stone_tile((44, 40, 52), (20, 18, 26), (90, 84, 110), 30)
        for y in range(16):
            for x in range(16):
                r = math.hypot(x - 7.5, y - 7.5)
                if 4.5 < r < 6.2 or r < 2.2:
                    top.putpixel((x, y), rgba(col))
                elif 2.2 <= r < 3.2 and name != 'used':
                    top.putpixel((x, y), rgba(lerp(col, (255, 255, 255), 0.5)))
        top.save(os.path.join(BLOCK, f'summon_altar_top_{name}.png'))


# ---------------------------------------------------------------- Boss
def fire_boss():
    w, h, m = mask('entity/blaze.png')
    im = Image.new('RGBA', (w, h))
    for y in range(h):
        for x in range(w):
            if not m[y][x]:
                continue
            if y < 16:  # dau
                crack = abs(math.sin(x * 0.9 + y * 1.3 + math.sin(y * 0.8) * 2.0)) < 0.22
                c = lerp((26, 12, 16), (60, 24, 24), smooth(x, y, 3, 4))
                if crack:
                    c = lerp((255, 120, 20), (255, 220, 90), noise(x, y, 2))
                if edge(m, x, y):
                    c = lerp(c, (255, 170, 40), 0.5)
            else:  # que lua
                f = (y - 16) / 10
                c = lerp((255, 230, 120), (170, 30, 10), f)
                if (y - 16) % 4 == 3:
                    c = (40, 14, 14)
            im.putpixel((x, y), rgba(c))
    # mat va mieng tren mat truoc (8..15, 8..15)
    for (x, y) in [(9, 11), (10, 11), (13, 11), (14, 11)]:
        im.putpixel((x, y), rgba((255, 255, 200)))
    for (x, y) in [(9, 12), (10, 12), (13, 12), (14, 12)]:
        im.putpixel((x, y), rgba((255, 190, 40)))
    for x in range(10, 14):
        im.putpixel((x, 14), rgba((255, 110, 20)))
    im.save(os.path.join(ENTITY, 'fire_boss.png'))


def ice_boss():
    w, h, m = mask('entity/skeleton/skeleton.png')
    im = Image.new('RGBA', (w, h))
    for y in range(h):
        for x in range(w):
            if not m[y][x]:
                continue
            c = lerp((150, 190, 225), (225, 245, 255), smooth(x, y, 2.5, 7))
            if noise(x, y, 3) < 0.08:
                c = (255, 255, 255)
            if edge(m, x, y):
                c = lerp(c, (70, 110, 170), 0.45)
            im.putpixel((x, y), rgba(c))
    # mat: hoc mat xanh dam, dong tu phat sang
    for (x, y) in [(9, 11), (10, 11), (13, 11), (14, 11), (9, 12), (10, 12), (13, 12), (14, 12)]:
        im.putpixel((x, y), rgba((20, 30, 70)))
    for (x, y) in [(10, 12), (13, 12)]:
        im.putpixel((x, y), rgba((120, 255, 255)))
    for x in range(10, 14):
        im.putpixel((x, 14), rgba((40, 60, 110)) if x % 2 else rgba((200, 230, 250)))
    # vuong mien bang tren lop "mu" (hat 32..64, 0..16)
    for face_x in (32, 40, 48, 56):
        for x in range(face_x, face_x + 8):
            im.putpixel((x, 10), rgba((90, 200, 240)))
            if (x - face_x) % 3 == 1:
                im.putpixel((x, 9), rgba((170, 240, 255)))
                im.putpixel((x, 8), rgba((230, 255, 255)))
            if (x - face_x) == 4 and face_x == 40:
                im.putpixel((x, 9), rgba((60, 120, 255)))  # ngoc giua tran
    im.save(os.path.join(ENTITY, 'ice_boss.png'))


def nature_boss():
    w, h, m = mask('entity/iron_golem/iron_golem.png')
    im = Image.new('RGBA', (w, h))
    for y in range(h):
        for x in range(w):
            if not m[y][x]:
                continue
            streak = smooth(x * 3, y * 0.4, 4, 11)
            c = lerp((60, 40, 26), (118, 84, 52), streak)
            moss = smooth(x, y, 5, 12)
            if moss > 0.62:
                c = lerp((54, 110, 36), (96, 160, 54), noise(x, y, 5))
            if noise(x, y, 6) < 0.015:
                c = (240, 120, 180) if noise(x, y, 7) < 0.5 else (250, 220, 80)  # hoa nho
            if edge(m, x, y):
                c = lerp(c, (30, 20, 12), 0.45)
            im.putpixel((x, y), rgba(c))
    # mat phat sang xanh la (mat truoc dau: 8..15, 8..17)
    for (x, y) in [(9, 12), (10, 12), (13, 12), (14, 12)]:
        im.putpixel((x, y), rgba((170, 255, 120)))
    for (x, y) in [(9, 13), (10, 13), (13, 13), (14, 13)]:
        im.putpixel((x, y), rgba((80, 200, 60)))
    im.save(os.path.join(ENTITY, 'nature_boss.png'))


def ice_arrow():
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    shaft, shaft_d = (190, 225, 245, 255), (120, 170, 210, 255)
    tip, tip_l = (90, 200, 255, 255), (230, 255, 255, 255)
    for x in range(0, 16):
        im.putpixel((x, 2), shaft if x % 3 else shaft_d)
    for (x, y) in [(0, 0), (1, 0), (2, 0), (1, 1), (2, 1), (3, 1), (1, 3), (2, 3), (3, 3), (0, 4), (1, 4), (2, 4)]:
        im.putpixel((x, y), tip)
    for (x, y) in [(0, 2), (1, 2), (2, 2), (3, 2)]:
        im.putpixel((x, y), tip_l)
    for (x, y) in [(12, 1), (13, 1), (14, 1), (12, 3), (13, 3), (14, 3)]:
        im.putpixel((x, y), (255, 255, 255, 255))
    for y in range(5, 10):
        im.putpixel((2, y), (255, 255, 255, 255))
    for x in range(0, 5):
        im.putpixel((x, 7), (255, 255, 255, 255))
    im.putpixel((2, 7), tip)
    im.save(os.path.join(ENTITY, 'ice_arrow.png'))


# ---------------------------------------------------------------- Giap
ARMOR_STYLE = {
    'inferno': dict(base=((26, 12, 16), (64, 24, 22)), vein=((255, 110, 20), (255, 220, 90)), trim=(220, 160, 50), eye=(255, 150, 30)),
    'frost': dict(base=((140, 190, 230), (220, 240, 255)), vein=((255, 255, 255), (190, 240, 255)), trim=(40, 90, 160), eye=(90, 240, 255)),
    'verdant': dict(base=((70, 48, 30), (120, 86, 52)), vein=((60, 150, 50), (120, 200, 70)), trim=(200, 170, 70), eye=(150, 255, 110)),
}


def armor_layers():
    for name, st in ARMOR_STYLE.items():
        for layer in (1, 2):
            w, h, m = mask(f'models/armor/diamond_layer_{layer}.png')
            im = Image.new('RGBA', (w, h))
            for y in range(h):
                for x in range(w):
                    if not m[y][x]:
                        continue
                    c = lerp(*st['base'], smooth(x, y, 2.5, layer * 3))
                    if abs(math.sin(x * 0.8 + y * 1.1 + math.sin(y) * 1.5)) < 0.18:
                        c = lerp(*st['vein'], noise(x, y, 9))
                    if edge(m, x, y):
                        c = st['trim']
                    im.putpixel((x, y), rgba(c))
            if layer == 1:  # khe mat tren mu
                for x in range(9, 15):
                    if m[11][x]:
                        im.putpixel((x, 11), rgba(st['eye']))
            im.save(os.path.join(ARMOR, f'{name}_layer_{layer}.png'))


def armor_icons():
    for name, st in ARMOR_STYLE.items():
        for piece in ('helmet', 'chestplate', 'leggings', 'boots'):
            w, h, m = mask(f'item/diamond_{piece}.png')
            im = Image.new('RGBA', (w, h))
            for y in range(h):
                for x in range(w):
                    if not m[y][x]:
                        continue
                    if edge(m, x, y):
                        c = lerp(st['trim'], (10, 8, 12), 0.55)
                    else:
                        c = lerp(st['base'][1], st['base'][0], (x + y) / (w + h) * 1.3)
                        if abs(math.sin(x * 1.1 + y * 0.9)) < 0.2:
                            c = st['vein'][0]
                        # vien sang ben trong
                        inner = any(not m[y + dy][x + dx] for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2))
                                    if 0 <= x + dx < w and 0 <= y + dy < h)
                        if inner:
                            c = st['trim']
                    im.putpixel((x, y), rgba(c))
            im.save(os.path.join(ITEM, f'{name}_{piece}.png'))


# ---------------------------------------------------------------- Vu khi boss + vat pham
def inferno_greatsword():
    c = Canvas(32)
    ox, oy = 8.0, 24.0
    for y in range(32):
        for x in range(32):
            s, t = diag_coords(x, y, ox, oy)
            k = round(t * SQ2)
            at = abs(t)
            if 1.0 <= s <= 28.0:
                hw = 4 if s < 22 else (3 if s < 24.5 else (2 if s < 26 else (1 if s < 27.2 else 0)))
                if -hw <= k <= hw:
                    f = (s - 1) / 27
                    if k == 0 or (abs(k) == 1 and int(s * SQ2) % 4 == 0):
                        c.set(x, y, lerp((255, 200, 60), (255, 90, 20), f), glow=True)  # loi dung nham
                    elif abs(k) == hw:
                        c.set(x, y, (60, 30, 26) if k > 0 else (110, 60, 50))
                    elif k < 0:
                        c.set(x, y, lerp((52, 24, 26), (70, 30, 30), f))
                    else:
                        c.set(x, y, lerp((28, 12, 14), (40, 16, 18), f))
                    continue
            if at <= 6.0 and -1.6 <= s <= 1.0 + 0.3 * at:  # chuoi vang hinh canh
                if at < 1.2 and -0.8 < s < 0.9:
                    c.set(x, y, (255, 60, 50), glow=True)  # hong ngoc
                else:
                    c.set(x, y, (255, 210, 90) if t < 0 else (190, 130, 40))
                continue
            if -8.0 <= s < -1.6 and at <= 1.1:
                c.set(x, y, (90, 30, 20) if int((s + 9) * SQ2) % 2 else (40, 14, 10))
                continue
            if abs(s + 9.4) + at <= 1.8:
                c.set(x, y, (255, 140, 40), glow=True)
    c.outline((18, 6, 4))
    for (x, y, a) in [(29, 2, 160), (27, 7, 120), (24, 4, 110), (30, 9, 90)]:
        if (x, y) not in c.px:
            c.px[(x, y)] = (255, 150, 40, a)
            c.glow[(x, y)] = (255, 150, 40, a)
    c.image().save(os.path.join(ITEM, 'inferno_greatsword.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, 'inferno_greatsword_glow.png'))


def tidefrost_bow():
    pal = dict(name='tidefrost_bow', out=(10, 24, 44), tip=(230, 255, 255), hi=(220, 245, 255), mid=(130, 190, 230), lo=(50, 100, 160),
               vein=(90, 230, 255), string=(170, 250, 255), atip=(200, 255, 255), anock=(255, 255, 255), ashaft=(150, 200, 230),
               afeather=(255, 255, 255), ahead=(110, 220, 255), clock=False, gem=(120, 240, 255), ring=(60, 200, 200), ring2=(30, 120, 150),
               ringin=(20, 60, 120))
    for st in (-1, 0, 1, 2):
        chrono_bow(st, pal)


def gaia_staff():
    c = Canvas(32)
    A, B = (4.5, 29.5), (19.0, 13.0)
    for y in range(32):
        for x in range(32):
            d, f = seg_dist(x + 0.5, y + 0.5, *A, *B)
            if d <= 1.05:
                wrap = int(f * 22) % 6 == 0
                c.set(x, y, (70, 150, 50) if wrap else ((120, 84, 50) if (x + y) % 3 else (90, 60, 36)))
    # Nhanh cay uon quanh vien ngoc
    cx, cy = 22.5, 9.5
    for y in range(32):
        for x in range(32):
            r = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
            ang = math.degrees(math.atan2(y + 0.5 - cy, x + 0.5 - cx))
            if 4.2 <= r <= 5.4 and not (-60 < ang < -10):
                c.set(x, y, (110, 78, 46) if r < 4.8 else (80, 54, 32))
            if r < 3.0:
                c.set(x, y, lerp((200, 255, 170), (40, 190, 80), r / 3.0), glow=True)
    # La va hoa
    for (x, y, col) in [(16, 5, (80, 180, 60)), (17, 4, (80, 180, 60)), (28, 12, (80, 180, 60)), (27, 13, (70, 160, 50)),
                        (25, 3, (255, 140, 200)), (18, 14, (255, 230, 90)), (28, 6, (255, 140, 200)), (15, 8, (70, 160, 50))]:
        c.set(x, y, col, glow=col[0] > 200)
    c.outline((24, 16, 8))
    c.image().save(os.path.join(ITEM, 'gaia_staff.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, 'gaia_staff_glow.png'))


def cores():
    cols = {'inferno_core': ((255, 230, 120), (220, 60, 20), (60, 10, 6)),
            'frost_core': ((240, 255, 255), (60, 170, 240), (10, 30, 70)),
            'verdant_core': ((220, 255, 180), (60, 180, 60), (12, 40, 10))}
    for name, (hi, mid, dark) in cols.items():
        im = Image.new('RGBA', (16, 16))
        for y in range(16):
            for x in range(16):
                r = math.hypot(x - 7.5, y - 7.5)
                if r <= 6.5:
                    hl = math.hypot(x - 5.5, y - 5.0)
                    c = lerp(hi, mid, hl / 5)
                    if r > 5.5:
                        c = dark
                    swirl = math.sin(math.atan2(y - 7.5, x - 7.5) * 3 + r)
                    if swirl > 0.85 and 2 < r < 5.5:
                        c = lerp(c, hi, 0.6)
                    im.putpixel((x, y), rgba(c))
        im.save(os.path.join(ITEM, name + '.png'))


def compass():
    im = Image.new('RGBA', (16, 16))
    for y in range(16):
        for x in range(16):
            r = math.hypot(x - 7.5, y - 7.5)
            if r <= 7.0:
                c = (40, 34, 50) if r < 5.6 else ((240, 200, 90) if r < 6.4 else (140, 100, 30))
                im.putpixel((x, y), rgba(c))
    for (x, y, col) in [(7, 3, (255, 90, 40)), (8, 3, (255, 90, 40)), (11, 10, (80, 220, 255)), (11, 11, (80, 220, 255)),
                        (4, 10, (110, 230, 90)), (4, 11, (110, 230, 90)), (7, 7, (255, 255, 255)), (8, 8, (255, 255, 255)),
                        (7, 8, (200, 200, 220)), (8, 7, (200, 200, 220))]:
        im.putpixel((x, y), rgba(col))
    im.save(os.path.join(ITEM, 'shrine_compass.png'))


if __name__ == '__main__':
    blocks()
    fire_boss()
    ice_boss()
    nature_boss()
    ice_arrow()
    armor_layers()
    armor_icons()
    inferno_greatsword()
    tidefrost_bow()
    gaia_staff()
    cores()
    compass()
    print('done')

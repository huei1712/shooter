"""Sinh texture pixel-art cho mod Huyen Binh.

Chay:  python3 tools/gen_textures.py
Ket qua ghi vao src/main/resources/assets/huyenbinh/textures/
"""
import math
import os
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), '..', 'src', 'main', 'resources', 'assets', 'huyenbinh', 'textures')
ITEM = os.path.join(ROOT, 'item')
ENTITY = os.path.join(ROOT, 'entity')
os.makedirs(ITEM, exist_ok=True)
os.makedirs(ENTITY, exist_ok=True)

SQ2 = math.sqrt(2)


def lerp(a, b, f):
    f = max(0.0, min(1.0, f))
    return tuple(int(round(a[i] + (b[i] - a[i]) * f)) for i in range(len(a)))


def rgba(c, a=255):
    return c if len(c) == 4 else (c[0], c[1], c[2], a)


class Canvas:
    """Luoi pixel co nhan (base) va lop phat sang (glow)."""

    def __init__(self, w, h=None):
        self.w, self.h = w, h or w
        self.px = {}
        self.glow = {}

    def set(self, x, y, c, glow=False):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[(x, y)] = rgba(c)
            if glow:
                self.glow[(x, y)] = rgba(c)
            else:
                self.glow.pop((x, y), None)

    def outline(self, color, diagonal=False):
        out = []
        nb = [(1, 0), (-1, 0), (0, 1), (0, -1)]
        if diagonal:
            nb += [(1, 1), (1, -1), (-1, 1), (-1, -1)]
        for y in range(self.h):
            for x in range(self.w):
                if (x, y) in self.px:
                    continue
                if any((x + dx, y + dy) in self.px for dx, dy in nb):
                    out.append((x, y))
        for p in out:
            self.px[p] = rgba(color)

    def image(self, glow_only=False):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        if glow_only:
            src = self.glow
        else:
            src = {p: c for p, c in self.px.items() if p not in self.glow}
        for (x, y), c in src.items():
            im.putpixel((x, y), c)
        return im

    def full_image(self):
        im = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        for (x, y), c in self.px.items():
            im.putpixel((x, y), c)
        return im


def diag_coords(x, y, ox, oy):
    """Toa do doc theo duong cheo (s: huong len-phai) va ngang (t: huong xuong-phai)."""
    cx, cy = x + 0.5 - ox, y + 0.5 - oy
    s = (cx - cy) / SQ2
    t = (cx + cy) / SQ2
    return s, t


def seg_dist(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    L = vx * vx + vy * vy
    f = 0 if L == 0 else max(0, min(1, (wx * vx + wy * vy) / L))
    dx, dy = ax + vx * f - px, ay + vy * f - py
    return math.hypot(dx, dy), f


# ---------------------------------------------------------------- Kiem Bong Ma
def phantom_blade():
    c = Canvas(32)
    ox, oy = 9.0, 23.0
    OUT = (22, 8, 40)
    for y in range(32):
        for x in range(32):
            s, t = diag_coords(x, y, ox, oy)
            k = round(t * SQ2)  # chi so duong cheo ngang (-3..3)
            # --- Luoi kiem
            if 1.2 <= s <= 27.6:
                hw = 3 if s < 19 else (3 if s < 21.5 else (2 if s < 24 else (1 if s < 26.2 else 0)))
                notch = 5 < s < 18 and (int(s * SQ2) % 5 == 0)
                lim_dark = hw - (1 if notch else 0)
                if -hw <= k <= lim_dark:
                    f = (s - 1.2) / 26.4
                    if k == 0:
                        c.set(x, y, lerp((90, 255, 240), (255, 110, 245), f), glow=True)
                    elif k == -hw:
                        c.set(x, y, lerp((238, 232, 255), (255, 240, 255), f))
                    elif k < 0:
                        c.set(x, y, lerp((165, 150, 235), (190, 160, 245), f))
                    elif k == lim_dark:
                        c.set(x, y, lerp((58, 28, 120), (88, 34, 140), f))
                    elif k == 1:
                        c.set(x, y, lerp((70, 50, 150), (95, 45, 160), f))
                    else:
                        c.set(x, y, lerp((120, 90, 210), (150, 95, 220), f))
                    continue
            # --- Chuoi kiem (canh vu cong len)
            at = abs(t)
            if at <= 6.0 and (-0.9 + 0.32 * at) <= s <= (1.3 + 0.32 * at):
                if at < 1.1 and -0.6 < s < 1.2:
                    c.set(x, y, (110, 250, 255), glow=True)  # ngoc giua
                elif t < 0:
                    c.set(x, y, (168, 156, 210) if s > 0.35 * at + 0.2 else (110, 98, 150))
                else:
                    c.set(x, y, (88, 72, 128) if s > 0.35 * at + 0.2 else (58, 44, 92))
                continue
            # --- Can cam
            if -7.6 <= s < -0.9 and at <= 1.05:
                band = int((s + 8) * SQ2 * 0.75) % 2
                base = (98, 62, 140) if band else (52, 30, 74)
                if t < -0.3:
                    base = lerp(base, (150, 120, 190), 0.35)
                c.set(x, y, base)
                continue
            # --- Ngoc chuoi
            if abs(s + 9.2) + at <= 2.05:
                if abs(s + 9.2) + at <= 0.8:
                    c.set(x, y, (255, 200, 255), glow=True)
                elif t < 0 or s > -9.2:
                    c.set(x, y, (205, 120, 255), glow=True)
                else:
                    c.set(x, y, (120, 50, 190))
    c.outline(OUT)
    # Manh hon ma bay quanh luoi kiem
    for (x, y, a) in [(25, 11, 170), (22, 15, 120), (27, 8, 110), (19, 18, 90), (29, 5, 140)]:
        if (x, y) not in c.px:
            c.px[(x, y)] = (190, 140, 255, a)
            c.glow[(x, y)] = (190, 140, 255, a)
    c.image().save(os.path.join(ITEM, 'phantom_blade.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, 'phantom_blade_glow.png'))


# ---------------------------------------------------------------- Cung Thoi Gian
def bezier(a, b, ctrl, f):
    return ((1 - f) ** 2 * a[0] + 2 * (1 - f) * f * ctrl[0] + f * f * b[0],
            (1 - f) ** 2 * a[1] + 2 * (1 - f) * f * ctrl[1] + f * f * b[1])


def chrono_bow(stage):
    """stage: -1 = dung yen, 0..2 = dang keo."""
    c = Canvas(32)
    k = stage + 1
    A = (28.5 - 0.5 * k, 3.0 + 1.0 * k)   # dau tren
    B = (3.0 + 1.0 * k, 28.5 - 0.5 * k)   # dau duoi
    C = (4.0 + 0.3 * k, 4.0 + 0.3 * k)    # diem dieu khien (phinh ve tren-trai)
    OUT = (40, 22, 10)

    # Day cung
    if stage < 0:
        pull = ((A[0] + B[0]) / 2 + 0.3, (A[1] + B[1]) / 2 + 0.3)
    else:
        d = [18.0, 19.5, 21.0][stage]
        pull = (d, d)
    string_px = set()
    for y in range(32):
        for x in range(32):
            p = (x + 0.5, y + 0.5)
            d1, _ = seg_dist(*p, A[0] - 0.8, A[1] + 0.8, *pull)
            d2, _ = seg_dist(*p, B[0] + 0.8, B[1] - 0.8, *pull)
            if min(d1, d2) <= 0.55:
                string_px.add((x, y))

    # Than cung (duong cong day dan)
    samples = [bezier(A, B, C, i / 400) for i in range(401)]
    grip = bezier(A, B, C, 0.5)
    for y in range(32):
        for x in range(32):
            p = (x + 0.5, y + 0.5)
            best, bf = 99, 0
            for i, q in enumerate(samples):
                dd = math.hypot(q[0] - p[0], q[1] - p[1])
                if dd < best:
                    best, bf = dd, i / 400
            mid = 1 - abs(bf - 0.5) * 2  # 1 o giua, 0 o dau
            thick = 0.75 + 1.05 * mid
            if best <= thick:
                # mat ngoai (tren-trai) sang, mat trong toi
                q = bezier(A, B, C, bf)
                side = (p[0] - q[0]) + (p[1] - q[1])
                tipness = min(bf, 1 - bf)
                if tipness < 0.06:
                    c.set(x, y, (140, 245, 255), glow=True)  # dau pha le
                elif side < -0.6:
                    c.set(x, y, (255, 226, 120))
                elif side < 0.3:
                    c.set(x, y, (224, 168, 52))
                else:
                    c.set(x, y, (150, 92, 30))
                # vach khac tren than
                if 0.12 < bf < 0.88 and abs((bf * 40) % 4 - 2) < 0.25 and side < 0.3:
                    c.set(x, y, (120, 230, 255), glow=True)

    # Day cung ve sau than (khong de len than)
    for (x, y) in string_px:
        if (x, y) not in c.px:
            c.set(x, y, (150, 245, 255), glow=True)

    # Mui ten khi keo
    if stage >= 0:
        L = 16.5
        nock = pull
        tip = (nock[0] - L, nock[1] - L)
        for y in range(32):
            for x in range(32):
                p = (x + 0.5, y + 0.5)
                dd, f = seg_dist(*p, *tip, *nock)
                if dd <= 0.55 and (x, y) not in string_px:
                    if f < 0.14:
                        c.set(x, y, (170, 255, 255), glow=True)
                    elif f > 0.86:
                        c.set(x, y, (235, 250, 255))
                    else:
                        c.set(x, y, (210, 170, 80))
                # long vu
                if f > 0.8 and 0.55 < dd <= 1.5:
                    c.set(x, y, (120, 210, 240))
                # dau mui ten rong hon
                if f < 0.07 and 0.55 < dd <= 1.3:
                    c.set(x, y, (90, 200, 230), glow=True)

    # Mat dong ho o tay cam
    gx, gy = grip[0] + 0.6, grip[1] + 0.6
    for y in range(32):
        for x in range(32):
            r = math.hypot(x + 0.5 - gx, y + 0.5 - gy)
            if r <= 3.3:
                ang = math.atan2(y + 0.5 - gy, x + 0.5 - gx)
                if r > 2.4:
                    tooth = (math.degrees(ang) % 45) < 22
                    c.set(x, y, (255, 214, 90) if tooth else (190, 130, 40))
                elif r > 1.6:
                    c.set(x, y, (40, 120, 150))
                else:
                    c.set(x, y, (180, 255, 255), glow=True)
    # kim dong ho
    c.set(int(gx), int(gy) - 1, (30, 40, 70))
    c.set(int(gx), int(gy), (30, 40, 70))
    c.set(int(gx) + 1, int(gy), (30, 40, 70))

    c.outline(OUT)
    # day cung khong can vien qua day: xoa vien bao quanh day
    name = 'chrono_bow' if stage < 0 else f'chrono_bow_pulling_{stage}'
    c.image().save(os.path.join(ITEM, name + '.png'))
    c.image(glow_only=True).save(os.path.join(ITEM, name + '_glow.png'))


# ---------------------------------------------------------------- Mui ten (entity)
def chrono_arrow():
    im = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    gold, gold_d = (236, 190, 80, 255), (160, 110, 40, 255)
    tip, tip_l = (90, 220, 245, 255), (200, 255, 255, 255)
    feather, feather_d = (170, 240, 255, 255), (90, 170, 220, 255)
    # Than mui ten (hang 2), dau o ben trai
    for x in range(0, 16):
        im.putpixel((x, 2), gold if x % 3 else gold_d)
    # Dau mui ten pha le
    for (x, y) in [(0, 0), (1, 0), (2, 0), (1, 1), (2, 1), (3, 1), (1, 3), (2, 3), (3, 3), (0, 4), (1, 4), (2, 4)]:
        im.putpixel((x, y), tip)
    for (x, y) in [(0, 2), (1, 2), (2, 2), (3, 2)]:
        im.putpixel((x, y), tip_l)
    # Long vu
    for (x, y) in [(12, 1), (13, 1), (14, 1), (12, 3), (13, 3), (14, 3)]:
        im.putpixel((x, y), feather if x != 12 else feather_d)
    # Mat sau (chu thap)
    for y in range(5, 10):
        im.putpixel((2, y), feather)
    for x in range(0, 5):
        im.putpixel((x, 7), feather)
    im.putpixel((2, 7), tip_l)
    im.save(os.path.join(ENTITY, 'chrono_arrow.png'))


# ---------------------------------------------------------------- Bua Trong Luc (3D)
def metal_panel(im, x0, y0, w, h, base, light, dark, rivets=False, rune=False):
    for y in range(h):
        for x in range(w):
            c = base
            n = ((x * 7 + y * 13 + x * y) % 5) - 2  # nhieu nhe
            c = tuple(max(0, min(255, v + n * 3)) for v in c)
            if y == 0 or x == 0:
                c = light
            elif y == h - 1 or x == w - 1:
                c = dark
            elif y == 1 or x == 1:
                c = lerp(c, light, 0.4)
            elif y == h - 2 or x == w - 2:
                c = lerp(c, dark, 0.4)
            im.putpixel((x0 + x, y0 + y), rgba(c))
    if rivets:
        for (rx, ry) in [(3, 3), (w - 4, 3), (3, h - 4), (w - 4, h - 4)]:
            im.putpixel((x0 + rx, y0 + ry), rgba(light))
            im.putpixel((x0 + rx + 1, y0 + ry + 1), rgba(dark))
    if rune:
        cx, cy = x0 + w // 2, y0 + h // 2
        for i in range(-3, 4):
            im.putpixel((cx + i, cy), rgba((90, 60, 150)))
            im.putpixel((cx, cy + i), rgba((90, 60, 150)))
        for i in (-2, 2):
            im.putpixel((cx + i, cy + i), rgba((90, 60, 150)))
            im.putpixel((cx + i, cy - i), rgba((90, 60, 150)))


def gravity_hammer():
    im = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    steel, steel_l, steel_d = (72, 78, 96), (150, 160, 185), (30, 32, 44)
    cap, cap_l, cap_d = (56, 52, 80), (130, 120, 175), (24, 20, 38)
    # Mat dai cua dau bua (22x14)
    metal_panel(im, 0, 0, 22, 14, steel, steel_l, steel_d, rivets=True)
    # Mat tren/duoi (22x12)
    metal_panel(im, 0, 14, 22, 12, lerp(steel, steel_l, 0.15), steel_l, steel_d)
    # Mat dau bua (14x16), co ky hieu
    metal_panel(im, 22, 0, 14, 16, cap, cap_l, cap_d, rune=True)
    # Canh mat dau (3x16) va mat tren canh (3x14)
    metal_panel(im, 36, 0, 3, 16, cap, cap_l, cap_d)
    metal_panel(im, 39, 0, 3, 14, cap, cap_l, cap_d)
    # Can bua (3x38): go den bo vien vang
    for y in range(38):
        for x in range(3):
            c = (58, 36, 30) if x != 0 else (92, 60, 46)
            if y % 9 == 0:
                c = (220, 170, 70)
            im.putpixel((x, 26 + y), rgba(c))
    # Doan quan da (4x12)
    for y in range(12):
        for x in range(4):
            c = (100, 56, 40) if (x + y) % 4 < 2 else (70, 38, 28)
            if x == 0:
                c = lerp(c, (160, 110, 80), 0.4)
            im.putpixel((4 + x, 26 + y), rgba(c))
    # Chuoi bua (5x4 + 5x5)
    metal_panel(im, 8, 26, 5, 4, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    metal_panel(im, 8, 30, 5, 5, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    # Vong co (6x2 + 6x6)
    metal_panel(im, 14, 26, 6, 2, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    metal_panel(im, 14, 28, 6, 6, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    # Gai tren (4x3)
    metal_panel(im, 20, 26, 4, 3, cap, cap_l, cap_d)
    # Dau can (3x3)
    metal_panel(im, 24, 26, 3, 3, (200, 150, 60), (255, 220, 120), (120, 80, 30))
    im.save(os.path.join(ITEM, 'gravity_hammer_parts.png'))

    # Loi trong luc (phat sang) 16x32 -> 2 ban: binh thuong / dang tu luc
    for name, bright in (('gravity_hammer_core', 0.0), ('gravity_hammer_core_charged', 1.0)):
        core = Image.new('RGBA', (16, 16), (0, 0, 0, 255))
        for y in range(16):
            for x in range(16):
                cx, cy = x - 7.5, y - 7.5
                r = math.hypot(cx, cy)
                ang = math.atan2(cy, cx)
                swirl = (math.sin(ang * 3 + r * 0.9) + 1) / 2
                c = lerp((60, 20, 120), (170, 90, 255), swirl)
                c = lerp(c, (120, 255, 255), max(0, 1 - r / 4.5))
                if bright:
                    c = lerp(c, (230, 250, 255), 0.35 + 0.3 * swirl)
                if x in (0, 15) or y in (0, 15):
                    c = lerp(c, (30, 10, 60), 0.6)
                core.putpixel((x, y), rgba(c))
        core.save(os.path.join(ITEM, name + '.png'))


if __name__ == '__main__':
    phantom_blade()
    for st in (-1, 0, 1, 2):
        chrono_bow(st)
    chrono_arrow()
    gravity_hammer()
    print('done')
